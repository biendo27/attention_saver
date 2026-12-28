"""Offline checks of actual Playwright discovery, planner invariants and release gating."""
import json
import os
import subprocess
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, 'scripts/ci')
import browser
import evidence
import impact
import plan


class Coverage(unittest.TestCase):
    def test_inventory(self):
        files = browser.discover()
        ids = [t for file in files.values() for t in file['ids']]
        self.assertEqual(len(ids), len(set(ids)))
        for count in range(1, 5):
            lanes = browser.split(files, count)
            self.assertCountEqual([name for lane in lanes for name in lane], list(files))
            if count > 1:
                self.assertFalse(any({'media-source', 'video-time'} <= set(lane) for lane in lanes))
        with self.assertRaises(ValueError):
            browser.verify(files, {})
        with self.assertRaises(ValueError):
            browser.split(['a', 'a'], 2)
        with self.assertRaises(ValueError):
            browser.verify({'file': {'ids': ['one']}}, {'file': {'ids': ['two']}})
        self.assertTrue(impact.UI | impact.VIDEO | impact.FEEDS <= files.keys())
        for spec in Path('tests/e2e').glob('*.spec.ts'):
            source = spec.read_text()
            if any(page in source for page in ('popup.html', 'newtab.html', 'chrome.action.openPopup(')):
                self.assertIn(spec.name.removesuffix('.spec.ts'), impact.UI)

    def test_scope(self):
        self.assertEqual(impact.family({'src/dashboard/style.css'}), 'ui')
        self.assertEqual(impact.family({'src/feeds/goal-lines.ts'}), 'quotes')
        for paths in [set(), {'package.json'}, {'pnpm-workspace.yaml'}, {'src/background/worker.ts'},
                      {'src/dashboard/style.css', 'scripts/build.sh'}, {'public/site-opt-in.js'}]:
            self.assertIsNone(impact.family(paths))
        self.assertIsNone(impact.affected('ui', {'manifest.json'}))
        self.assertIsNone(impact.affected('tools', {'chunks/popup-ab.js'}))
        self.assertEqual(impact.affected('tools', set()), set())
        self.assertEqual(impact.affected('ui', {'chunks/client-2eOsLNvv.js'}), impact.UI)
        self.assertIsNone(impact.affected('quotes', {'background.js'}))
        self.assertTrue(impact.VIDEO <= impact.affected('video', {'attention.js'}))
        weights = dict(browser.WEIGHTS)
        weights['future'] = 1
        full, lanes = plan.choose(weights, impact.UI, weights, 4)
        self.assertCountEqual(full, weights)
        self.assertEqual(len(lanes), 4)
        self.assertEqual(plan.choose(weights, None, weights, 1)[1], ['1/1'])

    def test_evidence(self):
        head = 'a'*40
        merge = 'b'*40
        run = dict(head_repository=dict(full_name='owner/repo'), head_sha=head, event='pull_request',
                   path='.github/workflows/ci.yml', conclusion='success', run_attempt=1,
                   created_at=datetime.now(timezone.utc).isoformat())
        job = dict(name='Verify extension', conclusion='success',
                   steps=[dict(name=f'Evidence 11 {merge} abc', conclusion='success')])

        def validate(data, gate=job):
            return evidence.validated(data, [gate], 11, 'abc', head, 'owner/repo')

        self.assertEqual(validate(run), merge)
        for patch in [dict(event='workflow_dispatch'), dict(head_repository=dict(full_name='fork/repo')),
                      dict(head_sha=merge), dict(conclusion='cancelled'), dict(run_attempt=2),
                      dict(created_at='2000-01-01T00:00:00Z')]:
            with self.assertRaises(ValueError):
                validate(run | patch)
        for patch in [dict(name='Draft verification'), dict(conclusion='skipped'), dict(steps=[])]:
            with self.assertRaises(ValueError):
                validate(run, job | patch)

    def test_final_gate(self):
        workflow = Path('.github/workflows/ci.yml').read_text()
        self.assertEqual(workflow.count("'Verify extension'"), 1)
        command = workflow.split('      - name: Check required coverage', 1)[1].split('run: |', 1)[1].split('      - name:', 1)[0]
        defaults = dict(PREPARED='success', MODE='full', LANES='["1/2","2/2"]', RESULT='success',
                        PROOF='a'*64, CANDIDATE='true', DRAFT='false')
        for patch, ok in [({}, True), ({'RESULT': 'failure'}, False), ({'RESULT': 'cancelled'}, False),
                          ({'PREPARED': 'skipped'}, False), ({'LANES': '[]', 'RESULT': 'skipped'}, False),
                          ({'LANES': '["1/2"]'}, False), ({'LANES': ''}, False),
                          (dict(LANES='[]', RESULT='skipped', CANDIDATE='false', SKIP=''), False),
                          (dict(LANES='[]', RESULT='skipped', CANDIDATE='false', SKIP='tools'), True),
                          (dict(LANES='[]', RESULT='skipped', CANDIDATE='false', SKIP='reuse-1',
                                GITHUB_EVENT_NAME='pull_request'), False),
                          ({'MODE': 'quick', 'CANDIDATE': 'false', 'RESULT': 'skipped'}, False),
                          ({'MODE': 'docs', 'CANDIDATE': 'false', 'RESULT': 'skipped'}, True)]:
            proc = subprocess.run(['bash', '-eo', 'pipefail', '-c', command], capture_output=True,
                                  env=os.environ | defaults | patch)
            self.assertEqual(proc.returncode == 0, ok, patch)


if __name__ == '__main__':
    unittest.main()
