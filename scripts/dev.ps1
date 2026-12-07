$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
}

Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
  $pair = $_.Split('=', 2)
  if ($pair.Length -eq 2) {
    Set-Item -Path "Env:$($pair[0].Trim())" -Value $pair[1].Trim()
  }
}

docker compose up -d --wait
& .\gradlew.bat :server:bootRun
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
