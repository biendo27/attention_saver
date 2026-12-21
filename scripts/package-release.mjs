import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

const read = (path) => readFileSync(path)
const pkg = JSON.parse(read('package.json'))
const name = 'attention-' + pkg.version
const zip = '.output/' + name + '-chrome.zip'
const install = 'release/attention'
const checksum = (bytes) => createHash('sha256').update(bytes).digest('hex')
const inventory = (folder) =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((file) => !file.isDirectory())
      .map((file) => {
        assert(file.isFile(), 'Only regular files belong in the extension')
        const path = join(file.parentPath, file.name)
        return [path.slice(folder.length + 1), checksum(read(path))]
      }),
  )

const files = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n')
assert(
  files.every(
    (file) => /^[a-zA-Z0-9_.\/-]+$/.test(file) && !file.startsWith('/') && !file.split('/').includes('..'),
  ),
)
assert.equal(files.length, new Set(files).size)
mkdirSync('release', { recursive: true })
const stage = mkdtempSync('release/.stage-')
try {
  const next = join(stage, 'attention')
  execFileSync('unzip', ['-q', zip, '-d', next])
  const built = inventory(next)
  assert.deepEqual(built, inventory('.output/chrome-mv3'), 'Archive differs from production build')
  const manifest = JSON.parse(read(join(next, 'manifest.json')))
  assert.equal(manifest.manifest_version, 3)
  assert.equal(manifest.version, pkg.version)
  assert.equal(manifest.chrome_url_overrides.newtab, 'newtab.html')
  assert.deepEqual(manifest.permissions.sort(), ['alarms', 'scripting', 'search', 'storage'])
  assert(!manifest.host_permissions && !manifest.content_scripts && !manifest.externally_connectable)
  assert(manifest.optional_host_permissions.every((origin) => /^https:\/\/[a-z0-9.-]+\/\*$/.test(origin)))
  for (const file of [
    'attention.js',
    'background.js',
    'newtab.html',
    'popup.html',
    'third-party-notices.txt',
    'photo-credits.txt',
  ])
    assert(file in built, file)
  assert.equal(files.filter((file) => file.endsWith('.webp')).length, 8)
  for (const file of files.filter((file) => /\.(js|css|html|json)$/.test(file))) {
    assert.doesNotMatch(
      read(join(next, file)).toString(),
      /localhost:\d+|127\.0\.0\.1:\d+|@vite\/client|chrome-extension:\/\/[a-p]{32}|\/home\/[^/]+\/|sourceMappingURL=/,
      file,
    )
  }
  const index = 'release/installed-files.json'
  if (existsSync(install)) {
    assert(existsSync(index), 'Choose an empty release directory for the first build')
    // Never delete local edits. Chrome may add its own _metadata on installation.
    const current = inventory(install)
    for (const path of Object.keys(current)) if (path.startsWith('_metadata/')) delete current[path]
    assert.deepEqual(current, JSON.parse(read(index)), 'Installed files changed outside this build')
    renameSync(install, join(stage, 'previous'))
  }
  try {
    renameSync(next, install)
  } catch (error) {
    if (existsSync(join(stage, 'previous'))) renameSync(join(stage, 'previous'), install)
    throw error
  }
  const archive = read(zip)
  writeFileSync(index, JSON.stringify(built, null, 2) + '\n')
  writeFileSync('release/' + name + '.zip', archive)
  writeFileSync('release/' + name + '.sha256', checksum(archive) + '  ' + name + '.zip\n')
  console.log('Verified', files.length, 'files in', install, 'and', name + '.zip')
} finally {
  rmSync(stage, { recursive: true, force: true })
}
