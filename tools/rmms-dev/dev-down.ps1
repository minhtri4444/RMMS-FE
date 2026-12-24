# RMMS - dung nhung phan do dev-up.ps1 chay. Giu service Mosquitto (tu khoi dong cung Windows).
# Webots mo bang dev-up -Webots thi dung o day; mo tay thi tu dong cua so Webots.
# Postgres cuc bo (rmms-pg) chi docker stop: khong xoa container hay volume rmms-pgdata, du lieu con nguyen.
$root = $PSScriptRoot
$logs = Join-Path $root '_logs'
$pg   = $(if ($env:RMMS_PG_CONTAINER) { $env:RMMS_PG_CONTAINER } else { 'rmms-pg' })   # xem dev-up.ps1

$names = @(Get-ChildItem $logs -Filter 'webots-*.pid.json' -ErrorAction SilentlyContinue | ForEach-Object { $_.Name -replace '\.pid\.json$', '' })
foreach ($name in $names + @('frontend', 'ai', 'backend', 'mqtt')) {
    $file = Join-Path $logs "$name.pid.json"
    if (-not (Test-Path $file)) { Write-Output "${name}: khong co file pid."; continue }
    $info = Get-Content $file -Raw -Encoding UTF8 | ConvertFrom-Json
    $p = Get-Process -Id $info.pid -ErrorAction SilentlyContinue
    # Chi dung tien trinh dung gio bat dau, tranh giet nham PID da duoc tai su dung.
    $start = ([datetime]$info.start).ToUniversalTime()
    if ($p -and [math]::Abs(($p.StartTime.ToUniversalTime() - $start).TotalSeconds) -lt 2) {
        & taskkill.exe /PID $info.pid /T /F | Out-Null
        Write-Output "${name}: da dung."
    } else {
        Write-Output "${name}: khong con chay."
    }
    Remove-Item $file -Confirm:$false
    if ($info.port -gt 0) {
        for ($i = 0; $i -lt 10; $i++) {
            $c = Get-NetTCPConnection -State Listen -LocalPort $info.port -ErrorAction SilentlyContinue | Select-Object -First 1
            if (-not $c) { break }
            Start-Sleep -Milliseconds 500
        }
        if ($c) { Write-Warning ("{0}: cong {1} van bi PID {2} giu, khong tu dung vi khong chac la cua dev-up." -f $name, $info.port, $c.OwningProcess) }
    }
}
if ((& docker inspect -f '{{.State.Running}}' $pg 2>$null) -eq 'true') {
    & docker stop $pg | Out-Null
    Write-Output "postgres: da dung $pg (du lieu van con trong container)."
}
Write-Output 'Mosquitto: giu nguyen service.'
