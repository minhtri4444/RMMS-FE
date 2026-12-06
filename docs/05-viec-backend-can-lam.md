# RMMS – Việc backend cần làm (dựa trên frontend và mock hiện tại)

Tài liệu này liệt kê những gì backend .NET phải làm để frontend chạy với dữ liệu thật thay cho mock. Nguồn đối chiếu:

- `src/mocks/server/handlers/*.js`: các endpoint frontend **đang gọi thật** (qua mock). Đây là việc phải làm trước.
- `src/mocks/server/dto.js`: dạng dữ liệu frontend đang đọc. Backend trả đúng tên trường này thì frontend không phải sửa.
- `src/legacy/engine.js`: toàn bộ logic nghiệp vụ đang chạy trong trình duyệt (chia ngăn, AI lập kế hoạch, sự cố, bộ đếm giờ…). Phần này phải chuyển sang backend.
- `docs/02-danh-sach-api-backend.md`: hợp đồng API đầy đủ (97 endpoint). `docs/01`, `docs/03`, `docs/04`: nghiệp vụ, sự cố, dữ liệu cấu hình.

**Cập nhật 06/12/2026 (hết Giai đoạn 7, docs/06 §3.22):** mock có 105 endpoint, backend làm thật 104 (trừ công cụ riêng của mock `POST /dev/robots/:id/simulate`) và đủ 101 dòng của `docs/02`; mọi màn đã là kiểu A. Đoạn dưới là hiện trạng lúc viết tài liệu.

Mock hiện có 56 endpoint, phục vụ 8 nhóm màn "kiểu A" (đăng nhập, bản đồ trực tiếp, tạo nhiệm vụ, hàng chờ, điều phối, chuyến, sự cố, người dùng). 15 màn "kiểu B" (Admin, lịch, sạc, chi tiết robot, lịch sử, Supervisor) còn đọc thẳng bộ mô phỏng, chưa gọi API; backend vẫn cần làm API cho các màn này theo `docs/02`, nhưng làm sau.

---

## 1. Nền tảng chung

- [x] Project ASP.NET Core Web API, đường dẫn gốc `/api/v1`, JSON camelCase.
- [x] Database theo FinalDB (EF Core Database First; thay đổi là script đánh số trong `database/scripts`, không dùng migration). Tên trạng thái giữ nguyên như FinalDB (mục 9 bên dưới).
- [x] Xác thực JWT Bearer: access token 30 phút, refresh token 7 ngày. Mock đang dùng token giả `mock.<username>`, nên frontend chỉ cần đổi chỗ lưu token.
- [x] Phân quyền theo vai trò `OPERATOR`, `SUPERVISOR`, `ADMIN`. Supervisor chỉ được gọi các API GET.
- [x] **Lọc theo tầng cho Operator:** backend tự lọc mọi API đọc theo `floor` của Operator. Operator ghi vào bản ghi tầng khác thì trả 403 `FLOOR_FORBIDDEN`.
- [x] Khi tài khoản còn `mustChangePassword`, chỉ cho gọi `/auth/change-password`, `/auth/me`, `/auth/logout`. Các API khác trả 403 `PASSWORD_CHANGE_REQUIRED`.
- [x] Lỗi theo ProblemDetails `{ type, title, status, detail, errors }`. Mã lỗi nghiệp vụ nằm trong `type`. Frontend đang đọc các mã:
  - `UNAUTHENTICATED`, `ACCOUNT_LOCKED`, `PASSWORD_CHANGE_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`;
  - `BR-11_SLOT_FULL`, `BR-10_PICKUP_MISMATCH`, `BR-13_WRONG_TYPE`, `TASK_NOT_PENDING`, `ACTION_NOT_ALLOWED`, `ADMIN_FIXED`.
- [ ] Mỗi API ghi tự ghi một dòng nhật ký (ai, lúc nào, làm gì). Các nhóm 5a–5d đã ghi nhật ký cho thao tác của mình; chưa đối chiếu từng API.
- [x] CORS cho cổng Vite khi chạy dev. Hoặc frontend dùng proxy `/api` và `/hubs` trong `vite.config.js`.
- [x] Swagger để test.

## 2. Database và dữ liệu mẫu (seed)

Lấy đúng số liệu đang chạy trong `src/legacy/engine.js` và `docs/04-du-lieu-cau-hinh.md`, để màn hình khi chạy backend thật giống lúc chạy mock.

