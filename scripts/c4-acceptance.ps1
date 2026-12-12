$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repo

function Get-FreePort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  $listener.Start()
  $port = ([System.Net.IPEndPoint]$listener.LocalEndpoint).Port
  $listener.Stop()
  return $port
}
function Invoke-Checked([string]$file, [string[]]$arguments) {
  & $file @arguments
  if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE): $file $($arguments -join ' ')" }
}
function Stop-ProcessTree([int]$id) {
  if (Get-Process -Id $id -ErrorAction SilentlyContinue) {
    & taskkill.exe /PID $id /T /F | Out-Null
  }
}

$pgBin = $null
$pgCommands = Get-Command initdb.exe, pg_ctl.exe, psql.exe -ErrorAction SilentlyContinue
if ($pgCommands.Count -ge 3) { $pgBin = Split-Path $pgCommands[0].Source }
if (-not $pgBin) {
  $pgRoots = @((Join-Path $env:ProgramFiles 'PostgreSQL'), (Join-Path ${env:ProgramFiles(x86)} 'PostgreSQL')) | Where-Object { $_ -and (Test-Path $_) }
  foreach ($root in $pgRoots) {
    $version = Get-ChildItem -LiteralPath $root -Directory | Where-Object Name -eq '18' | Select-Object -First 1
    if ($version -and (Test-Path (Join-Path $version.FullName 'bin\initdb.exe'))) { $pgBin = Join-Path $version.FullName 'bin'; break }
  }
}
if (-not $pgBin) { throw 'PostgreSQL 18 tools (initdb.exe, pg_ctl.exe, psql.exe) are required. Install/start them locally, then run this command again.' }
$initdb = Join-Path $pgBin 'initdb.exe'
$pgctl = Join-Path $pgBin 'pg_ctl.exe'
$psql = Join-Path $pgBin 'psql.exe'
foreach ($tool in @($initdb, $pgctl, $psql)) { if (-not (Test-Path $tool)) { throw "Missing local PostgreSQL tool: $tool" } }
if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'Node.js is required.' }

