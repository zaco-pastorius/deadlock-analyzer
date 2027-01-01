# Installs the published v1.2.0, upgrades it with the installers built in this checkout, and
# checks that one app is left, under the new name, with its settings. CI only: it installs and
# uninstalls the app and deletes its settings folder on the machine it runs on.
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'Run this in CI only.' }

$new = 'DLAZ - Deadlock Analyzer'
$old = 'Deadlock Analyzer'
$bundle = 'src-tauri/target/release/bundle'
$newExe = (Get-ChildItem "$bundle/nsis/*-setup.exe" | Select-Object -First 1).FullName
$newMsi = (Get-ChildItem "$bundle/msi/*.msi" | Select-Object -First 1).FullName
$base = 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0'
$oldExe = Join-Path $env:RUNNER_TEMP 'old-setup.exe'
$oldMsi = Join-Path $env:RUNNER_TEMP 'old.msi'
Invoke-WebRequest "$base/Deadlock.Analyzer_1.2.0_x64-setup.exe" -OutFile $oldExe
Invoke-WebRequest "$base/Deadlock.Analyzer_1.2.0_x64_en-US.msi" -OutFile $oldMsi

$data = Join-Path $env:LOCALAPPDATA 'win.dlaz.analyzer'
$marker = Join-Path $data 'upgrade-test-marker.txt'
$script:failed = 0

