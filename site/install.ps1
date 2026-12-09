# Installs (or upgrades) PGSketch on 64-bit Windows, for the current user:
#   irm https://pgsketch.pages.dev/install.ps1 | iex
# $env:PGSKETCH_VERSION = '0.1.1' picks a version; the default is the latest release.
# Works in Windows PowerShell 5.1 and PowerShell 7.

# everything runs from the last line, so a download cut off mid-way runs nothing
function Install-PGSketch {
  $ErrorActionPreference = 'Stop'
  # Windows PowerShell 5.1 redraws its progress bar so often that downloads crawl
  $ProgressPreference = 'SilentlyContinue'
  $repo = 'pratikdev/pgsketch'

  if (-not [Environment]::Is64BitOperatingSystem) {
    throw 'PGSketch needs 64-bit Windows.'
  }
  # Windows PowerShell 5.1 can default to TLS 1.0, which GitHub refuses
  [Net.ServicePointManager]::SecurityProtocol =
    [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  if ($env:PGSKETCH_VERSION) {
    $api = "https://api.github.com/repos/$repo/releases/tags/v$($env:PGSKETCH_VERSION.TrimStart('v'))"
  } else {
    $api = "https://api.github.com/repos/$repo/releases/latest"
  }
  $release = Invoke-RestMethod -Uri $api -UseBasicParsing
  $asset = $release.assets | Where-Object { $_.name -like '*_x64_setup.exe' } | Select-Object -First 1
  if (-not $asset -or "$($asset.digest)" -notmatch '^sha256:[0-9a-f]{64}$') {
    throw "release $($release.tag_name) has no Windows installer with a SHA-256."
  }
  $sha = $asset.digest.Substring(7)

  $dir = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
  New-Item -ItemType Directory -Path $dir | Out-Null
  try {
    $file = Join-Path $dir $asset.name
    Write-Host "Downloading $($asset.name)"
    Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $file -UseBasicParsing
    # -ne ignores case, and Get-FileHash prints upper case
    if ((Get-FileHash -Path $file -Algorithm SHA256).Hash -ne $sha) {
      throw "the SHA-256 of $($asset.name) does not match the release."
    }

    Write-Host "Installing $($asset.name)"
    # /S: the NSIS installer's silent mode; it is per user, so no administrator prompt
    $setup = Start-Process -FilePath $file -ArgumentList '/S' -Wait -PassThru
    if ($setup.ExitCode -ne 0) {
      throw "the installer stopped with exit code $($setup.ExitCode)."
    }
  } finally {
    Remove-Item -Recurse -Force -Path $dir -ErrorAction SilentlyContinue
  }
  Write-Host "PGSketch $($release.tag_name) installed. Find it in the Start menu."
}

# no `exit`: under `iex` it would close the person's PowerShell window
try {
  Install-PGSketch
} catch {
  Write-Host "pgsketch install: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'Download it by hand from https://github.com/pratikdev/pgsketch/releases'
}