$tempRoot = [IO.Path]::GetFullPath((Join-Path $env:TEMP ('qawam-c4-' + [guid]::NewGuid().ToString('N'))))
$workspace = [IO.Path]::GetFullPath($repo).TrimEnd('\') + '\'
$oneDriveRoot = $env:OneDrive
if (-not $oneDriveRoot) { $oneDriveRoot = Split-Path $repo -Parent }
$oneDrive = [IO.Path]::GetFullPath($oneDriveRoot).TrimEnd('\') + '\'
if ($tempRoot.StartsWith($workspace, [StringComparison]::OrdinalIgnoreCase) -or
    $tempRoot.StartsWith($oneDrive, [StringComparison]::OrdinalIgnoreCase) -or $tempRoot -match '(?i)OneDrive') {
  throw "Temporary database path must be outside the workspace and OneDrive: $tempRoot"
}
$dataDir = Join-Path $tempRoot 'postgres-data'
$profileDir = Join-Path $tempRoot 'browser-profile'
$pgPort = Get-FreePort
$cdpPort = Get-FreePort
$appPort = Get-FreePort
$fixtureId = [guid]::NewGuid().ToString()
$dbName = 'qawam_demo_c4acceptance'
$dbUrl = "postgresql://postgres@127.0.0.1:$pgPort/$dbName"
$ownerPassword = 'A12-' + [guid]::NewGuid().ToString('N') + '-Owner!'
$staffPassword = 'A12-' + [guid]::NewGuid().ToString('N') + '-Staff!'
$envNames = @('DATABASE_URL','A12_DB_URL','NODE_ENV','QAWAM_DEMO_CATALOG','ADMIN_JWT_SECRET','EMAIL_ENABLED','MEDIA_ASSETS_ENABLED','NEXT_PUBLIC_INDEXABLE','A12_OWNER_PASSWORD','A12_STAFF_PASSWORD','A12_REMAINING_ONLY','QAWAM_COMMERCE_TEST_DATABASE_URL')
$oldEnv = @{}
foreach ($name in $envNames) { $oldEnv[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$server = $null
$browser = $null
$pgStarted = $false
$success = $false

try {
  New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
  $env:DATABASE_URL = $dbUrl
  $env:A12_DB_URL = $dbUrl
  $env:NODE_ENV = 'development'
  $env:QAWAM_DEMO_CATALOG = '1'
  $env:ADMIN_JWT_SECRET = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
  $env:EMAIL_ENABLED = 'false'
  $env:MEDIA_ASSETS_ENABLED = 'false'
  $env:NEXT_PUBLIC_INDEXABLE = 'false'
  $env:A12_OWNER_PASSWORD = $ownerPassword
  $env:A12_STAFF_PASSWORD = $staffPassword
  $env:A12_REMAINING_ONLY = '0'

  Invoke-Checked $initdb @('-D', $dataDir, '-U', 'postgres', '-A', 'trust', '--no-locale', '-E', 'UTF8')
  Invoke-Checked $pgctl @('-D', $dataDir, '-o', "-h 127.0.0.1 -p $pgPort", '-w', 'start')
  $pgStarted = $true
  Invoke-Checked $psql @('-h','127.0.0.1','-p',"$pgPort",'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',"CREATE DATABASE $dbName")

  Invoke-Checked (Join-Path $env:ProgramFiles 'nodejs\npm.cmd') @('run','db:seed-demo')
  Invoke-Checked node.exe @('--disable-warning=ExperimentalWarning','--experimental-strip-types','scripts/a12-create-accounts.ts')
  $browserFixtures = @'
INSERT INTO catalog_variants (id, product_id, sku, payload)
SELECT :'fixture_id'::uuid, product_id, 'DEMO-C4-SHAMPOO-LARGE',
  payload || '{"pack":{"amount":400,"unit":"mL"},"price":800,"sortOrder":1}'::jsonb
FROM catalog_variants WHERE sku = 'DEMO-EVERYDAY-SHAMPOO';
INSERT INTO commerce_promos (code, kind, value, active) VALUES ('C4BROWSER', 'fixed', 50, true);
'@
  $browserFixtures | & $psql -h 127.0.0.1 -p "$pgPort" -U postgres -d $dbName -v ON_ERROR_STOP=1 -v "fixture_id=$fixtureId"
  if ($LASTEXITCODE -ne 0) { throw 'Could not seed isolated browser checkout fixtures.' }

  $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
  if (-not $npm) { $npm = Join-Path $env:ProgramFiles 'nodejs\npm.cmd' }
  $integrationDb = 'qawam_commerce_c4acceptance'
  Invoke-Checked $psql @('-h','127.0.0.1','-p',"$pgPort",'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',"CREATE DATABASE $integrationDb")
  $env:QAWAM_COMMERCE_TEST_DATABASE_URL = "postgresql://postgres@127.0.0.1:$pgPort/$integrationDb"
  $env:DATABASE_URL = $env:QAWAM_COMMERCE_TEST_DATABASE_URL
  Invoke-Checked $npm @('run','db:migrate')
  Invoke-Checked $npm @('test','--','tests/commerce.integration.test.ts')
  $env:DATABASE_URL = $dbUrl
  $server = Start-Process -FilePath $npm -ArgumentList @('run','dev','--','--hostname','127.0.0.1','--port',"$appPort") -WorkingDirectory $repo -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $tempRoot 'next.log') -RedirectStandardError (Join-Path $tempRoot 'next-error.log')

  $chrome = @(
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if (-not $chrome) { throw 'Google Chrome or Microsoft Edge is required for browser verification.' }
  $browser = Start-Process -FilePath $chrome -ArgumentList @('--headless=new','--no-first-run','--no-default-browser-check','--disable-background-timer-throttling','--disable-renderer-backgrounding',"--remote-debugging-port=$cdpPort","--user-data-dir=`"$profileDir`"",'about:blank') -WindowStyle Hidden -PassThru

  $ready = $false
  for ($i = 0; $i -lt 120; $i++) {
    try { $null = Invoke-RestMethod "http://127.0.0.1:$appPort/admin/login" -TimeoutSec 2; $ready = $true; break }
    catch { Start-Sleep -Milliseconds 500 }
  }
  if (-not $ready) { throw "Local Admin app did not start. See $tempRoot\next-error.log" }
  $cdpReady = $false
  for ($i = 0; $i -lt 40; $i++) {
    try { $null = Invoke-RestMethod "http://127.0.0.1:$cdpPort/json/version" -TimeoutSec 2; $cdpReady = $true; break }
    catch { Start-Sleep -Milliseconds 250 }
  }
  if (-not $cdpReady) { throw 'The local browser remote-debugging endpoint did not start.' }

  Invoke-Checked node.exe @('tests/c4-acceptance.browser.mjs',"$cdpPort","$appPort",$fixtureId)
  $success = $true
  Write-Host 'C4 isolated commerce integration and browser lifecycle checks passed. Only synthetic data in loopback PostgreSQL databases was used.' -ForegroundColor Green
  Write-Host 'The disposable database and browser profile are removed after the checks pass.'
}
finally {
  if ($server) { Stop-ProcessTree $server.Id }
  if ($browser) { Stop-ProcessTree $browser.Id }
  if ($pgStarted) { & $pgctl -D $dataDir -m fast -w stop | Out-Null }
  foreach ($name in $envNames) { [Environment]::SetEnvironmentVariable($name, $oldEnv[$name], 'Process') }
  if ($success) {
    $resolvedTemp = [IO.Path]::GetFullPath($tempRoot)
    $tempBase = [IO.Path]::GetFullPath($env:TEMP).TrimEnd('\') + '\'
    if ($resolvedTemp.StartsWith($tempBase, [StringComparison]::OrdinalIgnoreCase) -and $resolvedTemp -match 'qawam-c4-[a-f0-9]{32}$' -and $resolvedTemp -notmatch '(?i)OneDrive') {
      Remove-Item -LiteralPath $resolvedTemp -Recurse -Force
    } else { Write-Warning "Safety check prevented temporary folder cleanup: $resolvedTemp" }
  } elseif (Test-Path $tempRoot) {
    Write-Warning "The isolated test data was retained for diagnosis at: $tempRoot"
  }
}
