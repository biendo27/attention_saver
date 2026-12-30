"""Prefer extra browser coverage over guessing when build evidence is missing."""
import json
import re
import subprocess
import tempfile
from pathlib import Path

UI = {'daily-goal', 'dashboard', 'welcome', 'toolbar', 'interface', 'panel-ux',
      'tools', 'theme', 'readability', 'focus-arc', 'focus-motion', 'period-photos', 'quotes',
      'navigation', 'protection', 'lifecycle', 'insights', 'insights-controls',
      'insights-history', 'insights-recovery', 'insights-reminders', 'pickers', 'quote-editor',
      'private-profile', 'video-handoff', 'insights-source-names', 'facebook-group-popup',
      'facebook-scroll', 'facebook-video-sources'}
FEEDS = {'site-cards', 'sites', 'feed-placement', 'quotes', 'toolbar', 'interface', 'navigation',
         'protection', 'dashboard', 'daily-goal', 'readability'}
VIDEO = {'video-time', 'video-handoff', 'video-unlock', 'media-source', 'video-preload', 'protection', 'lifecycle', 'navigation',
         'insights-controls', 'insights-recovery', 'facebook-group-popup', 'facebook-scroll', 'facebook-video-sources'}
DEPENDENCIES = {'package.json', 'pnpm-lock.yaml'}
UI_OUTPUT = re.compile(r'(?:(?:newtab|popup)\.html|chunks/(?:newtab|popup|client)-[\w-]+\.js|'
                       r'assets/(?:(?:newtab|popup|client)-[\w-]+\.css|inter-[\w-]+\.woff2))')


def git(*args):
    return subprocess.check_output(['git', *args]).decode().strip()


def changed(base):
    raw = subprocess.check_output(['git', 'diff', '--name-only', '--no-renames', '-z', base, 'HEAD', '--'])
    return {name.decode() for name in raw.split(b'\0') if name}


def family(paths):
    if not paths:
        return None
    if paths == DEPENDENCIES:
        return 'dependency'
    if all(re.fullmatch(r'src/(dashboard/[\w-]+|entrypoints/popup/popup)\.css', p) for p in paths):
        return 'ui'
    if all(re.fullmatch(r'src/feeds/([\w-]+-lines|quote-library)\.ts', p) for p in paths):
        return 'quotes'
    if all(re.fullmatch(r'src/video/[\w-]+\.(ts|css)', p) for p in paths):
        return 'video'
    return None


def package(root):
    version = json.loads((root/'package.json').read_text())['version']
    return root/'release'/('store-'+version)


def inventory(root):
    return json.loads((package(root)/'installed-files.json').read_text())


def ui_assets(root):
    # Only reduce coverage for assets that the two extension pages actually load.
    bundle = package(root)/'attention'
    reachable = {'popup.html', 'newtab.html'}
    for page in list(reachable):
        html = (bundle/page).read_text()
        reachable.update(re.findall(r'(?:src|href)="/([^"]+)"', html))
    for path in list(reachable):
        if path.endswith('.css') and UI_OUTPUT.fullmatch(path):
            reachable.update(re.findall(r'url\(/([^)]+)\)', (bundle/path).read_text()))
    return reachable


def affected(kind, outputs):
    if kind == 'tools' and not outputs:
        return set()
    if kind == 'ui' and all(UI_OUTPUT.fullmatch(p) for p in outputs):
        return UI
    if kind == 'video' and outputs == {'attention.js'}:
        return VIDEO | FEEDS
    if kind == 'quotes' and all(UI_OUTPUT.fullmatch(p) for p in outputs):
        return UI | FEEDS
    return None


def select(base):
    kind = family(changed(base))
    if not kind:
        return None, 'unclassified or mixed changes'
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        with tempfile.TemporaryFile() as archive:
            subprocess.run(['git', 'archive', base, '--', '.', ':!plans'], stdout=archive, check=True)
            archive.seek(0)
            subprocess.run(['tar', '-xf', '-', '-C', folder], stdin=archive, check=True)
        if kind == 'dependency':
            kind = subprocess.check_output(['ruby', 'scripts/ci/dependency.rb', folder], text=True).strip()
            if not kind:
                return None, 'dependency graph or lifecycle changed'
        subprocess.run(['make', 'setup', 'package'], cwd=folder, check=True, timeout=180)
        old, new = inventory(root), inventory(Path('.'))
        outputs = {p for p in old.keys() | new.keys() if old.get(p) != new.get(p)}
        if kind in {'ui', 'quotes'}:
            for source, paths in [(root, old), (Path('.'), new)]:
                if not (outputs & paths.keys()) <= ui_assets(source):
                    return None, 'changed output outside the page dependency graph'
        return affected(kind, outputs), f'{kind}, {len(outputs)} changed archive paths'
