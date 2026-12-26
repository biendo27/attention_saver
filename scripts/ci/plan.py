"""Generate a closed browser plan, including exact expected Playwright IDs."""
import hashlib
import json
import os
import subprocess
from pathlib import Path

import browser
import evidence
import impact
import health

ENV = os.environ


def choose(files, selected, weights, limit):
    if selected is None or not set(files) <= browser.WEIGHTS.keys() or not selected <= files.keys():
        selected = set(files)
    cost = sum(weights[name] for name in selected)
    count = min(limit, len(selected), 1 + sum(cost > n for n in [90, 240, 500]))
    return sorted(selected), [f'{i+1}/{count}' for i in range(count)]


def digest(inventory, files):
    proof = [impact.git('rev-parse', 'HEAD^{tree}'), inventory, files,
             impact.inventory(Path('.')), ENV.get('ImageOS'), ENV.get('ImageVersion'),
             subprocess.check_output(['node', '-v'], text=True).strip(),
             subprocess.check_output(['pnpm', '-v'], text=True).strip(),
             subprocess.check_output(['pnpm', 'exec', 'playwright', '--version'], text=True).strip()]
    return hashlib.sha256(json.dumps(proof, sort_keys=True).encode()).hexdigest()


def main():
    if 'GITHUB_ACTIONS' not in ENV:
        ENV.update(GITHUB_EVENT_NAME='pull_request', CANDIDATE='false', SELECTIVE='true',
                   BASE_SHA=impact.git('rev-parse', '--verify', ENV.get('BASE', 'origin/develop')+'^{commit}'),
                   GITHUB_STEP_SUMMARY='/dev/stdout', GITHUB_OUTPUT='/dev/null')
    inventory = browser.discover()
    weights = {n: browser.WEIGHTS.get(n, 30) for n in inventory}
    selected, reason = None, 'full verification'
    develop = ENV['GITHUB_EVENT_NAME'] == 'push' and ENV['GITHUB_REF'] == 'refs/heads/develop'
    adaptive = ENV.get('CANDIDATE') == 'false' and ENV.get('SERIAL') != 'true'
    if evidence.TOKEN and 'GITHUB_ACTIONS' in ENV:
        try:
            audit = health.previous()
            if not audit:
                print('::notice::No previous scheduled audit found for develop.')
            elif audit['conclusion'] != 'success':
                print('::warning::Last scheduled audit was not green. Disabling reduction.')
                adaptive = False
            if ENV.get('CI_TIMINGS') == 'true':
                for key, seconds in health.timings().items():
                    if key in weights:
                        weights[key] = round((weights[key] + seconds)/2)
        except Exception as error:
            print('No trustworthy history:', type(error).__name__)
            adaptive = False
    base = ENV['BEFORE'] if develop else ENV.get('BASE_SHA')
    if adaptive and base and ENV.get('SELECTIVE') == 'true':
        try:
            selected, reason = impact.select(base)
        except (OSError, ValueError, subprocess.SubprocessError, KeyError, TypeError) as error:
            reason = 'full fallback: '+type(error).__name__
    if not set(inventory) <= browser.WEIGHTS.keys():
        reason = 'new spec file, full inventory'
    limit = int(ENV.get('MAX_SHARDS') or '4')
    browser.require(1 <= limit <= 4, 'Invalid shard cap')
    files, lanes = choose(inventory, selected, weights, 1 if ENV.get('SERIAL') == 'true' else limit)
    skip = "tools" if selected == set() and not lanes else ""
    proof = digest(inventory, files)
    if adaptive and develop and ENV.get('REUSE') == 'true' and ENV.get('ImageVersion') and files:
        try:
            run = evidence.prior_run(base, proof)
            reason = f'Equivalent verified PR run {run}'
            skip = f"reuse-{run}"
            lanes = []
        except (ValueError, OSError, KeyError, TypeError, IndexError, subprocess.SubprocessError) as error:
            print('No equivalent previous run:', type(error).__name__)
    plan = dict(inventory=inventory, weights=weights, files=files)
    count = sum(len(inventory[n]['ids']) for n in files)
    plan.update(reason=reason, lanes=lanes, proof=proof)
    Path('browser-plan.json').write_text(json.dumps(plan))
    message = f'{reason}. Selected {count} of {sum(len(f["ids"]) for f in inventory.values())} tests, {len(lanes)} runners.'
    with open(ENV['GITHUB_STEP_SUMMARY'], 'a') as summary:
        print(message, file=summary)
        archive, = impact.package(Path('.')).glob('*.zip')
        print(f'ZIP size: {archive.stat().st_size:,} bytes.', file=summary)
        if lanes:
            for i, group in enumerate(browser.split(files, len(lanes), weights)):
                print(f'- Runner {i+1} (~{sum(weights[n] for n in group)}s): '+', '.join(group), file=summary)
    with open(ENV['GITHUB_OUTPUT'], 'a') as output:
        print('lanes='+json.dumps(lanes), 'proof='+proof, 'skip='+skip, 'count='+str(count), sep='\n', file=output)


if __name__ == '__main__':
    main()
