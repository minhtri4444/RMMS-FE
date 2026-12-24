# RMMS – Bàn giao tích hợp cho nhóm (nhánh `minhtri/integration`)

Tài liệu này để các bạn trong nhóm tự chạy được hệ thống và làm tiếp phần còn lại. Chi tiết kỹ thuật và lịch sử quyết định: `docs/06-hien-trang-tich-hop.md` (quyết định đã chốt ở **mục 6.3**, việc còn mở ở **mục 3.17**).

## 1. Hiện trạng

Cả 3 repo làm trên nhánh **`minhtri/integration`**. Nhánh `main` chưa đụng tới. Không merge vào `main` khi nhóm chưa xem.

| Repo | GitHub |
|---|---|
| Frontend | `minhtri4444/RMMS-FE` |
| Backend | `Hai124-coder/FA26SE205-GFA26SE191-Robot-Mission-MS-BE` |
| Simulator + AI | `Capskick5/FA26SE205-GFA26SE191-RMMS-Simulator-AI` |

**Đã xong, chạy với backend thật:**
- 8 nhóm màn chính: đăng nhập, người dùng, tạo nhiệm vụ và import Excel, hàng chờ, điều phối, chuyến, sự cố, bản đồ trực tiếp. **56/101 API** khớp frontend, có test.
- Realtime SignalR: robot, chuyến, kế hoạch, sự cố, thông báo góc màn hình.
- Webots **tầng F2 và F3** (sinh từ `engine.js`), giao hàng thật bằng cảm biến ngăn, y tá giả theo tầng.
- AI scheduler nối vào backend; AI lỗi thì dùng thuật toán dự phòng và mở sự cố `AI_DOWN`.
- Tự phát hiện sự cố từ robot và bộ đếm giờ, điểm RETURN, lịch định kỳ, robot xác nhận lệnh (`COMMAND_DONE`), lệnh về sạc.
- Test: backend 204, AI 63; frontend build và lint sạch; `VITE_USE_MOCK=true` vẫn chạy.
- **Giai đoạn 7 (7a–7e) đã xong:** hết màn kiểu B, mọi màn gọi backend thật (mục 6).

**Chưa xong:** Giai đoạn 8 (chạy thử như lúc bảo vệ) và các việc còn mở ở docs/06 mục 3.17.

## 2. Cài đặt trên máy

| Phần mềm | Ghi chú |
|---|---|
| .NET SDK **8.0.4xx** | `global.json` khoá bản 8.0.428 (`winget install Microsoft.DotNet.SDK.8`) |
| Node 22 | `npm install` trong `capstone-project` |
| Python 3.11+ | `pip install paho-mqtt pillow` |
| Webots R2025a trở lên | script tự tìm; cài chỗ lạ thì đặt biến môi trường `WEBOTS_HOME` |
| Mosquitto | chạy như service Windows, cổng 1883; script mặc định ở `D:\Mosquitto` |
| Docker Desktop | Postgres cục bộ và test xUnit |
| PostgreSQL 17 client | không cần: các lệnh database ở mục 3 chạy `psql`, `pg_restore` ngay trong container |

**Cấu trúc thư mục:** clone cả 3 repo vào cùng một thư mục cha (ví dụ `D:\RMMS`), giữ đúng tên thư mục repo. Chép `tools/rmms-dev/dev-up.ps1` và `dev-down.ps1` của repo này ra **thư mục cha** đó. Nếu Mosquitto cài chỗ khác thì sửa đường dẫn `D:\Mosquitto` trong script.

Ở cả 3 repo: `git fetch` rồi `git checkout minhtri/integration`.

## 3. Database

Mọi người dùng **Postgres cục bộ**: Docker container `rmms-pg`, `127.0.0.1:55432`, volume `rmms-pgdata`, database `rmms`, không mật khẩu (container chỉ mở ở 127.0.0.1). Backend chọn database theo khoá `Database:ConnectionName` (`LocalConnection`).