- [x] **Tầng** F2, F3, gồm bản đồ: node, cạnh, độ dài, hình chữ nhật của phòng để vẽ.
- [x] **Vị trí:**
  - phòng thuốc, kho vật tư, phòng lấy máu (chỉ có ở F2);
  - các khoa;
  - trạm sạc kèm số cổng;
  - trạm rác, điểm gom rác, trạm lau, hành lang.
- [x] **Loại robot**, có số ngăn, tải mỗi ngăn, tải trọng, kích thước ngăn, tốc độ:
  - MED_CART: 4 ngăn × 5 kg = 20 kg;
  - SUPPLY_CART: 3 ngăn × 10 kg = 30 kg;
  - WASTE_CART và CLEAN_BOT: không có ngăn.
- [x] **Robot** kèm trạm nhà và tầng.
- [x] **16 mặt hàng:** mã, tên, loại việc, đơn vị, quy cách, kg mỗi đơn vị, tối đa mỗi ngăn (`capPerSlot`), giới hạn bởi gì.
- [x] **5 loại nhiệm vụ:** loại robot, theo lô hay theo lịch, loại điểm lấy, thời gian chờ khoa lấy hàng, đang bật không.
- [x] **Cấu hình luật:**
  - ngưỡng pin 20%;
  - thời gian dừng ở điểm lấy;
  - heartbeat 5 giây;
  - lịch chờ tối đa 15 phút;
  - trọng số ưu tiên;
  - β (hệ số quãng đường) của AI.
- [x] **Tài khoản mẫu:** 1 Admin cố định, Operator F2, Operator F3, Supervisor (xem `docs/02` mục 2, "Tài khoản có sẵn").
- [x] **Dữ liệu ban đầu cho demo:** nhiệm vụ, chuyến, sự cố, hộp thư file bệnh viện, nhật ký. Nên có giống mock để các màn không trống.

## 3. API phải làm trước: frontend đang gọi qua mock

Làm đúng đường dẫn, body và dạng trả về như mock. Xong nhóm nào thì có thể bật `VITE_USE_MOCK=false` và test ngay nhóm đó.

### 3.1 Xác thực và người dùng
- [x] `POST /auth/login` → accessToken, refreshToken, user, role, floor, mustChangePassword
- [x] `POST /auth/change-password`, `POST /auth/forgot-password` (luôn trả 202), `POST /auth/logout`, `GET /auth/me`, `GET /auth/password-rules`
- [x] `POST /auth/refresh` (mock chưa có, frontend cần thêm)
- [x] `GET /users` (kèm số liệu theo vai trò), `POST /users` (sinh mật khẩu tạm, trả đúng 1 lần), `PUT /users/:id`, `PATCH /users/:id/status`, `DELETE /users/:id` (xoá mềm)
- [x] `POST /users/:id/reset-password`, `GET /password-reset-requests`, `POST /password-reset-requests/:id/reject`
- [x] Không cho tạo hoặc đổi sang ADMIN (`ADMIN_FIXED`). Không cho thao tác trên chính mình hoặc Admin cuối cùng (`protectedReason`).

### 3.2 Dữ liệu nền (chỉ GET)
- [x] `GET /floors`, `GET /floors/:code/map`, `GET /locations` (lọc `floor`, `kind`), `GET /items`, `GET /mission-types`, `GET /robot-types`, `GET /config`
- [x] `GET /robots` (lọc theo tầng), `GET /events` (khung Diễn biến; `since`)

### 3.3 Tạo nhiệm vụ và import Excel
- [x] `POST /requests/preview`: kiểm tra một đơn lẻ, trả số ngăn sẽ tách và kg từng ngăn
- [x] `POST /requests`: tạo đơn lẻ, trả mã YC-xxxx và các nhiệm vụ
- [x] `GET /requests/:code`
- [x] `GET /imports/template`: sinh file .xlsx mẫu từ danh mục hiện tại (sheet YeuCau, DanhMuc, `_RMMS`)
- [x] `POST /imports` (multipart, field `file`): đọc từng dòng, kiểm tra, lưu lô DRAFT
- [x] `GET /imports/:id`, `POST /imports/:id/commit`, `DELETE /imports/:id`, `GET /imports`
- [x] `GET /hospital-files`, `POST /hospital-files/:id/import`
- [x] `POST /imports/sample` (chỉ để demo)

