# A12 authenticated browser verification setup

Status: proposed isolated A12 setup; no A12-specific database or accounts have been created. A separate Admin Sidebar verification used its own disposable root/database and synthetic Owner, then stopped them after capturing evidence; it does not count as A12 verification.

## Findings

- An unauthenticated request to the local Admin route redirects to `/admin/login`. The dashboard uses `requireAdmin()`, which reads the session cookie and redirects when `session()` cannot resolve an active owner or staff account. The request made during this investigation had no authenticated browser cookie. A person's existing browser cookie was not inspected.
- Local authentication requires the migrated `admin_users` table, a bcrypt password hash, and `ADMIN_JWT_SECRET` (at least 32 characters). The login form posts to `/api/admin/login`. The server sets an HttpOnly, SameSite=Lax, 12-hour cookie; mutations also require the catalog CSRF header. `npm run db:create-admin -- email name owner|staff` creates accounts with a hidden password prompt. Staff creation requires an existing admin, so create the disposable owner first.
- `.env.local` currently targets remote Neon and has an admin secret. Do not use it for A12 writes or share its values. The local server at port 3000 is using that configuration; leave it untouched.
- PostgreSQL 18 binaries are installed. A prior A12 assessment found the registered `postgresql-x64-18` service stopped and disabled, with an existing data directory at `C:\Program Files\PostgreSQL\18\data`. During the later, separate sidebar setup, an escalated check found a PostgreSQL listener on port 5432; its data identity was not verified and it was not used. Do not start or use the registered service or that data directory for A12.
- Docker is unavailable. `tests/search.browser.mjs` provides a project precedent using Edge's Chrome DevTools Protocol (CDP) on port 9337, but there is no A12 browser script. Edge is installed. The initial sandbox check saw no PostgreSQL listener; the later port-5432 listener remains unverified. The separate sidebar cluster on port 55433 has been stopped. The three database-backed Vitest suites are skipped without their disposable database URLs.
- A documented attempt to initialize the fresh cluster was blocked: sandboxed `initdb` failed while creating its restricted token (Windows errors 87 and 3). The escalated retry could not write to the workspace-scoped credentials path because the elevated process lacked access. The attempt created no cluster, database, or account; its incomplete task-specific files were removed. The existing PostgreSQL service and remote Neon database were not touched.

## Manual setup (Windows Terminal / PowerShell)

Prerequisites: Node.js 22+, installed npm dependencies (`node_modules`), PostgreSQL 18 at the path below, and Microsoft Edge at the path below. Run this in an **approved local Windows Terminal context outside the restricted Codex sandbox**. Use a normal developer account that owns the task temp directory and can run PostgreSQL 18 `initdb`; do not start PowerShell as Administrator unless the local PostgreSQL installation specifically requires it. `initdb` must be able to create its restricted child token. Never use the registered service or its existing `C:\Program Files\PostgreSQL\18\data` directory. All values below are local, disposable credentials. Do not hard-code or print secrets. The temporary init password file is written from a hidden prompt into the ACL-protected temp root and removed immediately after `initdb` succeeds.

Use one dedicated PowerShell tab for database setup and app startup. The stable temp root makes the commands usable from a second tab. If the root already exists, stop and choose a new unique name in all commands; do not overwrite it.

### 1. Create a fresh private temp root

```powershell
$ErrorActionPreference = 'Stop'
$A12Root = Join-Path $env:TEMP 'qawam-a12-manual'
if (Test-Path -LiteralPath $A12Root) { throw "A12 temp root already exists: $A12Root. Choose a new unique name; do not reuse it." }
if (!(Test-Path -LiteralPath '.\node_modules')) {
  npm ci
  if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed; stop here.' }
}
$nodeVersionText = node --version
if ($LASTEXITCODE -ne 0) { throw 'Node.js is unavailable.' }
$nodeVersion = [version]$nodeVersionText.TrimStart('v')
if ($nodeVersion -lt [version]'22.0') { throw 'Use Node.js 22 or newer.' }
foreach ($port in 3187,55433,9337) {
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
    throw "Port $port is already occupied; stop and choose another setup instead of attaching to it."
  }
}
New-Item -ItemType Directory -Path $A12Root | Out-Null
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
icacls $A12Root /inheritance:r /grant:r "$($identity):(OI)(CI)F"
if ($LASTEXITCODE -ne 0) { throw 'Could not restrict the A12 temp directory ACL; stop here.' }
$PgData = Join-Path $A12Root 'pgdata'
$PgBin = 'C:\Program Files\PostgreSQL\18\bin'
$PgInitPasswordFile = Join-Path $A12Root 'pg-init-password.txt'
& "$PgBin\initdb.exe" --version
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL 18 initdb is unavailable at the documented path.' }
```

