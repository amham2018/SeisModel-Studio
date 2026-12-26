# For a throwaway Windows test machine only. Signs a copy of the package with a temporary certificate, installs it,
# starts it from its Start menu entry, runs the Windows App Certification Kit, and removes everything.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$id = Get-Content identity.json -Raw | ConvertFrom-Json
$version = (Get-Content ../../src/version.txt -Raw).Trim()
$kit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\signtool.exe" | Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
$cert = New-SelfSignedCertificate -Type Custom -Subject $id.publisher -KeyUsage DigitalSignature -CertStoreLocation Cert:\LocalMachine\My -NotAfter (Get-Date).AddDays(1) -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
Export-Certificate -Cert $cert -FilePath test.cer | Out-Null
Import-Certificate -FilePath test.cer -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
$copy = "$PWD\test-copy.msix"
Copy-Item "SeisModel-Studio-$version.msix" $copy
& $kit.FullName sign /fd SHA256 /sm /s My /sha1 $cert.Thumbprint $copy
if ($LASTEXITCODE) { throw 'signtool failed' }
try {
  Add-AppxPackage $copy
  $package = Get-AppxPackage $id.name
  if (!$package) { throw 'The package is not installed' }
  $settings = "$env:LOCALAPPDATA\Packages\$($package.PackageFamilyName)"
  foreach ($round in 1, 2) {
    Start-Process explorer.exe "shell:AppsFolder\$($package.PackageFamilyName)!SeisModelStudio"
    $name = ''
    for ($i = 0; $i -lt 60 -and $name -ne "SeisModel Studio $version"; $i++) { Start-Sleep 1; $name = [string](Get-Process SeisModel-Studio -ErrorAction SilentlyContinue | Select-Object -First 1).MainWindowTitle }
    if ($name -ne "SeisModel Studio $version") { throw "The packaged program did not finish its first model. Window: '$name'" }
    Get-Process SeisModel-Studio | ForEach-Object { $_.CloseMainWindow() | Out-Null }
    Start-Sleep 5
    if (Get-Process SeisModel-Studio -ErrorAction SilentlyContinue) { throw 'The program did not close' }
  }
  Write-Output "Settings folder: $((Get-ChildItem $settings -Recurse -Directory -Filter 'EBWebView' -ErrorAction SilentlyContinue | Select-Object -First 1).FullName)"
  Remove-AppxPackage $package.PackageFullName
  $appcert = "${env:ProgramFiles(x86)}\Windows Kits\10\App Certification Kit\appcert.exe"
  if (Test-Path $appcert) {
    & $appcert reset | Out-Null
    & $appcert test -appxpackagepath $copy -reportoutputpath "$PWD\report.xml" | Select-Object -Last 3
    if (Test-Path report.xml) {
      [xml]$report = Get-Content report.xml
      Write-Output "Certification Kit: $($report.REPORT.OVERALL_RESULT)"
      $report.SelectNodes('//TEST') | ForEach-Object { $r = $_.RESULT.InnerText; if ($r -ne 'PASS') { Write-Output "KIT $r | $($_.NAME) | optional $($_.OPTIONAL) | $(($_.MESSAGES.MESSAGE | ForEach-Object { $_.TEXT }) -join ' ; ')" } }
    }
  }
} finally {
  Get-AppxPackage $id.name | Remove-AppxPackage
  Remove-Item test.cer, $copy -ErrorAction SilentlyContinue
  Get-ChildItem Cert:\LocalMachine\My, Cert:\LocalMachine\TrustedPeople | Where-Object Thumbprint -eq $cert.Thumbprint | Remove-Item
}
Write-Output 'Store package passed'
