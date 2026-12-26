"""Plan one Dependabot operation at a time. The local entry point is read-only."""
import json
import os
import re
import subprocess
import sys
import time

import upgrades

REPO = 'biendo27/attention_saver'
ROOT = 'repos/'+REPO
BOT = 49699333
APP = 373793959
SHA = re.compile('[a-f0-9]{40}')


def api(path, *args):
    return json.loads(subprocess.check_output(['gh', 'api', path, *args], timeout=25))


def candidate(pr):
    return (pr['state'] == 'open' and not pr['draft'] and pr['user']['id'] == BOT
            and pr['base']['ref'] == 'develop' and pr['base']['repo']['full_name'] == REPO
            and pr['head']['repo'] and pr['head']['repo']['full_name'] == REPO
            and pr['head']['ref'].startswith('dependabot/') and not pr['auto_merge']
            and not any(x['name'].lower() in ('hold', 'do-not-merge') for x in pr['labels']))


def bot_history(commits, head):
    if not commits or len(commits) >= 100 or commits[-1]['sha'] != head:
        return False
    seen = False
    for c in commits:
        author = (c['author'] or {}).get('id')
        if not c['commit']['verification']['verified'] or (c['committer'] or {}).get('login') != 'web-flow':
            return False
        if author == BOT and len(c['parents']) == 1:
            seen = True
        elif author != APP or len(c['parents']) != 2 or not seen:
            return False
    return seen


def reviewed(number):
    query = '''query($n:Int!){repository(owner:"biendo27",name:"attention_saver"){
      pullRequest(number:$n){reviewDecision reviewThreads(first:100){
        pageInfo{hasNextPage} nodes{isResolved}}}}}'''
    pr = api('graphql', '-f', 'query='+query, '-F', f'n={number}')['data']['repository']['pullRequest']
    threads = pr['reviewThreads']
    return (pr['reviewDecision'] in (None, 'APPROVED') and not threads['pageInfo']['hasNextPage']
            and all(t['isResolved'] for t in threads['nodes']))


def trusted_ci(check, head):
    match = re.fullmatch(r'https://github.com/'+REPO+r'/actions/runs/(\d+)/job/\d+', check['details_url'])
    if not match:
        return False
    run = api(ROOT+'/actions/runs/'+match[1])
    return (run['head_sha'] == head and run['head_repository']['full_name'] == REPO
            and run['event'] == 'pull_request' and run['path'] == '.github/workflows/ci.yml'
            and run['conclusion'] == 'success')


def checks(head):
    runs = api(f'{ROOT}/commits/{head}/check-runs?per_page=100')
    if runs['total_count'] != len(runs['check_runs']):
        return False
    required = {'Verify extension', 'Conventional PR title'}
    for check in runs['check_runs']:
        if check['conclusion'] not in ('success', 'skipped', 'neutral'):
            return False
        if check['name'] in required and check['app']['id'] == 15368 and check['conclusion'] == 'success':
            if check['name'] == 'Verify extension' and not trusted_ci(check, head):
                return False
            required.remove(check['name'])
    statuses = api(f'{ROOT}/commits/{head}/statuses?per_page=100')
    flow = next((s for s in statuses if s['context'] == 'Gitflow / develop'), None)
    return (not required and flow and flow['state'] == 'success'
            and flow['creator']['login'] == 'github-actions[bot]')


def inspect(number, base):
    url = f'{ROOT}/pulls/{number}'
    for delay in (0, 2, 4):
        time.sleep(delay)
        pr = api(url)
        if pr['mergeable_state'] != 'unknown':
            break
    if not candidate(pr) or pr['mergeable_state'] not in ('clean', 'behind'):
        return 'not ready or held'
    head = pr['head']['sha']
    commits = api(url+'/commits?per_page=100')
    if (not SHA.fullmatch(head) or len(commits) != pr['commits'] or not bot_history(commits, head)):
        return 'requires human review of commit history'
    if not reviewed(number) or not checks(head):
        return 'waiting for checks or review'
    if subprocess.run(['git', 'cat-file', '-e', head+'^{commit}'], stderr=subprocess.DEVNULL).returncode:
        upgrades.git('fetch', '--no-tags', 'https://github.com/'+REPO+'.git', f'refs/pull/{number}/head')
    fork = upgrades.git('merge-base', base, head).decode().strip()
    # A workflow file must already exist verbatim on one of the two branches.
    # Never ask the App to create a new combined workflow during a base update.
    if fork != base:
        def workflows(ref):
            return set(upgrades.git('ls-tree', '-r', '-z', ref, '--', '.github/workflows').split(b'\0'))
        merged = upgrades.git('merge-tree', '--write-tree', base, head).decode().strip()
        if workflows(merged) - workflows(base) - workflows(head):
            return 'workflow edits need manual reconciliation'
    if fork == base and pr['mergeable_state'] != 'clean':
        return 'waiting for GitHub to recompute mergeability'
    if not upgrades.eligible(fork, head, api):
        return 'requires manual dependency review'
    return dict(operation='merge' if fork == base else 'update', number=number, head=head, base=base)


def main():
    base = api(ROOT+'/commits/develop')['sha']
    if not SHA.fullmatch(base) or upgrades.git('rev-parse', 'HEAD').decode().strip() != base:
        sys.exit('Use the current develop checkout')
    pulls = api(ROOT+'/pulls?state=open&base=develop&per_page=100')
    pulls = sorted(filter(candidate, pulls), key=lambda p: p['number'])
    if pulls and os.getenv('GITHUB_EVENT_NAME') == 'schedule':
        # Rotate the first slot even if the App cannot apply one particular PR.
        offset = int(time.time() // (6 * 3600)) % len(pulls)
        pulls = pulls[offset:] + pulls[:offset]
    if os.getenv('PR_NUMBER'):
        pulls = [p for p in pulls if str(p['number']) == os.environ['PR_NUMBER']]
    failed = False
    for pr in pulls:
        if os.getenv('TRIGGER_SHA') and pr['head']['sha'] != os.environ['TRIGGER_SHA']:
            continue
        number = int(pr['number'])
        try:
            result = inspect(number, base)
        except (KeyError, ValueError, TypeError, OSError, subprocess.SubprocessError) as error:
            print(f'#{number}: inspection failed ({type(error).__name__})')
            failed = True
            continue
        print(f'#{number}:', result)
        if isinstance(result, dict) and os.getenv('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
                for key, value in result.items():
                    print(f'{key}={value}', file=out)
            return
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