Enter a new PostgreSQL superuser password without echoing it, and write it only to the ACL-protected temp file. The password remains in this PowerShell process for the later commands; do not print it.

```powershell
$secure = Read-Host 'Choose a disposable local PostgreSQL password' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $PgSuperPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
[IO.File]::WriteAllText($PgInitPasswordFile, $PgSuperPassword, [Text.UTF8Encoding]::new($false))
```

### 2. Initialize and start PostgreSQL on loopback only

```powershell
& "$PgBin\initdb.exe" -D $PgData -U postgres --pwfile=$PgInitPasswordFile `
  --auth-local=scram-sha-256 --auth-host=scram-sha-256 --encoding=UTF8 --no-locale
if ($LASTEXITCODE -ne 0) { throw 'initdb failed; stop here and report the local execution error.' }
Remove-Item -LiteralPath $PgInitPasswordFile -Force
& "$PgBin\pg_ctl.exe" -D $PgData -o '-h 127.0.0.1 -p 55433' `
  -l (Join-Path $A12Root 'postgres.log') start
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL did not start; do not continue.' }
& "$PgBin\pg_ctl.exe" -D $PgData status
if ($LASTEXITCODE -ne 0) { throw 'The fresh cluster did not start from the task-specific data directory.' }
& "$PgBin\pg_isready.exe" -h 127.0.0.1 -p 55433
if ($LASTEXITCODE -ne 0) { throw 'The fresh PostgreSQL cluster is not accepting loopback connections.' }
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 55433 -ErrorAction Stop)
if (!$listeners.Count -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) {
  throw 'PostgreSQL is not listening exclusively on 127.0.0.1:55433; stop it immediately.'
}
& "$PgBin\pg_ctl.exe" -D $PgData status
if ($LASTEXITCODE -ne 0) { throw 'The fresh cluster is not running from the task-specific data directory.' }
$listeners | Select-Object LocalAddress,LocalPort
```

### 3. Create a least-privilege app role and the demo database

Use a separate app-role password. Enter it once here as a hidden prompt, then enter the same password at `psql`'s hidden `\password` prompt. Keep both local passwords in your password manager; do not save them in the repository.

```powershell
$secure = Read-Host 'Choose a disposable qawam_a12_app password' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $A12AppPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$env:PGPASSWORD = $PgSuperPassword
& "$PgBin\psql.exe" -h 127.0.0.1 -p 55433 -U postgres -d postgres
if ($LASTEXITCODE -ne 0) { throw 'Could not create the isolated app role; stop here.' }
```

At the `psql` prompt, enter these lines. `\password` prompts without echoing the new role password:

```text
CREATE ROLE qawam_a12_app LOGIN;
\password qawam_a12_app
\q
```

Create the dedicated database owned by the non-superuser app role. Then set the process-scoped app password and project variables. The generated signing secret is never printed.

```powershell
& "$PgBin\createdb.exe" -h 127.0.0.1 -p 55433 -U postgres -O qawam_a12_app qawam_demo_a12
if ($LASTEXITCODE -ne 0) { throw 'Could not create the isolated demo database; stop here.' }
$env:PGPASSWORD = $A12AppPassword
$env:PGAPPNAME = 'qawam-a12-web'
$encodedPassword = [Uri]::EscapeDataString($A12AppPassword)
$env:NODE_ENV = 'development'
$env:DATABASE_URL = "postgresql://qawam_a12_app:$encodedPassword@127.0.0.1:55433/qawam_demo_a12"
$env:QAWAM_DEMO_CATALOG = '1'
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$env:ADMIN_JWT_SECRET = [BitConverter]::ToString($bytes).Replace('-', '')
$rng.Dispose()
$env:NEXT_PUBLIC_SITE_URL = 'http://127.0.0.1:3187'
$env:NEXT_PUBLIC_INDEXABLE = 'false'

$dbUri = [Uri]$env:DATABASE_URL
if ($dbUri.Scheme -ne 'postgresql' -or $dbUri.Host -ne '127.0.0.1' -or $dbUri.Port -ne 55433 -or $dbUri.AbsolutePath -ne '/qawam_demo_a12') {
  throw 'DATABASE_URL is not the isolated A12 database; do not run migrations.'
}
Write-Host 'Verified database target: postgresql at 127.0.0.1:55433/qawam_demo_a12 (credentials redacted).'
$databaseIdentity = & "$PgBin\psql.exe" -X -w -h 127.0.0.1 -p 55433 -U qawam_a12_app -d qawam_demo_a12 -Atc `
  "SELECT current_database() || '|' || host(inet_server_addr()) || '|' || inet_server_port();"
