"""Inventory, duration balancing and result validation for isolated Xvfb runners."""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

# Median seconds from five successful jobs. Unknown files force full coverage.
WEIGHTS = {
    'video-unlock': 184, 'video-handoff': 55,  # Inline countdown and scoped player transitions.
    'media-source': 186, 'video-time': 186, 'lifecycle': 82, 'readability': 42,
    'site-cards': 40, 'sites': 30, 'quotes': 26, 'feed-placement': 22,
    'protection': 18, 'dashboard': 12, 'theme': 12, 'tools': 12, 'daily-goal': 10,
    'toolbar': 10, 'interface': 7, 'panel-ux': 7, 'focus-arc': 7, 'focus-motion': 6,
    'welcome': 4, 'period-photos': 3, 'navigation': 3, 'video-preload': 2,
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def inventory(report, completed=False):
    require(not report['errors'], report['errors'])
    files, seen = {}, set()

    def visit(suite):
        for spec in suite['specs']:
            name = spec['file'].removesuffix('.spec.ts')
            require(re.fullmatch('[a-z0-9/-]+', name), name)
            require(spec['id'] not in seen, 'Duplicate test ID')
            seen.add(spec['id'])
            test, = spec['tests']
            require(test['expectedStatus'] == 'passed', spec['title'])
            item = files.setdefault(name, {'ids': [], 'ms': 0})
            item['ids'].append(spec['id'])
            if completed:
                result, = test['results']
                require(result['status'] == 'passed', spec['title'])
                item['ms'] += result['duration']
        for child in suite.get('suites', []):
            visit(child)

    for suite in report['suites']:
        visit(suite)
    require(seen, 'Empty test inventory')
    return files


def split(files, count, weights=WEIGHTS):
    require(1 <= count <= min(4, len(files)), 'Invalid shard count')
    require(len(set(files)) == len(files), 'Duplicate file')
    lanes = [[] for _ in range(count)]
    for name in sorted(files, key=lambda n: (-weights.get(n, 30), n)):
        lane = min(lanes, key=lambda items: sum(weights.get(x, 30) for x in items))
        lane.append(name)
    return lanes


def discover():
    data = subprocess.check_output(['pnpm', 'exec', 'playwright', 'test', '--list', '--reporter=json'])
    return inventory(json.loads(data))


def verify(expected, actual):
    require(expected.keys() == actual.keys(), 'Unexpected test files')
    for name in expected:
        require(sorted(expected[name]['ids']) == sorted(actual[name]['ids']), name)


def run(shard, plan=None):
    index, count = map(int, shard.split('/'))
    require(1 <= index <= count, shard)
    if plan is None:
        data = discover()
        plan = dict(inventory=data, files=list(data))
    lanes = split(plan['files'], count, plan.get('weights', WEIGHTS))
    expected = {k: plan['inventory'][k] for k in lanes[index-1]}
    start = time.monotonic()
    patterns = ['/' + re.escape(name) + r'\.spec\.ts$' for name in expected]
    subprocess.run(['env', 'PLAYWRIGHT_JSON_OUTPUT_FILE=browser-report.json',
                    'bash', 'scripts/test-browser.sh', '--reporter=list,json', *patterns], check=True)
    actual = inventory(json.loads(Path('browser-report.json').read_text()), True)
    verify(expected, actual)
    result = dict(shard=shard, seconds=round(time.monotonic()-start),
                  tests=sum(len(f['ids']) for f in actual.values()),
                  files={k: max(1, round(v['ms']/1000)) for k, v in actual.items()})
    Path('browser-times.json').write_text(json.dumps(result))
    print(json.dumps(result))


if __name__ == '__main__':
    run(sys.argv[1], json.loads(Path(sys.argv[2]).read_text()) if len(sys.argv) > 2 else None)