function Check($what, $ok) {
  if ($ok) { Write-Host "  ok    $what" } else { Write-Host "  FAIL  $what"; $script:failed++ }
}
function Run($file, $arguments) {
  $p = Start-Process $file -ArgumentList $arguments -PassThru
  $null = $p.Handle # keeps the exit code readable
  if (-not $p.WaitForExit(90000)) {
    Get-Process | Where-Object MainWindowTitle | ForEach-Object { Write-Host "        open window: $($_.ProcessName) '$($_.MainWindowTitle)'" }
    $p.Kill($true); throw "Timed out: $file $arguments"
  }
  if ($p.ExitCode -notin 0, 3010) { throw "Exit code $($p.ExitCode): $file $arguments" }
}
function Entries {
  @('HKCU:', 'HKLM:') | ForEach-Object {
    Get-ItemProperty "$_\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue
  } | Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -in $new, $old }
}
function Shortcuts {
  $places = 'Programs', 'Desktop', 'CommonPrograms', 'CommonDesktopDirectory' | ForEach-Object { [Environment]::GetFolderPath($_) }
  Get-ChildItem $places -Recurse -Filter '*Deadlock Analyzer*.lnk' -ErrorAction SilentlyContinue
}
function InstallDir($entry) { ([string]$entry.InstallLocation).Trim('"') }
function AppExe($entry) { Join-Path (InstallDir $entry) 'deadlock-analyzer-desktop.exe' }
function StopApp { Get-Process 'deadlock-analyzer-desktop' -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1 }
function StartApp($exe) {
  Start-Process $exe
  $title = ''
  foreach ($i in 1..30) {
    Start-Sleep 1
    $title = (Get-Process 'deadlock-analyzer-desktop' -ErrorAction SilentlyContinue | Select-Object -First 1).MainWindowTitle
    if ($title) { break }
  }
  $title
}
function Reset {
  StopApp
  foreach ($e in @(Entries)) {
    if ($e.PSChildName -like '{*') { Run 'msiexec.exe' "/X$($e.PSChildName) /qn /norestart" }
    else { Run ($e.UninstallString.Trim('"')) '/S' ; Start-Sleep 5 }
  }
  Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
}
function InstallOld($kind) {
  Reset
  if ($kind -eq 'exe') { Run $oldExe '/S' } else { Run 'msiexec.exe' "/i `"$oldMsi`" /qn /norestart" }
  $e = @(Entries)
  Check "v1.2.0 ($kind) is installed as '$old'" ($e.Count -eq 1 -and $e[0].DisplayName -eq $old)
  $title = StartApp (AppExe $e[0])
  Write-Host "        old window title: $title"
  foreach ($i in 1..60) { if (Test-Path (Join-Path $data 'EBWebView')) { break }; Start-Sleep 1 }
  Check 'the old app made its settings folder' (Test-Path (Join-Path $data 'EBWebView'))
  Set-Content $marker 'kept'
  $script:profileCreated = (Get-Item (Join-Path $data 'EBWebView')).CreationTimeUtc
  StopApp
}
# The updater closes the app and counts on the installer to open the new version, once
function CheckRestarted {
  foreach ($i in 1..30) { Start-Sleep 1; if (Get-Process 'deadlock-analyzer-desktop' -ErrorAction SilentlyContinue) { break } }
  Start-Sleep 3
  Check 'the new version opened by itself, once' (@(Get-Process 'deadlock-analyzer-desktop' -ErrorAction SilentlyContinue).Count -eq 1)
  StopApp
}
function CheckUpgraded {
  $e = @(Entries)
  $e | ForEach-Object { Write-Host "        entry: $($_.DisplayName) $($_.DisplayVersion) $($_.InstallLocation)" }
  Check 'one entry in the installed apps list, with the new name' ($e.Count -eq 1 -and $e[0].DisplayName -eq $new)
  $s = @(Shortcuts)
  $s | ForEach-Object { Write-Host "        shortcut: $($_.FullName) -> $((New-Object -ComObject WScript.Shell).CreateShortcut($_.FullName).TargetPath)" }
  Check 'start menu and desktop shortcuts have the new name, none has the old one' (
    @($s | Where-Object BaseName -eq $new).Count -eq 2 -and @($s | Where-Object BaseName -eq $old).Count -eq 0)
  $shell = New-Object -ComObject WScript.Shell
  Check 'every shortcut opens an existing app' (@($s | Where-Object { -not (Test-Path $shell.CreateShortcut($_.FullName).TargetPath) }).Count -eq 0)
  $copies = @(@($env:LOCALAPPDATA, $env:ProgramFiles) | ForEach-Object { Get-ChildItem "$_\*Deadlock Analyzer*\deadlock-analyzer-desktop.exe" -ErrorAction SilentlyContinue })
  Check 'one copy of the app on disk' ($copies.Count -eq 1)
  Check 'the settings are kept' ((Test-Path $marker) -and (Get-Item (Join-Path $data 'EBWebView')).CreationTimeUtc -eq $script:profileCreated)
  if ($copies.Count -ge 1) {
    $title = StartApp $copies[0].FullName
    Check "the new app starts with the title '$title'" ($title -eq $new)
    StopApp
  }
}
function Case($name, [scriptblock]$body) {
  Write-Host "`n== $name"
  try { & $body } catch { Write-Host "  FAIL  $_"; $script:failed++ }
}

Case 'exe v1.2.0, updated from inside the app (progress window)' {
  InstallOld 'exe'; Run $newExe '/P /UPDATE'; CheckRestarted; CheckUpgraded
  Write-Host '  -- the next update, over the new name'
  Run $newExe '/S /UPDATE /R'; CheckRestarted; CheckUpgraded
  Write-Host '  -- uninstall'
  Run (@(Entries)[0].UninstallString.Trim('"')) '/S'; Start-Sleep 5
  Check 'no entry is left' (@(Entries).Count -eq 0)
  Check 'no shortcut is left' (@(Shortcuts).Count -eq 0)
}
Case 'exe v1.2.0, automatic update (silent)' { InstallOld 'exe'; Run $newExe '/S /UPDATE'; CheckRestarted; CheckUpgraded }
Case 'exe v1.2.0, new installer run by hand' { InstallOld 'exe'; Run $newExe '/S'; CheckUpgraded }
Case 'msi v1.2.0, updated from inside the app' { InstallOld 'msi'; Run $newExe '/P /UPDATE'; CheckRestarted; CheckUpgraded }
Case 'msi v1.2.0, new msi' { InstallOld 'msi'; Run 'msiexec.exe' "/i `"$newMsi`" /qn /norestart"; CheckUpgraded }

Reset
if ($script:failed) { throw "$($script:failed) checks failed" }
Write-Host "`nAll upgrade checks passed"