- **Supabase bản thử: không dùng nữa.**
- Database chung của nhóm (Supabase của Hải): chưa dùng được với nhánh này cho tới khi chạy script 016 → 028 (mục 8).

### 3.1 Cách chính: nạp file dump của Minh Trí

Database sẽ **y hệt** máy Minh Trí: cùng robot, tầng, nhiệm vụ, tài khoản và mật khẩu tài khoản mẫu. Phiên đăng nhập cũ (bảng `RefreshTokens`) không chép.

1. Minh Trí chạy `tools/rmms-dev/db-export.ps1` (đọc `rmms-pg`, chỉ đọc) và gửi **riêng** cho từng bạn file `rmms-local-<ngày>.dump` kèm mật khẩu tài khoản mẫu. File có mật khẩu đã băm: không đưa lên Git, nhóm chat chung hay Drive công khai.
2. Bật Docker Desktop, rồi chạy:
   ```powershell
   powershell -ExecutionPolicy Bypass -File capstone-project\tools\rmms-dev\db-import.ps1 -DumpPath D:\Downloads\rmms-local-20261206.dump
   ```
   Script tự tạo container `rmms-pg` (Postgres 17, `127.0.0.1:55432`, volume `rmms-pgdata`) nếu chưa có, nạp dữ liệu, rồi in số bảng, robot, tầng, tài khoản để đối chiếu với Minh Trí.
3. Database `rmms` đã có bảng thì script **từ chối** và in lệnh xoá. Muốn nạp bản mới (mất hết dữ liệu cũ trên máy mình):
   ```powershell
   docker rm -f rmms-pg
   docker volume rm rmms-pgdata
   ```
   rồi chạy lại bước 2.

### 3.2 Dự phòng: dựng từ script và Seeder

Dùng khi không có file dump. Dữ liệu là dữ liệu mẫu của Seeder, **khác** máy Minh Trí; mật khẩu tài khoản mẫu là `Seeder:DefaultPassword` của chính bạn. Chạy ở thư mục repo backend:

```powershell
docker run -d --name rmms-pg -p 127.0.0.1:55432:5432 -v rmms-pgdata:/var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=rmms postgres:17
docker exec rmms-pg psql -U postgres -d rmms -c "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE supabase_admin;"
docker cp database\scripts rmms-pg:/tmp/scripts
docker exec rmms-pg psql -U postgres -d rmms -v ON_ERROR_STOP=1 --single-transaction -f /tmp/scripts/000_baseline_schema.sql
Get-ChildItem database\scripts\0*.sql | Where-Object { [int]$_.Name.Substring(0, 3) -ge 16 } | Sort-Object Name | ForEach-Object {
    docker exec rmms-pg psql -U postgres -d rmms -v ON_ERROR_STOP=1 -f "/tmp/scripts/$($_.Name)"; if ($LASTEXITCODE) { throw $_.Name } }
$env:DOTNET_ENVIRONMENT = 'Development'
$env:ConnectionStrings__DefaultConnection = 'Host=127.0.0.1;Port=55432;Database=rmms;Username=postgres'
dotnet run --project RobotMissionMS.Seeder -- --apply
dotnet run --project RobotMissionMS.Seeder -- --demo
Remove-Item Env:ConnectionStrings__DefaultConnection, Env:DOTNET_ENVIRONMENT
```

- Role Supabase phải có trước `000` (schema gốc cấp và thu hồi quyền của chúng). `000` đã gồm 001–015: **không** chạy 001–015.
- Seeder chỉ đọc `DefaultConnection`, nên đặt tạm biến môi trường như trên rồi **xoá** (dev-up dừng nếu thấy biến ghi đè chuỗi kết nối).
- Chi tiết: `docs/database-setup.md`, `docs/seed-data.md` của backend.

## 4. User Secrets (mỗi người tự đặt, KHÔNG commit, KHÔNG gửi file `secrets.json`)