### 3.4 Hàng chờ và nhiệm vụ
- [x] `GET /tasks/queue`: xếp theo điểm ưu tiên BR-07, kèm từng thành phần điểm (`score.level`, `deadline`, `wait`, `requeue`, `total`)
- [x] `GET /tasks/:id`, `PUT /tasks/:id` (chỉ khi còn PENDING/RESCHEDULED)
- [x] `POST /tasks/:id/cancel`, `POST /tasks/:id/redeliver`
- [x] Trường `actions` (`EDIT`, `CANCEL`, `REDELIVER`) do backend tính, frontend chỉ bật/tắt nút theo đó

### 3.5 Điều phối và chuyến
- [x] `GET /plans/current` (không có nháp thì trả 204), `POST /plans` (lập hoặc lập lại)
- [x] `PATCH /plans/current/tasks/:taskId` (chuyển robot hoặc về chờ), `PATCH /plans/current/tasks/:taskId/priority`
- [x] `DELETE /plans/current/trips/:robotId`, `DELETE /plans/current`
- [x] `POST /plans/current/release`: phát lệnh, gửi MQTT order
- [x] `GET /plans` (lịch sử điều phối), `GET /trips` (lọc `status`, `kind`, `robotId`, `floor`)

### 3.6 Cảnh báo và sự cố
- [x] `GET /incidents` (kèm số liệu tổng), `GET /incidents/:id`
- [x] `POST /incidents/:id/actions` với body `{ action, assignee?, after?, robotId? }`. Sai giai đoạn trả 409 `ACTION_NOT_ALLOWED`.
  - `ACCEPT` mà đề xuất là HUMAN thì phải có `assignee`;
  - `HUMAN_DONE` nhận `after: 'MAINTENANCE' | 'CHARGE'`.
- [x] `GET /dev/scenarios?code=`, `POST /dev/scenarios` (chỉ ở môi trường Development: ra lệnh cho Webots tạo tình huống; xem docs/06 mục 3.9)
- [ ] `GET /dev/state`, `PATCH /dev/state` (`frozen`, `speed`, `aiDown`, `simulateNoShow`): chỉ khi demo. Với Webots thật, tốc độ và tạm dừng có thể bỏ. `aiDown` đã hoạt động như mock (phiên 6a); `simulateNoShow` chưa dùng (Webots giả y tá vắng bằng `send_order.py nurse absent`).

## 4. API làm sau: cho 15 màn kiểu B

Các màn này chưa gọi API. Làm theo `docs/02`, rồi chuyển từng màn sang kiểu A ở frontend.

- [x] **Admin, tầng và vị trí (SC-03, SC-04):** (phiên 7a, docs/06 §3.18)
  - tầng: `POST`, `PUT`, `DELETE /floors`;
  - bản đồ: `map-versions` (tải lên, lịch sử, phát hành), khoá cạnh, bảo trì tầng;
  - vị trí: `POST`, `PUT`, `PATCH status`, `DELETE /locations`.
- [x] **Admin, robot (SC-05):** `PUT /robot-types/:type`; `POST`, `PUT`, `DELETE /robots`. (phiên 7b, docs/06 §3.19)
- [x] **Operator, robot (SC-14):** `GET /robots/:id`, `GET /robots/:id/history`; `suspend`, `resume`, `charge`, `maintenance`, `back-to-service`. (phiên 7b, docs/06 §3.19)
- [x] **Admin, danh mục và luật (SC-06, SC-08):** (phiên 7c, docs/06 §3.20)
  - `POST`, `PUT`, `PATCH status /items`, kiểm tra `capPerSlot × kg ≤ tải mỗi ngăn`;
  - `PUT`, `PATCH /mission-types`;
  - `PUT /config`.
- [x] **Sạc (SC-18):** `GET /charging-stations`, `PATCH /charging-stations/:code` (phiên 7a); `GET /charging-sessions`, sự kiện `charging.changed`. (phiên 7d, docs/06 §3.21)
- [x] **Lịch định kỳ (SC-15):** `GET`, `POST`, `PUT`, `PATCH status`, `POST run`, `DELETE /schedules`, sự kiện `schedules.changed`. (phiên 7d, docs/06 §3.21)
- [x] **Lịch sử nhiệm vụ (SC-19):** `GET /tasks` (tìm kiếm, lọc, `view=history`), `GET /tasks/:id/timeline`. (phiên 7d, docs/06 §3.21)
- [x] **Supervisor (SC-20 đến SC-23):** `GET /dashboard/overview`, `GET /reports/operations` (+ `/export` csv, xlsx), `GET /reports/robot-performance`, `GET /plans/:code` (theo mã `L-…`), `GET /incidents/stats` (có từ 5d). (phiên 7e, docs/06 §3.22)
- [x] **Nhật ký (SC-07):** `GET /logs`, `GET /logs/export`. (phiên 7c, docs/06 §3.20)
- [x] **Tin nhắn MQTT (Admin):** `GET /dev/mqtt-messages`. (phiên 7c, docs/06 §3.20)

