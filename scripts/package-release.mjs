import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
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
assert(lstatSync('release').isDirectory(), 'Use a local release directory')
const stage = mkdtempSync('release/.stage-')
const previous = join(stage, 'previous')
let preservePrevious = false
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
  const outputs = ['installed-files.json', name + '.zip', name + '.sha256', 'attention']
  for (const file of outputs) {
    const info = lstatSync(join('release', file), { throwIfNoEntry: false })
    if (info)
      assert(file === 'attention' ? info.isDirectory() : info.isFile(), 'Unexpected release path ' + file)
  }
  const index = 'release/installed-files.json'
  if (existsSync(install)) {
    assert(existsSync(index), 'Choose an empty release directory for the first build')
    assert.deepEqual(
      inventory(install),
      JSON.parse(read(index)),
      'Installed files changed outside this build',
    )
  }
  const archive = read(zip)
  writeFileSync(join(stage, 'installed-files.json'), JSON.stringify(built, null, 2) + '\n')
  writeFileSync(join(stage, name + '.zip'), archive)
  writeFileSync(join(stage, name + '.sha256'), checksum(archive) + '  ' + name + '.zip\n')
  // Finish all writes before swapping any output, and roll back renames in reverse order.
  mkdirSync(previous)
  const rollback = []
  function move(from, to) {
    renameSync(from, to)
    rollback.push(() => renameSync(to, from))
  }
  try {
    for (const file of outputs) {
      const destination = join('release', file)
      if (existsSync(destination)) move(destination, join(previous, file))
      move(join(stage, file), destination)
    }
  } catch (error) {
    preservePrevious = true
    for (const undo of rollback.reverse()) undo()
    preservePrevious = false
    throw error
  }
  console.log('Verified', files.length, 'files in', install, 'and', name + '.zip')
} finally {
  if (preservePrevious) console.error('Release backup retained at', previous)
  else rmSync(stage, { recursive: true, force: true })
}
