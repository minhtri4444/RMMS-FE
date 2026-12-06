# Nap file dump tu db-export.ps1 vao Postgres 17 trong Docker (mac dinh container rmms-pg, cong 55432, volume rmms-pgdata).
# Dung: powershell -ExecutionPolicy Bypass -File db-import.ps1 -DumpPath D:\Downloads\rmms-local-20261206.dump
# Chi nap vao database rmms con trong; khong xoa gi. Muon nap lai: xoa container va volume (script se in lenh).
param(
    [Parameter(Mandatory = $true)][string]$DumpPath,
    [string]$Name = 'rmms-pg',
    [int]$Port = 55432
)
$ErrorActionPreference = 'Stop'
# stdin cho docker: UTF-8 khong BOM (PowerShell mac dinh co the them BOM).
$OutputEncoding = New-Object Text.UTF8Encoding($false)
if ([Console]::InputEncoding.GetPreamble().Length) { [Console]::InputEncoding = $OutputEncoding }
$volume = $(if ($Name -eq 'rmms-pg') { 'rmms-pgdata' } else { "$Name-pgdata" })

# Chay docker; loi thi dung. SQL va lenh co dau nhay dua qua stdin de khong bi PowerShell doi dau nhay.
function Invoke-Docker([string[]]$DockerArgs, [string]$Stdin) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try {
        if ($Stdin) { $out = $Stdin.Replace("`r", '') | & docker @DockerArgs 2>&1 | ForEach-Object { "$_" } }
        else { $out = & docker @DockerArgs 2>&1 | ForEach-Object { "$_" } }
    } finally { $ErrorActionPreference = $old }
    if ($LASTEXITCODE -ne 0) { throw ("docker {0} loi: {1}" -f $DockerArgs[0], ($out -join ' ')) }
    return $out
}

function Test-Docker([string[]]$DockerArgs) {
    try { Invoke-Docker $DockerArgs | Out-Null; return $true } catch { return $false }
}

function Invoke-Sql([string]$Database, [string]$Sql) {
    Invoke-Docker @('exec', '-i', $Name, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', $Database) $Sql
}

if (-not (Test-Path $DumpPath -PathType Leaf)) { throw "Khong thay file $DumpPath" }
$DumpPath = (Resolve-Path $DumpPath).Path
if (-not (Test-Docker @('info'))) { throw 'Docker chua chay. Mo Docker Desktop roi chay lai.' }

if (-not (Test-Docker @('inspect', $Name))) {
    if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) { throw "Cong $Port dang co chuong trinh khac dung." }
    Write-Output "Tao container $Name (127.0.0.1:$Port, volume $volume)..."
    Invoke-Docker @('run', '-d', '--name', $Name, '-p', "127.0.0.1:${Port}:5432", '-v', "${volume}:/var/lib/postgresql/data",
        '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-e', 'POSTGRES_DB=rmms', 'postgres:17') | Out-Null
}
elseif ((Invoke-Docker @('inspect', '-f', '{{.State.Running}}', $Name)) -ne 'true') {
    Invoke-Docker @('start', $Name) | Out-Null
}
$hostPort = ((Invoke-Docker @('port', $Name, '5432/tcp')) | Select-Object -First 1) -replace '^.*:', ''

# Kiem qua TCP: luc khoi tao lan dau Postgres chay tam chi tren socket roi moi khoi dong that.
$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
    $ready = Test-Docker @('exec', $Name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres')
    if (-not $ready) { Start-Sleep -Seconds 1 }
}
if (-not $ready) { throw "$Name chua san sang sau 60 giay. Xem: docker logs $Name" }

if (-not (Invoke-Sql 'postgres' "SELECT 1 FROM pg_database WHERE datname = 'rmms';")) { Invoke-Sql 'postgres' 'CREATE DATABASE rmms;' | Out-Null }
$tables = (Invoke-Sql 'rmms' "SELECT count(*) FROM pg_tables WHERE schemaname = 'public';") | Select-Object -First 1
if ($tables -ne '0') {
    Write-Output "Database rmms trong $Name da co $tables bang. Khong nap de. Muon nap lai tu dau (MAT HET du lieu cu):"
    Write-Output "  docker rm -f $Name"
    Write-Output "  docker volume rm $volume"
    Write-Output '  roi chay lai lenh nay.'
    exit 1
}

# Role cua Supabase ma schema goc tham chieu (rmms-pg cung co); quyen khong chep (--no-privileges).
Invoke-Sql 'rmms' @'
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role', 'supabase_admin'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %I', r); END IF;
  END LOOP;
END $$;
'@ | Out-Null

# Bo muc schema public (da co san) khoi danh sach restore, nhu tool clone cua backend.
$dump = '/tmp/rmms-import.dump'; $list = '/tmp/rmms-import.list'
Write-Output 'Dang nap du lieu...'
Invoke-Docker @('cp', $DumpPath, "${Name}:$dump") | Out-Null
try {
    $restore = @"
set -e
pg_restore -l $dump | grep -Ev '^[0-9]+; [0-9]+ [0-9]+ (SCHEMA - public|COMMENT - SCHEMA public|ACL - SCHEMA public|DEFAULT ACL )' > $list
pg_restore -U postgres -d rmms --no-owner --no-privileges --single-transaction --exit-on-error -L $list $dump
exit

"@
    Invoke-Docker @('exec', '-i', $Name, 'sh', '-s') $restore | Out-Null
}
finally { Invoke-Docker @('exec', $Name, 'rm', '-f', $dump, $list) | Out-Null }

$counts = Invoke-Sql 'rmms' @'
BEGIN TRANSACTION READ ONLY;
SELECT 'Bang: ' || count(*) FROM pg_tables WHERE schemaname = 'public';
SELECT 'Robot: ' || count(*) FROM public."Robots";
SELECT 'Tang: ' || count(*) FROM public."Zones";
SELECT 'Tai khoan: ' || count(*) FROM public."Users";
ROLLBACK;
'@
Write-Output 'Nap xong.'
$counts | Where-Object { $_ -match ': ' } | ForEach-Object { "  $_" }
Write-Output "User Secrets ConnectionStrings:LocalConnection = Host=127.0.0.1;Port=$hostPort;Database=rmms;Username=postgres"
