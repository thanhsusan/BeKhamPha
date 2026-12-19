$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$webDir = Join-Path $root 'web'
$androidDir = Join-Path $root 'android'
$releaseDir = Join-Path $root 'releases'
$assetsDir = Join-Path $androidDir 'app\src\main\assets\www'
$versionPath = Join-Path $root 'version.json'

if (-not (Test-Path $versionPath)) {
  throw "Không tìm thấy $versionPath"
}
$meta = Get-Content $versionPath -Raw -Encoding UTF8 | ConvertFrom-Json
$verName = $meta.appVersionName

New-Item -ItemType Directory -Force -Path $releaseDir, $assetsDir | Out-Null

Write-Output "=== [1/4] Chạy Unit Tests Web (v$verName • patch #$($meta.webPatchVersion)) ==="
Push-Location $webDir
npm test
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }

Write-Output '=== [2/4] Build Single-File Web App ==='
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

$distHtml = Join-Path $webDir 'dist\index.html'
$releaseHtml = Join-Path $releaseDir 'BeKhamPha-Web.html'
$androidHtml = Join-Path $assetsDir 'index.html'
Copy-Item $distHtml $releaseHtml -Force
Copy-Item $distHtml $androidHtml -Force

Write-Output '=== [3/4] Build Android APK ==='
$env:JAVA_HOME = 'C:\Android\jdk17'
$env:ANDROID_HOME = 'C:\Android\Sdk'
Push-Location $androidDir
.\gradlew.bat assembleDebug --console=plain
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

$builtApk = Join-Path $androidDir 'app\build\outputs\apk\debug\app-debug.apk'
$releaseApk = Join-Path $releaseDir "BeKhamPha-v$verName.apk"
Copy-Item $builtApk $releaseApk -Force

Write-Output '=== [4/4] Hoàn tất đóng gói ==='
Get-Item $releaseHtml, $releaseApk | Select-Object Name, Length, FullName
