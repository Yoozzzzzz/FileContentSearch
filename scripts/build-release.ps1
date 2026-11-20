$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
. (Join-Path $projectRoot "scripts/dev-env.ps1")

if (Get-Process -Name "file-content-search" -ErrorAction SilentlyContinue) {
    throw "FileContentSearch is running. Close it before building the Release EXE."
}

if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    throw "cargo was not found. Ensure .tools/cargo exists or install the Rust 1.100.0 MSVC toolchain."
}

Write-Host "Using $((cargo --version))"
& npm.cmd run tauri -- build --no-bundle -- --locked
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$artifact = Join-Path $projectRoot "src-tauri\target\release\file-content-search.exe"
if (-not (Test-Path -LiteralPath $artifact)) {
    throw "Build finished but the Release EXE was not found: $artifact"
}

Write-Host "Build complete: $artifact" -ForegroundColor Green
