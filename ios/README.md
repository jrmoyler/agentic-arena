# Agentic Arena for iPhone and iPad

The Swift target runs the game locally on iOS and iPadOS 17 or newer. It packages the game and its illustrations into the app at build time. No web server, internet connection, account or downloaded code is needed to play. The app accepts only its own main page and restricts local reads to its bundled Game folder.

## Build and verify

Use Node 22 or later. From this directory run `npm ci`. Install Chromium for the desktop test with `npx playwright install chromium`, or set CHROMIUM to an existing executable path. Run `npm test`. That test uses Chromium with a substitute message handler to exercise the file bundle, settings, duel pause, profile restoration and a surrender and the resulting share request.

On macOS, install Xcode with iPhone and iPad simulator runtimes. Run `./smoke.sh` from this directory. The script builds Release, checks the packaged resources, launches twice per device, waits for JavaScript readiness and the native profile file, and saves screenshots in DerivedData. Use dedicated test simulators. This script starts and terminates the game on those simulators.

Open AgenticArena.xcodeproj to play. The build phase calls Node and rsync. Node must be on Xcode’s PATH, in /opt/homebrew/bin or in /usr/local/bin. Rebuild after changing the web game. Game and DerivedData are generated locally and excluded from git.

## Device behavior

- The game stores profiles, replays, decks, favorites and haptic preferences in the app’s Application Support folder. Saves are separate from Safari. Uninstalling the app can remove progress.
- Backgrounding during a duel opens the duel menu. If the web process is evicted the game reopens at home with the latest saved match available.
- Settings toggles tactile feedback on supported devices. Share result opens the system share sheet with an image of the visible result. Practice duels omit sharing.
- The host displays a retry control if startup fails or saved data cannot be decoded. It does not automatically erase a damaged save.

## Distribution

The checked-in bundle identifier com.collectiveai.agenticarena is a proposed value. Confirm its registration and select the developer team in Signing & Capabilities before archiving. Use an unused build number in Arena.xcconfig for each upload. Archive the shared AgenticArena scheme for a physical iOS destination. Validate the archive in Organizer before uploading to App Store Connect.

Verify interruption and cold resume in airplane mode, rotation, iPad resizing, VoiceOver controls, sound and haptics, result sharing, and a campaign save through an app update on actual devices. Supply current screenshots, support and privacy URLs, age rating, content rights, privacy disclosures and review details for the submitted build. The included privacy manifest describes the offline implementation and must be checked again if telemetry or external services are introduced.
