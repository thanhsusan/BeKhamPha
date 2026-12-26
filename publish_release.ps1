param(
  [ValidateSet('initial', 'patch', 'major')]
  [string]$Mode = 'patch',
  [string]$VersionName = '',
  [string]$Notes = '',
  [int]$MinAppVersionCode = 0,
  [switch]$NoPush
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$versionPath = Join-Path $root 'version.json'
$remoteDir = Join-Path $root 'remote'
$releaseDir = Join-Path $root 'releases'

New-Item -ItemType Directory -Force -Path $remoteDir | Out-Null

$meta = Get-Content $versionPath -Raw -Encoding UTF8 | ConvertFrom-Json
$repo = $meta.repo

if ($Mode -eq 'patch') {
  $meta.webPatchVersion = [int]$meta.webPatchVersion + 1
  if ([string]::IsNullOrWhiteSpace($Notes)) {
    $Notes = "Cập nhật nhanh nội dung và cải thiện trải nghiệm (#$($meta.webPatchVersion))."
  }
} elseif ($Mode -eq 'major') {
  $meta.appVersionCode = [int]$meta.appVersionCode + 1
  $meta.webPatchVersion = [int]$meta.webPatchVersion + 1
  if (-not [string]::IsNullOrWhiteSpace($VersionName)) {
    $meta.appVersionName = $VersionName
  } else {
    $parts = $meta.appVersionName.Split('.')
    if ($parts.Length -eq 3) {
      $meta.appVersionName = "$($parts[0]).$([int]$parts[1] + 1).0"
    }
  }
  if ([string]::IsNullOrWhiteSpace($Notes)) {
    $Notes = "Phiên bản lớn mới v$($meta.appVersionName) — nâng cấp tính năng và lõi Android."
  }
} else {
  if ([string]::IsNullOrWhiteSpace($Notes)) {
    $Notes = "Phát hành lần đầu Bé Khám Phá v$($meta.appVersionName) (6 game giáo dục tiếng Việt, giọng miền Nam, Lv.1–3, cập nhật OTA trong app)."
  }
}

$metaJson = $meta | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($versionPath, $metaJson + "`n", (New-Object System.Text.UTF8Encoding($false)))

Write-Output "=== Build bản phát hành ($Mode): v$($meta.appVersionName) (code $($meta.appVersionCode), patch #$($meta.webPatchVersion)) ==="
& (Join-Path $root 'build_all.ps1')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$releaseHtml = Join-Path $releaseDir 'BeKhamPha-Web.html'
$remoteHtml = Join-Path $remoteDir 'BeKhamPha-Web.html'
Copy-Item $releaseHtml $remoteHtml -Force
$webHash = (Get-FileHash $remoteHtml -Algorithm SHA256).Hash.ToLower()

$releaseApk = Join-Path $releaseDir "BeKhamPha-v$($meta.appVersionName).apk"
$apkHash = ''
if (Test-Path $releaseApk) {
  $apkHash = (Get-FileHash $releaseApk -Algorithm SHA256).Hash.ToLower()
}

$tag = "v$($meta.appVersionName)"
$manifestPath = Join-Path $remoteDir 'update.json'
$prevManifest = $null
if (Test-Path $manifestPath) {
  $prevManifest = Get-Content $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
}

$apkNotes = if ($Mode -eq 'patch' -and $prevManifest) { $prevManifest.apkNotes } else { $Notes }
$finalApkHash = if ($Mode -eq 'patch' -and $prevManifest -and $prevManifest.apkSha256) { $prevManifest.apkSha256 } else { $apkHash }
$finalApkUrl = "https://github.com/$repo/releases/download/$tag/BeKhamPha-$tag.apk"
if ($Mode -eq 'patch' -and $prevManifest -and $prevManifest.apkUrl) {
  $finalApkUrl = $prevManifest.apkUrl
}
$finalTag = if ($Mode -eq 'patch' -and $prevManifest -and $prevManifest.latestTag) { $prevManifest.latestTag } else { $tag }

$manifestMinAppCode = if ($MinAppVersionCode -gt 0) { [int]$MinAppVersionCode } else { [int]$meta.appVersionCode }

$manifest = [ordered]@{
  appVersionCode = [int]$meta.appVersionCode
  appVersionName = $meta.appVersionName
  minAppVersionCode = $manifestMinAppCode
  webPatchVersion = [int]$meta.webPatchVersion
  webPatchUrl = "https://raw.githubusercontent.com/$repo/main/remote/BeKhamPha-Web.html"
  webPatchSha256 = $webHash
  webPatchNotes = $Notes
  apkUrl = $finalApkUrl
  apkSha256 = $finalApkHash
  apkNotes = $apkNotes
  latestTag = $finalTag
  releasePageUrl = "https://github.com/$repo/releases/tag/$finalTag"
  forceMajorUpdate = $false
  updatedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
}

$manifestJson = $manifest | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($manifestPath, $manifestJson + "`n", (New-Object System.Text.UTF8Encoding($false)))

Write-Output "Đã cập nhật remote/update.json:"
Write-Output $manifestJson

if ($NoPush) {
  Write-Output "Chế độ -NoPush: bỏ qua git push và GitHub Release."
  exit 0
}

Push-Location $root
git add -A
git commit -m "release($Mode): v$($meta.appVersionName) patch #$($meta.webPatchVersion)"
if ($LASTEXITCODE -ne 0) { Write-Output "Không có thay đổi mới để commit hoặc commit thất bại." }
git push origin main
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }

if ($Mode -eq 'major' -or $Mode -eq 'initial') {
  Write-Output "=== Tạo GitHub Release $tag và upload APK ==="
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  gh release view $tag --repo $repo *> $null
  $existsCode = $LASTEXITCODE
  $ErrorActionPreference = $prevPref
  if ($existsCode -eq 0) {
    gh release upload $tag $releaseApk --clobber --repo $repo
  } else {
    gh release create $tag $releaseApk --repo $repo --title "Bé Khám Phá $tag" --notes $Notes
  }
  if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
}
Pop-Location
Write-Output "=== Xuất bản hoàn tất! ==="
