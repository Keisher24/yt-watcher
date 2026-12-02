# YT Watcher

A native macOS workspace for turning a YouTube video into summaries, lessons, podcast notes, trading frameworks, and implementation playbooks. Combine output styles, choose any mix of four editable prompts, add your own instructions, and keep the results in a searchable personal history.

## Open the app

Open **build/YT Watcher.app** in Finder. No terminal or running web server is required. You can copy the app to your Applications folder yourself. The bundled app uses the existing Node.js, Python, and watch dependencies on this Mac.

1. Paste a YouTube video URL.
2. Choose one or more output styles.
3. Select any combination of the four prompts. Use the small edit button to customize a prompt.
4. Leave **Local · captions / WhisperX** selected.
5. Choose **Codex · use my ChatGPT sign-in** for finished outputs, or **Evidence only** to stop after extraction.
6. Click **Create workspace**. Watch the stage update, or work on another video while it runs.

Results include the generated output, the exact prompts applied, extracted frames, and the raw evidence report. You can copy the output, export Markdown through a native Save dialog, reuse a setup, cancel queued/running jobs, or delete a completed workspace and its evidence. Prompt edits apply to future runs; past runs retain their original prompt snapshots.

**Podcast notes** means written notes about a podcast, not generated audio.

### Processing and privacy

| Choice | What runs locally | What leaves the Mac |
| --- | --- | --- |
| Local + Codex | Download, captions, WhisperX fallback, frame extraction, history | Transcript and sampled frames are sent to OpenAI through your signed-in Codex CLI for the requested outputs |
| Local + evidence only | Download, captions, WhisperX fallback, frame extraction, history | Source-service download requests; no AI analysis is requested |
| Gemini | App interface and history | Google receives the YouTube link or media through the configured Gemini API |

Local processing is the default. Gemini is optional and is never selected as a fallback. Codex analysis uses the installed CLI's authentication, not a key embedded in this app. Account availability, network access, context limits, and usage limits still apply. No local language model is bundled, so evidence-only processing cannot generate a finished lesson or summary.

The local engine preserves your existing watch transcription backend. On this Mac it is **WhisperX**, with native captions tried first. If someone changes that configuration to a cloud transcription provider, that provider's audio-upload behavior applies. No watch configuration or credentials are modified by this app.

## Requirements

- macOS 13 or later; the included executable is built for Apple Silicon.
- Node.js 22+ at `/usr/local/bin/node` or `/opt/homebrew/bin/node`.
- Python 3.10+.
- Existing `ffmpeg`, `ffprobe`, and `yt-dlp` commands.
- Existing watch configuration and WhisperX environment for videos without captions.
- Signed-in Codex CLI at `~/.local/bin/codex` for Codex output generation.
- A Gemini API key only if you explicitly choose Gemini.

The application reads watch settings privately from the existing watch configuration. The app does not expose keys to its interface, logs, or exports. The bundled `vendor/watch` scripts are a snapshot of the installed watch engine, version 0.3.2; future changes to the original skill are not automatically copied into the app.

Optional environment overrides: `YT_WATCHER_DATA`, `YT_WATCHER_PYTHON`, and `YT_WATCHER_CODEX`.

## Data

The native app normally saves to `~/Library/Application Support/YT Watcher/`. Browser/development mode defaults to `.data/` in the project. Runtime evidence, credentials, build output, and earlier documents are ignored by Git.

- `settings.json`: four prompts and default engine.
- `runs.json`: run setup, status, outputs, and extraction report.
- `evidence/<run id>/`: run-owned media, transcript, and frames.
- The view saves unfinished input as a draft in the local WebKit storage.

Jobs run one at a time. Closing the app cancels active subprocess groups; unfinished jobs are marked interrupted on the next launch. There is no automatic background processing after quitting. Deleting a workspace permanently removes its saved output and evidence after a confirmation dialog. Downloads can be large, so remove workspaces you no longer need.

## Development

No npm dependencies are needed. All application runtime code uses Node.js standard-library APIs, Python standard-library APIs, and native AppKit/WebKit.

```sh
npm test
npm run build:mac
```

`npm run build:mac` compiles the Swift host, generates the icon, copies runtime files into the app bundle, and applies an ad hoc code signature. Rebuild after editing source files. Public distribution would require an Apple Developer signing identity and notarization. Do not treat this local build as a signed public release.

Optional browser mode:

```sh
npm start
```

Open the URL printed by the process. It includes a per-launch access token. Browser mode requires permission to bind a loopback port. The native app communicates over private stdin/stdout instead, so it needs no listening socket. Do not share a browser-mode token URL.

## Architecture

- `native/Watcher.swift`: native app window, menus, clipboard, Save dialog, secure WebKit scheme, and private API bridge.
- `web/`: responsive interface with no external scripts, styles, fonts, or telemetry.
- `src/domain.mjs`: source validation, output styles, prompt defaults, and prompt composition.
- `src/server.mjs`: shared API handlers, persistent queue, processing lifecycle, cancellation, exports, and confined frame access.
- `src/bridge.mjs`: newline-delimited JSON transport between the native host and the API handlers.
- `src/runner.py`: structured adapter around the bundled watch scripts.
- `src/synthesize.mjs`: Codex adapter. Creates an isolated ephemeral read-only session, supplies the transcript and every extracted frame with timestamp labels, and preserves evidence if analysis fails.
- `vendor/watch/`: existing video-processing implementation and license notice.
- `tests/`: domain, API, persistence, queue, cancellation, failure handling, path confinement, and analysis-adapter tests.

The native API is exposed only to the app's own top-level WebKit frame. The optional HTTP API binds only to loopback, checks the host and origin, and requires a random token. Source inputs accept valid HTTPS YouTube video URLs only. Commands use argument arrays without a shell. Video content is explicitly treated as untrusted evidence in the analysis prompt. The Codex session ignores user config so unrelated MCP servers are not loaded, and receives instructions not to browse or execute tools.

## Verification performed

- **14 automated tests pass.** API handlers are exercised through the same in-memory transport used by the native bridge, without requiring an open port.
- Native Swift host compiles; bundle plist and ad hoc code signature validate.
- Native app was opened and visually inspected through the desktop UI.
- Mixed output selections, all four prompts, prompt editing/saving, clean new-workspace reset, and processing settings were checked in the real app.
- The actual watch engine processed a generated two-second test video and extracted visual evidence successfully.
- The Codex adapter was tested with a controlled process substitute to verify exact arguments, all-frame attachment, prompt grounding, isolated read-only execution, and preserved evidence on failure.

**Not verified live:** a full public YouTube download followed by an authenticated Codex model response; Gemini availability; public signed distribution. Network access from the build environment is restricted. No success is fabricated when a provider or download fails. A failed analysis retains its local extraction report and frames for inspection/export.

## Repository and continuous integration

Source repository: [Keisher24/yt-watcher](https://github.com/Keisher24/yt-watcher) (private).

GitHub Actions runs the automated tests on Linux and Apple Silicon macOS, builds the native app on macOS, verifies its ad hoc signature, and uploads a Mac app ZIP as a workflow artifact. These hosted checks are separate from the local verification documented above; inspect the Actions page for their current results.

Before a public release, review vendor attribution, add distribution signing/notarization, and decide whether to bundle dependencies or offer first-run dependency setup. Never commit `.data`, watch settings, authentication, extracted videos, or personal outputs.
