"""Read-only GitHub Actions metrics. Only trusted numeric timings affect balancing."""
import io
import json
import math
import os
import statistics
import subprocess
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path

import evidence

evidence.REPO = os.getenv('GH_REPO') or evidence.REPO or 'biendo27/attention_saver'
api = evidence.api
RUNS = 'actions/workflows/ci.yml/runs?'


def seconds(start, end):
    return round((datetime.fromisoformat(end.replace('Z', '+00:00')) -
                  datetime.fromisoformat(start.replace('Z', '+00:00'))).total_seconds())


def stats(values):
    values = sorted(values)
    return round(statistics.median(values)), values[math.ceil(.95*len(values))-1]


def report():
    records = api(RUNS+'per_page=50')['workflow_runs']
    groups = defaultdict(list)
    for run in records:
        if run['conclusion'] in ('success', 'failure'):
            key = run['event'], run['head_branch'] if run['event'] == 'push' else 'all'
            groups[key].append(run)
    print('| Event | Runs | Failed | Reruns | Median sec | P95 sec |')
    print('|---|---:|---:|---:|---:|---:|')
    for key, runs in groups.items():
        median, p95 = stats([seconds(r['created_at'], r['updated_at']) for r in runs])
        failures = sum(r['conclusion'] == 'failure' for r in runs)
        retries = sum(r['run_attempt'] > 1 for r in runs)
        print(f'| {" ".join(key)} | {len(runs)} | {failures} | {retries} | {median} | {p95} |')
        if len(runs) >= 10 and p95 > 1200:
            print('::warning::CI p95 exceeds 20 minutes')
    print('\n| Run | Queue sec | Runner sec | Browser sec (max) |')
    print('|---|---:|---:|---:|')
    for run in [r for r in records if r['conclusion'] == 'success'][:10]:
        jobs = api(f"actions/runs/{run['id']}/jobs?per_page=100")['jobs']
        jobs = [j for j in jobs if j['conclusion'] == 'success']
        if not jobs:
            continue
        queue = seconds(run['created_at'], min(j['started_at'] for j in jobs))
        cost = sum(seconds(j['started_at'], j['completed_at']) for j in jobs)
        browser = [seconds(s['started_at'], s['completed_at']) for j in jobs for s in j['steps']
                   if s['name'] in ('Measure browser suite', 'Run make e2e') and s['conclusion'] == 'success']
        print(f"| [{run['id']}]({run['html_url']}) | {queue} | {cost} | {max(browser, default=0)} |")


def previous():
    runs = api(RUNS+'event=schedule&branch=develop&per_page=5')['workflow_runs']
    return next((r for r in runs if r['status'] == 'completed' and
                 str(r['id']) != os.getenv('GITHUB_RUN_ID')), None)


def timings():
    runs = api(RUNS+'event=push&branch=develop&status=success&per_page=5')['workflow_runs']
    samples = defaultdict(list)
    for run in runs:
        if run['head_repository']['full_name'] != evidence.REPO:
            continue
        artifacts = api(f"actions/runs/{run['id']}/artifacts")['artifacts']
        if not any(a['name'].startswith('timing-') for a in artifacts):
            continue
        for item in artifacts:
            if not item['name'].startswith('timing-') or item['expired'] or item['size_in_bytes'] > 32768:
                continue
            raw = subprocess.check_output(['gh', 'api', f"repos/{evidence.REPO}/actions/artifacts/{item['id']}/zip"], timeout=10)
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                entry = z.getinfo('browser-times.json')
                if entry.file_size > 32768:
                    continue
                for name, duration in json.loads(z.read(entry))['files'].items():
                    if type(duration) is int and 1 <= duration <= 600:
                        samples[name].append(duration)
        break
    return {name: round(statistics.median(times)) for name, times in samples.items()}


if __name__ == '__main__':
    report()
