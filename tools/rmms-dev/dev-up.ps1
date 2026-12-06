# RMMS - chay nen: Mosquitto (service), backend 5224, AI 8000, frontend 5173.
# Dung: powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1   (tat: dev-down.ps1)
# Mo them Webots theo tang, chay ngay: dev-up.ps1 -Webots F3   hoac   -Webots F2,F3
# Database: -Db Local (mac dinh, Postgres 17 trong Docker 'rmms-pg', LocalConnection) hoac -Db Supabase (DefaultConnection, ban thu).
# Log va file pid: D:\RMMS\_logs. Khong in bi mat. Khong bao gio dung SharedConnection.
# SharedConnection chi de so sanh: -Db Supabase bat buoc co; -Db Local thieu thi canh bao va chi chay voi Postgres 127.0.0.1.
param([string[]]$Webots = @(), [ValidateSet('Local', 'Supabase')][string]$Db = 'Local')
$connName = $(if ($Db -eq 'Local') { 'LocalConnection' } else { 'DefaultConnection' })
$Webots = @($Webots -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$logs = Join-Path $root '_logs'
$be   = Join-Path $root 'FA26SE205-GFA26SE191-Robot-Mission-MS-BE'
$sim  = Join-Path $root 'FA26SE205-GFA26SE191-RMMS-Simulator-AI'
$fe   = Join-Path $root 'capstone-project'
New-Item -ItemType Directory -Force $logs | Out-Null

function Get-Listener([int]$Port) {
    Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
}

# Chan chay nham len database chung. Chi so sanh trong bo nho, khong in gia tri.
function Get-ConnPart([string]$Conn, [string[]]$Names) {
    foreach ($p in $Conn.Split(';')) {
        $i = $p.IndexOf('=')
        if ($i -gt 0 -and $Names -contains $p.Substring(0, $i).Trim().ToLower()) { return $p.Substring($i + 1).Trim().ToLower() }
    }
    return ''
}
function Assert-TrialDatabase {
    foreach ($v in @('ConnectionStrings__DefaultConnection', 'ConnectionStrings__LocalConnection', 'Database__ConnectionName')) {
        if ([Environment]::GetEnvironmentVariable($v)) { throw "Bien moi truong $v dang ghi de cau hinh. Bo bien nay roi chay lai." }
    }
    $file = Join-Path $env:APPDATA 'Microsoft\UserSecrets\fb9f8ab8-2b05-4cf6-afdf-73e509c2dfcc\secrets.json'
    if (-not (Test-Path $file)) { throw 'Chua co User Secrets cua Api.' }
    $s = Get-Content $file -Raw -Encoding UTF8 | ConvertFrom-Json
    $d = $s."ConnectionStrings:$connName"
    $r = $s.'ConnectionStrings:SharedConnection'
    if (-not $d) { throw "ConnectionStrings:${connName}: chua co." }
    if (-not $r) {
        if ($Db -ne 'Local') { throw "ConnectionStrings:SharedConnection: chua co nen khong chung minh duoc $connName khong phai database chung. Dung." }
        # Khong co chuoi database chung de so: chi chap nhan Postgres tren chinh may nay.
        if ((Get-ConnPart $d @('host', 'server')) -notin @('127.0.0.1', 'localhost', '::1')) { throw "${connName}: khong tro vao 127.0.0.1. Dung." }
        Write-Warning 'Chua co ConnectionStrings:SharedConnection: khong so duoc voi database chung, chi kiem LocalConnection tro vao 127.0.0.1.'
        return
    }
    $keys = @(@('host','server'), @('username','user id','user','userid'), @('database','db'))
    $dp = $keys | ForEach-Object { Get-ConnPart $d $_ }
    $rp = $keys | ForEach-Object { Get-ConnPart $r $_ }
    if (-not $dp[0] -or -not $dp[1] -or -not $rp[0] -or -not $rp[1]) { throw 'Khong doc duoc host/user cua mot trong hai chuoi ket noi. Dung.' }
    if (($dp -join '|') -eq ($rp -join '|')) { throw "$connName trung SharedConnection. Dung, khong chay backend." }
    Write-Output "Database: $connName (khac SharedConnection)."
}

# Postgres cuc bo: container giu du lieu trong volume rmms-pgdata; dev-down chi dung container.
function Start-LocalDatabase {
    $state = & docker inspect -f '{{.State.Running}}' rmms-pg 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw ('Chua co container rmms-pg. Tao va nap du lieu: capstone-project\tools\rmms-dev\db-import.ps1 -DumpPath <file> ' +
            '(docs/07 muc 3).')
    }
    if ($state -ne 'true') { & docker start rmms-pg | Out-Null }
    for ($i = 0; $i -lt 30; $i++) {
        & docker exec rmms-pg pg_isready -U postgres -d rmms 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Output 'postgres: rmms-pg san sang, cong 55432.'; return }
        Start-Sleep -Seconds 1
    }
    throw 'rmms-pg chua san sang sau 30 giay. Xem docker logs rmms-pg.'
}

