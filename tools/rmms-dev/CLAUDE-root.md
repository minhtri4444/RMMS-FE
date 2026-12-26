# RMMS – hướng dẫn chung cho Claude Code

## Ba repo
- `capstone-project`: frontend React. **Frontend và mock là chuẩn hành vi.** Đọc `capstone-project/CLAUDE.md` trước khi sửa.
- `FA26SE205-GFA26SE191-Robot-Mission-MS-BE`: backend .NET 8, EF Core Database First, Npgsql, SignalR, MQTT.
- `FA26SE205-GFA26SE191-RMMS-Simulator-AI`: robot Webots và AI scheduler Python.

Luồng: React → REST/SignalR → .NET → MQTT → Webots; .NET → HTTP → AI. React không nói chuyện với MQTT hay AI.
Hiện trạng và lỗi đã biết: `capstone-project/docs/06-hien-trang-tich-hop.md`. Quyết định đã chốt ở **mục 6.3**, ưu tiên hơn phần khảo sát.

## Lệnh
- Frontend: `npm run dev` (5173), `npm run build`, `npm run lint`
- Backend: `dotnet build RobotMissionMS.sln`; `dotnet run --project RobotMissionMS.Api --launch-profile http` (5224, `/swagger`)
- AI: `python ai-scheduler/server.py` (8000); test: `python -m unittest discover -s ai-scheduler/tests -v`
- MQTT: service Mosquitto cổng 1883; xem tin: `& 'D:\Mosquitto\mosquitto_sub.exe' -t 'rmms/#' -v`. Không chạy docker compose cùng lúc.
- Webots: `dev-up` tự tìm bản đã cài (đã chạy R2025a và R2027a), world `simulator/worlds/rmms_F2.wbt`
- Cả hệ thống: `D:\RMMS\dev-up.ps1 [-Db Local|Supabase] [-Webots F2]`, tắt bằng `dev-down.ps1`. Mặc định Local là Postgres 17 trong Docker `rmms-pg` (`LocalConnection`); Supabase là bản thử (`DefaultConnection`). Xem docs/06 mục 3.14.

## Quy ước
- Trả lời và viết giao diện bằng tiếng Việt.
- Trạng thái theo FinalDB, có dấu gạch dưới (`IN_PROGRESS`, `DELIVERY_FAILED`). Không đổi enum bằng `ToString().ToUpperInvariant()`.
- API trả mã công khai (MED-01, NV-…), GUID chỉ dùng nội bộ.
- Lỗi là ProblemDetails: mã ở `type`, câu tiếng Việt ở `detail`.
- Đổi hợp đồng MQTT hoặc AI: sửa cả code và file hợp đồng ở **cả hai** repo.
- World và controller Webots chỉ có ở `simulator-ai/simulator`. Backend không còn thư mục `webots/` (bỏ 27/12/2026, bản cũ nằm trong lịch sử git).
- Trường hiển thị (nhãn, màu) chỉ ở `Api/Contracts/Frontend*`, không đưa vào entity hay Business.
- Vị trí robot đẩy SignalR từ bộ nhớ; telemetry chỉ ghi DB khi đổi trạng thái và tối đa 30 giây một dòng mỗi robot, giữ 7 ngày.
- Làm trên nhánh riêng; không merge `main` khi nhóm chưa xem.
- **Không tự commit hay push ở bất kỳ repo nào.** Khi xong việc, chỉ báo các file đã thay đổi và đề xuất một message commit ngắn bằng tiếng Anh để người dùng tự commit.
- `VITE_USE_MOCK=true` phải luôn chạy được.
- Không báo xong khi chưa build và chạy thử; nêu rõ phần chưa kiểm.

## Luật bắt buộc
1. **Database chung của nhóm (`ConnectionStrings:SharedConnection`) CHỈ ĐỌC, không có ngoại lệ.** Chỉ SELECT trong transaction READ ONLY. Không chạy API, Seeder, script hay tool có ghi trên nó. Không dùng nó thay cho `DefaultConnection` hoặc ngược lại.
2. **Database:** không chạy INSERT, UPDATE, DELETE, TRUNCATE, DROP, ALTER, CREATE khi chưa được duyệt từng lần, kể cả qua Supabase MCP, psql, tool trong `database/tools`, hay Seeder (`--preview` cũng INSERT rồi rollback). Trước khi chạy: nêu tên script, việc nó làm và database đích.
3. **Schema:** mọi thay đổi là một file mới đánh số trong `database/scripts`, kèm Entities, DbContext và enum. Không sửa script đã chạy. Không dùng `EnsureCreated`, `Migrate`, `dotnet ef database update`. Dựng mới: `000` rồi `016` trở đi; database đã có: chỉ `016` trở đi.
4. **Bí mật:** không in, ghi log hay commit mật khẩu, chuỗi kết nối, khoá JWT, token. Không chạy `dotnet user-secrets list`, không hiển thị nội dung `secrets.json` (tool được tự nạp trong tiến trình). Không commit file dump dữ liệu. Chỉ báo "đã có" hoặc "chưa có".
   Ngoại lệ duy nhất: khi cần đăng nhập web để kiểm tra trên bản thử, được đọc RIÊNG khoá `Seeder:DefaultPassword` trong User Secrets của RobotMissionMS.Api (không đọc khoá nào khác), chỉ dùng cho các tài khoản mẫu Admin12345, Supervisor1, Operator1, Operator2; không in mật khẩu ra màn hình hay ghi vào file nào.
5. **File sinh tự động:** không sửa tay `src/legacy/engine.js`, `simulator/map/*.json`, `simulator/worlds/*.wbt`.
