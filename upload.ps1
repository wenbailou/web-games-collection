# Upload script: commit & push D:\ai\games-collection (ASCII-only to avoid PowerShell encoding issues)
$ErrorActionPreference = "Continue"

$repoDir = "D:\ai\games-collection"
$repo    = "wenbailou/web-games-collection"

if (-not $env:GH_TOKEN) {
    $env:GH_TOKEN = Read-Host "Enter your GitHub PAT token"
}
if (-not $env:GH_TOKEN) { throw "No token provided, abort." }

Set-Location $repoDir

Write-Host "==> 1/2 git add / commit ..." -ForegroundColor Cyan
git add -A
git -c user.name="wenbailou" -c user.email="969609927@qq.com" commit -m "chore: add 24 mini-game collection" 2>$null

Write-Host "==> 2/2 push with token URL, then clear token ..." -ForegroundColor Cyan
git remote remove origin 2>$null
$pushUrl = "https://x-access-token:$($env:GH_TOKEN)@github.com/$repo.git"
git remote add origin $pushUrl
git push -u origin main
$pushExit = $LASTEXITCODE
git remote set-url origin "https://github.com/$repo.git"

if ($pushExit -eq 0) {
    Write-Host "==> DONE. Repo: https://github.com/$repo" -ForegroundColor Green
} else {
    Write-Host "==> Push failed (exit=$pushExit). Retry or check token." -ForegroundColor Red
}