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
const reuseRun = process.env.REUSE_RUN_ID || ''
if (reuseRun) {
  if (!/^\d+$/.test(reuseRun) || platforms !== 'all') throw new Error('Invalid recovery run')
  const api = (path) => {
    const result = spawnSync('gh', ['api', path], { encoding: 'utf8' })
    if (result.status !== 0) throw new Error('Unable to validate recovery run')
    return JSON.parse(result.stdout)
  }
  const repository = 'repos/claudiuri/ridehud-downloads'
  const previous = api(`${repository}/actions/runs/${reuseRun}`)
  if (previous.path !== '.github/workflows/release.yml')
    throw new Error('Unexpected recovery workflow')
  const file = api(`${repository}/contents/release-request.json?ref=${previous.head_sha}`)
  const original = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'))
  if (
    ['tag', 'version', 'commit'].some((key) => original[key] !== request[key]) ||
    original.platforms !== 'all'
  )
    throw new Error('Recovery must use the exact same source release')
  const { jobs } = api(`${repository}/actions/runs/${reuseRun}/jobs?per_page=100`)
  for (const name of ['win x64', 'mac x64'])
    if (
      !jobs.some(
        (job) => job.name === name && job.conclusion === 'success' && job.status === 'completed',
      )
    )
      throw new Error('Windows and Intel must finish successfully before recovery')
  const arm = jobs.find((job) => job.name === 'mac arm64')
  if (
    !arm ||
    !['queued', 'cancelled', 'completed'].includes(arm.status) ||
    arm.conclusion === 'success'
  )
    throw new Error('Do not replace an active or successful Apple Silicon build')
  matrix.include = [
    { runner: 'macos-15', platform: 'mac', arch: 'arm64', app: 'release/mac-arm64/RideHUD.app' },
  ]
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
  reuse_run: reuseRun,
  matrix: JSON.stringify(matrix),
  build: String(!published),
}))
  appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`)
console.log(
  published
    ? 'Version is already published; keeping its files immutable.'
    : `Building ${request.tag}`,
)
