"""Validate GitHub-owned run metadata, never execute or download PR artifacts."""
import json
import os
import re
import subprocess
from datetime import datetime, timezone, timedelta

from browser import require
from impact import git, changed

REPO = os.getenv('GITHUB_REPOSITORY', '')


TOKEN = os.environ.pop('GH_TOKEN', '')


def download(endpoint):
    env = dict(os.environ, GH_TOKEN=TOKEN) if TOKEN else os.environ
    return subprocess.check_output(['gh', 'api', f'repos/{REPO}/{endpoint}'], timeout=15, env=env)


def api(endpoint):
    return json.loads(download(endpoint))


def validated(run, jobs, pr, proof, head, repo):
    require(run['event'] == 'pull_request' and run['path'] == '.github/workflows/ci.yml', 'wrong trigger')
    require(run['head_repository']['full_name'] == repo and run['head_sha'] == head, 'wrong head')
    require(run['conclusion'] == 'success' and run['run_attempt'] == 1, 'not first-pass green')
    require(datetime.fromisoformat(run['created_at'].replace('Z', '+00:00')) >
            datetime.now(timezone.utc)-timedelta(hours=24), 'expired')
    gate, = [j for j in jobs if j['name'] == 'Verify extension']
    require(gate['conclusion'] == 'success', 'gate not green')
    names = [s['name'] for s in gate['steps'] if s['conclusion'] == 'success']
    matches = [re.fullmatch(f'Evidence {pr} ([a-f0-9]{{40}}) {proof}', n) for n in names]
    match, = [m for m in matches if m]
    return match[1]


def prior_run(base, proof):
    current = git('rev-parse', 'HEAD')
    first, head = git('show', '-s', '--format=%P', 'HEAD').split()
    require(first == base and len(head) == 40, 'not a simple develop merge')
    paths = changed(base)
    require(paths and all(p.startswith('src/') or p in {'package.json', 'pnpm-lock.yaml'}
                          for p in paths), 'non-product diff')
    require(git('merge-base', base, head) == base, 'base advanced')
    prs = api(f'commits/{current}/pulls')
    pr, = [p for p in prs if p['merge_commit_sha'] == current and p['merged_at']
           and p['base']['ref'] == 'develop' and p['head']['sha'] == head
           and p['head']['repo']['full_name'] == REPO]
    runs = api(f'actions/workflows/ci.yml/runs?event=pull_request&head_sha={head}&per_page=1')
    run = runs['workflow_runs'][0]
    jobs = api(f"actions/runs/{run['id']}/jobs?per_page=100")['jobs']
    tested = validated(run, jobs, pr['number'], proof, head, REPO)
    merge = api('git/commits/'+tested)
    require([p['sha'] for p in merge['parents']] == [base, head], 'parent mismatch')
    require(merge['tree']['sha'] == git('rev-parse', 'HEAD^{tree}'), 'tree mismatch')
    return run['id']
