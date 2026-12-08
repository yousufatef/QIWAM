$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $repoRoot '.env.local'
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
$backupRoot = Join-Path $env:LOCALAPPDATA 'Qawam\NeonBackups'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path $backupRoot "neondb-before-unify-$stamp.dump"

if (-not (Test-Path -LiteralPath $envFile)) { throw '.env.local is missing; refusing to guess a database target.' }
$lines = Get-Content -LiteralPath $envFile
function Read-EnvValue([string]$name) {
  $line = $lines | Where-Object { $_ -match "^\s*$name\s*=" } | Select-Object -First 1
  if (-not $line) { return $null }
  $value = ($line -replace '^\s*[^=]+=\s*', '').Trim()
  if ($value.Length -ge 2 -and (($value[0] -eq '"' -and $value[$value.Length - 1] -eq '"') -or ($value[0] -eq "'" -and $value[$value.Length - 1] -eq "'"))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

$rawUrl = Read-EnvValue 'DATABASE_URL'
$branchPin = Read-EnvValue 'QAWAM_NEON_DEMO_BRANCH'
$targetPin = Read-EnvValue 'QAWAM_NEON_DEMO_TARGET'
$demo = Read-EnvValue 'QAWAM_NEON_DEMO'
if (-not $rawUrl -or -not $branchPin -or $branchPin -notmatch '^[a-f0-9]{64}$' -or -not $targetPin -or $targetPin -notmatch '^[a-f0-9]{64}$' -or $demo -ne '1') {
  throw 'Neon demo pins are incomplete; refusing to connect.'
}

$uri = [uri]$rawUrl
$databaseName = $uri.AbsolutePath.TrimStart('/')
if ($uri.Scheme -notin @('postgresql', 'postgres') -or $uri.Host -notmatch '\.neon\.tech$' -or $databaseName -ne 'neondb' -or $uri.Query -match '(^|&)options=') {
  throw 'Configured target is not the expected pinned Neon neondb target; refusing to connect.'
}
$endpointMaterial = "$($uri.Host)|$(if ($uri.IsDefaultPort) { '5432' } else { $uri.Port })|$($uri.AbsolutePath)"
$endpointHash = [BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($endpointMaterial))).Replace('-', '').ToLowerInvariant()
if ($endpointHash -ne $targetPin) { throw 'Endpoint pin mismatch; refusing to connect.' }

$userInfo = $uri.UserInfo -split ':', 2
if ($userInfo.Count -ne 2) { throw 'DATABASE_URL has no usable credentials; refusing to connect.' }
$pgUser = [uri]::UnescapeDataString($userInfo[0])
$env:PGPASSWORD = [uri]::UnescapeDataString($userInfo[1])
$env:PGSSLMODE = 'require'
$env:PGAPPNAME = 'qawam-neon-prechange-backup'
$env:PGCONNECT_TIMEOUT = '15'

$pgDump = Join-Path $pgBin 'pg_dump.exe'
$pgRestore = Join-Path $pgBin 'pg_restore.exe'
$psql = Join-Path $pgBin 'psql.exe'
foreach ($tool in @($pgDump, $pgRestore, $psql)) { if (-not (Test-Path -LiteralPath $tool)) { throw "Required PostgreSQL tool missing: $tool" } }
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

try {
  $query = "select coalesce(current_setting('neon.branch_id', true), ''), current_schema(), (select count(*) from catalog_products where payload->>'demoFixture'='neon-development-v1')"
  $identity = & $psql -X -A -t -v ON_ERROR_STOP=1 --host $uri.Host --port $(if ($uri.IsDefaultPort) { 5432 } else { $uri.Port }) --username $pgUser --dbname $databaseName --command $query
  if ($LASTEXITCODE -ne 0) { throw 'Read-only branch/catalog verification failed.' }
  $parts = ($identity | Out-String).Trim() -split '\|'
  if ($parts.Count -ne 3 -or -not $parts[0] -or $parts[1] -ne 'public') { throw 'Connected database has no verifiable Neon branch identity in public schema.' }
  $branchHash = [BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($parts[0]))).Replace('-', '').ToLowerInvariant()
  if ($branchHash -ne $branchPin) { throw 'Live Neon branch does not match the configured branch pin.' }
  if ([int]$parts[2] -ne 27) { throw "Pinned branch contains $($parts[2]) demo products, expected 27." }

  & $pgDump --format=custom --no-owner --no-acl --file $backupPath --host $uri.Host --port $(if ($uri.IsDefaultPort) { 5432 } else { $uri.Port }) --username $pgUser --dbname $databaseName
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE." }

  $archiveListing = & $pgRestore --list $backupPath 2>&1
  if ($LASTEXITCODE -ne 0 -or -not $archiveListing) { throw 'Backup archive verification failed.' }

  $hash = Get-FileHash -LiteralPath $backupPath -Algorithm SHA256
  $size = (Get-Item -LiteralPath $backupPath).Length
  Write-Output "Backup verified: $backupPath"
  Write-Output "Database: neondb; configured branch pin matched; demo products: 27; schema: public"
  Write-Output "Archive bytes: $size; SHA256: $($hash.Hash.ToLowerInvariant())"
} catch {
  if (Test-Path -LiteralPath $backupPath) {
    if ((Get-Item -LiteralPath $backupPath).Length -eq 0) { Remove-Item -LiteralPath $backupPath -Force }
    else { Write-Output "Non-empty backup retained for diagnosis: $backupPath" }
  }
  throw
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PGSSLMODE -ErrorAction SilentlyContinue
  Remove-Item Env:PGAPPNAME -ErrorAction SilentlyContinue
  Remove-Item Env:PGCONNECT_TIMEOUT -ErrorAction SilentlyContinue
}
