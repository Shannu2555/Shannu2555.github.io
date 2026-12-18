# Builds the site and publishes dist/ to the gh-pages branch of Shannu2555.github.io.
# Usage (from the project folder):  powershell -ExecutionPolicy Bypass -File tools\deploy.ps1
$ErrorActionPreference = "Stop"
$repo = "https://github.com/Shannu2555/Shannu2555.github.io.git"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

npx vite build
if ($LASTEXITCODE -ne 0) { throw "build failed" }

$publish = Join-Path ([System.IO.Path]::GetTempPath()) ("gt-publish-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $publish | Out-Null
Copy-Item -Recurse -Force (Join-Path $root "dist\*") $publish
Copy-Item -Force (Join-Path $root "public\.nojekyll") $publish

Push-Location $publish
git init -q -b gh-pages
git add -A
git commit -q -m ("Deploy " + (Get-Date -Format "yyyy-MM-dd HH:mm"))
git push -q -f $repo gh-pages
Pop-Location
Remove-Item -Recurse -Force $publish
Write-Host "Published to https://shannu2555.github.io/"
