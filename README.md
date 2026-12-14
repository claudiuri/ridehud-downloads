# RideHUD downloads

Official RideHUD installers. Application source is maintained in a separate private repository.

- [Windows x64](https://github.com/claudiuri/ridehud-downloads/releases/latest/download/RideHUD-Setup-x64.exe)
- [Mac Apple Silicon — M1 and later](https://github.com/claudiuri/ridehud-downloads/releases/latest/download/RideHUD-mac-arm64.dmg)
- [Mac Intel](https://github.com/claudiuri/ridehud-downloads/releases/latest/download/RideHUD-mac-x64.dmg)
- [Checksums](https://github.com/claudiuri/ridehud-downloads/releases/latest/download/SHA256SUMS.txt)

Website: https://ridehud-five.vercel.app

Publishing a version tag in the application repository sends an immutable build request here. GitHub Actions builds and validates all three native targets. A release becomes latest only after every target succeeds and all assets have been uploaded. Published versions are not overwritten. Failed builds leave the previous latest version available.

Only the public Supabase project configuration is included in the app. A RideHUD account and internet access for sign-in are required. Training data remains local to the operating system profile. Account creation does not synchronize workouts between devices.

These initial builds are previews: Windows is unsigned; Mac uses ad hoc signing and is not Apple notarized. Bluetooth and ERG compatibility depend on the trainer and operating system. Do not disable operating system protections to install software.
