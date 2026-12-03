# One-time setup for Windows browser mode. Native .app bundles are macOS only.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Write-Host 'YT Watcher: local processing setup for Windows'
Write-Host 'Needs about 1.5 GB of downloads, 3 GB disk and 8 GB RAM. Windows WhisperX installation remains experimental.'
if ((Read-Host 'Install local prerequisites and WhisperX? Type YES to continue') -cne 'YES') { exit }
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'Install Microsoft App Installer (winget) first, or follow INSTALL.md manual instructions.' }
$packages = @(
    @{Command='node'; Id='OpenJS.NodeJS.LTS'},
    @{Command='py'; Id='Python.Python.3.12'},
    @{Command='ffmpeg'; Id='Gyan.FFmpeg'},
    @{Command='yt-dlp'; Id='yt-dlp.yt-dlp'},
    @{Command='uv'; Id='astral-sh.uv'},
    @{Command='deno'; Id='DenoLand.Deno'}
)
foreach ($package in $packages) {
    if (-not (Get-Command $package.Command -ErrorAction SilentlyContinue)) {
        winget install --id $package.Id --exact
        if ($LASTEXITCODE -ne 0) { throw "Installation failed for $($package.Id). Check its installer, then retry." }
    }
}
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
py -3.12 (Join-Path $projectRoot 'src/local_setup.py') --install
if ($LASTEXITCODE -ne 0) { throw 'WhisperX setup did not finish. Follow the error above before starting the app.' }
Write-Host 'For Windows use browser mode: npm start, then open the printed local URL.'
Write-Host 'Install your provider CLI and sign in with your own account. See INSTALL.md.'
