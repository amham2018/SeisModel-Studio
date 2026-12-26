# Makes the Microsoft Store package on Windows from desktop/SeisModel-Studio.exe and identity.json. The Store signs it.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$id = Get-Content identity.json -Raw | ConvertFrom-Json
$version = (Get-Content ../../src/version.txt -Raw).Trim()
$kit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
Remove-Item -Recurse -Force layout, *.msix -ErrorAction SilentlyContinue
New-Item -ItemType Directory layout | Out-Null
Copy-Item ../SeisModel-Studio.exe layout
Copy-Item -Recurse images layout/images
$safe = { param($s) [System.Security.SecurityElement]::Escape($s) }
$text = (Get-Content AppxManifest.xml -Raw).Replace('@NAME@', (& $safe $id.name)).Replace('@PUBLISHER@', (& $safe $id.publisher)).Replace('@PUBLISHER_NAME@', (& $safe $id.publisherName)).Replace('@VERSION@', $version)
[System.IO.File]::WriteAllText("$PWD/layout/AppxManifest.xml", $text)
$pri = Join-Path $kit.DirectoryName 'makepri.exe'
& $pri createconfig /cf priconfig.xml /dq en-US /o | Out-Null
& $pri new /pr layout /cf priconfig.xml /mn layout/AppxManifest.xml /of layout/resources.pri /o | Out-Null
if ($LASTEXITCODE) { throw 'makepri failed' }
Remove-Item priconfig.xml
& $kit.FullName pack /d layout /p "SeisModel-Studio-$version.msix" /o
if ($LASTEXITCODE) { throw 'makeappx failed' }