## 5. Logic nghiệp vụ phải chuyển từ `engine.js` sang backend

Đây là phần nặng nhất. Frontend chỉ hiển thị kết quả.

- [ ] **Kiểm tra dòng nhập (C1):**
  - mã hàng có trong danh mục, loại nhiệm vụ đang bật;
  - khoa có trên bản đồ, đúng tầng của Operator;
  - tầng có điểm lấy (BR-04);
  - số lượng nguyên, từ 1 đến 600; ưu tiên hợp lệ; hạn giao dạng HH:MM và chưa qua.
- [ ] **Tách số lượng thành ngăn:** xếp đầy ngăn trước, ngăn cuối chứa phần lẻ (`splitQty`). Mỗi phần là một nhiệm vụ, kg = số lượng × kg mỗi đơn vị.
- [ ] **Điểm ưu tiên hàng chờ (BR-07):** mức ưu tiên + độ gấp của hạn giao + thời gian chờ (tăng dần) + 15 điểm nếu giao lại.
- [x] **AI lập kế hoạch (NSF-02):**
  - Tính riêng từng tầng.
  - Một nhiệm vụ chỉ được gán cho robot khi: đúng loại robot (BR-13), cùng tầng (BR-12), còn ngăn trống (BR-11), cùng điểm lấy với các đơn đã trên xe (BR-10).
  - Mục tiêu: tổng phút trễ × trọng số nhỏ nhất, sau đó Σ trọng số × thời điểm giao + β × quãng đường.
  - Cách tìm: chèn tham lam, rồi tìm kiếm cục bộ (chuyển một đơn, đổi hai đơn), tối đa 30 vòng.
  - Thứ tự điểm giao: vét cạn khi có tối đa 5 điểm.
  - Đã nối ở phiên 6a (docs/06 mục 3.12): backend gọi AI khi lập kế hoạch và khi tự soạn; AI lỗi, quá giờ hay phạm luật thì dùng dự phòng và tạo một sự cố AI_DOWN.
- [x] **Thuật toán dự phòng khi AI không phản hồi (E3):** mỗi chuyến 1 đơn, theo điểm ưu tiên. Kế hoạch ghi nguồn `FALLBACK`.
- [x] **Tự soạn kế hoạch khi robot vừa rảnh** (`plan.drafted`). Kế hoạch đang soạn thì khoá (BR-14).
- [x] **Phát lệnh:**
  - kiểm tra lại robot còn AVAILABLE và đang kết nối;
  - chuyến PLANNED → DISPATCHED, robot → ON_TRIP, nhiệm vụ → ASSIGNED, gán số ngăn;
  - gửi MQTT `order` gồm điểm dừng, ngăn và `expectedKg`.
- [ ] **Giao hàng bằng cảm biến:**
  - [x] ARRIVED: mở ngăn, bắt đầu đếm giờ chờ (robot đếm, backend gửi số giây trong `order`, phiên 6b);
  - COMPARTMENT_EMPTY: nhiệm vụ COMPLETED, hoặc WRONG_SLOT nếu lấy nhầm ngăn của khoa khác (WRONG_SLOT chưa làm);
  - [x] hết giờ mà ngăn còn hàng: DELIVERY_FAILED, robot giao nốt các điểm còn lại rồi thêm điểm RETURN về điểm lấy (phiên 6b, docs/06 mục 3.15).
- [ ] **Sự cố (`docs/03`):**
  - Phát hiện sự cố từ robot: [x] NOT_RECEIVED, PICKUP_SHORT, LOW_BATTERY (B6, B6C), OBSTACLE, FAULT, DISCONNECTED, BROKER_DOWN (phiên 6b);
    [x] SCHEDULE_LATE (E1, phiên 6c); [ ] WRONG_SLOT, CONGESTION, WRONG_WAY, NO_ROUTE, MEET (robot Webots chưa báo).
  - [x] Thực hiện các hành động: ACCEPT, REASSIGN, REQUEUE, HUMAN, HUMAN_DONE, WAIT_MORE, GO_ON, GO_PARTIAL, WAIT_CONN, AS_FAULT… (phiên 5d)
  - [x] REASSIGN: robot thay thế lấy lại hàng, robot cũ vào bảo trì (phiên 5d).
