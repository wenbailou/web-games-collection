# 上传脚本：将 D:\ai\games-collection 提交并推送到 GitHub 公开仓库
# 使用方法：在普通 PowerShell 终端中运行  .\upload.ps1
$ErrorActionPreference = "Stop"

$repoDir = "D:\ai\games-collection"
$repoName = "web-games-collection"
$desc     = "个人Web小游戏合集（24款H5网页小游戏）"
$ghBin    = "$env:USERPROFILE\gh-cli\bin\gh.exe"

if (-not $env:GH_TOKEN) {
    $env:GH_TOKEN = Read-Host "请输入你的 GitHub PAT 令牌"
}
if (-not $env:GH_TOKEN) { throw "未提供令牌，已终止" }

Set-Location $repoDir

Write-Host "==> git add / commit ..." -ForegroundColor Cyan
git add -A
git -c user.name="wenbailou" -c user.email="969609927@qq.com" commit -m "chore: add 24 mini-game collection"

Write-Host "==> 创建 GitHub 公开仓库并推送 ..." -ForegroundColor Cyan
& $ghBin repo create $repoName --public --source=. --description $desc --push

Write-Host "==> 完成！" -ForegroundColor Green
$url = & $ghBin repo view $repoName --json url --jq ".url"
Write-Host "仓库地址: $url" -ForegroundColor Green