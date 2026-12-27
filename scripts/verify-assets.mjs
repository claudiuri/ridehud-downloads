import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
const platforms = process.env.RELEASE_PLATFORMS ?? 'all'
if (!['all', 'windows'].includes(platforms)) throw new Error('Invalid release platforms')
const expected = [
  'RideHUD-Setup-x64.exe',
  ...(platforms === 'all'
    ? [
        'RideHUD-mac-arm64.dmg',
        'RideHUD-mac-arm64.zip',
        'RideHUD-mac-x64.dmg',
        'RideHUD-mac-x64.zip',
      ]
    : []),
  'RideHUD-Setup-x64.exe.blockmap',
  'latest.yml',
]
const files = readdirSync('installers').sort()
if (JSON.stringify(files) !== JSON.stringify([...expected].sort()))
  throw new Error('Release must contain all installers and Windows update metadata')
// Bind the generated Windows feed to this exact installer and version before publication.
const update = readFileSync('installers/latest.yml', 'utf8')
const windows = readFileSync('installers/RideHUD-Setup-x64.exe')
const sha512 = createHash('sha512').update(windows).digest('base64')
const fields = (name) =>
  [...update.matchAll(new RegExp(`^\\s*(?:-\\s*)?${name}:\\s*(\\S+)\\s*$`, 'gm'))].map(
    (match) => match[1],
  )
if (
  update.length > 65536 ||
  JSON.stringify(fields('version')) !== JSON.stringify([process.env.RELEASE_VERSION]) ||
  JSON.stringify(fields('url')) !== JSON.stringify(['RideHUD-Setup-x64.exe']) ||
  JSON.stringify(fields('path')) !== JSON.stringify(['RideHUD-Setup-x64.exe']) ||
  fields('sha512').length !== 2 ||
  !fields('sha512').every((hash) => hash === sha512) ||
  JSON.stringify(fields('size')) !== JSON.stringify([String(windows.length)])
)
  throw new Error('Windows update feed does not match the release installer')
const checksums = []
const assets = []
for (const name of files) {
  const data = readFileSync('installers/' + name)
  const metadata = name === 'latest.yml' || name.endsWith('.blockmap')
  if (data.length < (metadata ? 1 : 1000000))
    throw new Error('Invalid or incomplete installer: ' + name)
  const hash = createHash('sha256').update(data).digest('hex')
  checksums.push(`${hash}  ${name}`)
  assets.push({
    name,
    sha256: hash,
    bytes: statSync('installers/' + name).size,
  })
}
writeFileSync('installers/SHA256SUMS.txt', checksums.join('\n') + '\n')
writeFileSync(
  'installers/release.json',
  JSON.stringify(
    {
      version: process.env.RELEASE_VERSION,
      platforms,
      sourceCommit: process.env.SOURCE_COMMIT,
      notes: readFileSync('RELEASE-NOTES.md', 'utf8').slice(0, 12000),
      assets,
    },
    null,
    2,
  ) + '\n',
)