- [ ] **Sạc tự động:** pin dưới ngưỡng thì robot tự về trạm. Hết cổng thì xếp chờ cổng.
  - [x] Robot Webots tự sạc sau chuyến: database theo robot, có phiên sạc của hệ thống, không xếp chuyến cho robot đang sạc (phiên 6b).
  - [x] Nút Sạc và sự cố "về sạc" gửi lệnh MQTT `CHARGE`: robot Webots thật sự về trạm, DB giữ CHARGING tới khi sạc xong (phiên 6c).
- [x] **Lịch định kỳ:** gom rác, lau hành lang. Quá 15 phút chưa có robot thì tạo SCHEDULE_LATE (phiên 6c, không chạy bù, lượt LATE vẫn chờ robot tới hết ngày).
- [ ] **Nhật ký hệ thống:** xác nhận giao hàng, giao không thành công, trả hàng về kho…

## 6. Dịch vụ chạy nền (BackgroundService)

Phiên 6b chốt: bộ đếm ở điểm dừng do **robot** đếm và là chuẩn, backend gửi số giây và phản ứng theo event (bảng `contracts/mqtt.md` 1d).

- [x] Hết giờ chờ khoa lấy hàng (A1). Sau đó 2 phút chờ Operator chọn (`A1_GRACE = 120`). Robot đếm.
- [x] Ngăn đã trống mà không ai bấm nút: robot tự đi sau 15 giây (A2, `DEPART_X = 15`). Robot đếm, backend ghi thông báo.
- [x] Hết giờ xếp hàng ở điểm lấy (A5, PICKUP_SHORT). Robot đếm, sau đó chờ Operator không hạn như mock.
- [x] Mất heartbeat 5 giây → DISCONNECTED (B5). Kết nối lại thì đóng sự cố. Backend đếm (`RobotConnectionMonitor`).
- [x] Đến giờ chạy lịch định kỳ, và mốc 15 phút chờ (E1) (phiên 6c, `ScheduleWorker`).
- [x] Lệnh MQTT chưa được robot xác nhận (`COMMAND_DONE`): gửi lại sau 15 giây, tối đa 3 lần, rồi sự cố hoặc nhật ký (phiên 6c).
- [x] File bệnh viện tới giờ nhận: phát `import.received` và toast (phiên 6c, `HospitalFileArrivalWorker`).
- [ ] Cập nhật điểm chờ trong hàng chờ, và báo quá hạn.
- [x] Theo dõi broker MQTT: mất broker thì tạo một sự cố BROKER_DOWN duy nhất (phiên 6b; chỉ kiểm bằng test, xem docs/06 mục 3.15).

## 7. Cầu nối MQTT với robot (Webots)

- [x] Nghe `rmms/v1/+/state`: vị trí, pin, heartbeat, và các sự kiện ARRIVED, COMPARTMENT_EMPTY, BUTTON_PRESSED, STOP_COMPLETED. Sự kiện đi qua `rmms/v1/+/event` (`SLOT`, `STOP_DONE`, `RETURNED`…) và `connection` theo `contracts/mqtt.md` (docs/06 mục 3.5).
- [ ] Nghe `rmms/v1/+/alert`: tạo sự cố.
- [x] Gửi `rmms/v1/{id}/order` (phát lệnh, REASSIGN, lịch định kỳ; điểm RETURN gửi trên `command` với `addStop`) và `rmms/v1/{id}/command` (dừng, tiếp tục, huỷ, xác nhận, chờ thêm, về sạc `CHARGE`, bỏ điểm `SKIP`; phiên 6c). Bảo trì không cần lệnh riêng: robot đã `STOP`/`CANCEL`.
- [x] Mẫu nội dung tin nhắn: xem các lời gọi `mqtt(...)` trong `engine.js`. Frontend đang hiện đúng các trường đó ở màn Tin nhắn MQTT. Đã chốt trong `contracts/mqtt.md` ở cả hai repo.
- [ ] Lưu 80 tin gần nhất cho `GET /dev/mqtt-messages`.

