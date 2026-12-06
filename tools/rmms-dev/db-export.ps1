# Xuat database rmms trong container rmms-pg ra file dump (custom) de gui cho nhom; nap bang db-import.ps1.
# Dung: powershell -ExecutionPolicy Bypass -File db-export.ps1
# Chi doc: pg_dump chay voi default_transaction_read_only. Bang RefreshTokens chi lay cau truc.
# File dump co mat khau da bam: gui rieng, khong commit.
param([string]$Name = 'rmms-pg', [string]$OutDir = 'D:\RMMS\_share')
$ErrorActionPreference = 'Stop'
# stdin cho docker: UTF-8 khong BOM (PowerShell mac dinh co the them BOM).
$OutputEncoding = New-Object Text.UTF8Encoding($false)
if ([Console]::InputEncoding.GetPreamble().Length) { [Console]::InputEncoding = $OutputEncoding }

# Chay docker; loi thi dung. Lenh co dau nhay (SQL, ten bang) dua qua stdin de khong bi PowerShell doi dau nhay.
# Script cho sh ket thuc bang exit: PowerShell them CRLF vao cuoi stdin.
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

function Wait-Postgres([string]$Container) {
    for ($i = 0; $i -lt 60; $i++) {
        if (Test-Docker @('exec', $Container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'rmms')) { return }
        Start-Sleep -Seconds 1
    }
    throw "$Container chua san sang sau 60 giay. Xem: docker logs $Container"
}

if (-not (Test-Docker @('info'))) { throw 'Docker chua chay. Mo Docker Desktop roi chay lai.' }
try { $state = Invoke-Docker @('inspect', '-f', '{{.State.Running}}', $Name) } catch { throw "Khong co container $Name." }

$OutDir = [IO.Path]::GetFullPath($OutDir)
if ($OutDir -split '[\\/]' -contains '_db-dump') { throw 'Khong ghi vao thu muc _db-dump. Chon thu muc khac.' }
$file = Join-Path $OutDir ('rmms-local-{0}.dump' -f (Get-Date -Format 'yyyyMMdd'))
if (Test-Path $file) { throw "Da co $file. Xoa hoac doi ten file cu roi chay lai." }
New-Item -ItemType Directory -Force $OutDir | Out-Null

$started = $state -ne 'true'
if ($started) { Invoke-Docker @('start', $Name) | Out-Null }
try {
    Wait-Postgres $Name
    $sql = @'
BEGIN TRANSACTION READ ONLY;
SELECT count(*) FROM public."RobotCommandOutbox" WHERE "Status" IN ('PENDING','PROCESSING');
ROLLBACK;
'@
    $pending = (Invoke-Docker @('exec', '-i', $Name, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'rmms') $sql |
        Where-Object { $_ -match '^\d+$' } | Select-Object -First 1)
    if ($pending -ne '0') { Write-Warning "Outbox con $pending lenh cho gui: ben nhan se gui lai cac lenh nay khi chay backend." }

    $tmp = '/tmp/rmms-export.dump'
    $dump = "pg_dump -U postgres -d rmms -Fc -n public --no-owner --no-privileges --exclude-table-data='public.""RefreshTokens""' -f $tmp`nexit`n"
    Invoke-Docker @('exec', '-i', '-e', 'PGOPTIONS=-c default_transaction_read_only=on', $Name, 'sh', '-s') $dump | Out-Null
    try { Invoke-Docker @('cp', "${Name}:$tmp", $file) | Out-Null }
    finally { Invoke-Docker @('exec', $Name, 'rm', '-f', $tmp) | Out-Null }
}
finally {
    if ($started) { Invoke-Docker @('stop', $Name) | Out-Null }
}

Write-Output ('Da xuat: {0} ({1:N1} MB)' -f $file, ((Get-Item $file).Length / 1MB))
Write-Output 'Gui file rieng cho tung ban (co mat khau da bam). Ben nhan chay: db-import.ps1 -DumpPath <file>'
