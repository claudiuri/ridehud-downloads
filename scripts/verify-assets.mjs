import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
const expected = [
  "RideHUD-Setup-x64.exe",
  "RideHUD-mac-arm64.dmg",
  "RideHUD-mac-arm64.zip",
  "RideHUD-mac-x64.dmg",
  "RideHUD-mac-x64.zip",
];
const files = readdirSync("installers").sort();
if (JSON.stringify(files) !== JSON.stringify([...expected].sort()))
  throw new Error("Release must contain all five expected installers");
const checksums = [];
const assets = [];
for (const name of files) {
  const data = readFileSync("installers/" + name);
  if (data.length < 1000000)
    throw new Error("Invalid or incomplete installer: " + name);
  const hash = createHash("sha256").update(data).digest("hex");
  checksums.push(`${hash}  ${name}`);
  assets.push({
    name,
    sha256: hash,
    bytes: statSync("installers/" + name).size,
  });
}
writeFileSync("installers/SHA256SUMS.txt", checksums.join("\n") + "\n");
writeFileSync(
  "installers/release.json",
  JSON.stringify(
    {
      version: process.env.RELEASE_VERSION,
      sourceCommit: process.env.SOURCE_COMMIT,
      assets,
    },
    null,
    2,
  ) + "\n",
);