## 8. Realtime: SignalR hub `/hubs/ops`

Mock đang báo "nhóm dữ liệu nào vừa đổi" qua tin `invalidate { keys }`. Frontend nhận tin này thì tải lại nhóm đó. Backend thay bằng các sự kiện SignalR:

| Key mock đang dùng | Sự kiện SignalR tương ứng |
| --- | --- |
| `robots` (và tin `robots` khoảng 1 giây một lần) | `robot.updated` |
| `tasks` | `task.updated`, `queue.changed` |
| `trips` | `trip.updated` |
| `plan`, `plans` | `plan.drafted` |
| `incidents` | `incident.created`, `incident.updated` |
| `imports`, `hospitalFiles` | `import.received` |
| `events` | `event.logged` |
| `users` | `passwordReset.requested` (chỉ gửi Admin) |
| `toast` | thông báo góc màn hình (`message`, `kind`, `screen`) (phiên 6c: sự cố tự phát hiện, lịch định kỳ, kế hoạch nháp tự lập, file bệnh viện, yêu cầu đặt lại mật khẩu) |

- [x] Kết nối hub kèm access token. Client gọi `JoinFloor(floorCode)`; Operator chỉ được vào tầng của mình.
- [x] Phía frontend cần làm thêm: viết phần SignalR trong `src/services/realtime/realtimeClient.js` (hiện là TODO), đổi sự kiện thành `invalidate` như mock đang làm.

## 9. Chỗ mock khác tài liệu, cần chốt với nhóm

- [ ] **Thời gian:** mock trả giờ dạng `"HH:MM"` theo đồng hồ mô phỏng (`requestedAt`, `deadline`, `lastLogin`…), còn tài liệu ghi ISO 8601. Chọn một kiểu. Nếu backend trả ISO, frontend phải đổi chỗ hiển thị.
- [ ] **Trường hiển thị:** DTO mock có các trường chỉ để hiển thị, như `stateLabel`, `stateTone`, `statusLabel`, `statusTone`, `color`, `typeName`, `activity`, `kindName`. Chọn một trong hai:
  - backend trả luôn các trường này (nhanh nhất, frontend không phải sửa);
  - backend chỉ trả `status`, frontend tự đổi sang chữ và màu.
- [ ] **Robot:** `status` theo FinalDB, cộng `isConnected`. Mock còn trả thêm `displayState` (idle, moving, stopped, returning, charging, fault, maintenance, suspended, offline) để vẽ chi tiết hơn. Backend cần tính được trường này, hoặc nhóm chấp nhận bớt chi tiết.
- [ ] **Thông báo trả kèm:** thao tác ghi trong mock trả thêm `messages` (các thông báo sinh ra trong lúc xử lý). Backend nên trả giống vậy, hoặc đẩy qua SignalR.
- [ ] **Phân trang:** tài liệu ghi `{ items, page, pageSize, total }`, mock phần lớn trả mảng hoặc object riêng. Kiểm tra từng màn trước khi đổi.
- [ ] **Không có kế hoạch nháp:** mock trả `null`, backend trả 204. Frontend cần coi 204 là "không có nháp".

## 10. Thứ tự làm và cách kiểm tra

1. Nền tảng + đăng nhập, người dùng (3.1). Test: đăng nhập 3 vai trò, đổi mật khẩu lần đầu.
2. Seed + GET dữ liệu nền (3.2). Test: bản đồ trực tiếp hiện đúng tầng, vị trí, robot.
3. MQTT + SignalR `robot.updated`. Test: robot Webots di chuyển trên bản đồ.
4. Tạo nhiệm vụ, import, hàng chờ (3.3, 3.4).
5. Kế hoạch và phát lệnh (3.5). Làm thuật toán dự phòng trước, AI sau.
6. Giao bằng cảm biến + bộ đếm giờ A1, A2 (mục 5, 6).
7. Sự cố (3.6): A1, B1, B2 trước, rồi tới các loại còn lại.
8. Lịch, sạc, báo cáo, nhật ký, API ghi của Admin (mục 4). Song song với việc này, frontend chuyển dần 15 màn kiểu B sang kiểu A.

Mỗi bước, cách kiểm tra:
- Đặt `VITE_USE_MOCK=false` trong `.env.local`.
- Mở các màn của nhóm vừa làm, so với lúc chạy mock: cùng dữ liệu, cùng nút, cùng thông báo lỗi.
- Bật lại mock là quay về được ngay.
