# Install YT Watcher on your own computer

YT Watcher prepares video evidence locally, then runs your own signed-in official Claude Code CLI to produce the answer **inside YT Watcher**. You do not use the repository owner's account, keys, watch skill installation, or saved files.

Installing Claude Desktop by itself is not enough for automatic answers: YT Watcher needs the official Claude Code command-line tool available to launch. Codex Desktop or CLI can receive manual evidence exports; automatic Codex integration is disabled. Sign in through that provider's own official flow. The app does not collect passwords or copy subscription tokens.

## Support status

| Computer | Interface | Verification |
| --- | --- | --- |
| Apple Silicon Mac, macOS 13+ | Native `.app` | Native host built and UI checked on the development Mac; local extraction and provider adapters tested. A completely fresh Mac still needs an installation check. |
| Intel Mac | Unsupported | WhisperX 3.8.6 requires PyTorch 2.8, which has no Intel macOS wheel. The setup helper and native build refuse Intel; no Intel artifact is published. |
| Windows 10/11 x64 | Browser mode using the same local backend | Experimental. Setup helper and dependency instructions are provided; no native Windows `.exe` is included and a full Windows installation has not been verified. |

Do not run a Mac `.app` on Windows. The current priority is the same native experience on another Mac. Compatibility with every LLM is not claimed: Claude Code has an enabled automatic adapter. Automatic Codex analysis is disabled until a complete tool-free boundary is verified; use Evidence only and export Markdown for your own Codex session.

## 1. Get the app

