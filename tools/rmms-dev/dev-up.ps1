# RMMS - chay nen: Mosquitto (service), backend 5224, AI 8000, frontend 5173.
# Dung: powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1   (tat: dev-down.ps1)
# Mo them Webots theo tang, chay ngay: dev-up.ps1 -Webots F3   hoac   -Webots F2,F3
# Database: -Db Local (mac dinh, Postgres 17 trong Docker 'rmms-pg', LocalConnection) hoac -Db Supabase (DefaultConnection, ban thu).
# Log va file pid: D:\RMMS\_logs. Khong in bi mat. Khong bao gio dung SharedConnection.
# Thu nut bat ma khong dung toi database that: dat bien moi truong RMMS_PG_CONTAINER la mot container Postgres khac (cung cong 55432).
# SharedConnection chi de so sanh: -Db Supabase bat buoc co; -Db Local thieu thi canh bao va chi chay voi Postgres 127.0.0.1.
param([string[]]$Webots = @(), [ValidateSet('Local', 'Supabase')][string]$Db = 'Local')
$connName = $(if ($Db -eq 'Local') { 'LocalConnection' } else { 'DefaultConnection' })
$Webots = @($Webots -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$logs = Join-Path $root '_logs'
# Thu muc repo: ten ngan hoac ten day du tren GitHub deu duoc
function Find-Repo([string]$Short, [string]$Long) { $p = Join-Path $root $Short; if (Test-Path $p) { $p } else { Join-Path $root $Long } }
$be   = Find-Repo 'backend' 'FA26SE205-GFA26SE191-Robot-Mission-MS-BE'
$sim  = Find-Repo 'simulator-ai' 'FA26SE205-GFA26SE191-RMMS-Simulator-AI'
$fe   = Find-Repo 'frontend' 'capstone-project'
$pg   = $(if ($env:RMMS_PG_CONTAINER) { $env:RMMS_PG_CONTAINER } else { 'rmms-pg' })
New-Item -ItemType Directory -Force $logs | Out-Null

# Webots nam o dau la tuy ban va cach cai (R2025a: mingw64, R2027a: ucrt64; cai rieng mot nguoi hoac ca may) nen di tim, khong ghi cung.
function Find-Webots {
    $dirs = @($env:WEBOTS_HOME)
    foreach ($h in 'HKCU:\Software', 'HKLM:\SOFTWARE', 'HKLM:\SOFTWARE\WOW6432Node') {
        $dirs += (Get-ItemProperty "$h\Microsoft\Windows\CurrentVersion\Uninstall\Webots_is1" -ErrorAction SilentlyContinue).InstallLocation
    }
    $dirs += "$env:LOCALAPPDATA\Programs\Webots", "$env:ProgramFiles\Webots", 'D:\Webots'
    foreach ($d in $dirs | Where-Object { $_ }) {
        foreach ($m in 'ucrt64', 'mingw64') {
            $exe = "$($d.TrimEnd('\'))\msys64\$m\bin\webotsw.exe"
            if (Test-Path $exe) { return $exe }
        }
    }
}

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
    $state = & docker inspect -f '{{.State.Running}}' $pg 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw ("Chua co container $pg. " + 'Tao va nap du lieu: frontend\tools\rmms-dev\db-import.ps1 -DumpPath <file> ' +
            '(docs/07 muc 3).')
    }
    if ($state -ne 'true') { & docker start $pg | Out-Null }
    for ($i = 0; $i -lt 30; $i++) {
        & docker exec $pg pg_isready -U postgres -d rmms 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { Write-Output "postgres: $pg san sang, cong 55432."; return }
        Start-Sleep -Seconds 1
    }
    throw "$pg chua san sang sau 30 giay. Xem docker logs $pg."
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

# --- SUA 11/12: MQTT co mat khau + ACL (truoc day ai vao duoc broker cung doc/gui lenh cho robot) ---
# 3 tai khoan: rmms-backend (doc/ghi het), rmms-sim (robot + y ta Webots: KHONG gui duoc lenh order), rmms-viewer (chi doc, ghi log).
# Mat khau sinh ngau nhien 1 lan, luu D:\RMMS\_secrets\mqtt.json (ngoai git, khong gui ra ngoai).
$mqttDir = 'D:\Mosquitto'; $mqttConf = Join-Path $mqttDir 'mosquitto.conf'
$secFile = Join-Path $root '_secrets\mqtt.json'
if (-not (Test-Path $secFile)) {
    New-Item -ItemType Directory -Force (Split-Path $secFile) | Out-Null
    $gen = { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ }) }
    @{ backend = (& $gen); sim = (& $gen); viewer = (& $gen) } | ConvertTo-Json | Out-File $secFile -Encoding ascii
}
$mqttSec = Get-Content $secFile -Raw | ConvertFrom-Json
$pwFile = Join-Path $mqttDir 'rmms_passwd'; $aclFile = Join-Path $mqttDir 'rmms_acl'
$mqttChanged = $false
if (-not (Test-Path $pwFile) -or (Get-Item $secFile).LastWriteTime -gt (Get-Item $pwFile).LastWriteTime) {
    & "$mqttDir\mosquitto_passwd.exe" -c -b $pwFile rmms-backend $mqttSec.backend 2>$null
    & "$mqttDir\mosquitto_passwd.exe" -b $pwFile rmms-sim $mqttSec.sim 2>$null
    & "$mqttDir\mosquitto_passwd.exe" -b $pwFile rmms-viewer $mqttSec.viewer 2>$null
    $mqttChanged = $true
}
$acl = @"
user rmms-backend
topic readwrite rmms/#

