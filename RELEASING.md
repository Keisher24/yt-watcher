# Owner guide: signed in-app updates

## What users do

Install the first updater-enabled Apple Silicon app manually and move it to Applications. After that, YT Watcher checks the published feed daily. Users can choose **YT Watcher → Check for Updates…** at any time, review release notes, and click Install. Automatic installation is disabled. **Automatically Check for Updates** in the same menu controls background checks.

Sparkle replaces only the app bundle. It does not move or delete `~/Library/Application Support/YT Watcher`, the watch configuration/cache, WhisperX, or the official provider's login. Quit waits for the backend to stop child processes and save history. Finish active video work before choosing to install; unfinished work is marked interrupted after a restart.

## One-time owner setup

The repository embeds only a public Ed25519 key in `updates/config.json`. The matching private key was generated on the owner's development Mac, under `.runtime/update-signing/ed25519.key`, with owner-only permissions. It is ignored by git and excluded from all packages. Do not upload it as an artifact, attach it to a PR, paste it into chat, or commit it.

From the source project, run:

```sh
bash scripts/setup-update-signing.command
```

The helper reuses the existing key and refuses to silently replace a different pinned public key. If GitHub CLI is authenticated, it stores the key directly as the repository Actions secret **SPARKLE_PRIVATE_KEY**. Otherwise it copies the key to the clipboard, opens the GitHub secret form, and waits for you to save it before clearing the clipboard. Name the secret exactly **SPARKLE_PRIVATE_KEY**.

Keep a secure backup of the private key, such as an encrypted password-manager attachment. Restoring this source on a different Mac requires restoring the original private key before running the helper. Losing the key breaks the update trust chain for installed clients. Never rotate the public key casually; Developer ID/notarized key migration requires a separately reviewed plan.

GitHub's connected repository tools cannot configure Actions secrets, so that owner step is intentionally separate from committing public source. If the secret is missing, malformed, or does not match the embedded public key, publishing stops. It never publishes an unsigned update.

## Normal release flow

1. Change code on a branch. Update `RELEASE_NOTES.md` with user-facing changes and bump `package.json` when the displayed version should change.
2. Review the PR and merge it into `main`.
3. **Publish signed Mac update** runs tests, resolves Apple Silicon WhisperX dependencies, builds/signs/packages the app, and runs real signature/tamper tests with an ephemeral key.
4. It assigns build `100 + workflow run_number`. Build numbers must increase. A rerun of an already-published run is rejected; use a new workflow dispatch on `main` instead.
5. It signs an app-only update archive and appcast, verifies both signatures, and uploads all assets to a draft release. Only after upload succeeds does it publish the release and mark it latest.
6. Users can install through the app. The first updater-enabled installation must still be downloaded manually from Releases.

The first run may fail until the signing secret is saved. After setting the secret, run **Actions → Publish signed Mac update → Run workflow → main**. Workflow dispatch on other branches does not publish. PR workflows never receive the production signing key.

Published release assets are not overwritten. If uploading fails and leaves a draft, start a new workflow run; the abandoned draft can be deleted separately. Do not delete/recreate the workflow to reset its run counter. The release-order guard refuses a build number that would go backward. The shared release concurrency group prevents simultaneous publication.

`release.json` records the source version, build, tag, and archive SHA-256. The app receives the public release feed at:

https://github.com/Keisher24/yt-watcher/releases/latest/download/appcast.xml

Only this release workflow should mark updater releases as latest; an unrelated manually-created latest release without an appcast would interrupt discovery.

## Trust and packaging

- Sparkle **2.10.1** is downloaded from its official release and checked against a pinned SHA-256 before extraction.
- The compiled app requires Ed25519-signed feeds and archive verification **before extraction**. Release notes are embedded in the signed feed, preventing unsigned remote note changes.
- Only the public update key is bundled. Signing tools receive the private key over stdin; it is never passed as a command-line argument or printed.
- Download URLs use HTTPS and point to immutable versioned assets in this repository. Corrupted or wrongly-signed archives/feeds are rejected.
- The install package includes the app, setup helper, and guide. The update archive contains only the app. Both preserve framework symlinks.
- Builds are currently **ad hoc signed, not Apple Developer ID signed or notarized**. Sparkle signatures authenticate updates; they do not remove Gatekeeper's first-install checks. Notarization requires the owner's Apple Developer credentials and a separate setup.

## Verification

```sh
npm test
npm run build:mac
codesign --verify --deep --strict 'build/YT Watcher.app'
npm run package:mac
npm run test:updates
```

The Mac integration test uses a temporary key and fixture copy of the app. It verifies the signed feed/archive, then verifies rejection after archive tampering, release-note/feed tampering, and a wrong signing key. It never changes the production key or installs over the user's app. CI runs this test on each PR and release.

Before announcing the first release, test the full install/relaunch flow with two real published updater-enabled builds on a separate Mac. Confirm history, prompts, provider login, and WhisperX remain intact, try an offline check, and verify an unwritable/translocated installation reports a useful error. Cryptographic tests do not claim that this full GUI installation cycle has been completed.
