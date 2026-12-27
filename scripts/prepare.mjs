import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
if (!existsSync('release-request.json')) {
  appendFileSync(process.env.GITHUB_OUTPUT, 'build=false\n')
  console.log('No version has been requested.')
  process.exit(0)
}
const request = JSON.parse(readFileSync('release-request.json', 'utf8'))
const platforms = request.platforms ?? 'all'
if (!['all', 'windows'].includes(platforms)) throw new Error('Invalid release platforms')
const matrix = {
  include: [
    {
      runner: 'windows-latest',
      platform: 'win',
      arch: 'x64',
      app: 'release/win-unpacked/RideHUD.exe',
    },
    ...(platforms === 'all'
      ? [
          {
            runner: 'macos-26',
            platform: 'mac',
            arch: 'arm64',
            app: 'release/mac-arm64/RideHUD.app',
          },
          {
            runner: 'macos-15-intel',
            platform: 'mac',
            arch: 'x64',
            app: 'release/mac/RideHUD.app',
          },
        ]
      : []),
  ],
}
if (
  !/^v\d+\.\d+\.\d+$/.test(request.tag) ||
  request.tag !== 'v' + request.version ||
  !/^[0-9a-f]{40}$/.test(request.commit)
)
  throw new Error('Invalid release request')
const result = spawnSync('gh', ['release', 'view', request.tag, '--json', 'isDraft'], {
  encoding: 'utf8',
})
const published = result.status === 0 && !JSON.parse(result.stdout).isDraft
for (const [key, value] of Object.entries({
  ...request,
  platforms,
  matrix: JSON.stringify(matrix),
  build: String(!published),
}))
  appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`)
console.log(
  published
    ? 'Version is already published; keeping its files immutable.'
    : `Building ${request.tag}`,
)
