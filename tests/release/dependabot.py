"""Offline policy regressions. No credentials or network needed."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, 'scripts/ci')
import dependabot as bot
import upgrades


class DependencyPolicy(unittest.TestCase):
    def test_identity(self):
        repo = dict(full_name=bot.REPO)
        pr = dict(state='open', draft=False, labels=[], user=dict(id=bot.BOT), auto_merge=None,
                  head=dict(repo=repo, ref='dependabot/npm/pkg'), base=dict(repo=repo, ref='develop'))
        self.assertTrue(bot.candidate(pr))
        for replacement in [dict(draft=True), dict(user=dict(id=1)), dict(state='closed'),
                            dict(head=dict(repo=dict(full_name='other/repo'), ref='dependabot/npm/pkg')),
                            dict(base=dict(repo=repo, ref='main')), dict(labels=[dict(name='hold')]),
                            dict(labels=[dict(name='DO-NOT-MERGE')]), dict(auto_merge={'active': True})]:
            self.assertFalse(bot.candidate(pr | replacement))

    def test_history(self):
        commit = dict(sha='a', author=dict(id=bot.BOT), committer=dict(login='web-flow'),
                      commit=dict(verification=dict(verified=True)), parents=[{}])
        update = commit | dict(sha='b', author=dict(id=bot.APP), parents=[{}, {}])
        self.assertTrue(bot.bot_history([commit], 'a'))
        self.assertTrue(bot.bot_history([commit, update], 'b'))
        self.assertFalse(bot.bot_history([commit], 'b'))
        for change in [dict(author=dict(id=1)), dict(committer=None), dict(author=None),
                       dict(commit=dict(verification=dict(verified=False)))]:
            self.assertFalse(bot.bot_history([commit, update | change], 'b'))

    def test_pins(self):
        pin = '      - uses: actions/checkout@' + 'a'*40 + ' # v7.0.1\n'
        new = pin.replace('a'*40, 'b'*40).replace('7.0.1', '7.1.0')
        self.assertEqual(len(upgrades.action_changes(pin, new)), 2)
        for change in [new.replace('7.1.0', '8.0.0'), new.replace('7.1.0', '7.0.0'),
                       new.replace('actions/', 'other/'), new+'  run: exit 0\n',
                       new.replace('b'*40, 'main'), new.replace('7.1.0', '7.1.0-rc1')]:
            self.assertFalse(upgrades.action_changes(pin, change))

    def test_graph(self):
        # Exercise the real project lock format without depending on a specific release.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            manifest = json.loads(Path('package.json').read_text())
            version = manifest['dependencies']['lucide-react']
            major, minor, patch = map(int, version.split('.'))
            lock = Path('pnpm-lock.yaml').read_text()

            def compare(fresh, extra=''):
                manifest['dependencies']['lucide-react'] = fresh
                (root/'package.json').write_text(json.dumps(manifest))
                importer = f'lucide-react:\n        specifier: {version}\n        version: {version}'
                updated = lock.replace(importer, importer.replace(version, fresh), 1)
                updated = updated.replace(f'  lucide-react@{version}', f'  lucide-react@{fresh}')
                (root/'pnpm-lock.yaml').write_text(updated+extra)
                return subprocess.check_output(['ruby', 'scripts/ci/dependency.rb', '.', folder])

            fresh = f'{major}.{minor}.{patch+1}'
            self.assertEqual(json.loads(compare(fresh))[0][0], 'lucide-react')
            self.assertFalse(compare(f'{major+1}.0.0'))
            self.assertFalse(compare(fresh, '\nunexpected: true\n'))
            manifest['scripts']['prepare'] = 'exit 1'
            self.assertFalse(compare(fresh))


if __name__ == '__main__':
    unittest.main()