Đặt trong project `RobotMissionMS.Api`: Visual Studio → chuột phải → Manage User Secrets, hoặc `dotnet user-secrets set "<khoá>" "<giá trị>" --project RobotMissionMS.Api`.

Bảng tối thiểu:

| Khoá | Giá trị |
|---|---|
| `ConnectionStrings:LocalConnection` | `Host=127.0.0.1;Port=55432;Database=rmms;Username=postgres` (không có bí mật; `db-import.ps1` in sẵn dòng này) |
| `Database:ConnectionName` | `LocalConnection` (dev-up tự đặt; cần khi chạy backend từ Visual Studio hay `dotnet run`) |
| `Jwt:SigningKey` | **tự tạo**: `$b=New-Object byte[] 32;(New-Object System.Security.Cryptography.RNGCryptoServiceProvider).GetBytes($b);[Convert]::ToBase64String($b)` |
| `Jwt:Issuer` / `Jwt:Audience` | `RobotMissionMS.Development` / `RobotMissionMS.Web` |
| `Jwt:AccessTokenMinutes` / `Auth:RefreshTokenDays` | `30` / `7` |
| `Seeder:DefaultPassword` | **cùng mật khẩu tài khoản mẫu** Minh Trí gửi riêng cùng file dump (dự phòng 3.2: tự đặt, ≥ 8 ký tự, chữ và số) |

- `ConnectionStrings:SharedConnection`: **không bắt buộc**. Có thì backend và dev-up so để chắc chắn không chạy nhầm lên database chung; không có thì `dev-up -Db Local` chỉ cảnh báo và chỉ chạy khi `LocalConnection` trỏ vào `127.0.0.1`. Không bao giờ dùng nó để chạy backend.
- `ConnectionStrings:DefaultConnection`: không cần (Supabase bản thử không dùng nữa).

Frontend: tạo `capstone-project/.env.local` với `VITE_USE_MOCK=false` để gọi backend thật (`true` là chạy mock). File này không commit.

## 5. Chạy

```powershell
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1 -Db Local -Webots F2      # thêm F3: -Webots F2,F3
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-down.ps1
```

- Web: `http://localhost:5173`; Swagger: `http://localhost:5224/swagger`; AI: cổng 8000.
- **Tài khoản mẫu** (nạp từ file dump: mật khẩu Minh Trí gửi; dựng bằng Seeder: `Seeder:DefaultPassword` của bạn): `Admin12345` (Admin), `Supervisor1`, `Operator1` (tầng 2), `Operator2` (tầng 3), `Operator3` (bị khoá, để thử).
- Xem tin MQTT: `& 'D:\Mosquitto\mosquitto_sub.exe' -t 'rmms/#' -v`.
- Lịch định kỳ đã bật: đúng giờ trong lịch, robot WASTE/CLEAN tự xuất phát.

## 6. Giai đoạn 7 (15 màn kiểu B, 46 API): đã xong

Prompt từng phiên: `tools/rmms-dev/GIAI-DOAN-7.md`. Chi tiết: docs/06 mục 3.17.

| Phiên | Màn | API | Trạng thái |
|---|---|---|---|
| 7a | Admin: Tầng và bản đồ, Vị trí, Trạm sạc | 14 | Xong |
| 7b | Admin: Robot, loại robot; Chi tiết robot (tạm ngưng/chạy lại/sạc/bảo trì gửi MQTT) | 11 | Xong |
| 7c | Admin: Mặt hàng, Loại nhiệm vụ, Cấu hình, Nhật ký, Tin nhắn MQTT | 9 | Xong |
| 7d | Lịch định kỳ, Sạc, Lịch sử nhiệm vụ | 7 + lịch sử | Xong |
| 7e | Supervisor: Dashboard, Báo cáo, Hiệu suất robot, Lịch sử điều phối | 4 + lịch sử | Xong |