if ($LASTEXITCODE -ne 0 -or $databaseIdentity -ne 'qawam_demo_a12|127.0.0.1|55433') {
  throw 'PostgreSQL did not confirm the exact isolated app database target.'
}

# Confirm that loading the repository's local env file does not override the
# process-scoped loopback URL before running any database command.
node -e "process.loadEnvFile('.env.local'); const u=URL.parse(process.env.DATABASE_URL||''); if(!u||u.protocol!=='postgresql:'||u.hostname!=='127.0.0.1'||u.port!=='55433'||u.pathname!=='/qawam_demo_a12'||u.search||u.hash) throw Error('Unsafe A12 database target; stop before connecting'); console.log('Env precedence check passed: local A12 target only; credentials redacted')"
```

### 4. Migrate, seed synthetic data, and create disposable accounts

Run from the project root in the **same PowerShell process** so these process-scoped variables override `.env.local` for the child commands. Do not edit `.env.local`.

```powershell
npm run db:migrate
if ($LASTEXITCODE -ne 0) { throw 'Migration failed; stop here.' }
npm run db:seed-demo
if ($LASTEXITCODE -ne 0) { throw 'Synthetic demo seed failed; stop here.' }
npm run db:create-admin -- owner-a12@example.test 'A12 Disposable Owner' owner
if ($LASTEXITCODE -ne 0) { throw 'Owner account creation failed; do not continue to Staff.' }
npm run db:create-admin -- staff-a12@example.test 'A12 Disposable Staff' staff
if ($LASTEXITCODE -ne 0) { throw 'Staff account creation failed; stop here.' }
```

The existing CLI asks twice for each account's password using its hidden terminal prompt. Choose unique throwaway passwords. Create Owner first, then Staff. Do not use credentials from Preview, Production, or `.env.local`.

### 5. Start the app on port 3187 and prove its database target

Before startup, fail closed unless the exact target and unused port are present:

```powershell
$dbUri = [Uri]$env:DATABASE_URL
if ($dbUri.Host -ne '127.0.0.1' -or $dbUri.Port -ne 55433 -or $dbUri.AbsolutePath -ne '/qawam_demo_a12') {
  throw 'Unsafe DATABASE_URL; refusing to start the A12 app.'
}
if (Get-NetTCPConnection -State Listen -LocalPort 3187 -ErrorAction SilentlyContinue) {
  throw 'Port 3187 is already occupied; do not attach to that server.'
}
npm run dev -- --hostname 127.0.0.1 --port 3187
```

In a second PowerShell tab, verify the running app reads the seeded catalog, then confirm its PostgreSQL connection is attached to the isolated database. These commands do not display credentials:

```powershell
$PgBin = 'C:\Program Files\PostgreSQL\18\bin'
$response = Invoke-WebRequest -Uri 'http://127.0.0.1:3187/api/products' -UseBasicParsing
if ($response.StatusCode -ne 200) { throw 'The local catalog endpoint did not respond successfully.' }
$catalog = $response.Content | ConvertFrom-Json
if ($catalog.total -lt 1) { throw 'The API did not return the synthetic seeded catalog.' }
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 55433 -ErrorAction Stop)
if (@($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count) { throw 'Database listener is not loopback-only.' }
$secure = Read-Host 'Re-enter the disposable PostgreSQL superuser password' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $pgSuperPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$env:PGPASSWORD = $pgSuperPassword
$query = "SELECT datname || '|' || host(client_addr) || '|' || application_name FROM pg_stat_activity WHERE datname = 'qawam_demo_a12' AND client_addr = '127.0.0.1' AND application_name = 'qawam-a12-web' AND pid <> pg_backend_pid();"
$deadline = (Get-Date).AddSeconds(20)
$appConnections = @()
do {
  Invoke-WebRequest -Uri 'http://127.0.0.1:3187/api/products' -UseBasicParsing | Out-Null
  $appConnections = @(& "$PgBin\psql.exe" -h 127.0.0.1 -p 55433 -U postgres -d qawam_demo_a12 -Atc $query)
  if ($LASTEXITCODE -ne 0) { throw 'Could not inspect the isolated PostgreSQL activity; stop here.' }
  if (!$appConnections.Count) { Start-Sleep -Milliseconds 250 }
} while (!$appConnections.Count -and (Get-Date) -lt $deadline)
if (!$appConnections.Count) { throw 'No qawam-a12-web connection from the app was found in the isolated database.' }
$appConnections
Write-Host 'App endpoint returned synthetic catalog data; its live PostgreSQL session is qawam_demo_a12 on 127.0.0.1:55433.'
```

The app must be started from the first tab where `DATABASE_URL` was checked and set. `server/db/index.ts` constructs its PostgreSQL pool from that process variable; `PGAPPNAME=qawam-a12-web` labels its live session for this check. The loopback demo guard also requires `NODE_ENV=development`, `QAWAM_DEMO_CATALOG=1`, host `127.0.0.1`, and the `qawam_demo_` database prefix. Do not rely on a second tab's environment to start the app.

### 6. Launch a separate Edge profile with CDP

Run in a third PowerShell tab. This uses a new profile directory and binds CDP to loopback; it does not inspect or reuse the personal Edge profile. Keep the window open for the developer's manual scenarios.

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$profile = Join-Path $env:TEMP 'qawam-a12-manual\edge-profile'
if (!(Test-Path -LiteralPath $edge)) { throw 'Microsoft Edge was not found at the documented path.' }
if (Test-Path -LiteralPath $profile) { throw 'A12 Edge profile already exists; do not reuse it.' }
if (Get-NetTCPConnection -State Listen -LocalPort 9337 -ErrorAction SilentlyContinue) {
  throw 'CDP port 9337 is occupied; do not attach to the existing browser.'
}
& $edge "--user-data-dir=$profile" '--remote-debugging-address=127.0.0.1' `
  '--remote-debugging-port=9337' '--no-first-run' 'http://127.0.0.1:3187/admin/login'
```

After Edge starts, in another tab, confirm both the listener and CDP endpoint:

```powershell
$cdpListeners = @(Get-NetTCPConnection -State Listen -LocalPort 9337 -ErrorAction Stop)
if (!$cdpListeners.Count -or @($cdpListeners | Where-Object LocalAddress -ne '127.0.0.1').Count) {
  throw 'CDP is not bound exclusively to 127.0.0.1:9337.'
}
(Invoke-RestMethod -Uri 'http://127.0.0.1:9337/json/version').Browser
```

The project convention is the CDP WebSocket flow in `tests/search.browser.mjs`; it connects to `http://127.0.0.1:9337/json/new?about:blank`. That script does not cover A12. This guide does not claim or perform browser verification; manually sign in with the disposable accounts until an A12-specific browser test is available.

### 7. Manual A12 acceptance checklist

Use only the Owner and Staff accounts created in `qawam_demo_a12`. Run the applicable editor checks once per role. Use the seeded `whey-isolate` product and record the original English title, country value, and one variant's pack amount/unit before editing. Make no changes to real catalog records.

For **each role**:

1. Sign in and confirm the Admin shell shows the expected role. Open `/admin/products/whey-isolate` and change the English title without saving.
2. Click the Admin Overview link. When the unsaved-changes confirmation appears, choose **Stay**. Confirm the editor route and changed title remain.
3. Navigate again and choose **Leave**. Reopen the product and confirm the original title remains; this checks that discard did not persist the edit.
4. Enter 101 characters in Country and save. Confirm the failed save leaves those characters in the input. Activate the `product.country` error action; confirm focus moves to Country and the field is brought into view. Restore the original country value and confirm that issue disappears before resaving.
5. On a variant, set pack unit to `count` and pack amount to `1.5`, then save. This should trigger the schema's parent path `product.variants.0.pack`. Activate that issue action and confirm focus moves to the pack amount control and scrolls it into view. Restore the recorded pack amount and unit; confirm the parent issue disappears, then save and reload to confirm recovery.
6. Confirm valid catalog editing remains available for the role. Use only these synthetic records; do not enter supplier or commercial information.

For the **Owner/Staff authorization boundary**:

1. As Owner, open `/admin/attributes` and verify the category assignment controls are present. Save the existing `protein-powders` assignment unchanged; this tests the owner-authorized path without changing the assignment value.
2. In Edge DevTools Network, note that request's URL, JSON body, and `x-requested-with` header. Do not copy or expose cookies.
3. Sign in as Staff and confirm the attribute controls are absent. Replay the same request from the Console using the observed URL/body/header; expect HTTP 403 with `OWNER_REQUIRED`. Confirm the assignment remains unchanged.

Record each result separately for Owner and Staff in the checklist. If a result differs, stop, preserve the isolated environment for investigation, and record the exact response or UI state before cleanup.

### 8. Safe shutdown and cleanup

First record the actual verification results in the checklist. Stop the app with **Ctrl+C** in its terminal, close the separate A12 Edge window, then stop only the cluster whose data directory is under the exact temp root:

```powershell
$A12Root = Join-Path $env:TEMP 'qawam-a12-manual'
$PgData = Join-Path $A12Root 'pgdata'
$tempPath = (Resolve-Path -LiteralPath $env:TEMP).Path
$resolvedRoot = (Resolve-Path -LiteralPath $A12Root).Path
$resolvedData = (Resolve-Path -LiteralPath $PgData).Path
if ((Split-Path -Parent $resolvedRoot) -ne $tempPath -or
    (Split-Path -Leaf $resolvedRoot) -ne 'qawam-a12-manual' -or
    (Split-Path -Parent $resolvedData) -ne $resolvedRoot -or
    (Split-Path -Leaf $resolvedData) -ne 'pgdata' -or
    (Split-Path -Leaf (Split-Path -Parent $resolvedData)) -ne 'qawam-a12-manual') {
  throw 'Refusing to stop an unrecognized PostgreSQL data directory.'
}
$pgCtl = 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe'
& $pgCtl -D $PgData stop -m fast
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL did not stop cleanly; do not remove the temp directory.' }
if (Get-NetTCPConnection -State Listen -LocalPort 55433 -ErrorAction SilentlyContinue) {
  throw 'Port 55433 is still listening; do not remove the temp directory.'
}
```

Do not remove the environment until results are recorded and reviewed. When cleanup is authorized, verify the resolved root and type the exact confirmation before deleting **only** the task-specific temp directory:

```powershell
$A12Root = Join-Path $env:TEMP 'qawam-a12-manual'
$tempPath = (Resolve-Path -LiteralPath $env:TEMP).Path
$resolvedRoot = (Resolve-Path -LiteralPath $A12Root).Path
if ((Split-Path -Parent $resolvedRoot) -ne $tempPath -or
    (Split-Path -Leaf $resolvedRoot) -ne 'qawam-a12-manual') {
  throw 'Refusing to remove a path outside the A12 temp directory.'
}
if ((Read-Host 'After documenting results, type DELETE qawam-a12-manual to remove this disposable environment') -cne 'DELETE qawam-a12-manual') {
  throw 'Cleanup cancelled.'
}
if ((Get-NetTCPConnection -State Listen -LocalPort 3187,9337,55433 -ErrorAction SilentlyContinue).Count) {
  throw 'A12 app, browser, or database port remains active; stop all processes before cleanup.'
}
Remove-Item -LiteralPath $resolvedRoot -Recurse -Force
```

## Provisioning status and remaining work

A12's documented environment remains unprovisioned. A separate sidebar-only environment was created under `%TEMP%\qawam-admin-sidebar-20261208`, using database `qawam_demo_sidebar`, and stopped after the browser run; its synthetic account and screenshots are not A12 editor/authorization evidence. The previous sandbox attempt failed because `initdb` could not create/re-execute its restricted Windows token (errors 87 and 3); an escalated attempt could not access the sandbox-owned workspace path. Do not retry in that context. Run the commands above only from an approved local Windows execution context with PostgreSQL `initdb` token creation permission and access to a fresh `%TEMP%` directory. Do not use the existing PostgreSQL service/data directory, Neon, or production. A12 remains open; this runbook is not verification evidence.