user rmms-sim
topic readwrite rmms/v1/+/state
topic write rmms/v1/+/connection
topic write rmms/v1/+/event
topic readwrite rmms/v1/+/command
topic read rmms/v1/+/order
topic readwrite rmms/sim/#

user rmms-viewer
topic read rmms/#
"@
if (-not (Test-Path $aclFile) -or (Get-Content $aclFile -Raw) -ne $acl) { Set-Content $aclFile $acl -Encoding ascii -NoNewline; $mqttChanged = $true }
$block = "# RMMS-AUTH (dev-up.ps1)`r`nper_listener_settings false`r`nlistener 1883 127.0.0.1`r`nallow_anonymous false`r`npassword_file $pwFile`r`nacl_file $aclFile`r`n# /RMMS-AUTH"
$conf = Get-Content $mqttConf -Raw
if ($conf -notmatch '# RMMS-AUTH') { Add-Content $mqttConf "`r`n$block" -Encoding ascii; $mqttChanged = $true }
if ($mqttChanged) {
    # broker chi doc cau hinh luc khoi dong -> tat de phan duoi bat lai voi mat khau
    Get-CimInstance Win32_Process -Filter "Name='mosquitto.exe'" | Where-Object { $_.CommandLine -notmatch ' run\s*$' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
    if ((Get-Service mosquitto -ErrorAction SilentlyContinue).Status -eq 'Running') {
        try { Restart-Service mosquitto -ErrorAction Stop } catch { Write-Warning 'Service mosquitto dang chay cau hinh cu (chua co mat khau): mo PowerShell Administrator chay Restart-Service mosquitto.' }
    }
    Start-Sleep -Milliseconds 500
}
$env:MQTT_USER = 'rmms-sim'; $env:MQTT_PASS = $mqttSec.sim    # cho Webots (robot + y ta) mo ben duoi

# --- Mosquitto: dung service da cai, khong chay docker compose ---
# SUA 11/12: service hay bi Stopped sau khi khoi dong may, ma bat service can quyen Administrator.
# Khong bat duoc service thi chay D:\Mosquitto\mosquitto.exe o che do thuong (cung cong 1883, chi nghe trong may).
function Get-UserBroker { Get-CimInstance Win32_Process -Filter "Name='mosquitto.exe'" | Where-Object { $_.CommandLine -notmatch ' run\s*$' } | Select-Object -First 1 }
$svc = Get-Service mosquitto -ErrorAction SilentlyContinue
$userBroker = Get-UserBroker
if ($userBroker -and (Get-Listener 1883)) {
    Write-Output ("mosquitto: dang chay che do thuong (PID {0}), cong 1883." -f $userBroker.ProcessId)
} else {
    $started = $false
    if ($svc -and $svc.Status -ne 'Running') {
        $busy = Get-Listener 1883
        if ($busy) { throw ("Cong 1883 dang do PID {0} giu (docker compose?). Tat no truoc." -f $busy.OwningProcess) }
        try { Start-Service mosquitto -ErrorAction Stop; $started = $true } catch { Write-Warning 'Khong bat duoc service mosquitto (can quyen Administrator) -> chay mosquitto.exe che do thuong.' }
    } elseif ($svc) { $started = $true }
    if ($started) {
        $servicePid = (Get-CimInstance Win32_Service -Filter "Name='mosquitto'").ProcessId
        $other = Get-NetTCPConnection -State Listen -LocalPort 1883 -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -ne $servicePid }
        if ($other) { throw ("Broker thu hai dang nghe 1883 (PID {0}). Chi chay mot broker." -f $other[0].OwningProcess) }
        Write-Output 'mosquitto: service dang chay, cong 1883.'
    } else {
        if (-not (Test-Path 'D:\Mosquitto\mosquitto.exe')) { throw 'Khong thay D:\Mosquitto\mosquitto.exe.' }
        Start-Process 'D:\Mosquitto\mosquitto.exe' -ArgumentList "-c `"$mqttConf`"" -WindowStyle Hidden | Out-Null
        for ($i = 0; $i -lt 10 -and -not (Get-Listener 1883); $i++) { Start-Sleep -Milliseconds 500 }
        if (-not (Get-Listener 1883)) { throw 'mosquitto.exe khong mo duoc cong 1883.' }
        Write-Output 'mosquitto: chay che do thuong (khong phai service), cong 1883.'
    }
}

# SUA 11/12: Webots goi lenh "python" cho controller robot. Neu "python" la ban gia cua Microsoft Store
# (WindowsApps) thi Webots crash ngay khi bat dau chay. Dua Python that len dau PATH cho cac phan chay sau.
$py = Get-Command python -ErrorAction SilentlyContinue
if ($py -and $py.Source -like '*\WindowsApps\*') {
    $real = @("$env:LOCALAPPDATA\Python\bin") + (Get-ChildItem "$env:LOCALAPPDATA\Programs\Python\Python3*" -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | ForEach-Object FullName) |
        Where-Object { Test-Path (Join-Path $_ 'python.exe') } | Select-Object -First 1
    if ($real) { $env:Path = "$real;$env:Path"; Write-Output "python: dung $real\python.exe (bo qua ban Microsoft Store)." }
    else { Write-Warning 'python dang tro vao ban Microsoft Store: Webots co the crash. Cai Python that hoac tat App execution alias.' }
}
# Service khong ghi log ra file; _logs\mqtt.log la moi tin rmms/# nghe duoc.
$subFile = Join-Path $logs 'mqtt.pid.json'
$running = $false
if (Test-Path $subFile) {
    $info = Get-Content $subFile -Raw | ConvertFrom-Json
    $q = Get-Process -Id $info.pid -ErrorAction SilentlyContinue
    $running = $q -and $q.ProcessName -eq 'mosquitto_sub'
}
if (-not $running) {
    $p = Start-Process 'D:\Mosquitto\mosquitto_sub.exe' -ArgumentList "-h 127.0.0.1 -u rmms-viewer -P $($mqttSec.viewer) -t `"rmms/#`" -v" -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'mqtt.log') -RedirectStandardError (Join-Path $logs 'mqtt.err.log')
    @{ pid = $p.Id; start = $p.StartTime.ToUniversalTime().ToString('o'); port = 0 } | ConvertTo-Json | Out-File $subFile -Encoding utf8
}

Start-Part 'backend' 5224 'dotnet' 'run --project RobotMissionMS.Api --launch-profile http' $be `
    @{ 'Database__ConnectionName' = $connName; 'Mqtt__Enabled' = 'true'; 'Mqtt__Username' = 'rmms-backend'; 'Mqtt__Password' = $mqttSec.backend; 'Logging__LogLevel__Microsoft.EntityFrameworkCore.Database.Command' = 'Warning' } 180

Start-Part 'ai' 8000 'python' '-u ai-scheduler/server.py' $sim @{ 'PYTHONUTF8' = '1' } 30

# Cai goi thu vien khi chua co, hoac khi package-lock.json moi hon lan cai truoc (vua git pull ve goi moi)
$lock = Get-Item (Join-Path $fe 'package-lock.json'); $installed = Get-Item (Join-Path $fe 'node_modules\.package-lock.json') -Force -ErrorAction SilentlyContinue
if (-not (Test-Path (Join-Path $fe 'node_modules\.bin\vite.cmd')) -or -not $installed -or $lock.LastWriteTime -gt $installed.LastWriteTime) {
    Write-Output 'frontend: npm install...'
    $n = Start-Process 'cmd.exe' '/d /c npm install' -WorkingDirectory $fe -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput (Join-Path $logs 'npm-install.log') -RedirectStandardError (Join-Path $logs 'npm-install.err.log')
    if ($n.ExitCode -ne 0) { throw "npm install loi, xem $logs\npm-install.err.log" }
}
# VITE_USE_MOCK doc tu frontend\.env.local (khong co file: mock).
Start-Part 'frontend' 5173 'cmd.exe' '/d /c npm run dev -- --port 5173 --strictPort' $fe @{} 60

# Moi tang mot cua so Webots; log controller o simulator\logs (RMMS_LOG=1).
$webotsExe = $(if ($Webots) { Find-Webots })
if ($Webots -and -not $webotsExe) {
    # Thieu Webots thi web, backend, AI van dung duoc: bao loi ro, khong dung ca he thong
    [Console]::Error.WriteLine('Khong thay Webots tren may. Cai tu https://cyberbotics.com roi bam lai.')
    $Webots = @(); $failed = $true
}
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
    try { $p = Start-Process $webotsExe -ArgumentList "--batch --mode=realtime `"$world`"" -PassThru }
    finally { Remove-Item Env:RMMS_LOG }
    @{ pid = $p.Id; start = $p.StartTime.ToUniversalTime().ToString('o'); port = 0 } | ConvertTo-Json | Out-File $file -Encoding utf8
    Write-Output "webots-${floor}: da mo $world"
}

if ($failed) { Write-Warning 'Co phan chua chay duoc.'; exit 1 }
Write-Output "Log: $logs"