Sửa hay thêm màn sau này vẫn làm 4 bước như các phiên trên:
1. **Backend:** sửa hoặc thêm API theo `docs/02`; dùng mã công khai (MED-01…) thay GUID; lỗi ProblemDetails tiếng Việt; có test.
2. **Mock:** thêm handler vào `src/mocks/server` để `VITE_USE_MOCK=true` vẫn chạy.
3. **Frontend:** chuyển màn từ `useSim` sang `useResource`/`useCommand` + `*Service.js`, giữ nguyên giao diện. **Không sửa `src/legacy/engine.js`.**
4. **Chạy thử** trên web ở cả hai chế độ.

Sau đó là **Giai đoạn 8**: chạy lại kịch bản demo đầy đủ, ghi `docs/08-kich-ban-demo.md`.

## 7. Hợp đồng MQTT (bản mới nhất v1.2)

- Chuẩn: `contracts/mqtt.md` của repo Simulator-AI; `docs/mqtt-webots-contract.md` của backend tóm tắt phần backend theo bản đó.
- Từ v1.0 đến v1.2 (phiên 7a, 7b, 7d): `path` trong `order` là chính thức (kèm `returnPath`), lệnh `SUSPEND`, `ACTIVATE`, `MAINTENANCE` trên topic `command`, `INIT` có `mode`, robot về sạc tới 100%.
- **Pull cả backend và simulator** trên nhánh `minhtri/integration`. Chỉ pull một bên thì controller Webots không hiểu lệnh mới (tạm ngưng, bảo trì, đường đi do backend tính).

## 8. Đưa thay đổi lên database chung (Hải, chỉ khi cả nhóm đồng ý)

- Database chung **chưa có** script **016 → 028**. Code nhánh `minhtri/integration` cần các script này, nếu không EF lỗi khi đọc cột mới.
- Chỉ Hải (người giữ database chung) chạy, **sau khi cả nhóm đồng ý**.
- Thứ tự:
  1. **Sao lưu trước**: `pg_dump -Fc` toàn bộ database chung, cất file ngoài repo.
  2. Chạy lần lượt 016 → 028 (mỗi script tự mở transaction; xem `docs/database-setup.md` của backend).
  3. Chạy API trỏ vào database chung, thử đăng nhập và vài màn.
- Xem kỹ trước: **022** đổi mã và tên vị trí trong dữ liệu cũ; **023** đổi cách kiểm tra trùng tên đăng nhập.
- Không chạy Seeder `--demo` lên database chung nếu nhóm chưa muốn có dữ liệu mẫu.

## 9. Lưu ý và lỗi đã biết

- Database nạp từ file dump có nhiệm vụ đang dở: lần đầu chạy backend, bộ đếm giờ có thể đánh dấu hết hạn các lần giao cũ. Bình thường, không phải lỗi nạp.
- Robot Webots **chưa biết tránh nhau**: đừng cho hai robot tới cùng một điểm cùng lúc.
- Chạy Webots 2 tầng cùng lúc khá nặng máy.
- Chưa kiểm: BROKER_DOWN chạy thật (cần quyền Administrator để dừng Mosquitto), backend khởi động lại giữa chuyến, một số sự cố hiếm (WRONG_SLOT, CONGESTION…). Danh sách đầy đủ: `docs/06`.
- File sinh tự động, không sửa tay: `src/legacy/engine.js`, `simulator/map/*.json`, `simulator/worlds/*.wbt` (sinh lại bằng `simulator/tools`).
- Trạng thái theo FinalDB, có dấu gạch dưới (`IN_PROGRESS`…).
- Không commit, không gửi công khai: `secrets.json`, `.env.local`, file dump (`*.dump`), thư mục `_logs`, `_db-dump`, `_share`.

## 10. Nếu dùng Claude Code

- `tools/rmms-dev/CLAUDE-root.md` là luật chung: chép ra thư mục cha, đổi tên thành `CLAUDE.md`. Mở Claude Code ở thư mục cha để nó đọc cả 3 repo.
- Mỗi phiên bật plan mode, tự commit sau khi xem thay đổi.