For an updater-enabled published version, download `YTWatcher-macOS.zip` from [Releases](https://github.com/Keisher24/yt-watcher/releases/latest). If the first signed release has not been published yet, use the Actions artifact below. The owner must complete the signing-secret setup in `RELEASING.md` before automatic publication works.


Open [GitHub Actions](https://github.com/Keisher24/yt-watcher/actions), open a **successful** `Test and build` run, and download **YTWatcher-macOS-arm64** for an Apple Silicon Mac. Intel Macs are unsupported in this release. Artifact downloads normally require signing in to GitHub. Unzip the outer GitHub artifact, then unzip the app package inside it.

Keep `Setup-YT-Watcher.command`, `INSTALL.md`, and `YT Watcher.app` together while setting up. The app can be moved to Applications afterward. A source-code ZIP is not a compiled app.

These builds are ad hoc signed for local development, not Apple-notarized public releases. macOS may block an unrecognized downloaded app. Use Apple's documented process only if you trust the source; the application does not disable Gatekeeper or change your security settings.

If no successful artifact exists yet, use the source-build instructions below. Do not interpret a failed workflow or missing artifact as a ready release.

## 2. Install local dependencies on a Mac

Each person needs their own installation of:

| Dependency | Purpose |
| --- | --- |
| Node.js 22+ | Runs the local app service and CLI launchers |
| Python 3.10+ | Runs video extraction and setup; WhisperX uses a separate managed Python 3.12 environment |
| FFmpeg and FFprobe | Read media and extract frames/audio |
| yt-dlp | Retrieves YouTube captions and video |
| Deno | Helps yt-dlp with YouTube's JavaScript challenges |
| uv | Creates the isolated WhisperX environment |
| WhisperX + model caches | Transcribes audio locally when captions are unavailable |

1. Install [Homebrew](https://brew.sh) if you do not already have it. Complete its official setup and PATH instructions.
2. Double-click **Setup-YT-Watcher.command**. It explains the downloads and asks before installing.
3. Allow the one-time local installation and model warm-up to finish. WhisperX downloads about 1.5 GB; allow at least 3 GB free disk and 8 GB RAM. Large videos can require more space and memory.
4. Open **YT Watcher.app**. In **Settings → Local video processing**, verify that all tools and WhisperX show ready.

The setup helper installs missing prerequisites using Homebrew and provisions the bundled watch installer's managed WhisperX environment. It does not install or sign in to an AI provider for you. It never selects a cloud transcription fallback.

If the app opens but WhisperX is missing, use **Settings → Install local processing** instead. Check the download consent box first. Progress and errors appear in the installation log. The app will not start a local video run until local dependencies and WhisperX are ready. If Node.js or a supported Python is missing, run the packaged setup helper first. It is also available from **YT Watcher → Run first-time setup…** in the Mac menu bar.

Manual equivalent, from a source checkout:

```sh
brew install node python ffmpeg yt-dlp uv deno
npm run setup:local
npm run doctor
```

`doctor` checks local files and dependencies. It does not make an AI request or download a model. Existing WhisperX installations are reused when their managed environment and warm-up marker are valid. An interrupted installation can be retried.

## 3. Connect your own AI provider

### Codex

Follow the [official Codex CLI instructions](https://developers.openai.com/codex/cli/). A common installation is:

```sh
npm install -g @openai/codex
codex login
```

Complete the official sign-in using **your own account**. Your account must be eligible for the selected model and have remaining usage. Desktop and CLI sign-in availability can vary; verify the CLI rather than assuming a desktop session is sufficient.

**Automatic Codex analysis is currently disabled**, even when the CLI is installed. The current CLI integration does not establish a complete tool-free boundary for untrusted video evidence. In YT Watcher choose **Evidence only**, process the video, then export Markdown and provide it to your own Codex session. No credential is shared with the app owner. There is no setting or environment override to re-enable the unsafe automatic connection.

### Claude Code

Install the **official, unmodified Claude Code CLI**, using Anthropic's [installation instructions](https://code.claude.com/docs/en/overview). On a Mac, its documented Homebrew installation is:

```sh
brew install --cask claude-code
claude auth login
claude auth status
```

Complete authentication inside Claude Code using your own account and the method offered by Anthropic. Subscription eligibility, API billing, and limits remain subject to Anthropic's rules. YT Watcher does not offer a separate Claude Pro login, extract OAuth tokens, or send requests with the owner's account. An `ANTHROPIC_API_KEY` already present in your environment can cause the official CLI to use API billing instead of subscription usage; check your CLI authentication before generating.

In YT Watcher, refresh checks and select **Claude Code**. The installed CLI receives the transcript and sampled images and returns the answer to YT Watcher. Shell, file, and MCP tools are disabled for this analysis call; no permission-bypass flag is used.

### Choose a model

Leave the **Model** field blank to use the provider default. Alternatively, enter a model name or alias available to your own CLI/account, such as an alias shown by that provider. For enabled automatic Claude Code analysis, the app passes the value to the CLI. Choosing a model name does not grant access to it; unsupported choices return an error and preserve the extracted evidence.

### Use another LLM

Select **Evidence only**, then export Markdown from the result. It includes the extraction report and the applied prompt. The Frames tab shows sampled images. You can provide this material to another model manually. New automatic providers require an adapter; the app does not advertise universal model compatibility.

## 4. Use the app

1. Paste a YouTube video URL.
2. Keep **Local · captions / WhisperX** selected.
3. Select Claude Code for automatic analysis and optionally choose a model, or Evidence only for manual use with Codex.
4. Choose your output styles and prompts, then click **Create workspace**.
5. View the answer, applied prompts, frames, and raw report. Copy or export the result.

Captions are attempted first. If they are missing, local WhisperX transcribes the audio. Gemini is not required. No automatic switch to Gemini, OpenAI transcription, or Groq transcription occurs if extraction fails.

Transcription is local; automatic Claude Code reasoning is generally cloud processing by your chosen provider. Codex receives exported evidence only when you provide it manually. Transcript and sampled frames are sent for the answer. This is not a fully offline language model.

## Build from source on a Mac

Download or clone this repository, then open Terminal in the project folder:

```sh
git clone https://github.com/Keisher24/yt-watcher.git
cd yt-watcher
bash scripts/setup-mac.command
npm test
npm run build:mac
npm run package:mac
open 'build/YT Watcher.app'
```

A source build also requires Apple's Command Line Tools (`xcode-select --install`). Build on Apple Silicon. Intel builds are rejected because the required transcription dependencies are unavailable. The setup helper installs video prerequisites; it does not automatically install Apple's developer tools. Packaged app users do not need Xcode to use an already-built app, though Homebrew may need Command Line Tools for its own packages.

## Windows: experimental browser mode

A native Windows desktop executable is not provided in this version. The Node/Python service can run in a browser on Windows; this path needs testing on a real Windows computer before treating it as production-ready.

1. Install [Git](https://git-scm.com/downloads/win), [Node.js LTS](https://nodejs.org), and Python 3.12. Ensure Node and Python are on PATH.
2. Download/clone the source repository. In PowerShell in that folder, run the reviewed `scripts/setup-windows.ps1` file. If PowerShell blocks scripts, follow your organization's policy or use the manual package commands below; the project does not change execution policy.
3. Install the official [Claude Code CLI](https://code.claude.com/docs/en/overview) using its Windows instructions, and complete your own sign-in. Codex is available only through manual evidence export.
4. Reopen PowerShell after installations, run `npm test`, then `npm start`. Open the local URL printed by the service.

Manual dependency installation using Windows Package Manager:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
winget install --id Python.Python.3.12 --exact
winget install --id Gyan.FFmpeg --exact
winget install --id yt-dlp.yt-dlp --exact
winget install --id astral-sh.uv --exact
winget install --id DenoLand.Deno --exact
py -3.12 src/local_setup.py --install
```

The managed installer has Windows/Linux CPU-package branches, but the bundled WhisperX environment has only been verified on Apple Silicon so far. Windows GPU setup is not bundled. Node 22+ is required. If Python launcher aliases interfere, set `YT_WATCHER_PYTHON` to the full installed `python.exe` path before running the app.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| App says Node.js is missing | Run the setup helper; use Node 22+. Restart the app after installation. |
| Python errors on startup | Run the setup helper; use Python 3.10+ for the app, with managed Python 3.12 for WhisperX. |
| WhisperX is not ready | Run local setup and read the install log. Check network, disk, RAM, and the successful warm-up marker. |
| Provider CLI not found | Install it for your own user, restart the app, and refresh checks. |
| Automatic Codex is disabled | Use Evidence only and export Markdown for your own Codex session; installation does not remove the security block. |
| CLI is found but analysis fails | Check official CLI sign-in, selected model, usage limits, network, and provider errors. Found does not mean authenticated. |
| Gemini is overloaded | Keep the local engine selected. Gemini is optional. |
| YouTube rejects a download | Check yt-dlp's error. Update its owning installation. Do not bypass authentication or TLS checks. |
| Transcription looks wrong | Inspect the source transcript, spoken language, and WhisperX model. AI summaries cannot repair missing evidence reliably. |
| Long videos fail or take too long | Use focus start/end times, efficient frames, or transcript-only detail. |

Supported executable overrides are `YT_WATCHER_NODE` (Mac host), `YT_WATCHER_PYTHON`, `YT_WATCHER_CODEX`, and `YT_WATCHER_CLAUDE`. Set an **absolute executable path**, not a shell command with arguments. The app discovers normal PATH, Homebrew, and user `.local/bin` installations without hard-coded owner usernames.

Each computer stores its own history and evidence. Provider credentials stay with the official CLIs. Never share your watch `.env`, provider authentication files, downloaded personal media, or `.data` directory with your friends.

## Verification limits

CI resolves Apple Silicon WhisperX dependencies, runs unit/protocol and real process-cancellation tests, and builds/signs/packages the app. It does not install and warm WhisperX on a fresh Mac or authenticate a real Claude account. Validate those steps manually before sharing a release. A macOS 13 binary deployment target does not prove all current Homebrew packages work on that macOS version.

## Updating an installed app

Install the first updater-enabled build manually and move the app to Applications. Later releases can be installed through **YT Watcher → Check for Updates…**. The app checks daily, shows release notes, and waits for you to choose Install; it does not silently replace itself. You can disable background checks with **Automatically Check for Updates** in the same menu.

Updates replace only the application bundle. They do not reset history, prompts, WhisperX, or your provider's CLI login. Finish active video work before installing. If an update check fails while offline, retry later; your installed version keeps working. Existing older apps without this menu still require one manual replacement. Update signatures do not remove macOS Gatekeeper checks for the first installation.
