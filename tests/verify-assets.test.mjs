import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join, dirname, basename } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const script = resolve('scripts/verify-assets.mjs')
function fixture(change, platforms = 'all') {
  const directory = mkdtempSync(join(tmpdir(), 'ridehud-release-test-'))
  try {
    mkdirSync(join(directory, 'installers'))
    writeFileSync(join(directory, 'RELEASE-NOTES.md'), 'RideHUD updates')
    const installer = Buffer.alloc(1000000, 1)
    for (const name of [
      'RideHUD-Setup-x64.exe',
      ...(platforms === 'windows'
        ? []
        : [
            'RideHUD-mac-arm64.dmg',
            'RideHUD-mac-arm64.zip',
            'RideHUD-mac-x64.dmg',
            'RideHUD-mac-x64.zip',
          ]),
    ])
      writeFileSync(join(directory, 'installers', name), installer)
    const hash = createHash('sha512').update(installer).digest('base64')
    let metadata = `version: 0.18.0\nfiles:\n  - url: RideHUD-Setup-x64.exe\n    sha512: ${hash}\n    size: ${installer.length}\npath: RideHUD-Setup-x64.exe\nsha512: ${hash}\nreleaseDate: '2026-12-15T00:00:00.000Z'\n`
    if (change) metadata = change(metadata)
    writeFileSync(join(directory, 'installers/latest.yml'), metadata)
    writeFileSync(join(directory, 'installers/RideHUD-Setup-x64.exe.blockmap'), 'blockmap')
    execFileSync(process.execPath, [script], {
      cwd: directory,
      env: {
        ...process.env,
        RELEASE_VERSION: '0.18.0',
        RELEASE_PLATFORMS: platforms,
        SOURCE_COMMIT: 'a'.repeat(40),
      },
      stdio: 'pipe',
    })
    return JSON.parse(readFileSync(join(directory, 'installers/release.json'), 'utf8'))
  } finally {
    assert.equal(dirname(directory), tmpdir())
    assert.ok(basename(directory).startsWith('ridehud-release-test-'))
    rmSync(directory, { recursive: true, force: true })
  }
}
test('publishes a complete release with feed and checksums', () => {
  const result = fixture()
  assert.equal(result.version, '0.18.0')
  assert.equal(result.assets.length, 7)
  assert.equal(result.notes, 'RideHUD updates')
})

test('publishes Windows only with its update metadata', () => {
  const result = fixture(undefined, 'windows')
  assert.equal(result.platforms, 'windows')
  assert.equal(result.assets.length, 3)
  assert.ok(result.assets.every((asset) => !/mac/.test(asset.name)))
})

test('rejects unsupported platforms', () => {
  assert.throws(() => fixture(undefined, 'linux'))
})
test('rejects a mismatched version or installer URL', () => {
  assert.throws(() => fixture((text) => text.replace('version: 0.18.0', 'version: 0.17.0')))
  assert.throws(() =>
    fixture((text) =>
      text.replace('url: RideHUD-Setup-x64.exe', 'url: https://example.com/other.exe'),
    ),
  )
})
test('rejects incorrect installer hashes or sizes', () => {
  assert.throws(() => fixture((text) => text.replace(/sha512: \S+/g, 'sha512: incorrect')))
  assert.throws(() => fixture((text) => text.replace('size: 1000000', 'size: 1000001')))
})