function Start-Part([string]$Name, [int]$Port, [string]$Exe, [string]$ArgLine, [string]$Dir, [hashtable]$Vars = @{}, [int]$WaitSec = 60) {
    $busy = Get-Listener $Port
    if ($busy) {
        Write-Output ("{0}: cong {1} dang bi chiem boi PID {2} -> khong chay them." -f $Name, $Port, $busy.OwningProcess)
        return
    }
    $old = @{}
    foreach ($k in $Vars.Keys) { $old[$k] = [Environment]::GetEnvironmentVariable($k); [Environment]::SetEnvironmentVariable($k, $Vars[$k]) }
    try {
        $p = Start-Process -FilePath $Exe -ArgumentList $ArgLine -WorkingDirectory $Dir -WindowStyle Hidden -PassThru `
            -RedirectStandardOutput (Join-Path $logs "$Name.log") -RedirectStandardError (Join-Path $logs "$Name.err.log")
    } finally {
        foreach ($k in $Vars.Keys) { [Environment]::SetEnvironmentVariable($k, $old[$k]) }
    }
    # Luu ca gio bat dau de dev-down khong dung nham tien trinh da tai su dung PID.
    @{ pid = $p.Id; start = $p.StartTime.ToUniversalTime().ToString('o'); port = $Port } | ConvertTo-Json |
        Out-File (Join-Path $logs "$Name.pid.json") -Encoding utf8
    for ($i = 0; $i -lt $WaitSec; $i++) {
        if (Get-Listener $Port) { Write-Output ("{0}: dang nghe cong {1}." -f $Name, $Port); return }
        if ($p.HasExited) { break }
        Start-Sleep -Seconds 1
    }
    Write-Warning ("{0}: chua nghe cong {1}. Xem {2}\{0}.log va {0}.err.log" -f $Name, $Port, $logs)
    $script:failed = $true
}

$failed = $false
Assert-TrialDatabase
if ($Db -eq 'Local') { Start-LocalDatabase }

# --- Mosquitto: dung service da cai, khong chay docker compose ---
$svc = Get-Service mosquitto -ErrorAction SilentlyContinue
if (-not $svc) { throw 'Khong thay service mosquitto (D:\Mosquitto).' }
if ($svc.Status -ne 'Running') {
    $busy = Get-Listener 1883
    if ($busy) { throw ("Cong 1883 dang do PID {0} giu (docker compose?). Tat no truoc." -f $busy.OwningProcess) }
    try { Start-Service mosquitto } catch { throw 'Khong bat duoc service mosquitto: mo PowerShell bang quyen Administrator roi chay Start-Service mosquitto.' }
}
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='mosquitto'").ProcessId
$other = Get-NetTCPConnection -State Listen -LocalPort 1883 -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -ne $servicePid }
if ($other) { throw ("Broker thu hai dang nghe 1883 (PID {0}). Chi chay mot broker." -f $other[0].OwningProcess) }
Write-Output 'mosquitto: service dang chay, cong 1883.'
# Service khong ghi log ra file; _logs\mqtt.log la moi tin rmms/# nghe duoc.
$subFile = Join-Path $logs 'mqtt.pid.json'
$running = $false
if (Test-Path $subFile) {
    $info = Get-Content $subFile -Raw | ConvertFrom-Json
    $q = Get-Process -Id $info.pid -ErrorAction SilentlyContinue
    $running = $q -and $q.ProcessName -eq 'mosquitto_sub'
}
if (-not $running) {
    $p = Start-Process 'D:\Mosquitto\mosquitto_sub.exe' -ArgumentList '-h 127.0.0.1 -t "rmms/#" -v' -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'mqtt.log') -RedirectStandardError (Join-Path $logs 'mqtt.err.log')
    @{ pid = $p.Id; start = $p.StartTime.ToUniversalTime().ToString('o'); port = 0 } | ConvertTo-Json | Out-File $subFile -Encoding utf8
}

Start-Part 'backend' 5224 'dotnet' 'run --project RobotMissionMS.Api --launch-profile http' $be `
    @{ 'Database__ConnectionName' = $connName; 'Mqtt__Enabled' = 'true'; 'Logging__LogLevel__Microsoft.EntityFrameworkCore.Database.Command' = 'Warning' } 180

Start-Part 'ai' 8000 'python' '-u ai-scheduler/server.py' $sim @{ 'PYTHONUTF8' = '1' } 30

if (-not (Test-Path (Join-Path $fe 'node_modules\.bin\vite.cmd'))) {
    Write-Output 'frontend: npm install...'
    $n = Start-Process 'cmd.exe' '/d /c npm install' -WorkingDirectory $fe -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'npm-install.log') -RedirectStandardError (Join-Path $logs 'npm-install.err.log')
    if ($n.ExitCode -ne 0) { throw "npm install loi, xem $logs\npm-install.err.log" }
}
# VITE_USE_MOCK doc tu capstone-project\.env.local (khong co file: mock).
Start-Part 'frontend' 5173 'cmd.exe' '/d /c npm run dev -- --port 5173 --strictPort' $fe @{} 60

# Moi tang mot cua so Webots; log controller o simulator\logs (RMMS_LOG=1).
foreach ($floor in $Webots) {
    $world = Join-Path $sim "simulator\worlds\rmms_$floor.wbt"
    if (-not (Test-Path $world)) { Write-Warning "webots-${floor}: khong co $world"; $failed = $true; continue }
    $file = Join-Path $logs "webots-$floor.pid.json"
    if (Test-Path $file) {
        $info = Get-Content $file -Raw | ConvertFrom-Json
        $q = Get-Process -Id $info.pid -ErrorAction SilentlyContinue
        if ($q -and $q.ProcessName -like 'webots*') { Write-Output "webots-${floor}: dang mo (PID $($info.pid))."; continue }
    }
    $env:RMMS_LOG = '1'
    try { $p = Start-Process 'D:\Webots\msys64\mingw64\bin\webotsw.exe' -ArgumentList "--batch --mode=realtime `"$world`"" -PassThru }
    finally { Remove-Item Env:RMMS_LOG }
    @{ pid = $p.Id; start = $p.StartTime.ToUniversalTime().ToString('o'); port = 0 } | ConvertTo-Json | Out-File $file -Encoding utf8
    Write-Output "webots-${floor}: da mo $world"
}

if ($failed) { Write-Warning 'Co phan chua chay duoc.'; exit 1 }
Write-Output "Log: $logs"
