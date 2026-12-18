# Builds the site and publishes dist/ to Cloudflare Pages: https://shanmukhnarayanachaganti.pages.dev/
# Usage (from the project folder):  powershell -ExecutionPolicy Bypass -File tools\deploy.ps1
# First time on a new machine: npx wrangler login
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

npx vite build
if ($LASTEXITCODE -ne 0) { throw "build failed" }

npx wrangler pages deploy dist --project-name shanmukhnarayanachaganti --branch main --commit-dirty=true
if ($LASTEXITCODE -ne 0) { throw "deploy failed" }
Write-Host "Published to https://shanmukhnarayanachaganti.pages.dev/"
