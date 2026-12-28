"""Compare matched, complete browser runs. Ignore partial or retried samples."""
import os
import re
from collections import defaultdict

from health import api, seconds, stats


def report(run):
    if not run.isdecimal():
        raise SystemExit('Provide RUN=<GitHub benchmark run ID>')
    jobs = api(f'actions/runs/{run}/jobs?per_page=100')['jobs']
    samples = defaultdict(dict)
    for job in jobs:
        match = re.fullmatch(r'browser \(([a-f0-9]{40}), ([1-4])/([1-4])\)', job['name'])
        if not match:
            continue
        sha, index, count = match.groups()
        bucket = samples[sha]
        if job['conclusion'] != 'success' or job['run_attempt'] != 1:
            print(sha[:7], index+'/'+count, job['conclusion'] or job['status'], 'attempt', job['run_attempt'])
            continue
        step, = [s for s in job['steps'] if s['name'] == 'Measure browser suite' and s['conclusion'] == 'success']
        bucket[int(count), int(index)] = (seconds(step['started_at'], step['completed_at']),
                                          seconds(job['started_at'], job['completed_at']))
    results = defaultdict(list)
    print('Revision  Lanes  Test max(s)  Job max(s)  Runner total(s)')
    for sha, bucket in samples.items():
        if len(bucket) != 10:
            print(sha[:7], 'incomplete')
            continue
        for count in range(1, 5):
            test, job = zip(*(bucket[count, i+1] for i in range(count)))
            row = max(test), max(job), sum(job)
            results[count].append(row)
            print(sha[:7], count, *row, sep='\t')
    if not results:
        raise SystemExit('No complete first-attempt revisions')
    print('Lanes  Job median/p95(s)  Runner median/p95(s)')
    for count, rows in results.items():
        _, jobs, costs = zip(*rows)
        print(count, stats(jobs), stats(costs))
    if len(results[1]) != len(samples):
        raise SystemExit('Incomplete benchmark')


if __name__ == '__main__':
    report(os.environ.get('RUN', ''))
