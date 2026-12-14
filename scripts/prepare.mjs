import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
if (!existsSync("release-request.json")) {
  appendFileSync(process.env.GITHUB_OUTPUT, "build=false\n");
  console.log("No version has been requested.");
  process.exit(0);
}
const request = JSON.parse(readFileSync("release-request.json", "utf8"));
if (
  !/^v\d+\.\d+\.\d+$/.test(request.tag) ||
  request.tag !== "v" + request.version ||
  !/^[0-9a-f]{40}$/.test(request.commit)
)
  throw new Error("Invalid release request");
const result = spawnSync(
  "gh",
  ["release", "view", request.tag, "--json", "isDraft"],
  { encoding: "utf8" },
);
const published = result.status === 0 && !JSON.parse(result.stdout).isDraft;
for (const [key, value] of Object.entries({
  ...request,
  build: String(!published),
}))
  appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
console.log(
  published
    ? "Version is already published; keeping its files immutable."
    : `Building ${request.tag}`,
);
