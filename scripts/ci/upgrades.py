"""Read Git objects as data. Never check out, import or run a PR's files."""
import json
import re
import subprocess
import tempfile
from urllib.parse import quote
from pathlib import Path

ACTIONS = {'actions/checkout', 'actions/setup-node', 'actions/upload-artifact',
           'actions/download-artifact', 'actions/create-github-app-token', 'pnpm/action-setup'}
PIN = re.compile(r'( *(?:- )?uses: )([\w.-]+/[\w.-]+)@([a-f0-9]{40}) # v(\d+\.\d+\.\d+)')
FILES = {'package.json', 'pnpm-lock.yaml'}


def git(*args):
    return subprocess.check_output(['git', *args], timeout=45)


def action_changes(before, after):
    old, new = before.splitlines(keepends=True), after.splitlines(keepends=True)
    if len(old) != len(new):
        return None
    updates = set()
    for left, right in zip(old, new):
        if left == right:
            continue
        a, b = (PIN.fullmatch(line.rstrip('\n')) for line in (left, right))
        if not a or not b or a.groups()[:2] != b.groups()[:2] or a[2] not in ACTIONS:
            return None
        start, end = (tuple(map(int, m[4].split('.'))) for m in (a, b))
        if start[0] != end[0] or end <= start or a[3] == b[3]:
            return None
        updates.update((m[2], m[3], m[4]) for m in (a, b))
    return updates


def npm_changes(base, head):
    with tempfile.TemporaryDirectory() as tmp:
        for sha in (base, head):
            root = Path(tmp, sha)
            root.mkdir()
            for name in FILES:
                (root/name).write_bytes(git('show', sha+':'+name))
        raw = subprocess.check_output(['ruby', 'scripts/ci/dependency.rb', tmp+'/'+base,
                                       tmp+'/'+head], timeout=20)
        return json.loads(raw) if raw else []


def eligible(base, head, api):
    paths = set(git('diff', '--no-renames', '--name-only', '-z', base, head).decode().split('\0')[:-1])
    if not paths or len(paths) > 20:
        return False
    for sha in (base, head):
        entries = git('ls-tree', '-z', sha, '--', *sorted(paths)).split(b'\0')[:-1]
        if len(entries) != len(paths) or any(not x.startswith(b'100644 blob ') for x in entries):
            return False
    if paths == FILES:
        changes = npm_changes(base, head)
        for name, version, integrity, _ in changes:
            info = json.loads(subprocess.check_output([
                'curl', '-fsS', '--max-time', '15', f'https://registry.npmjs.org/{quote(name, safe="@")}/{version}']))
            if (info['name'] != name or info['version'] != version or info['dist']['integrity'] != integrity
                    or info.get('deprecated') or info.get('hasInstallScript')
                    or {'preinstall', 'install', 'postinstall', 'prepare'} & info.get('scripts', {}).keys()):
                return False
        return bool(changes)
    pins = set()
    for path in paths:
        if not re.fullmatch(r'\.github/workflows/[\w-]+\.ya?ml', path):
            return False
        updates = action_changes(*(git('show', s+':'+path).decode() for s in (base, head)))
        if not updates:
            return False
        pins.update(updates)
    for source, sha, version in pins:
        release = api(f'repos/{source}/releases/tags/v{version}')
        if (release['draft'] or release['prerelease'] or release['tag_name'] != 'v'+version
                or api(f'repos/{source}/commits/v{version}')['sha'] != sha):
            return False
    return True
