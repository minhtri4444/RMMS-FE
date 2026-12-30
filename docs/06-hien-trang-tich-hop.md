# RMMS – Hiện trạng tích hợp

30/11/2026 · Giai đoạn 1 (khảo sát). Chuẩn đối chiếu: frontend và mock.

**Cách kiểm:** đọc code ba repo và xem phần mềm cài trên máy. Ở giai đoạn 1 **chưa build, chưa chạy API, chưa nối database, chưa mở Webots**; kết quả chạy thật (giai đoạn 3) ở mục 3.4 và 5. Các lỗi dưới đây là kết luận từ code; chỗ cần chạy mới chắc được ghi "cần chạy thử".

docs/02 ghi "97 endpoint" nhưng các bảng của nó có **101** dòng; báo cáo này đối chiếu đủ 101.

Viết tắt đường dẫn: `Api/`, `Business/`, `DataAccess/`, `Seeder/` là các project `RobotMissionMS.*`; `sim/` là repo Simulator-AI.

---

## 0. Tóm tắt

- **Cập nhật 06/12/2026 (hết Giai đoạn 7, xem 3.22):** mock có **105** endpoint, backend làm thật **104** (trừ `POST /dev/robots/{id}/simulate`, công cụ riêng của mock); cả **101** dòng của docs/02 đều có ở backend. Backend có thêm `POST /auth/refresh`, `GET /trips/{code}`, `GET /incidents/stats`, `POST /robots/{code}/commands`, `GET /health/database`. Mọi màn đã là kiểu A. Các gạch đầu dòng dưới đây là khảo sát ban đầu.
- Backend có đường dẫn cho cả **56/56** endpoint mock, nhưng phần lớn **lệch** dữ liệu hoặc hành vi. So với docs/02 còn **thiếu 4** endpoint: `DELETE /floors/{code}`, `DELETE /locations/{code}`, `GET /reports/robot-performance`, `GET /dev/mqtt-messages`.
- Luồng giao hàng **chưa khép kín**: backend gửi được `order`, nhưng không xử lý việc robot tới điểm, lấy hàng, giao xong.
- Backend **chưa gọi AI**. Kế hoạch luôn là FALLBACK.
- Database: model có 38 bảng, 29 enum. 24 bảng và 18 enum gốc không có script tạo.
- Đề xuất dùng simulator ở repo **Simulator-AI** làm chuẩn.

### Lỗi chặn luồng, cần sửa trước

| # | Lỗi | Hậu quả | Nơi |
| --- | --- | --- | --- |
| A1 (xong cho nhóm 5a và 5b, xem 3.6, 3.7) | Frontend lấy mã lỗi từ `code` hoặc `title`; backend và docs/02 đặt ở `type` | Mất mọi mã lỗi. Sai mật khẩu bị coi là hết phiên. Thông báo hiện tiếng Anh vì backend không có `detail` tiếng Việt | `src/services/api/ApiError.js:19`, `apiClient.js:33` |
| A2 (xong, 3.7) | Đổi enum bằng `ToString().ToUpperInvariant()` làm mất `_`: `INPROGRESS`, `DELIVERYFAILED`, `COMPLETEDBYHUMAN` | Lọc, nhãn, nút sai. `?status=DELIVERY_FAILED` và `IN_PROGRESS` bị trả 400 | `Business/Features/Tasks/Services/TaskReadService.cs:109,120`; `Plans/Services/PlanReadService.cs:137` (và `TryEnums`); `TaskCommandService`, `TripExecutionService`, `IncidentCommandService`, `IncidentReadService` |
| A3 (xong, 3.8) | Controller truyền `MissionId`, service so với `DispatchPlanTask.Id` | Chuyển đơn và đổi ưu tiên trong kế hoạch luôn 404 | `Business/Features/Plans/Services/PlanCommandService.cs:81,133`; `Api/Controllers/PlansController.cs:31,42` |
| A4 (xong, chạy thật ở 3.8) | `TripExecutionService.ApplyAsync` không được gọi ở đâu | Chuyến không bao giờ chạy hay hoàn thành; robot kẹt ON_TRIP | `Api/Extensions/PlanServiceCollectionExtensions.cs:12` |
| A5 | Telemetry từ chối `RETURNING`; CHECK ở script 012 cũng chặn | Robot về trạm bị coi là mất kết nối sau 5 giây | `Api/Mqtt/RobotStateSubscriberWorker.cs:59`, `database/scripts/012_extend_telemetry_state.sql` |
| A6 (xong, 3.8; ScheduleWorker bật lại và chạy thật ở 3.16) | Chuyến định kỳ tạo Trip PLANNED, robot ON_TRIP, không ghi outbox | Robot không nhận lệnh, kẹt ON_TRIP | `Business/Features/Schedules/Services/ScheduledRouteDispatchService.cs:48` |
| A7 | Mã vị trí seed khác engine và simulator (xem 2.5); bản đồ seed là đường thẳng 60×10 m | `nodeId` trong order không tồn tại ở simulator | `Seeder/ReferenceCatalog.cs:39-45`, `ReferenceDataSeeder.cs` |
| A8 | Trục y: engine hướng xuống, simulator hướng lên; `ScaleY` không lật. F2.json rộng 102 m nhưng khung web 1000 px ứng với 100 m | Robot hiện sai chỗ trên bản đồ | `Api/Contracts/FrontendLiveContracts.cs:85-86`, `sim/simulator/map/F2.json` |
| A9 (xong, 3.7) | Giao lại không xoá `TripId`; phát lệnh từ chối nhiệm vụ còn `TripId` | Đơn giao lại làm `release` luôn trả PLAN_STALE | `TaskCommandService.RedeliverAsync`, `PlanCommandService.ReleaseCurrentAsync` |
| A10 (xong, 3.15: điểm RETURN thay cho "hàng về trạm") | Huỷ/giao lại đơn DELIVERY_FAILED cần log `MISSION_CARGO_RETURNED`, nhưng không code nào ghi log đó | Hai thao tác này luôn 409 | `TaskCommandService.cs:15` |
| A11 (xong, 3.8; lệnh `CHARGE` chạy thật ở 3.16) | Gửi robot đi sạc đặt ON_TRIP và phiên QUEUED; `StartAsync`, `CompleteAsync`, `InterruptAsync` không ai gọi, không có lệnh MQTT | Robot kẹt ON_TRIP sau khi bấm Sạc | `Business/Features/ChargingSessions/Services/ChargingSessionService.cs` |
| A12 (xong, 3.7) | Mẫu Excel: backend đòi đúng tiêu đề `MaYeuCau, Khoa, MaHang…` ở hàng 4 và sheet `_RMMS` có hai dòng khoá; mock dùng tiêu đề tiếng Việt, chấp nhận file không dấu phiên bản | File mẫu của mock bị backend từ chối | `Api/Imports/ExcelImportParser.cs`, `src/mocks/server/handlers/requests.js:143` |
| A13 (xong, 3.11) | Kết nối tới Supabase rớt giữa transaction Serializable của `TripExecutionService.ApplyAsync`: phiên phía server còn `idle in transaction`, giữ khoá dòng `Robots`/`Trips` (database để `idle_in_transaction_session_timeout = 0`). `RobotEventWorker` thử lại 3 lần, lần nào cũng bị chính phiên đó chặn rồi bỏ sự kiện | Sự kiện RETURNED bị bỏ, chuyến kẹt IN_PROGRESS; ghi telemetry cũng bị chặn. Khởi động lại backend thì khoá được nhả và chuyến tự hoàn tất | `Api/Mqtt/RobotEventWorker.cs`, `Api/Mqtt/RobotStatePersistenceWorker.cs`, `DataAccess/Persistence/TransactionTimeoutInterceptor.cs`, `Api/Program.cs` |

---

## 1. Endpoint

Ký hiệu: **Có** = khớp phần đã đọc; **Lệch** = có đường dẫn nhưng khác; **Thiếu** = chưa có. `=` là khớp. Mọi endpoint đều chịu A1 ở cột mã lỗi, nên cột này chỉ ghi khác biệt thêm.
Vai trò: O = Operator, S = Supervisor, A = Admin, * = mọi người đã đăng nhập, công khai = không cần token. Đường dẫn gốc `/api/v1`.

Lệch chung (phần refresh đã sửa ở 5a): frontend chưa gọi `/auth/refresh` nên hết 30 phút là bị đẩy ra đăng nhập (`Jwt:AccessTokenMinutes`, mặc định 30); `If-Match` không bắt buộc ở plans (màn Điều phối đã gửi từ 23/12), chưa có ở task và sự cố; 400 do model validation có `type` mặc định của ASP.NET, không có mã nghiệp vụ.

### 1.1 Xác thực (mock `auth.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5a, kết quả ở mục 3.6.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `POST /auth/login` | username phân biệt hoa thường (chuẩn: không) | user thiếu `active`, `mustChangePassword`, `hasOpenResetRequest`, `lastLogin`, `fixed`, `isMe`, `protectedReason`; huỷ yêu cầu đặt lại ngay cả khi đăng nhập bằng mật khẩu tạm | = | công khai | – | Lệch | `AuthController.cs:21` |
| `POST /auth/refresh` | = | = | `AUTH_INVALID_REFRESH_TOKEN` | công khai | – | Có (FE chưa gọi) | `AuthController.cs:56` |
| `POST /auth/change-password` | = | user thiếu trường như trên | mật khẩu yếu được kiểm trước mật khẩu trùng | * | – | Lệch nhẹ | `AuthController.cs:92` |
| `POST /auth/forgot-password` | username phân biệt hoa thường | 202 `{message}`, mock `{accepted}` | không loại Admin cố định; có giới hạn theo IP | công khai | – | Lệch | `AuthController.cs:113` |
| `POST /auth/logout` | body tuỳ chọn | `{ok}` = | = | * | – | Có | `AuthController.cs:123` |
| `GET /auth/me` | = | thiếu `role` ở gốc (có trong user); thêm `screens` | = | * | – | Lệch nhẹ | `AuthController.cs:152` |
| `GET /auth/password-rules` | = | `{rules}` =; câu chữ khác mock | = | công khai | – | Có | `AuthController.cs:178` |

### 1.2 Người dùng (mock `users.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5a, kết quả ở mục 3.6.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /users` | `role` = ; mặc định cắt 20 dòng | `id` GUID (mock: username); `floorName` là mã; `fixed` luôn false; `protectedReason` null | – | A | – | Lệch | `UsersController.cs:181` |
| `POST /users` | = ; không kiểm mẫu username như mock | 201 `{user,tempPassword}` | `USERS_USERNAME_ALREADY_EXISTS` (mock `USERNAME_TAKEN`); **không chặn ADMIN** (`ADMIN_FIXED`); trùng hoa thường vẫn tạo được | A | tầng phải tồn tại | Lệch | `UsersController.cs:124` |
| `PUT /users/:id` | id GUID; gửi `floor` cho vai trò khác Operator thì 400 (mock bỏ qua) | `changed` luôn true | không chặn đổi sang ADMIN, tự đổi vai trò (`SELF_ROLE`) | A | – | Lệch | `UsersController.cs:85` |
| `PATCH /users/:id/status` | id GUID | thêm `changed` | không chặn tự khoá (`SELF_LOCK`) hay khoá Admin cuối cùng; service và repository đều không kiểm | A | – | Lệch | `UsersController.cs:54` |
| `DELETE /users/:id` | id GUID | `{ok}` =; chỉ khoá, không có DeletedAt nên vẫn hiện | `ADMIN_CANNOT_DELETE_SELF`; Admin 409 (mock 400 `ADMIN_FIXED`) | A | – | Lệch | `UsersController.cs:165` |
| `POST /users/:id/reset-password` | id GUID | = | `ADMIN_CANNOT_RESET_SELF` (mock `USE_CHANGE_PASSWORD`) | A | – | Lệch | `UsersController.cs:20` |
| `GET /password-reset-requests` | `status` = | id GUID; giờ theo múi giờ máy chủ | – | A | – | Lệch | `PasswordResetRequestsController.cs:18` |
| `POST /password-reset-requests/:id/reject` | id GUID | 204 (mock `{ok}`) | 409 NOT_OPEN (mock 404) | A | – | Lệch nhẹ | `PasswordResetRequestsController.cs:39` |

### 1.3 Dữ liệu nền (mock `catalog.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5b, kết quả ở mục 3.7.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /floors` | = | `shortName` là mã; phân trang rồi bỏ total | – | * | controller không lọc theo tầng Operator | Lệch | `FloorsController.cs:20` |
| `GET /floors/:code/map` | = | `room`, `ports` null; `corridorY` = giữa khung; A8 | `FLOORS_NOT_FOUND` (mock `NOT_FOUND`) | * | Operator xem tầng khác: danh sách vị trí là của tầng mình | Lệch | `FloorsController.cs:29` |
| `GET /locations` | `floor`, `kind` =; phân trang | `x`,`y`,`room`,`ports` null; `kindName` khác chữ | – | * | có | Lệch | `LocationsController.cs:18` |
| `GET /items` | = | `limitedBy` là WEIGHT/VOLUME/POLICY (mock: câu chữ); chỉ hàng đang dùng | – | * | – | Lệch nhẹ | `ItemsController.cs:17` |
| `GET /mission-types` | = | `description` = PickupKind | – | * | – | Lệch nhẹ | `MissionTypesController.cs:17` |
| `GET /robot-types` | = | `payloadUnit` luôn kg (CLEAN_BOT là L); màu từ DB khác mock | – | * | – | Lệch | `RobotTypesController.cs:20` |
| `GET /config` | = | mock: `stopProd, lowBat, schedWait, timeout, levels, w, beta, priorities`; backend: `lowBat` lấy WarningPercent (15, mock 20), `heartbeat`, `scheduleMaxWait`, thiếu `levels`, `w`; thiếu khoá thì lỗi 500 | – | * | – | Lệch | `ConfigurationController.cs:17` |
| `GET /robots` | `floor` = | `home`, `homeName` rỗng; `slots` 0; `await`, `incident`, `route`, `station` null; `humans` rỗng; ngưỡng pin cứng 20; displayState chỉ suy từ trạng thái DB | – | * | có | Lệch | `RobotsController.cs:27` |
| `GET /events` | thiếu `since` | Operator luôn nhận rỗng; nội dung lấy từ nhật ký kỹ thuật | – | O,S,A | chặn hết O | Lệch | `EventsController.cs:18` |
| `GET /dev/state` | = | = nhưng không tác động gì | 404 ngoài Development | * | – | Lệch | `DevelopmentController.cs:31` |
| `PATCH /dev/state` | = | `aiDown`, `simulateNoShow` không được dùng | 404 ngoài Development | O (mock: *) | – | Lệch | `DevelopmentController.cs:34` |

### 1.4 Tạo nhiệm vụ và import (mock `requests.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5b, kết quả ở mục 3.7.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `POST /requests/preview` | = ; không trim/hoa hoá mã hàng như mock | thiếu `row`, `requestCode` | dữ liệu sai: backend 400/409; mock **200 `{valid:false,error}`** | O | có | Lệch | `RequestsController.cs:17` |
| `POST /requests` | hạn đã qua vẫn nhận | 201; `capPerSlot` null, `note` rỗng, `score` null | mock gộp `VALIDATION` + câu tiếng Việt | O | có | Lệch | `RequestsController.cs:49` |
| `GET /requests/:code` | = | như trên | – | O,S,A | có | Lệch | `RequestsController.cs:64` |
| `GET /imports/template` | = | tiêu đề, vị trí hàng khác mock (A12) | – | O | khoa mọi tầng | Lệch | `ImportsController.cs:28` |
| `POST /imports` | `file` = ; ≤ 10 MB, ≤ 600 dòng | dòng thiếu tên khoa, món, loại, điểm lấy; `weightKg` 0; mã yêu cầu lặp trong file bị loại (mock cho phép nhiều dòng cùng mã); ưu tiên trống bị loại | `IMPORT_FILE_INVALID`, `IMPORT_TEMPLATE_INVALID`… (mock `IMPORT_NOT_XLSX`, `IMPORT_NO_HEADER`…) | O | có, từng dòng | Lệch | `ImportsController.cs:37` |
| `POST /imports/sample` | = | 10 dòng giống nhau, không có dòng lỗi như mock | 404 ngoài Development | O | có | Lệch | `DevelopmentController.cs:95` |
| `GET /imports/:id` | id GUID (mock DR-001) | không kiểm lại hạn giao | 404 không body (mock `IMPORT_NOT_FOUND`) | O,S,A | có | Lệch | `ImportsController.cs:54` |
| `POST /imports/:id/commit` | id GUID | `fileName` luôn "Import.xlsx"; không chặn khi 0 dòng hợp lệ | `IMPORT_STALE`…; thiếu `IMPORT_NO_VALID_ROWS` | O, người tạo lô | có | Lệch | `ImportsController.cs:67` |
| `DELETE /imports/:id` | id GUID | 204 (mock `{ok}`) | 403/404/409 (mock luôn ok) | O, người tạo lô | có | Lệch nhẹ | `ImportsController.cs:61` |
| `GET /imports` | `status`,`from`,`to`; docs/02 dùng `date` | gồm cả DRAFT (mock chỉ đã tạo); `by` rỗng; đơn lẻ: chưa kiểm | – | O,S,A | có | Lệch | `ImportsController.cs:17` |
| `GET /hospital-files` | = | `rows` 0 | – | O,S,A (mock O) | không | Lệch | `HospitalFilesController.cs:17` |
| `POST /hospital-files/:id/import` | id GUID | file bị đánh dấu đã import ngay khi tạo nháp (mock: khi commit) | `HOSPITAL_FILE_ALREADY_IMPORTED` | O | dòng | Lệch | `HospitalFilesController.cs:21` |

### 1.5 Hàng chờ và nhiệm vụ (mock `tasks.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5b (trừ `GET /tasks` của màn B), kết quả ở mục 3.7.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /tasks/queue` | `filter` thiếu lọc theo loại việc | thiếu 3 tab loại việc; A2 làm tab run/fail thiếu; `score` hiện cả đơn đang chạy; `oldestWait` tính mọi đơn; `part/parts` 1/1; `robotId`, `slot`, `capPerSlot` null; không xếp chờ → thất bại → đang chạy | – | O,S,A | có | Lệch | `TasksController.cs:20` |
| `GET /tasks/:id` | mã hoặc GUID | không có `score`, `unit`; REDELIVER không bao giờ có trong `actions`; `onboard` false | `TASK_NOT_FOUND` | O,S,A | có | Lệch | `TasksController.cs:57` |
| `PUT /tasks/:id` | hạn đã qua vẫn nhận | `changed` luôn true; không lập lại kế hoạch | `TASK_NOT_PENDING` =; `TASK_ITEM_CONFIGURATION_INVALID` khi vượt ngăn (mock `VALIDATION`) | O | có | Lệch | `TasksController.cs:75` |
| `POST /tasks/:id/cancel` | `reason` bắt buộc (mock tuỳ chọn) | thêm `changed` | A10; mock `TASK_NOT_CANCELLABLE` | O | có | Lệch | `TasksController.cs:80` |
| `POST /tasks/:id/redeliver` | = | A9; không nâng NORMAL → HIGH; cảnh báo 2 lần thất bại bị bỏ | A10; mock `TASK_NOT_FAILED`, `CARGO_ON_ROBOT` | O | có | Lệch | `TasksController.cs:85` |
| `GET /tasks` | A2 với status có `_`; `robotId` GUID | phân trang, DTO khác taskDto | – | O,S,A | có | Lệch (màn B) | `TasksController.cs:49` |
| `GET /tasks/{id}/timeline` | chỉ GUID | chỉ có lịch sử trạng thái, thiếu tới khoa/cảm biến | – | O,S,A | có | Lệch (màn B) | `TasksController.cs:67` |

### 1.6 Điều phối và chuyến (mock `plans.js`, `trips.js`)

> Khảo sát ban đầu. Đã sửa ở phiên 5c, kết quả ở mục 3.8.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /plans/current` | S/A phải có `floor` | 204 =; `late`, `battery`, `weightKg`, `due`, `stopSeconds`, `itemText` là hằng; `lateRows`, `busy` rỗng; `slots` = số đơn; `auto` false; `moveTargets` chỉ robot đã có chuyến, không xét loại | – | O,S,A | có | Lệch | `PlansController.cs:91` |
| `POST /plans` | = | 201; chỉ FALLBACK | không có `NO_PENDING_TASKS`, tạo kế hoạch rỗng. Thay nháp cũ trong cùng SaveChanges với unique index một nháp/tầng: cần chạy thử | O | có | Lệch | `PlansController.cs:20` |
| `PATCH /plans/current/tasks/:taskId` | mã robot = | – | **A3 luôn 404** | O | có | Lệch (hỏng) | `PlansController.cs:31` |
| `PATCH /plans/current/tasks/:taskId/priority` | = | chỉ đổi trong kế hoạch, không đổi nhiệm vụ | **A3 luôn 404** | O | có | Lệch (hỏng) | `PlansController.cs:42` |
| `DELETE /plans/current/trips/:robotId` | = | planDto như trên | `PLAN_TASK_NOT_FOUND` (mock `NOT_FOUND`) | O | có | Lệch | `PlansController.cs:51` |
| `DELETE /plans/current` | = | 204 (mock `{ok}`) | 404 khi không có nháp (mock ok) | O | có | Lệch nhẹ | `PlansController.cs:60` |
| `POST /plans/current/release` | = | `by` rỗng | `PLAN_STALE` **không kèm `plan`**, không lập lại; `PLAN_HAS_NO_ASSIGNED_TASKS` (mock `PLAN_EMPTY`) | O | có | Lệch | `PlansController.cs:69` |
| `GET /plans` | phân trang | gồm cả nháp và đã bỏ (mock chỉ đã phát); `by` rỗng; `result` là trạng thái | – | O,S,A | có | Lệch | `PlansController.cs:100` |
| `GET /plans/{planId}` | GUID | dạng planDto | – | O,S,A | có | Lệch (màn B) | `PlansController.cs:108` |
| `GET /trips` | A2 với `IN_PROGRESS`; thiếu `kind` | `stops` rỗng, `slots` null, robot giả (pin 0); A2 làm chuyến đang chạy biến mất | – | O,S,A | có | Lệch | `TripsController.cs:17` |
| `GET /trips/{tripId}` | GUID | có điểm dừng; trạng thái ngăn suy từ nhiệm vụ, không phải cảm biến | – | O,S,A | có | Lệch (màn B) | `TripsController.cs:25` |

### 1.7 Sự cố (mock `incidents.js`), đã làm ở 5d: xem 3.9

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `GET /incidents` | `filter` chỉ hiểu `open`; mặc định là tất cả (mock `open`) | id GUID; thiếu `type`, `category`; số liệu chỉ tính trên trang; nhãn tiếng Anh | – | O,S,A | có, gồm sự cố không tầng | Lệch | `IncidentsController.cs:17` |
| `GET /incidents/:id` | GUID | `human`, `self` null; `decision` luôn có; `operators` rỗng; `departmentName` "—"; nhãn là mã | – | O,S,A | có | Lệch | `IncidentsController.cs:35` |
| `POST /incidents/:id/actions` | FE gửi `robotId`, backend nhận `targetRobotId`; ACCEPT khi đề xuất HUMAN không đòi `assignee`; không có FAIL | `{alertId,status,phase}` (mock `{incident,messages}`); REASSIGN, CHARGE, MAINTENANCE chỉ đổi phase | `ACTION_NOT_ALLOWED` =; mock còn `INCIDENT_CLOSED`, `INCIDENT_WRONG_PHASE` | O | có | Lệch | `IncidentsController.cs:45` |
| `GET /incidents/stats` | = | = về ý, theo phút | – | O,S,A | có | Có | `IncidentsController.cs:26` |
| `GET /dev/scenarios` | = | 11 mã; thiếu B3, B7, B1 hai nhánh; nhãn tiếng Anh; `forward` rỗng | 404 ngoài Development | * | có | Lệch | `DevelopmentController.cs:38` |
| `POST /dev/scenarios` | `robotId` là mã | chỉ ghi Alert, không điều khiển Webots; `messages` là chuỗi (mock `{message,kind}`) | `DEV_SCENARIO_*` | O | có | Lệch | `DevelopmentController.cs:68` |

Nghiệp vụ còn thiếu: **không có bộ phát hiện sự cố nào**; `IncidentCommandService.CreateAsync` chỉ được gọi từ `/dev/scenarios` (lịch trễ và lỗi gửi MQTT tự thêm Alert). `CargoState` gán cứng: B1 = ONBOARD, trong khi docs/03 định nghĩa B1 là hàng **chưa** lên robot, B2 là **đã** lên. Thiếu loại CONGESTION, WRONG_WAY, NO_ROUTE, MEET; B4 gán OBSTACLE thay vì NO_ROUTE.

### 1.8 Endpoint docs/02 cho màn kiểu B

Frontend chưa gọi nhóm này; cột response nêu điểm phải chú ý khi chuyển sang kiểu A.

| Endpoint | Request | Response | Mã lỗi | Quyền | Lọc tầng | KL | Backend |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `POST /floors` | `code,name,description,copyFrom` | `{floor, copied}` | `FLOOR_DUPLICATE_NAME/CODE` | A | – | Có (7a) | `FloorsController.cs` |
| `PUT /floors/{floorCode}` | `name,description,background` (data URL) | `{floor, changed}` | `PAYLOAD_TOO_LARGE`, `MAP_NOT_PUBLISHED` | A | – | Có (7a), ảnh > 500 ký tự cần 027 | `FloorsController.cs` |
| `DELETE /floors/{floorCode}` | | 204 | `FLOOR_IN_USE` + `references` | A | – | Có (7a) | `FloorsController.cs` |
| `POST /floors/{floorCode}/map-versions` | multipart `file` | `{version, warnings, affectedLocations}` | `MAP_INVALID` + `errors` | A | – | Có (7a) | `MapsController.cs` |
| `GET /floors/{floorCode}/map-versions` | | `{items}` | – | A | – | Có (7a) | `MapsController.cs` |
| `POST /floors/{floorCode}/map-versions/{versionNo}/publish` | số bản | bản đã phát hành | `MAP_VERSION_NOT_DRAFT`, `MAP_NODE_IN_USE`, `MAP_WORLD_MISMATCH`, `MAP_NEEDS_MAINTENANCE` | A | – | Có (7a) | `MapsController.cs` |
| `PATCH /floors/{floorCode}/edges/{edgeCode}` | mã `from~to`, `{blocked, reason}` | `{code, blocked, reason}` | `NOT_FOUND` | A | – | Có (7a) | `MapsController.cs` |
| `POST /floors/{floorCode}/maintenance` | `{enabled}` | `{floor, operationMode, activeTripCount}`; kế hoạch, lịch, sự cố đều xét | – | A | – | Có (7a) | `MapsController.cs` |
| `POST /locations` | `x,y` px hoặc `mapNodeCode`, `ports` | vị trí | `LOCATION_DUPLICATE_*`, `MAP_NODE_NOT_FOUND` | A | – | Có (7a) | `LocationsController.cs` |
| `PUT /locations/{code}` | tên, loại, toạ độ, `ports` | `{location, changed}` | `LOCATION_IN_USE`, `CHARGING_STATIONS_CAPACITY_IN_USE` | A | – | Có (7a) | `LocationsController.cs` |
| `PATCH /locations/{code}/status` | = | 409 kèm `references` | `LOCATION_IN_USE` | A | – | Có (7a), web không dùng | `LocationsController.cs` |
| `DELETE /locations/{code}` | | 204 | `LOCATION_IN_USE` + `references` | A | – | Có (7a) | `LocationsController.cs` |
| `GET /charging-stations` | | `{items}` mã công khai | – | * | có | Có (7a) | `ChargingStationsController.cs` |
| `PATCH /charging-stations/{code}` | `{capacity}` 1–8 | trạm | `CHARGING_STATIONS_CAPACITY_IN_USE` | A | – | Có (7a) | `ChargingStationsController.cs` |
| `PUT /robot-types/{type}` | tên, nhãn nơi về, tốc độ, ngăn, tải | `{type, changed}`; ngăn × tải ≤ tải trọng, mặt hàng ≤ tải ngăn | `ROBOT_TYPES_*` | A | – | Có (7b), cần 028 | `RobotTypesController.cs` |
| `GET /robots/{code}` | mã robot | robot + ngăn, chuyến, sự kiện, `today`, `blockers` | `ROBOTS_NOT_FOUND` | O,S,A | có | Có (7b) | `RobotsController.cs` |
| `GET /robots/{code}/history` | `from`, `to` | `trips, incidents, charges` | – | O,S,A | có | Có (7b) | `RobotsController.cs` |
| `POST /robots` | `id, type, floor, home, note` | 201 `{robot}`, "Chờ kết nối" | `ROBOTS_DUPLICATE_CODE`, `ROBOTS_CODE_RETIRED`, `ROBOTS_HOME_INVALID` | A | – | Có (7b) | `RobotsController.cs` |
| `PUT /robots/{code}` | `type, floor, home, note` | `{robot, changed}`; loại, tầng chỉ đổi khi chưa có lịch sử | `ROBOTS_HAS_HISTORY` | A | – | Có (7b) | `RobotsController.cs` |
| `DELETE /robots/{code}` | | 204, xoá mềm | `ROBOTS_IN_USE` + `references` | A | – | Có (7b) | `RobotsController.cs` |
| `POST /robots/{code}/suspend` | | `{robot, pending}`, MQTT `SUSPEND` | `ROBOTS_ALREADY_SUSPENDED`, `ROBOTS_IN_MAINTENANCE`, `ROBOTS_OPEN_INCIDENT` | O,A | có | Có (7b), cần 028 | `RobotsController.cs` |
| `POST /robots/{code}/resume` | | `{robot}`, MQTT `ACTIVATE` | `ROBOTS_NOT_SUSPENDED` | O,A | có | Có (7b), cần 028 | `RobotsController.cs` |
| `POST /robots/{code}/charge` | | `{robot}`, MQTT `CHARGE` (đang bảo trì: `ACTIVATE` trước) | `ROBOTS_SUSPENDED`, `ROBOTS_NOT_AVAILABLE` | O | có | Có (7b) | `RobotsController.cs` |
| `POST /robots/{code}/maintenance` | | `{robot}`, MQTT `MAINTENANCE` | `ROBOTS_ON_ACTIVE_TRIP`, `ROBOTS_ALREADY_IN_MAINTENANCE` | O | có | Có (7b) | `RobotsController.cs` |
| `POST /robots/{code}/back-to-service` | | `{robot}`, MQTT `ACTIVATE` | `ROBOTS_NOT_IN_MAINTENANCE`, `ROBOTS_OFFLINE` | O | có | Có (7b), cần 028 | `RobotsController.cs` |
| `POST /items` | `code, missionType, name, unit, pack, kg, capPerSlot, limitedBy` | 201 `{item, active, changed}` | `ITEMS_DUPLICATE_*`, `ITEMS_CAPACITY_INVALID`, `ITEMS_OVER_SLOT` (kèm gợi ý) | A | – | Có (7c) | `ItemsController.cs` |
| `PUT /items/{code}` | như trên, mã và loại việc không đổi | `{item, active, changed}` | như trên, `ITEMS_NOT_FOUND` | A | – | Có (7c) | `ItemsController.cs` |
| `PATCH /items/{code}/status` | `{active}` | `{item, active, changed}` | `ITEMS_NOT_FOUND` | A | – | Có (7c); web có nút từ 29/12/2026 | `ItemsController.cs` |
| `PUT /mission-types/{type}` | `name, robotType, description, pickups{tầng: mã}, confirmTimeout` | `{missionType, changed, schedules}` | `MISSION_TYPES_*` | A | – | Có (7c) | `MissionTypesController.cs` |
| `PATCH /mission-types/{type}/status` | `{active}` | `{missionType, changed, schedules}`; lịch của loại tắt không chạy | `MISSION_TYPES_ACTIVE_WORK_EXISTS` | A | – | Có (7c) | `MissionTypesController.cs` |
| `PUT /config` | cùng hình `GET /config` | `{config, changed}`; có hiệu lực ngay | `CONFIG_INVALID_REQUEST` | A | – | Có (7c) | `ConfigurationController.cs` |
| `GET /schedules` | `floor` (S, A) | `{items}` mã `LD-…`, `rec`, `robot`, `last` như engine | – | O,S,A | có | Có (7d) | `SchedulesController.cs` |
| `POST /schedules` | `missionType, floor, time, recurrence, stops?` | 201 `{schedule, changed, messages}` | `SCHEDULES_INVALID_REQUEST`, `FLOOR_FORBIDDEN` | O | có | Có (7d) | `SchedulesController.cs` |
| `PUT /schedules/{code}` | như trên | `{schedule, changed, messages}` | + `SCHEDULES_NOT_FOUND` | O | có | Có (7d) | `SchedulesController.cs` |
| `PATCH /schedules/{code}/status` | `{active}` (nhận cả `isActive`) | = | `SCHEDULES_NOT_FOUND` | O | có | Có (7d) | `SchedulesController.cs` |
| `POST /schedules/{code}/run` | `Idempotency-Key` tuỳ chọn; đánh giá ngay | `{schedule, changed, messages}` | `SCHEDULES_RUN_IN_PROGRESS` | O | có | Có (7d) | `SchedulesController.cs` |
| `DELETE /schedules/{code}` | | 204, xoá mềm | `SCHEDULES_HAS_OPEN_RUN` | O | có | Có (7d) | `SchedulesController.cs` |
| `GET /charging-sessions` | `robotId` mã robot, `station`, `from`, `to`, trang | `{items, page, pageSize, total}`, không GUID | `CHARGING_SESSIONS_INVALID_QUERY` | O,S,A | có | Có (7d) | `ChargingSessionsController.cs` |
| `GET /tasks?view=history` | `tab, q, from, to` | `{tab, tabs, items}` như `pgMHist` | `VALIDATION` | O,S,A | có | Có (7d) | `TasksController.cs` |
| `GET /tasks/{code}/timeline` | | `{items:[{t, text, detail}]}` như `mTimeline` | `NOT_FOUND`, `FLOOR_FORBIDDEN` | O,S,A | có | Có (7d) | `TasksController.cs` |
| `GET /dashboard/overview` | – | `{kpi, incidents, incidentsToday, overdue, lowBat, series, byHour, nowHour, jobs}` như `pgDash`, mọi tầng | – | S | – | Có (7e) | `DashboardController.cs` |
| `GET /reports/operations` | `from`, `to` (yyyy-MM-dd, ngày VN), `floor` | `{from, to, sampleDays: 0, days, totals, causes, departments (6), incidents}` như `pgReport`/`repAgg` | `REPORT_INVALID_QUERY`, `REPORT_RANGE_TOO_LARGE` (93 ngày), `NOT_FOUND` tầng | S | `floor` | Có (7e), bỏ `groupBy` | `ReportsController.cs` |
| `GET /reports/operations/export` | như trên + `format=csv\|xlsx` | CSV UTF-8 BOM, CRLF, 18 cột theo ngày; XLSX 4 sheet | + `REPORT_FORMAT_INVALID` | S | `floor` | Có (7e) | `ReportsController.cs` |
| `GET /reports/robot-performance` | `floor` (`all`) | `{floor, robots, fleet, retired}` như `pgPerf`/`fleetStats` | `NOT_FOUND` tầng | S | `floor` | Có (7e) | `ReportsController.cs` |
| `GET /plans/{code}` | mã `L-…` | `{batch, tasks:[{id, destName, priority, robotId, chips}]}` | `NOT_FOUND` "Không có lô điều phối này", `FLOOR_FORBIDDEN` | O,S | có | Có (7e), trước theo GUID | `PlansController.cs` |
| `GET /logs` | `who, act, q, from, to, page, pageSize` (300) | `{items, total, actors, actions}`, nhãn tiếng Việt, không GUID | `ACTIVITY_LOG_INVALID_QUERY`, `ACTIVITY_LOG_RANGE_TOO_LARGE` | S,A | – | Có (7c) | `LogsController.cs` |
| `GET /logs/export` | = | CSV UTF-8 BOM, dấu phẩy | `LOG_EXPORT_LIMIT_EXCEEDED` | S,A | – | Có (7c) | `LogsController.cs` |
| `GET /dev/mqtt-messages` | `includeState` | 80 tin `{t, dir, topic, payload}` từ broker | 404 ngoài Development | A | – | Có (7c) | `DevelopmentController.cs` |

`POST /robots/{code}/commands` (STOP, RESUME; theo mã từ 7b) đã có nút Dừng khẩn / Chạy tiếp ở SC-13, SC-14 và trong docs/02 từ 24/12/2026. Có ở backend, không có trong docs/02: `GET /health/database`, và `WeatherForecast` mẫu nên xoá.

### 1.9 SignalR `/hubs/ops`

| Sự kiện docs/02 | Backend |
| --- | --- |
| `robot.updated` | Có, sau mỗi state. `id` là GUID, `status` là trạng thái thô của robot (MOVING…), thiếu activity/await |
| `task.updated`, `queue.changed`, `trip.updated` | Có. `trip.updated` chưa bao giờ bắn (A4); enum mất `_` (A2); ở sự cố `robotId` bị gán bằng `TripId` (`IncidentCommandService.ApplyActionAsync`) |
| `incident.created`, `incident.updated` | Có, chỉ từ API |
| `event.logged` | Có |
| `plan.drafted`, `import.received`, `passwordReset.requested`, toast | **Thiếu** |

`JoinFloor` kiểm quyền tầng đúng. Mỗi tin bọc `{eventId, occurredAt, type, floor, data}`. Token lấy từ query `access_token`, đúng chuẩn SignalR. CORS chưa `AllowCredentials`, nên khi chạy dev hãy đi qua proxy Vite. Frontend chưa cài `@microsoft/signalr`; `realtimeClient.js` còn TODO.

---

## 2. Database

### 2.1 Bảng trong EF model (38)

| Nguồn tạo | Bảng |
| --- | --- |
| **Gốc, không có script (24)** | Roles, Users, ActivityLogs, Zones, MapVersions, MapNodes, MapEdges, Locations, ChargingStations, ChargingSessions, RobotTypes, Robots, TelemetrySnapshots, MissionTypes, Items, Batches, Missions, MissionStatusHistory, Trips, TripStops, MissionSchedules, MissionScheduleStops, Alerts, SystemSettings |
| 001 | RefreshTokens |
| 003 | MissionTypePickupLocations |
| 005 | Requests, BatchRows |
| 006 | HospitalFiles |
| 008 | DispatchPlans, DispatchPlanTrips, DispatchPlanStops, DispatchPlanTasks |
| 009 | RobotCommandOutbox |
| 010 | AlertTimelineEntries, AlertMissions |
| 011 | MissionScheduleRuns |
| 014 | PasswordResetRequests |

### 2.2 Enum PostgreSQL (29)

- **Gốc (18):** alert_category, alert_severity, alert_status, batch_source, charging_session_status, location_kind, map_version_status, mission_fail_reason, mission_mode, mission_priority, mission_status, node_type, robot_state, station_status, trip_status, trip_stop_action, trip_stop_status, zone_mode.
- **Do script tạo (11):** batch_status (005); dispatch_plan_status, dispatch_plan_source, dispatch_plan_task_status (008); robot_command_outbox_status (009); incident_phase, incident_cargo_state, incident_action, incident_timeline_event_type (010); schedule_run_status (011); password_reset_request_status (014).

### 2.3 Script 001–015 so với model

| Script | Nội dung | Trong model |
| --- | --- | --- |
| 001 | RefreshTokens | Có; CHECK chỉ ở SQL |
| 002 | Cột thông số RobotTypes | Có |
| 003 | Cột Items, MissionTypes.IsActive, điểm lấy | Có; CHECK chỉ ở SQL |
| 003 template | Mẫu ghi chú, không chạy | – (trùng số 003) |
| 004 | Dữ liệu tham chiếu | Không đổi schema |
| 005 | Users.ZoneId, Batches, Requests, BatchRows, snapshot | Có; CHECK chỉ ở SQL |
| 006, 007 | HospitalFiles, Batches.ZoneId | Có |
| 008 | Kế hoạch điều phối | Có; **unique một nháp mỗi tầng** và phần lớn CHECK chỉ ở SQL; thiếu `HasPostgresEnum` ×3 |
| 009, 013 | Outbox, STOP/RESUME | Có; thiếu `HasPostgresEnum` |
| 010 | Sự cố | Có |
| 011 | Lượt chạy lịch, sạc QUEUED | Có; thiếu `HasPostgresEnum` schedule_run_status; khai báo charging_session_status thiếu QUEUED; unique index lọc chỉ ở SQL |
| 012 | Cột telemetry | Có; CHECK chỉ ở SQL |
| 014 | Mật khẩu tạm, yêu cầu đặt lại | Có; unique một OPEN mỗi người chỉ ở SQL |
| 015 | Vòng đời robot | Có |

### 2.4 Dựng database mới, trống

> **Đã thay bằng quyết định 9 ở mục 6.3** (000 là dump thật; dựng mới chạy 000 rồi 016+). Phần dưới giữ làm tư liệu khảo sát.

`dotnet ef dbcontext script` **không dùng trực tiếp được**: thiếu 5 enum và giá trị QUEUED, thiếu nhiều CHECK và unique index lọc, và có extension `supabase_vault`. Nếu sinh ra thì chỉ để tham khảo.

**Đề xuất:** viết `000_baseline_schema.sql` là trạng thái **ngay trước 001**:

1. `000`: 18 enum gốc (charging_session_status = CHARGING, COMPLETED, INTERRUPTED), 24 bảng, không có cột/khoá/index do 001–015 thêm. `ChargingSessions.StartedAt` NOT NULL, có index `UX_ChargingSessions_OneActive` cũ.
2. `001, 002, 003, 005 … 015` theo thứ tự.
3. Script mới `016+` cho phần thiếu ở 2.6, kèm Entities, DbContext, enum.
4. Seeder `--apply` (chạy sau khi đủ cột, vì Seeder dùng model mới nhất).
5. Dữ liệu của `004`: chạy sau Seeder (nó đòi đủ 16 mặt hàng và vị trí), **hoặc** chuyển vào Seeder và bỏ 004 khi dựng mới.

Không tạo baseline "đầy đủ" rồi chạy 001–015: 001, 003, 005–009 sẽ lỗi trùng.

Bẫy cần nhớ:
- 001 và 014 `REVOKE` từ role `anon`, `authenticated`: có trên Supabase, không có trên PostgreSQL thường.
- RLS: database chung đã bật cho cả 38 bảng (kiểm 30/11/2026); bảng mới phải tự bật.
- 011 thêm giá trị enum trong transaction riêng; giữ nguyên thứ tự COMMIT.
- Kiểu `text`/`varchar` và NOT NULL của bảng gốc chỉ suy được từ model; nếu nhóm có `pg_dump --schema-only` của database cũ thì nên đối chiếu.
- Supabase MCP chỉ đọc không chạy được DDL; chạy script bằng `psql` 17.12 (xem 5.1).

### 2.5 Seeder so với frontend

| Mục | Frontend | Seeder |
| --- | --- | --- |
| Trạm sạc | `F2-CS-PH`, `F2-CS-ST`, `F2-CS-WS` | `F2-CHARGE-MED`, `F2-CHARGE-SUP`, `F2-CHARGE-WASTE` |
| Điểm rác, hành lang | `F2-WP-1`, `F2-COR-1` | `F2-WASTE-01`, `F2-CORRIDOR-01` |
| Toạ độ | Theo bản vẽ, 10 px = 1 m | Đường thẳng, cách 2 m |
| Màu robot | Biến CSS `--r-med`… | Mã hex khác |
| Tên `TH-CEFT` | Ceftriaxone 1 g (tiêm) | Ceftriaxone 1 g |
| Cảnh báo pin | 20% | WarningPercent 15, MinDispatch 20 |
| Robot | 9 chiếc (5 ở F2, 4 ở F3) | Không có |
| Tài khoản mẫu | 5 | Không có (chỉ `--create-admin`) |
| Điểm lấy, kg, tải | Đủ | Chỉ có ở 004 |
| Nhiệm vụ, chuyến, sự cố, hộp thư, lịch, nhật ký | Có | Không có |

### 2.6 Cột và bảng còn thiếu

**Đã có sẵn** (chỉ thiếu dữ liệu): kg mỗi đơn vị `Items.KgPerUnit`, quy cách `Packaging`, sức chứa `MaxQtyPerSlot`; số ngăn `RobotTypes.Slots`, tải mỗi ngăn `MaxLoadPerSlotKg`, tải trọng `MaxPayloadKg`, kích thước ngăn, `SpeedMs`, `HomeStationType`. 004 chỉ điền kích thước và tải cho MED_CART, SUPPLY_CART; **tốc độ** cả 4 loại và tải 40 kg (WASTE), 12 L (CLEAN) chưa có.

| Cần cho frontend | Hiện trạng | Đề xuất |
| --- | --- | --- |
| Hình chữ nhật phòng, CorridorY, mét/px | Không có | Cột `RectX/Y/W/H` ở Locations; `CorridorY` ở MapVersions |
| Đơn vị tải trọng (kg/L), thể tích ngăn | Không có | `RobotTypes.PayloadUnit`, `SlotLiters` |
| Lý do giới hạn dạng câu | Chỉ WEIGHT/VOLUME/POLICY | `Items.CapacityLimitNote` |
| Ghi chú robot | Không có | `Robots.Note` |
| Xoá mềm user, Admin cố định | Không có | `Users.DeletedAt`, `IsFixed`; unique username không phân biệt hoa thường |
| Trạng thái robot chi tiết | Chỉ 6 trạng thái | Suy từ telemetry mới nhất; cho phép `RETURNING` |
| Ngăn và cảm biến | Không có | Bảng `RobotCompartments` (câu hỏi 19) |
| Loại chuyến | Không có | Enum `trip_kind`: DELIVERY, REASSIGN, WASTE, CLEAN |
| Đơn còn trên robot, số lần hỏng | Suy từ log | `Missions.OnboardSince`, `ReturnedAt`, `FailCount` |
| Bộ đếm giờ A1, A2, A5 | Không có | Hạn chờ ở TripStops để khởi động lại backend không mất |
| Mã ngắn sự cố, kế hoạch (SC-014…) | GUID | `Alerts.AlertCode`, `DispatchPlans.PlanCode` |
| Người được cử, robot thay thế | Trong PayloadJson | Cột ở Alerts |
| Ghi đồng thời | Chỉ DispatchPlans | `Version` ở Missions, Alerts |
| Nhật ký theo tầng | Không có | `ActivityLogs.ZoneId` và nội dung hiển thị |
| Điểm AI, lý do | Không có | Cột score ở DispatchPlans, explain ở DispatchPlanTasks |
| Lệnh MQTT khác (CANCEL, RETURN, sạc…) | Outbox chỉ DISPATCH_TRIP, STOP, RESUME | Script nới CHECK |
| 80 tin MQTT | Không có | Bộ nhớ là đủ |

`docs/RMMS_Database_v2.dbml` là **thiết kế thứ ba**: trạng thái chữ thường (pending, idle, active), có Sites, SystemConfig, PriorityLevels, RecoveryPolicies; không có ngăn, Items, DispatchPlans. Nó trái với trạng thái FinalDB mà mock, docs/02 và backend đang dùng. Xem câu hỏi 7.

---

## 3. MQTT

### 3.1 So sánh

| Mục | docs/01, docs/02, engine | Backend: hợp đồng | Backend: code | Backend: `webots/` | Simulator-AI v0.4 |
| --- | --- | --- | --- | --- | --- |
| `order` | stops, compartments, `expectedKg`, `addStop` RETURN | stops, compartments | như hợp đồng, QoS 1 | không nhận | nhận; `path` tuỳ chọn |
| Hành động giao (đã chốt DELIVER, 6.3 câu 26) | DROP | DROP | DROP | – | DELIVER (code nhận cả DROP) |
| `command` | CLOSE_AND_CONTINUE, dừng, tiếp tục, sạc, bảo trì | STOP, RESUME | STOP, RESUME | STOP, RESUME | STOP, RESUME |
| RESUME | chạy tiếp | giữ IDLE | chỉ gửi | giữ IDLE | chạy tiếp lệnh dở |
| CANCEL, CONFIRM, EXTEND, RECOVER, FAULT | – | – | – | – | có, gửi qua **`order`** |
| `state` | status FinalDB | 5 status | chỉ nhận 5 status | IDLE, MOVING | 6 status (thêm RETURNING), `floor`, `error`, `compartments`, `wait` |
| QoS state | – | 1 | đăng ký 1 | 1 | 0 |
| Sự kiện | trong `state`: ARRIVED, COMPARTMENT_EMPTY, BUTTON_PRESSED, STOP_COMPLETED | trong `state`: ARRIVED, STOP_COMPLETED, COMPLETED | **không đọc** | không | topic **`event`**: SLOT, STOP_DONE, PICKUP_SHORT, NOT_RECEIVED, PICKUP_FAILED, DELIVERY_FAILED, BATTERY_LOW, BATTERY_CRITICAL, RECOVERED, COMMAND_DONE |
| `alert` | có | có (chưa làm) | không | không | không |
| `connection` + last will | – | – | không đọc | không | có, retain |
| Robot | 9 | MED-01 | mọi mã | 1 E-puck | 5 robot F2 + y tá giả |
| Bản đồ | F2, F3 | 3 node | published map | 3 node, lệch −2 m | F2 đủ điểm |

### 3.2 Chỗ lệch phải xử lý

1. Backend phải đọc `event` và `connection`, gọi `TripExecutionService` (A4), nhận `RETURNING` (A5).
2. `StopCompleted` và `Complete` đòi mọi nhiệm vụ COMPLETED, nên chuyến có một đơn giao hụt sẽ **không kết thúc được**. Nhánh DELIVERY_FAILED đã thêm ở giai đoạn 4 (chạy thật ở **5c**); RETURN xong ở **6b** (3.15).
3. `mapVersionId`: backend gửi GUID, simulator bỏ qua. Hợp đồng backend lại đòi kiểm.
4. ~~Outbox SENT chỉ nghĩa là broker đã nhận~~ Xong ở **6c** (3.16): `COMMAND_DONE` đặt outbox `DELIVERED`, quá 15 giây thì gửi lại.
5. Backend nhận state trễ, sai thứ tự vẫn ghi đè; ghi telemetry từng giây từng robot vào Supabase (9 robot ≈ 780.000 dòng mỗi ngày), cần lấy mẫu hoặc dọn.
6. ~~Heartbeat backend dùng cấu hình `Mqtt:HeartbeatTimeoutSeconds`~~ Xong ở 6b: dùng setting `Robot.HeartbeatTimeoutSeconds`, nạp lại mỗi phút.

Lỗi phía simulator:
- ~~Thời gian chờ theo tiền tố `MAU`~~ Xong ở 6b: backend gửi `timeoutSec` theo `WaitTimeoutSec` của loại nhiệm vụ.
- `order` mới ghi đè `order` đang chạy; không chặn trùng `orderId`.
- ~~`commandId` trùng thì bỏ qua nhưng không gửi lại COMMAND_DONE~~ Xong ở **6c** (hợp đồng MQTT v0.9).
- `state` gửi theo giờ mô phỏng; Webots chạy chậm hơn thời gian thực dễ quá 5 giây.
- ~~Event gửi khi offline bị bỏ, không gửi lại~~ Xong 22/12/2026 (hợp đồng MQTT v1.3): robot giữ lại và gửi bù khi có mạng. Mất **điện** thì tin
  chưa gửi vẫn mất; robot khởi động lại giữa chuyến mở sự cố `FAULT`.
- ~~Giao hụt: hàng theo robot về trạm sạc~~ Xong ở 6b: điểm RETURN, nút bấm A2. Còn thiếu: bấm nút khi ngăn còn hàng (A3), phát hiện lấy nhầm (A4).
- Robot rác và robot lau không có ngăn nên mỗi điểm đứng cứng 5 giây; `ROUTE_POINT` chạy được vì code chỉ xét tiền tố PICK.

### 3.3 Đề xuất

**Lấy `sim/simulator` làm chuẩn.** Lý do: nhận order, đủ 5 robot F2 lấy từ engine, cảm biến ngăn, pin, last will, y tá giả để thử A1/A5. `webots/` trong backend chỉ là bản thử một robot, không nhận order; giữ lại để tham khảo, **không chạy cùng lúc** vì cả hai dùng client id `webots-MED-01`, broker sẽ đá nhau.

Hợp đồng chung đề xuất (sửa cả hai file):
- Giữ topic `event`; backend ánh xạ: state chuyển AT_STOP → ARRIVED; SLOT (DELIVER, trống) → COMPARTMENT_EMPTY; STOP_DONE → STOP_COMPLETED; DELIVERY_FAILED/PICKUP_SHORT/BATTERY_* → sự cố (xong ở 6b). Tên sự kiện docs/02 giữ ở tầng backend và SignalR.
- Action thống nhất `DELIVER` (6.3 câu 26; trước đây đề xuất `DROP`). Lệnh CANCEL, CONFIRM, EXTEND, RECOVER, FAULT chuyển sang `command`, có `commandId`.
- Backend gửi `path`, `timeoutSec`, `graceSec`, `expectedKg`; thêm `RETURN`. Xong ở 6b trừ `path`.
- Backend bật theo dõi broker để tạo một BROKER_DOWN (xong ở 6b).

### 3.4 Lỗi thấy khi chạy thật (30/11/2026), làm ở giai đoạn 4

| # | Hiện tượng | Nguyên nhân / hướng sửa |
| --- | --- | --- |
| B1 (xong, 3.5) | Backend xử lý khoảng 3 tin/giây, 5 robot gửi khoảng 5 tin/giây nên hàng đợi dài dần: sau gần 2 phút tồn 186 tin, dữ liệu cũ tới **68 giây**. Robot đã tắt vẫn hiện online hơn 1 phút vì heartbeat tính theo giờ **xử lý** tin | Code xử lý tuần tự, mỗi tin một transaction vào Supabase ở xa (`RobotStateSubscriberWorker`, `RobotStateTelemetryProcessor`). Hướng: trạng thái mới nhất và heartbeat để trong bộ nhớ, ghi nhận giờ nhận tin, chỉ ghi DB theo câu 25 |
| B2 | MED-01 đang MOVING nhưng `GET /robots` vẫn `status=AVAILABLE`, `displayState=idle`; CLEAN-01 đứng yên vẫn `moving` | `FrontendLiveContracts.cs:77,100` suy từ `Robots.State`, chưa dùng telemetry mới nhất (câu 3). `AVAILABLE` là đúng với lệnh tay vì không có chuyến |
| B3 | Mỗi tin `state` một dòng telemetry: 537 dòng trong khoảng 3 phút, trái quy định 30 giây một dòng mỗi robot | Chưa có lấy mẫu và chưa có dọn 7 ngày (câu 25) |
| B4 | Toạ độ x lệch: MED-01 ở 9,7 m trả 95,1 thay vì 97; y chưa lật | A8, `FrontendLiveContracts.cs:85-86` |
| B5 | `home`, `homeName` rỗng và `slots=0` ở mọi robot, dù database có trạm nhà | Giá trị cố định ở `FrontendLiveContracts.cs:80` |
| B6 | Simulator luôn khởi động pin 100% và `IDLE`, ghi đè pin demo (58–91%). CLEAN-01 vẫn ON_TRIP với CH-08 của bộ demo | Chưa có đồng bộ trạng thái đầu giữa database và simulator |
| B7 | Backend không đăng ký topic `event`, `connection` (xác nhận 3.2 mục 1) nên không biết OFFLINE của broker và STOP_DONE | Như 3.2 |

### 3.5 Kết quả giai đoạn 4 (30/11/2026, bản thử)

| # | Đã làm | Kết quả chạy thật |
| --- | --- | --- |
| B1 | `RobotLiveStore`: trạng thái và heartbeat trong bộ nhớ, theo giờ nhận; hàm nhận MQTT không chờ database | Đúng 1 tin/giây mỗi robot (5 robot). 9 robot: chỉ kiểm bằng `TelemetryIngestionCheck` (bộ nhớ) |
| B2 | `status`, `displayState`, `activity`, `await` từ telemetry mới nhất (`FrontendRobotContracts.cs`) | Thấy đủ Sẵn sàng → Đang chạy → Dừng tại điểm → Về trạm |
| B3 | Một dòng khi đổi trạng thái, tối đa 30 giây một dòng | 18 dòng trong khoảng 13 phút, khoảng cách nhỏ nhất 30,8 giây. **Dọn 7 ngày: có code, CHƯA chạy**, mặc định tắt ở mọi môi trường (`Telemetry:CleanupEnabled` = false), chỉ bật khi cấu hình riêng |
| B4 | `x × 10`, `(44 − y) × 10`; thêm phòng, số cổng, `corridorY` | F2-PHARM (110;182), F2-STORE (110;258), F2-CS-PH (110;110), F2-CLEAN (968;220), F2-CS-WS (910;330) khớp engine |
| B5 | `home`, `homeName`, `slots` từ database | Đúng cho 5 robot F2 |
| B6 | Lệnh `INIT`, trường `synced` (contracts/mqtt.md mục 2c) | MED-01 nhận pin 95 của database; khởi động lại backend khi Webots chạy: không gửi INIT |
| B7 | Nghe `event`, `connection`; ngăn vào `RobotCompartments`; nối `TripExecutionService` (A4), thêm giao hụt | OFFLINE, SLOT, STOP_DONE chạy thật với lệnh tay. **Chưa chạy với chuyến thật** |

- Bảng `Robots` còn được cập nhật tối đa 30 giây một lần khi pin, vị trí đổi (không thêm dòng), để điều phối không dùng pin cũ.
- SignalR: Operator1 vào F2 được, F3 bị `FLOOR_FORBIDDEN`; Admin vào cả hai. Trễ hub → client tối đa 17 ms.
- Web thật (Chrome): Operator1 và Supervisor1 mở Bản đồ trực tiếp. MQTT → DOM: trung vị 38–52 ms, tối đa 86 ms. Nút tốc độ, tạm dừng không hiện.
- Mất kết nối: mất mạng (FAULT OFFLINE, đường heartbeat) hiện sau 4,5 giây kể từ lúc gửi lệnh, tức hơn 5 giây từ tin cuối; **tắt hẳn Webots hiện sau 0,9 giây** nhờ last will (nhanh hơn mốc 5–10 giây).
- Admin12345 đăng nhập web được nhưng **không có màn Bản đồ trực tiếp** (`navigation.js`, docs/01: chỉ Operator, Supervisor). Giữ nguyên, cần nhóm quyết nếu muốn đổi.
- `VITE_USE_MOCK=true`: web chạy mock như cũ. `dev-up.ps1` không ép mock nữa mà theo `.env.local`.

- Đối chiếu lại hai file hợp đồng: điểm giao trong `order` thống nhất `DELIVER`; `COMMAND_DONE` ghi đúng thực tế (chỉ ghi log); file backend thêm `atNodeId`, `STOP_DONE` `by: TIMER`. Code: `PlanCommandService.ToMqttAction`, chưa chạy qua chuyến thật.

**Còn lại:**

| Thuộc | Việc |
| --- | --- |
| **Giai đoạn 5, phiên 5c (xong, 3.8)** | Chạy chuyến thật từ phát lệnh tới hoàn thành trên bản thử: backend gửi `order` (`DELIVER`) qua outbox, ARRIVED → STOP_DONE → RETURNED, nhánh `DeliveryFailed` (giao hụt), sự kiện không mất khi backend khởi động lại. Ghi vào bản thử nên cần duyệt trước khi chạy |
| **Giai đoạn 6 (Sự cố)** | Tạo sự cố từ PICKUP_SHORT, NOT_RECEIVED, PICKUP_FAILED, DELIVERY_FAILED, BATTERY_LOW, BATTERY_CRITICAL (hiện chỉ ghi nhật ký) |
| **Giai đoạn 6 (Sự cố)** | Điểm RETURN và log `MISSION_CARGO_RETURNED` (A10); BROKER_DOWN; trường `incident` của robot (đang null) |
| **Giai đoạn 6** | Đánh dấu outbox đã giao theo `COMMAND_DONE` (hiện chỉ ghi log) |
| Chưa xếp giai đoạn | `path`, `timeoutSec` trong `order`; `plan.drafted`, `toast`; `route` của robot còn null; màn kiểu B và khung chi tiết robot vẫn là dữ liệu mock khi `VITE_USE_MOCK=false` |
| Chưa kiểm | F3, chạy lâu, nhiều trình duyệt, 9 robot qua MQTT, dọn telemetry 7 ngày, `SignalRDeliveryCheck` (đòi .NET 9, `global.json` ghim 8) |

### 3.6 Kết quả giai đoạn 5, phiên 5a: Xác thực và Người dùng (30/11/2026, bản thử)

Thay cho kết luận ở 1.1 và 1.2 của nhóm này; A1 đã sửa cho nhóm này.

**Đã làm**

- Lỗi: ProblemDetails có mã ở `type`, câu tiếng Việt ở `detail` (`Api/Contracts/FrontendProblems.cs`), cả 401, 403, 429 và lỗi model validation (`VALIDATION`). `ApiError.js` đọc `type`, bỏ qua URL mặc định của ASP.NET.
- `id` là username; tên đăng nhập không phân biệt hoa thường; danh sách không phân trang; đủ trường `userDto`.
- `ADMIN_FIXED`, `SELF_ROLE`, `SELF_LOCK`, `USE_CHANGE_PASSWORD`, `USERNAME_TAKEN`. Luật Admin cuối cùng kiểm trong transaction có khoá dòng.
- Xoá mềm đặt `DeletedAt`; tên đã xoá dùng lại được (script 023). Token của tài khoản bị khoá: 403 `ACCOUNT_LOCKED`; đã xoá: 401.
- Yêu cầu đặt lại có mã `YM-100…`; mật khẩu tạm không huỷ yêu cầu; `firstLoginReason` theo nhật ký. `passwordReset.requested` chỉ gửi Admin.
- Frontend tự gọi `/auth/refresh` khi gặp 401. Các tab dùng chung một lượt (Web Locks) và chuyển token qua IndexedDB.

**Hai lỗi chỉ thấy khi chạy thật, đã sửa**

1. Hai tab cùng hết hạn: tab sau gửi lại refresh token cũ nên backend thu hồi cả phiên. Nguyên nhân suy ra: `localStorage` đồng bộ trễ giữa các tiến trình; sau khi chuyển qua IndexedDB thì hết (4 lần chạy liên tiếp đều chỉ một lần refresh).
2. Phiên đã bị thu hồi: 401 của `/auth/logout` gọi lại đăng xuất thành vòng lặp, người dùng kẹt trong app.

**Đã kiểm**

| Cách | Kết quả |
| --- | --- |
| `dotnet test RobotMissionMS.Tests` (Postgres 17 tạm bằng Docker, 000 rồi 016–023) | 44/44. Phá tạm 4 luật thì test đều báo lỗi |
| curl vào bản thử | Cả 15 endpoint đúng mã và câu |
| Chrome, cùng một kịch bản với mock và bản thật | 62/68 bước giống hệt. 6 bước lệch chỉ do dữ liệu: 2 tài khoản thừa, giờ đăng nhập |
| Token 1 phút (`Jwt__AccessTokenMinutes=1`) | Hết hạn, tải lại trang, mất mạng khi refresh, hai tab: vẫn ở trong app. Phiên bị thu hồi: về đăng nhập, xoá token |
| Realtime | Yêu cầu đặt lại hiện ở màn Admin sau 11 ms và 515 ms, không tải lại trang |
| Bị khoá giữa phiên | Hiện câu bị khoá; tải lại thì về đăng nhập |

**Còn lệch hoặc giữ nguyên**

- Bản thử có thêm `admin` (ADMIN, không cố định) và `auth014_…` chép từ database chung; mock chỉ có một Admin. Không tự xoá.
- Thứ tự danh sách theo ngày tạo, nên khác thứ tự mẫu của mock.
- Như mock, Admin khác đặt lại được mật khẩu của Admin cố định.
- Đăng xuất không huỷ access token đã cấp (còn hạn tối đa 30 phút); refresh token thì bị thu hồi ngay. Kết nối SignalR đang mở của người vừa bị khoá chưa bị ngắt (đã làm ở 5b, xem 3.7).
- (Đã làm ở 5b, xem 3.7) Lỗi 500 chưa phải ProblemDetails; nhóm khác vẫn thiếu `detail` tiếng Việt cho tới phiên của nhóm đó.
- Vai trò lạ ở `?role=` trả danh sách rỗng, mock trả tất cả.
- Chưa làm (6.3 câu 18): mật khẩu tạm hết hạn, khoá sau nhiều lần sai.

**Chưa kiểm:** token 30 phút thật (chỉ thử 1 phút), hết 7 ngày trên web (có test), trình duyệt khác Chrome, trình duyệt chặn IndexedDB hoặc Web Locks, màn 429 trên web. Kịch bản 68 bước bản thật chạy **trước** hai sửa lỗi ở trên; sau đó chỉ chạy lại mock và kịch bản refresh.

**Cần dọn tay:** hai tài khoản test còn trên bản thử, đang khoá: `test5a-rf-17237`, `test5a-rf-86625` (cái sau còn một yêu cầu đặt lại đang mở). Xoá ở màn Người dùng. Các tài khoản `test5a` khác đã xoá mềm.

### 3.7 Kết quả giai đoạn 5, phiên 5b: Dữ liệu nền, Tạo nhiệm vụ và Import, Hàng chờ (30/11/2026, bản thử)

Thay cho kết luận ở 1.3, 1.4, 1.5 của nhóm này. Script `024` đã chạy trên bản thử (mục 6.4).

**Đã làm**

- Dữ liệu nền: `/floors`, `/locations` không phân trang, Operator chỉ thấy tầng mình (bản đồ tầng khác 404 `NOT_FOUND`), `shortName`, `x`, `y`, `room`, `ports`, nhãn loại vị trí của engine; `/items` có `limitedBy` dạng câu; `/mission-types` có `description`; `/robot-types` có `payloadUnit`; `/config` đúng dạng mock (`levels`, `w`, `schedWait`, `timeout`); thứ tự mọi danh mục và robot như mock; ngưỡng pin của robot lấy từ cấu hình. `PATCH /dev/state` mọi vai trò (chỉ Development).
- `/events`: Operator thấy sự kiện tầng mình, Supervisor/Admin thấy mọi tầng, có `since`. Câu chữ theo `emit()` của engine; ghi khi tạo đơn, import, giao lại, phát lệnh, nhận chuyến, robot tới khoa, lấy hàng, giao xong, giao không thành công, xong chuyến, về trạm.
- Luật C1 dùng chung cho đơn lẻ và import (`RequestRowRules`), đúng thứ tự và câu của `validate()`; số lượng 1–600, tách ngăn đầy trước; mã hàng không phân biệt hoa thường; `codeIn`, ưu tiên tiếng Việt. Xem trước trả 200 `{valid:false,error}`; tạo đơn trả 400 `VALIDATION` với cùng câu. Khoa tầng khác: câu của engine (mock), không phải 403.
- Tạo đơn lẻ có lô `NH-…` "Tạo đơn lẻ" trong lịch sử import; `part/parts` đúng; ngăn chỉ gán khi phát lệnh.
- A12: parser đọc mẫu của mock (tiêu đề tiếng Việt ở hàng 1, `_RMMS!A1`), tiêu đề tiếng Anh, mẫu backend cũ (hàng 4, hai khoá); tìm sheet "YeuCau"/"Yêu cầu" hoặc sheet đầu; đọc giờ dạng phân số ngày. File mẫu backend theo bố cục mock (thêm danh sách thả xuống). Lỗi file: `IMPORT_NOT_XLSX`, `IMPORT_UNREADABLE`, `IMPORT_NO_HEADER`, `IMPORT_MISSING_COLUMNS` với câu của mock; thêm `IMPORT_TOO_LARGE` (> 10 MB), `IMPORT_TOO_MANY_ROWS` (> 600 dòng).
- Lô nháp `DR-…`, kiểm lại từng dòng mỗi lần đọc và khi tạo; `IMPORT_NO_VALID_ROWS`; nhiều dòng cùng mã yêu cầu chung một yêu cầu, mã đã có thì nối vào; mã tự sinh bỏ qua mã bệnh viện đã dùng; xoá nháp trả `{ok:true}`; `/imports` chỉ lô đã tạo trong ngày (có `date`), có `by`; hộp thư dùng `FILE-…`, chỉ Operator, chỉ đánh dấu đã import khi tạo nhiệm vụ; `/imports/sample` dùng đúng 10 dòng mẫu.
- Hàng chờ: điểm BR-07 từng phần (mức, hạn, chờ, giao lại 15), 4 tab + tab loại việc, thứ tự chờ → thất bại → đang chạy, "trễ" theo `isLate` (+60 s, tính tới lúc robot tới), thống kê. Từ 22/12/2026 đơn Khẩn đang chờ luôn đứng đầu (BR-09). `taskDto` đủ trường; nhãn theo `mst()`; `/tasks/{id}` và timeline nhận mã `NV-`.
- Sửa: luật và câu của mock, `changed` thật, hạn không đổi thì không kiểm "đã qua". Huỷ: lý do tuỳ chọn, `TASK_NOT_CANCELLABLE`. Sửa/huỷ khi có kế hoạch nháp thì lập lại (hoặc bỏ nháp khi hết đơn chờ), lý do "Lập lại vì có nhiệm vụ vừa sửa/bị huỷ".
- A2: tên trạng thái lấy qua `DatabaseNames` (có `_`) ở Tasks, Requests, Plans, Incidents; `?status=IN_PROGRESS` chạy, `INPROGRESS` 400.
- A9: giao lại xoá chuyến, ngăn, giờ, lý do; NORMAL → HIGH; lần giao cũ lưu vào `MissionDeliveryAttempts`; phát lệnh lại không còn PLAN_STALE (test).
- A10 (tạm, đã chốt; thay ở 6b bằng điểm RETURN, mục 3.15): `OnboardSince` đặt khi lấy hàng, xoá khi giao xong; hàng hụt coi như rời robot khi **chuyến hoàn thành** (ghi `ReturnedAt` và sự kiện `MISSION_CARGO_RETURNED`). Huỷ/giao lại dựa trên `OnboardSince`, không còn dựa vào log. Giai đoạn 6 đổi sang điểm RETURN. Lý do giao hụt theo câu của engine ("Người nhận vắng: chờ m:ss…").
- Lỗi chưa bắt (500): ProblemDetails `INTERNAL_ERROR` với câu tiếng Việt, không lộ thông báo lỗi, cả ở Development; xung đột ghi đồng thời và trùng khoá: 409 `CONCURRENT_UPDATE`.
  *Từ 24/12/2026:* hai thao tác chạy cùng lúc mà database bắt một bên dừng (40001, 40P01, 23505) thì backend tự chạy lại cả thao tác, tối đa 6 lần
  (`RetryOnConflictAsync`), hết lượt mới trả 409. Trước đó hai tầng lập kế hoạch cùng lúc là một bên bị từ chối dù không ai sửa dữ liệu của họ. Lập và phát
  kế hoạch khoá dòng tầng bằng `FOR NO KEY UPDATE` để không chặn việc ghi sự kiện robot, đơn của tầng đó. Test: `ConcurrentWorkTests`.
- Khoá hoặc xoá tài khoản: mọi kết nối SignalR đang mở của người đó bị ngắt ngay; kết nối mới bị từ chối.

**Đã kiểm**

| Cách | Kết quả |
| --- | --- |
| `dotnet test` (Postgres 17 tạm, 000 rồi 016–024, danh mục nạp bằng Seeder) | 126/126 (82 test mới). Phá tạm 7 luật (khoa tầng khác, 600, A2, A9, A10, lọc `/events`, ngắt SignalR): mỗi lần đều có test báo lỗi |
| File mẫu tải từ chính mock | Backend nhận, 1 dòng hợp lệ, 3 ngăn (test và web) |
| curl/fetch vào bản thử | 11 endpoint dữ liệu nền và xem trước so với mock: khớp từng trường (chỉ khác dữ liệu robot thật, bản đồ có thêm `floorName`); mã lỗi, quyền, lọc tầng của 25 lời gọi đúng |
| Chrome, cùng kịch bản trên mock (5174) và bản thật (5173), 67 bước | 54 bước giống hệt; 13 bước lệch đều do dữ liệu hoặc giờ (xem dưới) |
| Realtime, hai trình duyệt | Đơn mới hiện ở Hàng chờ F2 sau 0,55 s, không hiện ở F3; huỷ biến mất sau 0,49 s; khung Diễn biến cập nhật sau 0,37 s |
| Khoá tài khoản đang mở web | Kết nối bị ngắt ngay, hiện "Mất kết nối"; người khác vẫn nhận tin; thao tác tiếp hiện "Tài khoản đã bị khoá" |
| Lỗi 500 ở Development (API trỏ vào database không tồn tại) | 500 `INTERNAL_ERROR`, câu tiếng Việt, không có chi tiết |

**Còn lệch hoặc giữ nguyên**

- 13 bước lệch trên web: nút "Dùng bộ dòng mẫu" chỉ có ở mock (frontend ẩn khi không mock); lịch sử import thật có các lô vừa tạo, mock thì không (mock để lô đơn lẻ sau `NH-001` cũ); số dòng của FILE-1 là 17, 18 (mock 14, 15) vì file demo của Seeder có tiêu đề ở hàng 4, backend báo đúng số hàng Excel; "đã chờ" của đơn demo tính theo giờ thật (14 giờ); điểm chờ NV-0109 lệch 1; khung Diễn biến của Operator F3 không thấy sự kiện F2 (mock thấy mọi tầng, câu 20 đã chốt lọc theo tầng); 6 bước Supervisor lệch vì Chrome hiện hộp thoại mật khẩu sau lần đăng xuất thứ hai, chạy lại trong cửa sổ ẩn danh thì giống mock.
- Chặt hơn mock: chỉ người tạo lô nháp được tạo nhiệm vụ hoặc bỏ lô (`IMPORT_FORBIDDEN`); file bệnh viện đã import thì không mở lại (`HOSPITAL_FILE_ALREADY_IMPORTED`); sửa/huỷ/giao lại đơn tầng khác 403 `FLOOR_FORBIDDEN`; giới hạn 10 MB, 600 dòng, mã yêu cầu 40 ký tự, ghi chú 500 ký tự.
- Mock không có điểm "lập lại kế hoạch" khi giao lại; backend giữ như mock. `plan.drafted` vẫn chưa có nên trình duyệt khác không tự tải lại kế hoạch đã lập lại.
- Lô nháp bỏ dở (đóng trang) vẫn nằm trong database, chưa có dọn tự động.
- 4xx do framework (415 sai Content-Type, route không có) vẫn là ProblemDetails mặc định, không có `detail` tiếng Việt.
- Sau khi bị khoá, trình duyệt cứ 3 giây thử nối lại SignalR (bị từ chối) cho tới khi người dùng thao tác; frontend chưa xử lý trường hợp này.
- Báo quá hạn tự động (`tickOps`), sự kiện tự soạn kế hoạch, `route`, `incident` của robot: chưa làm. Đổi vai trò hoặc tầng của người đang mở web chưa ngắt SignalR (chỉ khoá/xoá).
- `MissionRealtimeUpdate` qua SignalR vẫn mang GUID (frontend chỉ dùng để tải lại).

**Chưa kiểm:** sự kiện chuyến với robot Webots thật (chỉ kiểm bằng test gọi `TripExecutionService`, 5c chạy thật); tải file mẫu bằng nút trên web (chỉ kiểm qua API và test); file > 10 MB và 600 dòng trên web; nhiều Operator cùng sửa một đơn; F3 chỉ kiểm hàng chờ, giao lại, khoa và mẫu xét nghiệm.

**Dữ liệu test trên bản thử:** đã xoá 11 nhiệm vụ, 7 yêu cầu, 6 lô, 10 dòng nhật ký thao tác; NV-0109 trả về trạng thái demo. **Còn lại, không dọn:** tài khoản `test5b-39437` (đã xoá mềm), 34 dòng nhật ký đăng nhập/đăng xuất và tạo/khoá/xoá tài khoản test, 22 refresh token của các lần đăng nhập, giá trị các sequence mới đã tăng (NV tới 1010, YC 1005, NH 105, DR 107).

### 3.8 Kết quả giai đoạn 5, phiên 5c: Điều phối và Chuyến (02/12/2026, bản thử)

Thay cho kết luận ở 1.6 của nhóm này. Script `025` đã chạy trên bản thử (mục 6.4). Kế hoạch vẫn chỉ dùng thuật toán dự phòng; gọi AI là Giai đoạn 6.

**Đã làm**

- **Lập kế hoạch theo engine.js** (`DispatchPlanner`, `PlanningContext`, `MapRoutes`):
  - robot hợp lệ: AVAILABLE, đang kết nối, không tạm ngưng, pin ≥ `Battery.MinDispatchPercent`;
  - dự phòng BR-15: mỗi chuyến 1 đơn, đơn Khẩn trước rồi theo điểm BR-07 (từ 22/12/2026), robot đủ pin cho cả chuyến có trạm nhà gần điểm lấy nhất (Dijkstra trên bản đồ đã phát hành, bỏ cạnh khoá);
  - giờ giao dự kiến, quãng đường, giờ về trạm, phút trễ × trọng số (GRACE lấy từ `Scheduler.GraceSeconds`);
  - phương án "theo thứ tự nhập" để so sánh; lý do trễ theo `reasonFor()`;
  - không còn đơn chờ: 409 `NO_PENDING_TASKS`.
- **Sửa kế hoạch như `moveTask`/`setPriority`:**
  - A3 đã sửa: tìm theo mã nhiệm vụ;
  - chuyển đơn được kiểm lần lượt: robot có trong kế hoạch (`PLAN_ROBOT_NOT_IN_PLAN`), rồi BR-11 (`BR-11_SLOT_FULL`), rồi BR-10/BR-13 (gộp một câu, mã `BR-10_PICKUP_MISMATCH` như mock);
  - "robot trong kế hoạch" lưu ở `DispatchPlans.CandidateRobotIds` (025);
  - đổi ưu tiên đổi cả nhiệm vụ;
  - mỗi lần sửa thì tìm lại thứ tự trong chuyến và tăng số lần chỉnh tay; bỏ chuyến tăng theo số đơn chuyển ra;
  - bỏ kế hoạch luôn trả `{ok:true}`.
- **Phát lệnh:**
  - kiểm lại robot (AVAILABLE, kết nối, pin) và nhiệm vụ. Có thay đổi thì rollback, lập lại nháp "Lập lại vì robot thay đổi", trả 409 `PLAN_STALE` **kèm `plan` mới**, và ghi sự kiện;
  - không có chuyến: 409 `PLAN_EMPTY`;
  - mã chuyến `CH-100…` (025);
  - outbox `order` có `issuedAt`, `expectedKg` (đã sửa hợp đồng ở cả hai repo, v0.6);
  - trả `{batch}` có `by`;
  - `GET /plans` chỉ trả lô đã phát, `result` "Đang chạy" rồi "a/b hoàn thành · n không thành công".
- **`planDto`, `tripDto`, `batchDto` đủ trường như mock**, không còn hằng số:
  - pin, khối lượng, tải trọng, trạm nhà, `moveTargets`, `targets` theo loại robot, `lateRows`, `busy`, `due`;
  - ngăn `EMPTY`/`LOADED`/`FAILED_ONBOARD`, `sensorText`;
  - điểm dừng: `now` "Đang tới · ~hh:mm" hoặc "Chờ khoa lấy hàng · còn m:ss", giờ dự kiến dời theo giờ phát lệnh;
  - 50 chuyến đã kết thúc gần nhất, `lowBattery`;
  - `robot` của chuyến là `robotDto` như `GET /robots`.
- **Lỗi** là ProblemDetails có câu tiếng Việt của mock (`PLAN_NOT_FOUND`, `NOT_FOUND`, `VALIDATION`…). Supervisor/Admin gọi `GET /plans/current` không có `floor` thì nhận 204.
- **BR-14 và tự soạn (dự phòng):**
  - robot vừa rảnh (chuyến xong, hoặc phiên sạc kết thúc) mà còn đơn chờ cùng loại thì tự soạn "Tự soạn vì X vừa rảnh";
  - nháp đã chỉnh tay thì giữ nguyên và chỉ ghi sự kiện "X vừa rảnh nhưng kế hoạch đang có chỉnh tay…";
  - báo "Có kế hoạch mới…" không lặp trong 45 giây;
  - SignalR `plan.drafted` cho mọi thay đổi nháp.
- **A4 chạy thật:** backend tự suy `STARTED` (tin `MOVING` đầu tiên của một `orderId`) nên chuyến thành IN_PROGRESS ngay khi robot chạy. `trip.updated` được gửi cả lúc phát lệnh.
- **A6:**
  - chuyến định kỳ là DISPATCHED, loại WASTE/CLEAN, mã `CH-`, ghi outbox `order` với các điểm `ROUTE_POINT`;
  - nhiệm vụ tuyến chạy khi chuyến bắt đầu và xong khi chuyến xong;
  - CHECK outbox không còn bắt `PlanId` cho `DISPATCH_TRIP` (025);
  - `ScheduleWorker` vẫn tắt.
- **A11 (chỉ backend):**
  - bấm Sạc: robot CHARGING (không còn ON_TRIP), phiên QUEUED;
  - phiên đi theo trạng thái robot báo: `CHARGING` thì bắt đầu, `IDLE` thì hoàn thành (kể cả khi chưa sạc), trạng thái khác thì ngắt;
  - robot về AVAILABLE rồi gọi tự soạn;
  - lỗi `/robots/{id}/charge` có câu tiếng Việt.

**Đã kiểm**

| Cách | Kết quả |
| --- | --- |
| `dotnet test` (Postgres 17 tạm, 000 rồi 016–025) | 145/145 (19 test mới: `PlanTests`, `TripTests`) |
| curl/fetch vào bản thử | Các endpoint nhóm này trả đúng dạng mock; quyền: S/A ghi bị 403, Operator F3 không thấy hay sửa F2 |
| Webots, chuyến thật (giao được) | Tạo NV-1011 trên web → lập kế hoạch → phát lệnh L-102 → outbox gửi `order` CH-100 → lấy hàng → cảm biến ngăn trống ở Khoa Nội A → NV-1011 COMPLETED, CH-100 COMPLETED (có StartedAt), MED-01 AVAILABLE. Khung Diễn biến đủ câu engine; lô "1/1 hoàn thành" |
| Webots, giao hụt | NV-1012, chuyển sang MED-02 trên web (A3) rồi phát lệnh CH-101. Y tá giả vắng (`send_order.py nurse absent`) → NOT_RECEIVED sau 3 phút, DELIVERY_FAILED sau 2 phút ân hạn → NV-1012 DELIVERY_FAILED "Người nhận vắng: chờ 5:09…", CH-101 kết thúc, hàng theo robot về trạm, MED-02 rảnh; lô "0/1 hoàn thành · 1 không thành công" |
| Chrome, cùng kịch bản trên mock (5174, bật "AI không phản hồi") và bản thật (5173) | 3 đơn giống nhau → lập kế hoạch → chuyển đơn → để chờ → đổi ưu tiên → bỏ chuyến → bỏ kế hoạch → lập lại → phát lệnh 3 chuyến. Mọi bước cùng số chuyến, cùng robot, cùng quãng đường (377/323 m, 165 m…), cùng câu, cùng nút, cùng thông báo; chỉ khác pin robot, giờ, mã |
| Realtime | Bản đồ trực tiếp: 3 robot "Đang chạy", "Tới: Phòng thuốc · CH-102"; màn Chuyến tự cập nhật lấy hàng, cảm biến, giao; Hàng chờ đổi trạng thái không cần tải lại |

**Còn lệch hoặc giữ nguyên**

- Mỗi thao tác sửa kế hoạch mất khoảng 2 giây; đọc kế hoạch khoảng 0,6 giây (Supabase ở xa, transaction Serializable). Mock tức thì.
- Robot về trạm tự sạc khi pin < 95 (simulator). Database đặt AVAILABLE nên kế hoạch có thể giao chuyến cho robot đang sạc; engine thì không. Simulator nhận lệnh khi đang sạc.
- ~~A11: robot đang rảnh, pin cao mà bấm Sạc thì không sạc thật~~ Xong ở 6c (3.16): lệnh `CHARGE`.
- `GET /plans` mặc định 20 lô gần nhất; mock trả mọi lô trong phiên.
- Chuyến demo CH-08 (CLEAN-01) vẫn hiện ở màn Chuyến vì database ghi đang chạy, nhưng robot chưa từng nhận lệnh (dữ liệu demo, như B6 ở 3.4). Chuyến demo cũ có số điểm dừng; mock để "—".
- ~~Thông báo tự sinh chỉ vào khung Diễn biến~~ Xong ở 6c (3.16): SignalR `toast`.

**Chưa kiểm:** sự kiện chuyến khi backend khởi động lại giữa chuyến (backend có khởi động lại 2 lần trong buổi nhưng lúc đó không có chuyến đang chạy); F3; nhiều Operator cùng sửa một nháp (có test version/khoá dòng, chưa thử trên web); `PLAN_STALE` trên web (chỉ có test và curl); tự soạn khi robot rảnh trên Webots (chỉ có test; lần chạy thật không còn đơn chờ lúc robot về); A6 và A11 trên Webots (chạy thật ở 6c, 3.16); chạy lâu.

**Dữ liệu test trên bản thử:** đã xoá 5 nhiệm vụ (NV-1011…1015) cùng lịch sử trạng thái, 5 yêu cầu và 5 lô đơn lẻ, 5 chuyến (CH-100…104) và outbox của chúng, 6 kế hoạch (L-100…105), 81 dòng nhật ký vận hành. **Còn lại, không dọn:** 33 dòng nhật ký đăng nhập/refresh và 33 refresh token, 41 dòng telemetry, pin và vị trí robot do Webots cập nhật, 3 dòng `RobotCompartments`, giá trị sequence đã tăng (NV tới 1015, YC 1010, CH 104, L 105).

**Giai đoạn 6:** gọi AI scheduler (nguồn `AI`, `aiDown`); tạo sự cố từ NOT_RECEIVED, DELIVERY_FAILED, PICKUP_SHORT…; điểm RETURN thay cho "hàng về trạm"; bật lại `ScheduleWorker` (dọn lượt chạy tay còn WAITING_FOR_ROBOT trước); đánh dấu outbox theo `COMMAND_DONE`.

### 3.9 Kết quả giai đoạn 5, phiên 5d: Cảnh báo và Sự cố (02/12/2026, bản thử)

Thay cho kết luận ở 1.7. Không có script SQL mới: trạng thái riêng của engine (coi như hỏng, chờ kết nối, robot tự thử, khoa của A1/A4) đọc lại từ `AlertTimelineEntries` (backend `docs/incident-contract.md`). Phát hiện sự cố từ event robot và bộ đếm giờ: xong ở 6b (mục 3.15).

**Đã làm**

- **API theo mock:** `GET /incidents?filter=` (open, ROBOT, MISSION, SYSTEM, all; đếm từng tab, `defaultId` là sự cố mở lâu nhất, `stats` như `incStats()`), `GET /incidents/{SC-…}` (đủ trường `detailDto`: `doc` B5 → B2…, `cargoNote` dạng `[{text,bold}]`, `self`, `human`, `decision` với nhãn `actLabel()`, `why`, `operators`, nút REASSIGN tắt khi không có robot rảnh), `GET /incidents/stats`, `POST /incidents/{SC-…}/actions` trả `{incident, messages}`. Id là mã SC-, không còn GUID. Sự cố hệ thống không gắn tầng: mọi Operator thấy. Operator tầng khác: đọc 404, ghi 403 `FLOOR_FORBIDDEN`; Supervisor ghi 403.
- **Mã lỗi:** mọi bước sai là 409 `ACTION_NOT_ALLOWED` (docs/02 mục 9) với câu của mock: "Sự cố này đã được xử lý", "Sự cố không ở bước giao tay", "Sự cố này không chờ Operator quyết định", "Cách xử lý không hợp lệ cho sự cố này". Thiếu hoặc sai tên người được cử: 400 `VALIDATION` "Chọn Operator được cử". Không có robot thay: 409 `NO_SPARE_ROBOT`. Mock đổi `INCIDENT_CLOSED`, `INCIDENT_WRONG_PHASE` sang `ACTION_NOT_ALLOWED` cho khớp (câu giữ nguyên).
- **Logic theo engine.js** (`IncidentRules`, `IncidentCommandService`): `propose()`, `incOpts()`, `docOf()`, `postPropose()` (B1 có robot rảnh thì hệ thống tự giao lại), `resolve()` cho RESUME, REASSIGN, REQUEUE, FAIL, CHARGE, MAINTENANCE, NOTIFY, HUMAN, HUMAN_DONE; `incMis()` cho WAIT_MORE, GO_ON, GO_PARTIAL, WAIT_CONN, AS_FAULT, BROKER_UP; `selfTick()` cho B3/B7; câu dòng thời gian và thông báo như engine.
  - REASSIGN: chuyến mới loại REASSIGN (`ReplacesTripId`) cho robot thay, thứ tự điểm giao bằng bộ lập kế hoạch, ngăn đánh lại, gửi `order` qua outbox; chuyến cũ ABORTED; robot cũ MAINTENANCE.
  - REQUEUE: nhiệm vụ RESCHEDULED, NORMAL → HIGH; chưa có nháp thì tự soạn "Tự soạn vì có đơn được trả về".
  - HUMAN_DONE: COMPLETED_BY_HUMAN, điểm còn lại DONE, hàng còn sót ghi `ReturnedAt`; `after` CHARGE xếp phiên sạc như nút Sạc (A11), MAINTENANCE thì bảo trì.
  - GO_ON qua dịch vụ chuyến: DELIVERY_FAILED "Người nhận vắng…"; GO_PARTIAL: đơn thiếu về hàng chờ, khoa không còn đơn thành SKIPPED.
  - Robot kết nối lại (tin `state` sau khi mất kết nối, sự kiện nội bộ `RECONNECTED`): sự cố DISCONNECTED tự đóng "Robot kết nối lại, tiếp tục chuyến"; không đóng khi đã "coi như hỏng" hoặc đang giao tay (engine đóng cả khi đã coi như hỏng, để robot kẹt ERROR: cố ý khác).
- **Lệnh xuống robot** (hợp đồng MQTT v0.7 ở cả hai repo): hỏng, không còn đường → `STOP`; cho chạy tiếp, robot tự vượt được → `RESUME`; cắt chuyến, sạc, bảo trì → `CANCEL` (cả khi robot không có chuyến); A1/A5 đi tiếp → `CONFIRM`; chờ thêm → `EXTEND 120`/`60`. Gửi trên topic `command` có `commandId`, theo thứ tự (STOP trước CANCEL). Simulator: `CANCEL` xoá luôn lỗi (`OPERATOR_STOP`, `BATTERY_CRITICAL`).
- **`/dev/scenarios`** (chỉ Development, Operator): đủ 22 tình huống, nhóm, robot đúng trạng thái (theo database và trạng thái Webots mới nhất), bảng tài liệu.

  | Tình huống | Cách làm với backend thật |
  | --- | --- |
  | B5, B5I | `FAULT OFFLINE 60` xuống Webots + ghi sự cố; robot kết nối lại thì tự đóng |
  | B6, B6C | `FAULT BATTERY 15` / `8` xuống Webots + ghi sự cố (B6C coi như hỏng) |
  | B1, B1N, B2, BI, B4 | ghi sự cố, robot dừng thật bằng `STOP` |
  | B3OK, B3F, B3C, B3W, B7 | ghi sự cố, robot dừng bằng `STOP`; các lần tự thử do `IncidentSelfFixWorker` (chỉ Development) chạy mỗi 8 giây, thành công thì `RESUME` |
  | A1, A4, A5 | chỉ ghi sự cố (robot phải đang ở đúng chỗ); hành động vẫn gửi `CONFIRM`/`EXTEND` thật |
  | A2, A3 | không tạo sự cố, chỉ thông báo (Webots tự làm đúng: robot chỉ đi khi cảm biến báo trống) |
  | E1, E3, E4 | chỉ ghi sự cố; E3 bật `aiDown` của `/dev/state`; E4 không tắt broker thật |

- **Bản đồ trực tiếp:** `GET /robots` có `incident` của robot và `humans` (người đang giao tay); `activity` là "SC-… · loại". Sau mỗi thay đổi sự cố backend đẩy `robot.updated` cho robot liên quan; frontend tải lại `humans` khi có `incident.*`.
- **Frontend:** khung "Giả lập tình huống" hiện cả khi nối backend lúc chạy `npm run dev` (backend ngoài Development trả 404 thì khung ẩn); câu giới thiệu riêng cho Webots. `VITE_USE_MOCK=true` vẫn chạy như cũ.

**Đã kiểm**

| Cách | Kết quả |
| --- | --- |
| `dotnet test` (Postgres 17 tạm, 000 rồi 016–025) | 162/162 (17 test mới, `IncidentTests`). Phá tạm 3 luật (HUMAN_DONE sai giai đoạn, bỏ kiểm người được cử, đóng cả sự cố "coi như hỏng" khi kết nối lại): mỗi lần đều có test báo lỗi |
| curl vào bản thử | E1, E3, E4 tạo và xử lý; Operator2 (F3) thấy sự cố hệ thống; Supervisor POST 403; hành động sai 409, sự cố đã xong 409; tình huống lạ 400 |
| Webots, B5I | `FAULT OFFLINE 60` tới SUP-01, chọn WAIT_CONN: sự cố vẫn mở, robot kết nối lại thì tự đóng sau 72 giây |
| Webots, B1 (có robot thay) | Phát lệnh CH-105 cho MED-01 → B1: hệ thống giao lại cho MED-02 (CH-106, `order` gửi đi), MED-01 nhận STOP rồi CANCEL, vào bảo trì |
| Webots, B2 | MED-02 đã lấy hàng → B2 → cử Trần Thị Mai → giao tay xong: NV-1016 COMPLETED_BY_HUMAN, MED-02 bảo trì, CANCEL |
| Webots, B6, B3OK | `FAULT BATTERY 15` tới MED-01; B3: STOP, 2 lần thử, RESUME sau 18 giây |
| Chrome, mock (5174) và bản thật (5173) | "Robot rảnh báo lỗi" → "Gửi robot về sạc": cùng câu, cùng nút, cùng màu, cùng dòng thời gian, chỉ khác mã và giờ. B1 không có robot thay → hộp "Cử Operator" → đang giao tay → xác nhận: như mock |
| Realtime (hai tab) | Bản đồ trực tiếp hiện "Sự cố đang mở", nhãn "SC-107 · giao tay", người "Mai" cạnh robot; xác nhận ở tab Sự cố thì khung sự cố và người biến mất, robot "Bảo trì", không tải lại trang |
| Còn lại từ 5c | PLAN_STALE trên web: kế hoạch cho MED-02 → MED-02 báo lỗi → bấm Phát lệnh: kế hoạch lập lại (0 chuyến, đơn chờ), nhật ký "MED-02 không còn sẵn sàng khi phát lệnh…". Giờ dự kiến tới điểm lấy: "Đang tới · ~22:36" khớp giờ phát lệnh |

**Lỗi chỉ thấy khi chạy thật, đã sửa:** sự cố robot rảnh (BI) xử lý "Gửi robot về sạc" không gửi CANCEL nên robot Webots giữ lỗi `OPERATOR_STOP` (nay luôn gửi CANCEL); bước đẩy `robot.updated` sau commit gặp timeout Supabase làm request trả 500 dù đã ghi xong (nay chỉ ghi log).

**Còn lệch hoặc giữ nguyên**

- Robot Webots không tránh nhau: robot thay (B1) và robot bị huỷ chuyến có thể kẹt cùng một nút (thấy ở Phòng thuốc, phải đẩy tay bằng `send_order.py`). Đây là B7, chưa có luật. Từ 24/12: kẹt lần hai ở cùng chỗ thì robot đứng chờ và hệ thống hỏi Operator; bấm "Đưa về hoạt động" thì robot đang chắn đường tự về trạm.
- Giờ dự kiến tới điểm không dời khi robot kẹt (vẫn hiện giờ đã qua).
- Không tua nhanh, không tạo chuyến mẫu: tình huống cần robot ở khoa (A1–A4) hay đã lấy hàng (B2) phải chờ robot thật tới đúng lúc.
- Tình huống tạo đúng lúc robot đang lấy hàng có thể ghi "hàng còn ở điểm lấy" dù robot vừa lấy xong (thấy ở SC-107); hết khi phát hiện từ event (Giai đoạn 6).
- Người giao tay vẽ cạnh robot cả khi phải tới điểm lấy (mock vẽ ở điểm lấy).
- Danh sách sự cố: 300 sự cố mới nhất (mock: cả ngày mô phỏng); "Giao tay" đếm nhiệm vụ COMPLETED_BY_HUMAN trong ngày.
- Mock cho HUMAN ở mọi sự cố chờ quyết định; backend chỉ khi HUMAN là đề xuất hoặc một lựa chọn (như nút của engine). FAIL giữ như mock.
- Thông báo do hệ thống tự sinh (B1 tự giao lại, robot tự vượt, tự đóng khi kết nối lại) chỉ có trong `messages` của request gây ra nó; chưa có SignalR `toast`.
- Mỗi thao tác sự cố mất 1–3 giây (Supabase ở xa); có vài lần timeout đọc của Npgsql.
- `database/tools/IncidentCommandCheck` dùng API sự cố cũ, không còn build (không nằm trong solution).
- `GET /dev/scenarios` nay chỉ cho Operator (mock không giới hạn; khung chỉ hiện cho Operator).

**Chưa kiểm:** A1, A4, A5, B3F, B4, B6C, B7, E4 trên Webots (chỉ có test xUnit, curl một phần); F3; nhiều Operator cùng xử lý một sự cố; backend khởi động lại khi đang có sự cố tự xử lý; bản build production (khung giả lập ẩn chỉ suy từ code).

**Dữ liệu test trên bản thử (không xoá được qua API, cần SQL DELETE được duyệt):** 12 sự cố SC-100…SC-111 (40 dòng dòng thời gian, liên kết nhiệm vụ), 4 nhiệm vụ NV-1016, NV-1017 (COMPLETED_BY_HUMAN), NV-1018, NV-1019 (CANCELLED) cùng yêu cầu YC-1011…1014 và lô đơn lẻ, 4 chuyến CH-105…CH-108 (ABORTED), 5 kế hoạch L-106 trở đi (đã phát hoặc đã bỏ), 19 dòng outbox, 1 phiên sạc của MED-01, khoảng 86 dòng nhật ký, telemetry; pin MED-01 trong Webots còn khoảng 11 %; sequence đã tăng (SC tới 111, NV 1019, CH 108). Đã dọn qua API: mọi sự cố đã đóng, đơn test huỷ, kế hoạch nháp bỏ, MED-01 và MED-02 về AVAILABLE.

**Giai đoạn 6:** tự tạo sự cố từ event và bộ đếm giờ, BROKER_DOWN tự động: xong ở 6b (3.15); SignalR `toast`: xong ở 6c (3.16). Còn: robot tránh nhau (B7).

---

### 3.10 Tầng F3 trong Webots (05/12/2026, bản thử)

- `map/F3.json`, `worlds/rmms_F3.wbt` sinh bằng `tools/fe_to_map.py F3`, `tools/build_world.py F3` từ `capstone-project/src/legacy/engine.js`. Sinh lại F2 bằng cùng engine: `F2.json` giống từng byte; `rmms_F2.wbt` chỉ thêm `controllerArgs` của y tá.
- Đối chiếu bản thử (SELECT): 4 robot F3 (mã, loại, trạm nhà, số ngăn, tốc độ), 25 mã vị trí, khung phòng, số cổng sạc, 37 nút, 36 cạnh, toạ độ nút, 102 × 44 m đều khớp world. Không phải sửa Seeder hay script.
- Y tá `rmms_nurse`: client id `webots-nurse-<tầng>`, tầng truyền qua `controllerArgs`, chỉ nghe `order`/`state` của robot có trong world.
- Chạy thử: F3 riêng, CH-109 (SUP-02) tới COMPLETED. F2 và F3 cùng lúc: broker giữ 15 client, không có client bị ngắt; CH-110 (SUP-02, F3) và CH-111 (MED-02, F2) chạy chồng thời gian, mỗi y tá chỉ đặt/lấy hàng cho robot tầng mình. CH-111 kẹt IN_PROGRESS do lỗi A13, khởi động lại backend thì tự COMPLETED.
- Dữ liệu demo cũ vẫn còn: MED-03 ON_TRIP với CH-07 (NV-0110), CLEAN-01 ON_TRIP với CH-08. Khi Webots chạy, robot báo IDLE nhưng backend giữ trạng thái này; Bản đồ trực tiếp ghi "Chuyến CH-07 chưa chạy trên robot". Đã gỡ ở 3.11.
- **Dữ liệu test trên bản thử:** đã xoá (psql, được duyệt) 3 nhiệm vụ NV-1020…1022 cùng lịch sử, 3 yêu cầu YC-1015…1017, 3 lô NH-115…117, 3 chuyến CH-109…111 cùng điểm dừng và outbox, 3 kế hoạch L-111…113, 42 dòng nhật ký vận hành. **Còn lại, không dọn:** nhật ký đăng nhập/đăng xuất/refresh, 32 dòng telemetry, pin và vị trí robot do Webots cập nhật, phiên sạc demo của CLEAN-02 đã bị đóng (CHARGING → AVAILABLE), sequence đã tăng (YC 1017, NV 1022, CH 111, L 113, NH 117).

### 3.11 Sửa A13: tự hồi phục khi mất kết nối database (05/12/2026, bản thử)

**Nguyên nhân gốc**, bốn điểm cộng lại:
1. Database không cắt phiên bị bỏ dở (`idle_in_transaction_session_timeout = 0`). Kết nối client tới pooler bị reset giữa transaction thì phiên phía server vẫn giữ khoá `FOR UPDATE` vô hạn.
2. Chờ khoá không giới hạn (`lock_timeout = 0`): mỗi lần thử lại chờ hết `Command Timeout` 30 s.
3. `RobotEventWorker` thử lại 3 lần cách nhau 0,3–0,6 s rồi **bỏ sự kiện**.
4. `RobotStatePersistenceWorker` khoá mọi robot đến hạn trong một transaction trong lúc chạy truy vấn từng robot, giữ khoá lâu và tranh chấp với xử lý chuyến (sinh 40001).

**Kiểm trên bản thử (chỉ đọc):** tham số khởi động (`Options`/`PGOPTIONS -c lock_timeout=…`) bị pooler Supavisor (session mode, cổng 5432) bỏ qua; `SET LOCAL idle_in_transaction_session_timeout` trong transaction có hiệu lực (server cắt phiên đúng hạn). Vì vậy không cần `ALTER ROLE`/`ALTER DATABASE`, không có script mới.

**Sửa (backend):**
- `TransactionTimeoutInterceptor`: mọi transaction EF chạy `SET LOCAL lock_timeout = 5 s; SET LOCAL idle_in_transaction_session_timeout = 15 s` (từ 3.13: 60 s) ngay sau BEGIN (thêm một lượt khứ hồi mỗi transaction). Cấu hình `Database:LockTimeout`, `Database:IdleInTransactionTimeout`.
- `RobotEventWorker`: lỗi tạm thời (mất kết nối, 40001, 40P01, 55P03, 25P03, 57P0x, 08xxx, timeout) thử lại 4 lần, chờ 0,5/1/2 s; lỗi mất kết nối thì xoá pool để lần sau mở kết nối mới. Vẫn lỗi thì **giữ sự kiện trong bộ nhớ**, các sự kiện sau của cùng robot xếp sau nó (giữ thứ tự), thử lại mỗi 5 s; robot khác chạy bình thường. Lỗi không phải tạm thời vẫn ghi log và bỏ như cũ. Sự kiện đang giữ mất khi tắt backend (như hàng đợi hiện có).
- `RobotStatePersistenceWorker`: mỗi robot một transaction ngắn.

**Test (xUnit, Postgres 17 trong Docker):** `DatabaseRecoveryTests`, fixture đặt 2 s/4 s. (1) Một phiên khoá dòng robot rồi bỏ dở, sự kiện RETURNED tới, kết nối của worker bị `pg_terminate_backend` khi đang chờ khoá: chuyến COMPLETED sau 4,5 s, server đã tự cắt phiên bỏ dở. Phép thử ngược (tắt idle timeout) làm test hết giờ, chuyến kẹt. (2) Khoá bị giữ lâu hơn số lần thử: RETURNED được giữ, BATTERY_LOW đến sau phải chờ sau nó; nhả khoá thì cả hai được áp dụng đúng thứ tự. Cả bộ: 164/164 đạt.

**Chạy thật:** Webots F2+F3, hai lượt, mỗi lượt một chuyến mỗi tầng chạy song song: CH-112 (MED-02) và CH-113 (SUP-02), rồi CH-114 (SUP-02) và CH-115 (SUP-01). Lượt 1, đúng lúc hai robot ở điểm lấy hàng, đã `pg_terminate_backend` 9 phiên của backend qua pooler. Cả 4 chuyến COMPLETED, robot về AVAILABLE, không có sự kiện bị bỏ, không phải khởi động lại, không còn phiên `idle in transaction`.

**Còn mở:** ngoài lần ngắt chủ động, backend vẫn gặp kết nối chết sẵn trong pool. Lệnh đầu tiên chờ ~19 s rồi báo "connection forcibly closed by the remote host" (khớp thời gian Windows bỏ gửi lại TCP; sự cố gốc cũng 19 024 ms). Worker sự kiện đã tự thử lại được, nhưng request HTTP dính kết nối như vậy trả 500 cho web (gặp 3 lần trong lúc đăng nhập ở lượt 1). Đã thử Npgsql `Keepalive=30` ở lượt 2 nhưng vẫn gặp một lần, nên đã gỡ ra. Nên đo thêm (`Tcp Keepalive`, giảm `Connection Idle Lifetime`) trước khi chốt.

**Chuyến demo treo (được duyệt, psql):** CH-07, CH-08 → ABORTED, 6 điểm dừng → SKIPPED, NV-0110 → RESCHEDULED (về hàng chờ F3), NV-0111 → CANCELLED, 2 dòng lịch sử, MED-03 và CLEAN-01 → AVAILABLE. Không endpoint nào làm được (huỷ chỉ áp cho nhiệm vụ đang chờ). `DemoDataSeeder` vẫn tạo hai chuyến IN_PROGRESS này cho database mới: nên đổi Seeder nếu demo chạy với Webots.

**Dữ liệu test trên bản thử:** đã xoá (psql, được duyệt) NV-1023…1026 cùng lịch sử, YC-1018…1021, NH-118…121, CH-112…115 cùng điểm dừng và outbox, L-114…117, 60 dòng nhật ký vận hành. **Còn lại:** nhật ký đăng nhập, telemetry, pin và vị trí robot, sequence đã tăng (YC 1021, NV 1026, CH 115, L 117, NH 121).

### 3.12 Kết quả giai đoạn 6, phiên 6a: nối AI scheduler (05/12/2026, bản thử)

Không có script SQL mới: `DispatchPlans` đã có `Source`, `LateMinutes`, `Score` (020).

**Đã làm**

- **AI (repo Simulator-AI), hợp đồng `contracts/ai-api.md` v0.2:**
  - `planner.py` chấm và xếp như engine.js:
    - 3 mức ưu tiên, trọng số 6/3/1, GRACE 60 s, β 0,005, dừng 60 s;
    - mục tiêu hai tầng (trễ trước, rồi tổng), so như `better()`;
    - chuyến nhà → điểm lấy → khoa → nhà;
    - đơn không hạn thì không trễ;
    - thứ tự giao vét cạn khi ≤ 5 đơn (`bestSeq`);
    - đơn chờ có giờ giao ước tính theo hàng robot (`busyRobots`, lượt sau 600 s, 7200 s khi không có robot);
    - chia nháp theo hạn rồi trọng số; sửa dần được chuyển một đơn về chờ; tối đa 30 vòng.
  - BR-10 mặc định bật. Xếp hàng ở điểm lấy và kiểm pin cả chuyến thành tuỳ chọn, mặc định tắt.
  - `score` là cặp `{late, sum}`.
  - Cập nhật `server.py`, `xem_ai_nghi.py`, `benchmark.py`, `demo/mini_backend.py`.
- **Backend:**
  - `IAiScheduler` (Business) và `HttpAiScheduler` (Api/Ai): `Ai:BaseUrl`, `Ai:TimeoutSeconds` = 5; `aiDown` của `/dev/state` thì không gọi HTTP.
  - `AiPlanning.Request` dựng yêu cầu từ `PlanningContext`: robot sẵn sàng, robot bận có giờ rảnh, đơn chờ, khoảng cách từ `MapRoutes`, cấu hình.
  - `AiPlanning.Assign` kiểm lại kết quả:
    - robot sẵn sàng, không trùng;
    - đơn có thật, không trùng, lấy đủ rồi mới giao;
    - `Fits` (BR-10/11/13).

    Đạt thì `Evaluate` như `compose()` và ghi `AI`.
  - `CreateFallbackAsync` đổi thành `CreateDraftAsync`, dùng cho mọi nơi lập nháp: lập kế hoạch, sửa/huỷ nhiệm vụ, đơn về chờ sau sự cố, lập lại khi phát lệnh mà robot đổi.
  - Tự soạn (`AutoDraftAsync`) hỏi AI trước khi mở transaction.
  - Sửa/huỷ nhiệm vụ lập nháp mới **sau** commit, để không gọi HTTP khi giữ khoá.
  - AI lỗi hay phạm luật: dự phòng BR-15, nguồn `FALLBACK`, một sự cố `AI_DOWN` (`AiDownReporter` sau commit; đã có sự cố mở thì không tạo thêm).
  - `elapsedMs` ghi vào log ứng dụng, không vào `ActivityLogs` (bảng không có cột chi tiết).
  - Hợp đồng phía backend: `docs/ai-scheduler-contract.md`.
- **Frontend:** không sửa. Chip AI/Dự phòng, ô cảnh báo và công tắc "AI không phản hồi" đã đọc `source` và `/dev/state` từ trước.

**Đã kiểm**

| Cách | Kết quả |
| --- | --- |
| AI `python -m unittest discover -s ai-scheduler/tests -v` | 63/63. Test mới `EngineRules`: mặc định, `better`, GRACE và trọng số, quãng về nhà, BR-10, thứ tự giao so với vét cạn, giờ giao của đơn chờ (có và không có `busyRobots`), không có robot cùng loại |
| `benchmark.py` (60 kịch bản) | AI tốt hơn luật dự phòng ở 40/60, không kịch bản nào kém hơn |
| `dotnet test` (Postgres 17 tạm trong Docker) | 178/178. Test mới `AiPlanTests`: gộp nhiều đơn vào một chuyến, nội dung yêu cầu gửi AI; AI không trả lời → FALLBACK và đúng một `AI_DOWN` sau hai lần lập, AI trả lời lại → AI; kế hoạch phạm BR-10 hoặc trùng đơn → FALLBACK + `AI_DOWN`; không có địa chỉ → FALLBACK, không sự cố; tự soạn và sửa nhiệm vụ dùng AI. `HttpAiSchedulerTests`: đúng dạng gửi/nhận, 500, 400, JSON sai, thiếu `plans`, lỗi kết nối, quá giờ, `aiDown`, địa chỉ rỗng |
| So với engine.js (Node chạy `optimize` + `evaluate` của `src/legacy/engine.js`, dữ liệu mock F2/F3; cùng bộ đơn gửi `POST /plan`; kế hoạch AI được engine chấm lại theo đúng thứ tự AI trả) | Bảng dưới |

| Bộ đơn | Tầng | Đơn | engine.js: chuyến (robot: thứ tự khoa) | AI: chuyến | Chuyến E/AI | Mét E/AI | Trễ (phút×trọng số) E/AI | Đơn trễ E/AI | Tổng E/AI | Chờ E/AI | Khớp |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1. Gộp cùng điểm lấy (4 đơn thuốc) | F2 | 4 | MED-01: ICU→CARD; MED-02: WARD-A→PEDS | MED-01: ICU→CARD; MED-02: WARD-A→PEDS | 2/2 | 330,4/330,4 | 0/0 | 0/0 | 16,36/16,36 | 0/0 | trùng |
| 2. Trộn ưu tiên, hạn sát | F2 | 6 | MED-01: WARD-B→LAB→WARD-A; MED-02: ICU→CARD→RESP | MED-01: WARD-B→LAB→WARD-A; MED-02: ICU→CARD→RESP | 2/2 | 313,6/313,6 | 0/0 | 0/0 | 81,15/81,15 | 0/0 | trùng |
| 3. Nhiều đơn hơn số ngăn (10 đơn, 8 ngăn) | F2 | 10 | MED-01: LAB→WARD-B→PEDS→WARD-A; MED-02: ICU→RESP→CARD→SURG | MED-01: LAB→WARD-B→PEDS→WARD-A; MED-02: ICU→RESP→CARD→SURG | 2/2 | 360,8/360,8 | 0/0 | 0/0 | 111,36/111,36 | 2/2 | trùng |
| 4. Hai điểm lấy PHARM + STORE + mẫu BLOOD | F2 | 8 | MED-01: WARD-A→ICU→CARD; MED-02: LAB; SUP-01: RESP→SURG→PEDS | MED-01: WARD-A→ICU→CARD; MED-02: LAB; SUP-01: RESP→SURG→PEDS | 3/3 | 478,8/478,8 | 0/0 | 0/0 | 123,07/123,07 | 1/1 | trùng |
| 5. F3, có đơn không hạn | F3 | 6 | MED-03: RECOV→OBS→ENT→SURG-A; SUP-02: XRAY→ORTHO | MED-03: RECOV→OBS→ENT→SURG-A; SUP-02: XRAY→ORTHO | 2/2 | 345,6/345,6 | 0/0 | 0/0 | 56,67/56,67 | 0/0 | trùng |
| 6. MED-02 đang sạc (robot bận) | F2 | 6 | MED-01: WARD-A→ICU→CARD→PEDS | MED-01: WARD-A→ICU→CARD→PEDS | 1/1 | 212,4/212,4 | 0/0 | 0/0 | 82,58/82,58 | 2/2 | trùng |
| 7. Hạn quá sát, chắc chắn trễ (9 đơn) | F2 | 9 | MED-01: RESP→RESP→CARD→ICU; MED-02: SURG→WARD-B→LAB→PEDS | MED-01: RESP→RESP→CARD→ICU; MED-02: SURG→WARD-B→LAB→PEDS | 2/2 | 385,2/385,2 | 44,58/44,58 | 8/8 | 149,75/149,75 | 1/1 | trùng |

**200 bộ ngẫu nhiên** (3–11 đơn, F2/F3, thuốc và vật tư, 15% không hạn): trùng chuyến + thứ tự 187/200, cùng điểm 200/200, AI tốt hơn 0, engine tốt hơn 0, điểm AI tự chấm khớp engine 200/200.
13 bộ khác chuyến nhưng điểm (trễ, tổng) bằng nhau trong sai số 0,001: có nhiều phương án tốt như nhau, mỗi bên giữ phương án tìm thấy trước theo thứ tự duyệt của mình.

| Webots, bản thử | Kết quả |
| --- | --- |
| F2 (MED-01 pin 10% nên không được chọn) | 5 đơn khác khoa → kế hoạch **AI**: SUP-01 3 đơn (Ngoại tổng hợp → Nhi → Nội B), MED-02 2 đơn (Hồi sức → Tim mạch), 338 m. Phát lệnh L-118: `order` CH-117, CH-116 đúng thứ tự AI; robot lấy hàng một lần rồi `STOP_DONE` lần lượt seq 2, 3, 4; NV-1027…1031 **COMPLETED**, CH-116/117 COMPLETED, lô "5/5" |
| F2, tự soạn | Tạo 2 đơn thuốc khi MED-02 đang chạy; MED-02 về rảnh → "Tự soạn vì MED-02 vừa rảnh", nguồn **AI**, gộp 2 đơn |
| F2, `aiDown` | Bật → hai lần lập đều **FALLBACK** (1 đơn mỗi chuyến), **một** sự cố SC-112 AI_DOWN; tắt → lập lại ra **AI** |
| F2, tắt tiến trình AI | **FALLBACK** ("connection refused"), cả request 9,8 s (phần lớn là database) |
| F3 | 6 đơn → kế hoạch **AI**. NV-0110 (dữ liệu demo, RESCHEDULED) bị AI xếp vào MED-03; đã chuyển tay về chờ và đưa NV-1036 lên MED-03 để không đổi dữ liệu demo (adjust 2). L-124: MED-03 4 đơn (Ngoại A → Hồi tỉnh → Sản → Tai Mũi Họng), SUP-02 2 đơn (Ngoại B → Chẩn đoán hình ảnh); 6 `STOP_DONE` đúng thứ tự, NV-1034…1039 **COMPLETED**, CH-118/119 COMPLETED, lô "6/6 hoàn thành". MED-03 rảnh → tự soạn nguồn AI cho NV-0110 (đã bỏ nháp) |

Hai robot mỗi tầng chạy cùng lúc, điểm lấy và khoa không trùng nhau; không có va chạm.

**Còn lệch hoặc giữ nguyên**

- **Lỗi database (A13, chưa rõ gốc):** trong buổi chạy gặp 3 lần `25P03 terminating connection due to idle-in-transaction timeout` ở lệnh **đầu tiên** của request hay worker: phát lệnh lần 1 (500, lần 2 thành công), worker outbox, một lần lập kế hoạch (500, lần sau thành công). Kết nối đã bị server cắt khi còn nằm trong pool. Ngay sau khởi động, trước mọi lần gọi AI, log đã có lỗi kết nối và lệnh chờ 33 s. Nên kiểm `pg_stat_activity` khi gặp lại, và cân nhắc cho request tự thử lại lỗi kết nối (hiện chỉ worker sự kiện thử lại). **Đã tìm gốc và sửa ở 3.13.**
- Sự cố `AI_DOWN` không tự đóng khi AI trả lời lại; Operator đóng tay. **Đã sửa ở 3.13.**
- AI vẫn xếp đơn demo NV-0110 (hàng chờ F3) vì nó đúng là đơn chờ; muốn demo sạch thì Seeder nên bỏ đơn này khỏi hàng chờ.
- Webots chưa tránh va chạm và AI cũng không xét (hợp đồng mục 6); khi chạy thật phải chọn đơn để hai robot không tới cùng một điểm.

**Chưa kiểm:** xem bằng mắt chip "AI"/"Dự phòng" và ô cảnh báo trên web thật (Chrome cần đăng nhập, không nhập mật khẩu; dữ liệu `source` đã kiểm qua API và màn đã chạy ở 3.8); mock `VITE_USE_MOCK=true` không chạy lại (frontend không đổi code); AI quá giờ thật trên bản thử (chỉ có test xUnit 0,3 s); hai Operator cùng lập kế hoạch khi AI chậm; tầng có nhiều hơn 5 đơn một chuyến.

**Dữ liệu test trên bản thử:** NV-1027…1039 (13), YC-1022…1034 (13) cùng lô đơn lẻ, CH-116…119, kế hoạch tạo từ 12:00 UTC (gồm L-118, L-124), sự cố SC-112 AI_DOWN, nhật ký vận hành từ 12:00 UTC. **Chờ duyệt** script dọn.

### 3.13 Sửa nhỏ sau 6a: lỗi 25P03 và AI_DOWN tự đóng (05/12/2026, bản thử)

**Tìm gốc 25P03.** Server cắt phiên khi phiên nằm "idle in transaction" quá `idle_in_transaction_session_timeout` (15 s).
- Code không để transaction nằm yên:
  - Test thăm dò (process nguội, đọc `pg_stat_activity` mỗi 100 ms trong lúc chạy 18 GET song song, lập kế hoạch có/không AI, phát lệnh): không phiên nào idle in transaction quá 300 ms.
  - Rà mọi transaction: không có HTTP, SignalR, MQTT hay chờ trước COMMIT (outbox gửi MQTT sau commit, AI được hỏi trước BEGIN).
  - Kết nối trả về pool khi transaction còn dở thì Npgsql gửi ROLLBACK ngay.
- Pooler không trao phiên còn transaction cho client khác. Đã thử ba cách (psql bị giết khi đang chờ, khi server đang chạy lệnh, psql thoát giữa transaction): client sau luôn nhận phiên mới, không còn phiên idle in transaction.
- Log 6a: cả 12 lần 25P03 rơi vào lệnh **ngay sau** một lệnh vừa xong (sau `FOR UPDATE` khoá tầng, nháp, robot, outbox) và lỗi trả về sau 7–350 ms. Thông điệp FATAL đã nằm sẵn trong socket: server đã chờ ≥15 s trong khi phía client không nghỉ. Trước mỗi đợt đều có timeout mở kết nối 5 s ở bước xác thực với pooler.
- **Chạy thật lần này, có monitor chỉ đọc mỗi 2 s:**
  - Phiên của backend nằm idle in transaction tới **32,6 s** ngay sau `FOR UPDATE SKIP LOCKED` của outbox, sau `INSERT DispatchPlanTasks`, sau `SET LOCAL`. 4 phút có lần quá 15 s, 8 phút quá 5 s.
  - Cùng lúc, backend trả HTTP ≤ 281 ms, nên thread pool không nghẽn.
  - Monitor (tiến trình riêng) đo khứ hồi tới pooler tối đa 8,8 s; 17/41 phút có lần quá 1 s; 4 lần lỗi đọc stream.
  - Ping 8.8.8.8: 0% mất gói, ~39 ms.

  **Kết luận:** đường qua pooler Supavisor kẹt theo từng kết nối, có lúc vài chục giây, và server tính khoảng đó là client bỏ đi. Đây không phải lỗi code.
- Thêm: pooler session mode của project chỉ nhận **15 client** (`EMAXCONNSESSION ... pool_size: 15`, đo bằng 25 kết nối song song). Pool Npgsql mặc định 100.

**Sửa (backend):**
- `Database:IdleInTransactionTimeout` từ 15 s lên **60 s**. Pooler đã tự cắt phiên server khi client mất socket, nên ngưỡng này chỉ còn phòng kết nối treo nửa vời.
- `DatabaseRetryStrategy.IsConnectionFailure` thêm `25P03` và `57P05`. Qua pooler, client nhận đúng thông điệp FATAL, nên trước đây lỗi nằm ngoài phân loại và trả 500. Nay kết nối chết bị bỏ khỏi pool, lệnh hay BEGIN chạy lại trên kết nối mới, như 08xxx/57P01.
- `DatabaseTransactions.RunWithRetryAsync`: chạy lại **một lần** trên kết nối mới cả transaction của **Lập kế hoạch** và **Phát lệnh** khi mất kết nối. Cả hai khoá và đổi chính dòng nháp, nên lần chạy lại không thể phát hai lần. Phần đẩy SignalR sau COMMIT của Phát lệnh nằm ngoài vòng chạy lại.
- `DatabaseDataSource.MaxPoolSize = 10`: chừa chỗ trong 15 client cho công cụ.
- `Program`: interceptor EF đăng ký trong DI được gắn thêm, để test giả lập client bị kẹt.

**AI_DOWN tự đóng:** AI trả kế hoạch dùng được thì `IncidentCommandService.AiRecoveredAsync` đóng sự cố đang mở.
- Người đóng là hệ thống (`AutoResolvedAt`).
- Kết quả: "AI dispatcher hoạt động lại, kế hoạch dùng AI".
- Dòng thời gian: "AI dispatcher phản hồi lại, tự đóng sự cố", như `closeInc(…, true)` của engine.js.
- Hợp đồng đã sửa ở cả hai repo.

**Test (xUnit, Postgres 17 trong Docker): 183/183.** Test mới viết trước khi sửa và đã thấy hỏng:
- Lập kế hoạch và Phát lệnh với client bị giữ 5 s trong transaction (fixture idle 4 s, interceptor `CommandStall`): trước sửa trả 503; sau sửa 201/200, một nháp, một chuyến, một lệnh outbox.
- Phân loại `25P03`, `57P05`, `57P01`.
- `AiPlanTests`: AI_DOWN tự đóng có dòng thời gian, và mở lại khi AI lại hỏng.

Ở Docker cục bộ client thấy lỗi IO thay vì thông điệp 25P03, nên vòng chạy lại nhận mọi lỗi mất kết nối.

**Chạy thật** (`dev-up.ps1 -Webots F2`, backend 21:07–22:00 giờ máy, 53 phút):

| Lúc | Thao tác | Kết quả |
| --- | --- | --- |
| 21:19 | 2 đơn thuốc, lập kế hoạch | 201, nguồn AI |
| 21:20–21:27 | bỏ NV-1040/1041 (dữ liệu người khác) khỏi nháp, phát lệnh L-126 | 200; PATCH chờ hơn 2 phút, phát lệnh 29 s do pooler kẹt; CH-120 (MED-02) giao xong 21:29 |
| 21:31–21:43 | rảnh 12 phút | – |
| 21:43 | bật `aiDown`, 2 đơn, lập | 201 FALLBACK (42 s), mở SC-113 AI_DOWN |
| 21:44 | tắt `aiDown`, lập | 201 AI (4 s), **SC-113 tự đóng**, dòng thời gian của hệ thống |
| 21:45 | phát lệnh L-129 | 200 (3 s); CH-121 giao xong 21:47 |
| 21:49–21:59 | rảnh 10 phút | – |
| 22:00 | 5 GET, lập, huỷ nháp | tất cả 2xx (GET 0,7–2,7 s) |

Log backend: **0 lần 25P03**, 0 lỗi chưa xử lý. Mọi lệnh gọi đều 2xx, không có 500.
- 13 lệnh lỗi, đều được thử lại: 9 lần quá `CommandTimeout` 30 s do pooler kẹt, 4 lần 40001 khi khoá robot.
- 3 lần hết số lần thử (worker self-fix, outbox); vòng sau chạy được.
- Không sự kiện robot nào bị bỏ.

**Còn mở:**
- Pooler thường kẹt 1–30 s, nên request vẫn có thể chậm, và trả 503 nếu một lệnh kẹt quá 30 s. Gốc ở pooler/mạng tới Supabase: nên thử kết nối trực tiếp (IPv6) hay đổi region/gói trước khi demo.
- Request khác ngoài Lập kế hoạch và Phát lệnh chưa có vòng chạy lại cả transaction; chỉ có thử lại lệnh đơn và BEGIN.
- Chưa mở web xem SC-113 trên màn Sự cố; đã kiểm qua API.
- Mock `VITE_USE_MOCK=true` không chạy lại (frontend không đổi code).

**Dữ liệu test trên bản thử:** NV-1042…1045, YC-1035…1038 cùng 4 lô đơn lẻ, CH-120…121, L-126…131, SC-113, nhật ký vận hành 14:07–15:02 UTC. NV-1040 và NV-1041 (của người khác, tạo 13:09Z) vẫn PENDING, không bị đổi. **Chờ duyệt** script dọn.

### 3.14 Database cục bộ cho chạy thử và demo (05/12/2026)

Lý do: pooler Supabase kẹt từng lúc (3.13), nên một request có thể mất 29 s hay hơn 2 phút.

**Kết nối trực tiếp Supabase (`db.<ref>.supabase.co`): máy này không dùng được.**
- DNS chỉ có bản ghi AAAA (IPv6), không có A.
- Máy không có địa chỉ IPv6 toàn cầu và không ra Internet qua IPv6, nên TCP 5432 thất bại.
- Muốn dùng phải có mạng IPv6 hoặc gói IPv4 add-on của Supabase.

**Pooler (Session, 5432) đo lại lúc 23:16:** 8 luồng, 2 phút, chỉ `BEGIN READ ONLY` + SELECT.
- 499 transaction, p50 50 ms, p95 62 ms, p99 87 ms, max 435 ms, 0 lỗi.
- Lần đo này không gặp kẹt, nhưng trong 41 phút ở 3.13 đã kẹt tới 8,8 s khứ hồi và 32,6 s idle.

**Phương án Local:** Postgres 17 trong Docker.
- Container `rmms-pg`, chỉ mở ở `127.0.0.1:55432`, không mật khẩu (trust).
- Dữ liệu nằm trong volume `rmms-pgdata`.
- Chuỗi kết nối: User Secrets `ConnectionStrings:LocalConnection` = `Host=127.0.0.1;Port=55432;Database=rmms;Username=postgres`.

Dựng một lần:
```
docker run -d --name rmms-pg -p 127.0.0.1:55432:5432 -v rmms-pgdata:/var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=rmms postgres:17
dotnet user-secrets set ConnectionStrings:LocalConnection "Host=127.0.0.1;Port=55432;Database=rmms;Username=postgres" --project RobotMissionMS.Api
database\tools\clone\Clone-SharedToTrial.ps1 -Mode Dump -PgDumpTransactionOnly -Source DefaultConnection -Target LocalConnection
database\tools\clone\Clone-SharedToTrial.ps1 -Mode Restore -Source DefaultConnection -Target LocalConnection
```

- **Tool clone**, thêm `-Source` và `-Target`; mặc định vẫn chép database chung sang bản thử như cũ.
  - Dump chạy trong transaction READ ONLY và kiểm outbox không còn lệnh chờ.
  - File dump đặt tên theo nguồn (`default.dump`), không đè `shared.dump`.
  - Đích cục bộ: tạo role Supabase (`anon`, `authenticated`, `service_role`, `supabase_admin`), restore `--no-acl`, SSL tắt.
  - Bắt đích phải trống.
  - Từ chối đích là `SharedConnection`, đích trùng database chung, hoặc nguồn trùng đích.
- **Backend**: `Database:ConnectionName` chọn chuỗi kết nối, mặc định `DefaultConnection`.
  - Backend từ chối khởi động nếu tên là `SharedConnection`, hoặc chuỗi đang dùng trùng host/user/database với `SharedConnection`.
  - Đã thử với `Database__ConnectionName=SharedConnection`: dừng ngay ở khởi động, không mở kết nối nào.
- **`dev-up -Db Local|Supabase`**, mặc định `Local`.
  - Local: bật container nếu đang dừng, chờ `pg_isready`, backend chạy với `LocalConnection`.
  - Supabase: dùng `DefaultConnection` như trước.
  - Cả hai đều so chuỗi được chọn với `SharedConnection`.
- **`dev-down`**: chỉ `docker stop rmms-pg`, không xoá container hay volume.

Bản sao đã restore: 40 bảng, có NV-1040/1041. Bản sao không nhận thay đổi của bản thử sau lúc dump; cần đồng bộ thì xoá volume và chép lại.

**Chạy thử** (`dev-up -Db Local -Webots F2`, Operator1, thời gian đo ở client):

| Request | Local lượt 1 (vừa khởi động) | Local lượt 2 (sau 5 phút rảnh) | Supabase pooler (3.13) |
| --- | --- | --- | --- |
| Đăng nhập | 239 ms | 321 ms | – |
| GET robots / tasks / trips / incidents | 97–191 ms | 31–41 ms | 0,7–2,7 s |
| GET plans/current | 15 ms (trống) | 118 ms | – |
| POST requests (2 đơn) | 766 / 74 ms | 91 / 68 ms | – |
| POST plans (AI) | 1 314 ms | 197 ms | 4 s, 42 s khi AI không trả lời |
| PATCH bỏ NV-1040, NV-1041 khỏi nháp | 348 / 145 ms | 140 / 131 ms | hơn 2 phút một lần |
| POST release | 529 ms | 135 ms | 3 s, 29 s |

- Hai lượt phát lệnh L-132, L-134.
- Hai chuyến CH-122, CH-123 (MED-02) đều COMPLETED, mỗi chuyến khoảng 3 phút.
- Log backend: 0 lần 25P03, 0 lỗi chưa xử lý, không có 500.
- Lượt đầu chậm hơn vì backend vừa khởi động (EF dựng truy vấn lần đầu); AI trả lời trong 70 ms.
- Lượt 2 mọi request dưới 350 ms.
- `dev-down`, rồi bật lại container: số nhiệm vụ 22 → 22, dữ liệu còn.
- `dev-up` khi container đang dừng: tự bật, backend lên.
- `dotnet test` 183/183 (fixture không đổi vì mặc định vẫn `DefaultConnection`).

**Chưa kiểm:**
- `dev-up -Db Supabase` sau khi sửa: không chạy, để không ghi thêm vào bản thử. Nhánh này chỉ đổi tên chuỗi được chọn.
- Màn web trên Local: chỉ kiểm qua API.
- Hai máy trong nhóm dùng chung Local: mỗi máy có bản riêng, không đồng bộ.

### 3.15 Kết quả giai đoạn 6, phiên 6b: tự phát hiện sự cố, bộ đếm giờ, điểm RETURN, đồng bộ sạc (06/12/2026, database Local)

Chỉ chạy trên `LocalConnection` (`dev-up.ps1 -Db Local -Webots F2`). **Không có script SQL mới:** enum `RETURN` đã có từ 000, outbox `RETURN` đi topic `command` nên CHECK của 025 không phải nới.

**Quyết định đã chốt với người dùng:**

| Việc | Chốt |
| --- | --- |
| Bộ đếm ở điểm dừng (A1, A1_GRACE, A2, A5, RETURN) | **Robot đếm, là chuẩn.** Backend gửi `timeoutSec`, `graceSec`, `departSec` trong `order`, phản ứng theo event. Backend đếm mất kết nối 5 giây và mất broker. Bảng ở `contracts/mqtt.md` 1d (v0.8) |
| Sạc | Database theo robot: robot báo `CHARGING` khi rảnh → phiên sạc của hệ thống, robot CHARGING, không xếp chuyến; `IDLE` → phiên xong, AVAILABLE, tự soạn kế hoạch |
| A5 | Như mock: điểm lấy không có `graceSec`, robot chờ Operator mãi. `PICKUP_FAILED` chỉ giữ để tương thích, xử lý như GO_PARTIAL |
| Webots | Nút bấm A2 (y tá giả quên 1/5), `FAULT OBSTACLE` |

**Đã làm:**
- Backend:
  - `Api/Mqtt/RobotIncidentDetector`: sự cố từ NOT_RECEIVED, PICKUP_SHORT, PICKUP_FAILED, DELIVERY_FAILED, BATTERY_LOW, BATTERY_CRITICAL, lỗi trong `state` (OBSTACLE, mã khác → FAULT) và tự đóng khi STOP_DONE. Câu chữ theo engine.js.
  - `Api/Mqtt/RobotConnectionMonitor`: DISCONNECTED sau `Robot.HeartbeatTimeoutSeconds` (B5); một BROKER_DOWN khi mất broker, không tạo DISCONNECTED từng robot.
  - `IncidentCommandService`: chống trùng (`SkipIfOpen`), đóng bởi hệ thống, `PickupAbandonedAsync`, `RobotClearedAsync`. `IncidentSelfFixWorker` chạy ở mọi môi trường.
  - `RobotOrderStops`: số giây ở điểm dừng, dùng chung cho phát lệnh và giao lại B1.
  - Điểm RETURN (`TripExecutionService`): điểm giao cuối xong mà còn hàng hụt → thêm `TripStop` RETURN tại điểm lấy, lệnh `RETURN` có `addStop`. STOP_DONE ở RETURN ghi `ReturnedAt`; robot về trạm mà chưa làm RETURN thì điểm đó SKIPPED. Điểm SKIPPED được tính là đã qua (sửa lỗi ẩn: chuyến có GO_PARTIAL không kết thúc được).
  - Sạc: `ChargingSessionService.StartBySelfAsync`; chuyến xong mà robot về thẳng CHARGING thì phiên mở cùng transaction, không tự soạn.
- Webots (`rmms_robot.py`, `rmms_nurse.py`, `send_order.py`): `addStop`/RETURN, điểm lấy không grace, A2 (bước `DEPARTING`, lệnh `BUTTON`, `button` trong STOP_DONE), `FAULT OBSTACLE N`, giả lập pin ≤ 15% vẫn báo BATTERY_LOW. Y tá giả lấy hàng ở RETURN dù đang "vắng", bấm nút (`nurse button random|always|never`).
- Hợp đồng: `contracts/mqtt.md` v0.8; backend `docs/mqtt-webots-contract.md`, `docs/incident-contract.md`.

**Đã kiểm:**
- `dotnet test`: 197/197 (14 test mới trong `IncidentDetectionTests`, sửa 2 test cũ theo luật RETURN). B5, BROKER_DOWN, vật cản dùng đồng hồ giả. Phá tạm luật chống trùng và luật thêm RETURN: 6 test báo lỗi. AI unittest 63/63.
- Chạy thật Webots F2, xử lý bằng nút trên web (Operator1):

| Tình huống | Kết quả |
| --- | --- |
| A5 | SC-114 tự hiện; "Chờ thêm" → EXTEND 60; hết giờ lần 2 → SC-115; "Đi với phần đã có" → CONFIRM, NV-1050 RESCHEDULED |
| A2 | Y tá bấm nút → `button: true`, robot đi ngay; ngăn trống không ai bấm → tự đi sau 15 s, thông báo A2 |
| A1 hết grace | SC-118 sau 3:00; im lặng 2 phút → tự đóng "Operator không phản hồi…", DELIVERY_FAILED; lệnh RETURN, robot về Phòng thuốc, y tá lấy hàng, robot về trạm. Chuyến COMPLETED; nhiệm vụ "Giao lại / Huỷ" |
| Sạc | Robot về trạm 73% → CHARGING trong database; sạc tới 95% → AVAILABLE, "Tự soạn vì MED-02 vừa rảnh" |
| Vật cản tự vượt (`fault obstacle 12`) | SC-116 SELF, robot báo gỡ → đóng ở lần thử 2 |
| Vật cản không vượt (`fault obstacle 0`) | SC-117 sang DECIDE sau 3 lần; "Chấp nhận đề xuất" (bảo trì) → CANCEL xoá lỗi |
| B6 (`fault battery 15` khi đang chuyến) | SC-126 cảnh báo, "Ghi nhận" |
| B6C | SC-119, SC-127: robot ERROR, đề xuất cử người; cử Operator → "giao tay xong" → COMPLETED_BY_HUMAN |
| B5 (`fault offline 20`) | SC-120 sau ~5 s, tự đóng khi robot kết nối lại; một sự cố. Đóng cả Webots: mỗi robot một DISCONNECTED, tự đóng khi mở lại |

- Màn Sự cố và Bản đồ trực tiếp hiện sự cố và robot đang chờ khoa.

**Lệch còn lại:**
- ~~"Giao tay xong, robot về sạc": không có lệnh MQTT về sạc~~ Xong ở 6c (3.16): lệnh `CHARGE`.
- WRONG_SLOT, CONGESTION, WRONG_WAY, NO_ROUTE, MEET: robot Webots chưa báo nên chưa tự phát hiện. A3, A4 chưa có trong Webots.
- ~~Robot vẫn đi qua điểm đã SKIPPED (sau GO_PARTIAL)~~ Xong ở 6c (3.16): lệnh `SKIP`.
- Khung "chờ khoa" vẫn hiện trong 15 s đếm A2 (như mock giữ `await`), nhưng số giây là thời gian còn lại trước khi tự đi.

**Chưa kiểm:**
- BROKER_DOWN chạy thật: dừng service Mosquitto cần quyền Administrator; chỉ kiểm bằng test.
- F3; robot cũ còn gửi `PICKUP_FAILED` (chỉ test).
- `VITE_USE_MOCK=true`: phiên này không sửa frontend nên không chạy lại.

**Dữ liệu test để lại trong Local:** đơn NV-1050, NV-1051 và chuyến CH-124 tới CH-128, sự cố SC-114 tới SC-127 (đã đóng). MED-01, MED-02, SUP-01 còn pin 10% trong database (MED-01 đã 10% từ trước); Webots khởi động lại sẽ nhận pin này qua `INIT`. SUP-01 đã đưa khỏi bảo trì bằng API.

**Để cho 6c:** ScheduleWorker, đánh dấu outbox theo COMMAND_DONE, SignalR `toast`. Đã làm: 3.16.

### 3.16 Kết quả giai đoạn 6, phiên 6c: lịch định kỳ, COMMAND_DONE, lệnh về sạc, toast (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). Script mới `026_outbox_delivery_ack.sql` chạy trên Local sau khi được
duyệt; CHƯA chạy trên bản thử và database chung (`BE/docs/database-setup.md`). Hợp đồng MQTT nâng **v0.9** ở cả hai repo.

**Quyết định của phiên:**
- **Không chạy bù lịch.** `ScheduleWorker` chỉ tạo lượt cho giờ từ lúc backend khởi động (trừ 1 phút), giống mock. Lượt `LATE` vẫn
  được xét tới hết ngày Việt Nam (docs/03 E1: chờ robot rảnh đầu tiên; mock bỏ lượt), sang ngày mới thì `CANCELLED`, `EXPIRED`.
  `dev-up.ps1` bỏ cờ `Schedules__Enabled=false`; `appsettings.Development.json` bỏ khoá `Schedules`.
- **SCHEDULE_LATE** tạo qua `IIncidentCommandService` (E1, "Ghi nhận", tầng của lịch), đúng một lần mỗi lượt.
- **Giao lệnh chắc chắn:** mọi lệnh có `commandId` (order dùng Id dòng outbox) được robot trả `COMMAND_DONE`; outbox thành
  `DELIVERED`. `SENT` quá 15 giây khi robot đang kết nối → gửi lại, tối đa 3 lần; quá thì `FAILED`. docs/03 không có loại sự cố cho
  việc này nên chốt: lệnh làm đổi việc của robot (`DISPATCH_TRIP`, `STOP`, `CANCEL`, `CHARGE`, `SKIP`) tạo sự cố `FAULT` (B1/B2,
  không tạo thêm nếu robot đã có sự cố mở); lệnh khác chỉ ghi nhật ký `MQTT_COMMAND_UNCONFIRMED`. Robot bỏ qua lệnh và order trùng.
  `MQTT_DISPATCH_FAILED` (lỗi khi gửi lên broker) giữ nguyên. *Đính chính 22/12/2026: cảnh báo này không có cách đóng trên web nên đã
  bỏ; gửi không được thì cũng mở `FAULT` như trên, còn mất broker thì không gửi, không đếm.*
- **Lệnh `CHARGE`:** nút Sạc và "giao tay xong, robot về sạc" / "Gửi robot về trạm sạc" gửi `CHARGE` sau `CANCEL`. Robot Webots về
  trạm nhà và luôn vào `CHARGING`. DB giữ robot `CHARGING` suốt đường về; phiên QUEUED có lệnh CHARGE bỏ qua `IDLE`, `RETURNING`,
  `ERROR`, bắt đầu khi robot báo `CHARGING`, xong (robot `AVAILABLE`) khi `IDLE` sau đó.
- **Lệnh `SKIP`:** A5 "Đi với phần đã có" gửi `SKIP {orderId, stopSeqs}` trước `CONFIRM`; robot bỏ điểm và đi qua các điểm còn lại.
- **Toast** (SignalR `toast {message, kind, screen}`) cho việc hệ thống tự sinh, như mock: sự cố tạo hoặc xử lý không do người
  (SC-16, `crit` khi nghiêm trọng hoặc loại Hệ thống), lịch tới giờ và lịch chờ robot, kế hoạch nháp tự lập (`draft`, SC-11), file
  bệnh viện tới (`file`, SC-10, kèm `import.received`), yêu cầu đặt lại mật khẩu (chỉ Admin, SC-02, kèm `passwordReset.requested`),
  từ 29/12/2026 thêm chuyến giao xong điểm cuối (SC-17: "MED-01 xong chuyến CH-315: giao được 4/4 đơn, đang về trạm").
  Thao tác của người dùng vẫn trả `messages` trong response, không đẩy toast.
- File bệnh viện của dữ liệu demo có giờ nhận rải sau lúc seed; `HospitalFileArrivalWorker` báo khi tới giờ. Kịch bản demo `FILE`
  chép một file mới với giờ nhận là bây giờ.

**Chạy thật (Webots F2, Local):**

| Việc | Kết quả |
| --- | --- |
| Khởi động lúc 04:16, lịch đặt 04:15 | Không tạo lượt (không chạy bù) |
| Lịch lau hành lang 04:20 | Lượt MISSION_CREATED, chuyến CH-129 `CLEAN` cho CLEAN-01, order có `commandId`, COMMAND_DONE `ORDER` → outbox DELIVERED; chuyến COMPLETED, CLEAN-01 AVAILABLE |
| Lịch gom rác 07:00 | CH-130 `WASTE` cho WASTE-01, outbox DELIVERED, ResendCount 0, COMPLETED |
| B6C trên MED-01 → cử người → "giao tay xong, robot về sạc" | Outbox `CANCEL`, `CHARGE` DELIVERED; robot Webots về trạm phòng thuốc, DB CHARGING suốt, sạc tới 95 → AVAILABLE |
| Nút Sạc SUP-01 (rảnh, tại trạm) | `CHARGE` DELIVERED → CHARGING → 95 → AVAILABLE, phiên COMPLETED |
| A5 trên MED-01 (CH-133, 2 điểm giao) → GO_PARTIAL | `SKIP {stopSeqs:[3]}` DELIVERED; robot giao Khoa Nội B rồi về thẳng trạm, không ghé ICU |
| E1 thật: tạm ngưng CLEAN-01, lịch lau 07:14 | 07:29 lượt LATE, đúng một sự cố SC-132 `SCHEDULE_LATE` E1; mở lại CLEAN-01 lúc 07:30 → lượt được giao ngay (CH-134 `CLEAN`), toast "Tới giờ: CLEAN-01 bắt đầu lau hành lang F2" trên web Operator1 và hub Supervisor1 |
| Toast trên web Operator1 | "Có kế hoạch mới…" (`draft`), "Bệnh viện gửi file mới…" (`file`) |
| Hub với Supervisor1, Admin12345, Operator1 | Cả ba nhận `import.received` + toast file; chỉ Admin nhận `passwordReset.requested` + toast "… yêu cầu đặt lại mật khẩu đang chờ" |

Lỗi tìm thấy khi chạy và đã sửa: `COMMAND_DONE` về trước khi worker ghi `SENT` thì bị `SENT` ghi đè, nên lệnh bị gửi lại một lần
(ResendCount 1 ở CH-129). Ghi `SENT` giờ là một câu UPDATE chỉ áp cho dòng còn `PROCESSING`; quét gửi lại bỏ dòng đã có `DeliveredAt`.
Sau khi sửa, mọi lệnh của phiên (12 dòng) DELIVERED với ResendCount 0. Thêm: `GET`/`PUT /schedules` trả `stops` không theo thứ tự
(chuyến vẫn đi đúng `Seq`); nay sắp theo `Seq`.

Test: backend 204/204 (thêm `ScheduleAndCommandTests`, sửa `IncidentTests`, `TripTests` A11); AI 63/63; frontend build, lint sạch,
`VITE_USE_MOCK=true` mở được bản đồ trực tiếp. Frontend không đổi code (đã nghe `toast` từ trước).

**Chưa kiểm:**
- Gửi lại quá 3 lần rồi `FAILED` + sự cố trên Webots thật (chỉ test: robot thật luôn trả COMMAND_DONE).
- Lượt LATE sang ngày mới thành EXPIRED (chỉ test). F3. Backend khởi động lại giữa chuyến khi outbox còn `SENT`.
- `CHARGE` khi robot ở xa trạm và trạm hết cổng (robot vẫn vào CHARGING ở trạm nhà; simulator không xếp hàng cổng).
- Toast trên web với tài khoản Supervisor1, Admin12345: kiểm bằng client SignalR (script Node, cùng hub, `JoinFloor` và token như web), chưa mở trình duyệt.
- Toast `crit` của SCHEDULE_LATE trên web: lúc 07:29 trang web đã tải lại nên không bắt được; chỉ có test xUnit (hub nhận toast).
- Kịch bản E1 của `/dev/scenarios` trả `messages` cho người bấm thay vì toast (thao tác của người dùng).

**Dữ liệu test để lại trong Local:** chuyến CH-129 tới CH-133, đơn NV-1052 tới NV-1056 và yêu cầu YC-1045 tới YC-1049, sự cố SC-129
tới SC-131 và E1 của lịch 07:14, file bệnh viện mới từ kịch bản FILE, một yêu cầu đặt lại mật khẩu của Operator2, outbox, nhật ký,
telemetry. Lịch "Lau hành lang F2 09:12" đã trả về giờ 09:12. Cuối phiên (đã duyệt): pin cả 9 robot đặt 100, tất cả AVAILABLE.

### 3.18 Kết quả giai đoạn 7, phiên 7a: SC-03 Tầng & bản đồ, SC-04 Vị trí, SC-18 Trạm sạc (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). Script mới `027_map_background_image.sql` (ảnh nền thành
`text`) chạy trên Local sau khi được duyệt; CHƯA chạy trên bản thử và database chung. Hợp đồng MQTT nâng **v1.0** ở cả hai repo (`path`, `returnPath` trong `order`
và lệnh RETURN `addStop`). Ba màn chuyển sang kiểu A, giữ giao diện và câu chữ của engine; SC-03 có thêm khối "Bản đồ dẫn đường".

**Quyết định của phiên:**
- Mỗi thẻ tầng ở SC-03 có khối "Bản đồ dẫn đường": tải file JSON (mét) thành bản nháp, tải bản đang dùng, lịch sử, phát hành,
  danh sách đoạn đường có nút Khoá/Mở (kèm lý do), nút Bảo trì tầng.
- Phát hành từ chối bản làm mất điểm của vị trí đang dùng (`MAP_NODE_IN_USE`) hoặc đổi kích thước tầng, dời điểm đã có quá 0,05 m
  (`MAP_WORLD_MISMATCH`): world Webots dựng theo bản đang dùng. Được thêm điểm mới, kèm cảnh báo. Phát hành xong
  `RobotLiveCatalog` nạp lại và hub gửi `map.changed`.
- Backend gửi `path` (trạm nhà → các điểm dừng) và `returnPath` (điểm cuối → trạm nhà) theo đồ thị đã bỏ cạnh khoá; robot Webots đi
  theo đó. Điểm không còn đường tới: nhiệm vụ ở lại hàng chờ (kế hoạch), lịch báo `MAP_NO_ROUTE`.
- Bảo trì tầng (`DRAINING`, `MAINTENANCE`): kế hoạch, lịch, giao lại khi sự cố đều không phát chuyến mới (`FLOOR_MAINTENANCE`).
  `DRAINING` hết chuyến chạy thì đọc ra `MAINTENANCE`.
- Từ 29/12/2026: tầng đã có bản đồ thì chỉ phát hành bản mới khi đang bảo trì và không còn chuyến chạy (`MAP_NEEDS_MAINTENANCE`).
- SC-04 ở real mode: bấm lên bản đồ gửi `x, y` (px); backend gắn vào điểm STOP/CHARGER còn trống gần nhất (≤ 3 m) của bản đồ
  đang dùng. Không có thì `MAP_NODE_NOT_FOUND`. Bản đồ seed không có điểm trống: muốn thêm điểm phải tải và phát hành bản có điểm mới.
- Xoá tầng, xoá vị trí là xoá mềm (`IsActive = false`), lịch định kỳ của tầng xoá theo như engine (docs/02 nói chặn).
- `GET /locations` cho Admin thêm `usedBy` (locUse) và `blockers` (locBlockers) để hộp xoá hiện lý do chặn ngay như engine.

**Chạy thật (Webots F2, Local, API gọi bằng Admin12345 qua script, web bằng Operator1):**

| Việc | Kết quả |
| --- | --- |
| Thêm tầng trùng tên, mã sai, mã trùng | 409 `FLOOR_DUPLICATE_NAME` "Đã có tầng trùng tên"; 400 "Mã tầng gồm 1 đến 8 ký tự…"; 409 "Mã tầng đã tồn tại" |
| Thêm F4 chép từ F2 | 201, `copied` 25, bản đồ 37 điểm 36 đoạn, `sizeM` 102 × 44 |
| Sửa không đổi, đổi tên, ảnh nền không phải ảnh, ảnh 1 × 1, gỡ ảnh | `changed` false; true; 400 "Chỉ nhận file ảnh (PNG, JPG, SVG)"; `hasBackground` true; false |
| Tải file có đoạn trỏ tới điểm không có | 400 `MAP_INVALID` "Đoạn F4-PHARM → NOPE trỏ tới điểm không có." |
| Tải file thêm điểm F4-NEW1, phát hành, phát hành lại | bản 2, cảnh báo điểm mới; 200; 409 `MAP_VERSION_NOT_DRAFT` |
| Bản dời F4-WARD-A 1 m; bản đổi mã F4-WARD-B | 409 `MAP_WORLD_MISMATCH`; cảnh báo D2 rồi 409 `MAP_NODE_IN_USE` |
| Khoá, mở `F4-PHARM~J:F4-PHARM`; cạnh không có | 200 kèm lý do; 200; 404 "Không có đoạn đường này trên bản đồ đang dùng" |
| Thêm vị trí gần F4-NEW1; chỗ không có điểm; trùng tên | 201, gắn vào điểm (270, 180); 400 `MAP_NODE_NOT_FOUND`; 409 `LOCATION_DUPLICATE_NAME` |
| Sửa thành trạm sạc 9 cổng, 2 cổng, gửi lại | 400 "Số cổng sạc phải từ 1 đến 8"; `changed` true; `changed` false |
| Xoá F2-CS-PH; xoá F4-P50 | 409 `LOCATION_IN_USE` "là trạm của MED-01; là trạm của MED-02"; 204 |
| `PATCH /charging-stations/F2-CS-PH` capacity 0 | 400 "Số cổng sạc phải từ 1 đến 8" |
| Xoá F2; xoá F4 | 409 `FLOOR_IN_USE` "Còn 5 robot…", "Còn 2 nhiệm vụ…"; 204 |
| Bảo trì F2, Operator1 phát kế hoạch trên web | Toast "Tầng đang bảo trì, chưa phát chuyến mới", kế hoạch giữ nguyên |
| Tắt bảo trì, khoá `F2-ICU~J:F2-ICU`, Lập lại | Đơn tới Hồi sức tích cực (NV-1054) vào "Chờ chuyến sau"; chuyến tới Khoa Tim mạch vẫn lập |
| Phát L-145 | `order` có `path` 16 điểm, `returnPath` 16 điểm, không qua `F2-ICU`; MED-01 chạy CH-135 trên Webots, bản đồ trực tiếp đúng |
| SC-18 trên web Operator1 | 4 trạm F2, 5 robot, số cổng đúng |
| Sau 027: ảnh nền F2 400 022 ký tự, rồi gỡ | 200, `GET map` trả đủ 400 022 ký tự; gỡ xong `hasBackground` false |

Cùng thao tác trên web với `VITE_USE_MOCK=true` (Admin12345, Operator1, Supervisor1) cho cùng câu thông báo và cùng kết quả: thêm,
sửa, xoá tầng, ảnh nền (kiểm loại, cỡ, gỡ), tải bản đồ lỗi D1, D2, dời điểm, phát hành, khoá và mở cạnh, bảo trì F2 chặn phát
chuyến, thêm điểm bằng bấm bản đồ, đổi thành trạm sạc, số cổng ngoài 1–8, hộp xoá có danh sách chặn, SC-18 với cả ba vai trò.

Test: backend 211/211 (thêm `FloorMapAdminTests`, sửa `CatalogTests`); AI 63/63; frontend build, lint sạch.

**Mock khác backend (chấp nhận, đã chốt):**
- Khoá cạnh, bản đồ phát hành chỉ được lưu và hiện lại; engine vẫn tìm đường bằng `graphOf`. Bản đồ mock là đồ thị engine
  (100 × 44 m), backend là bản seed (102 × 44 m). Cảnh báo "điểm mới" của mock so với đồ thị engine, không với bản đang dùng.
- Mock thêm điểm ở bất cứ đâu; backend cần điểm STOP/CHARGER trống trong bản đồ đang dùng.
- Mã tầng đã xoá dùng lại được ở mock, backend thì không (xoá mềm, mã còn trong bảng).
- Giờ tải bản đồ ở mock là "HH:mm" của đồng hồ mô phỏng; backend là "dd/MM HH:mm". Bản 1 của mock không có giờ.
- Tự phát kế hoạch (auto-release) của mock chưa xét bảo trì tầng.
- Thứ tự trạm ở SC-18: mock theo thứ tự vị trí, backend theo mã. Tên trạm trong database Local có tiền tố "F2 – ".

**Chưa kiểm:**
- Thao tác Admin trên web real mode: Chrome chỉ có phiên Operator1, Claude không nhập mật khẩu; phần Admin kiểm qua API cùng
  backend và trên web mock. SignalR `map.changed` chỉ có test xUnit và mock.
- Robot Webots đi đường vòng khi khoá cạnh: đồ thị F2 là một hành lang thẳng nên không có đường vòng; chỉ kiểm được nhánh bị khoá
  bị loại và `path` đúng (test xUnit kiểm đường đổi). `addStop` có `path` trên Webots (chỉ test). F3.
- Lý do của đơn "Chờ chuyến sau" khi không có đường vẫn là câu chung của engine (`PlanView.jsx`), chưa nói rõ là do cạnh khoá.

**Dữ liệu test để lại trong Local:** tầng F4 (đã xoá mềm) cùng 25 vị trí, 4 phiên bản bản đồ và vị trí F4-P50 (xoá mềm); kế hoạch
L-145 và chuyến CH-135 (MED-01, NV-1056); nhật ký Admin (tầng, bản đồ, cạnh, bảo trì). Cạnh `F2-ICU~J:F2-ICU` đã mở lại, F2 `NORMAL`.

### 3.19 Kết quả giai đoạn 7, phiên 7b: SC-05 Robot & loại robot, SC-14 Chi tiết robot (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). Script mới `028_robot_type_home_label_mode_commands.sql`
(cột `RobotTypes.HomeLabel`, lệnh outbox `SUSPEND`, `ACTIVATE`) chạy trên Local sau khi được duyệt; CHƯA chạy trên bản thử và database
chung. Hợp đồng MQTT nâng **v1.1** ở cả hai repo (lệnh `SUSPEND`, `ACTIVATE`, `MAINTENANCE`; INIT có `mode`). Hai màn chuyển sang
kiểu A, giữ giao diện và câu chữ của engine.

**Quyết định của phiên:**
- Route robot theo mã công khai (`/robots/MED-01…`), không còn GUID. Lỗi là ProblemDetails với câu của engine (`saveRobot`,
  `saveRtype`, `suspendRobot`, `retireRobot`, `rCharge/rMaint/rBack`).
- Vòng đời gửi lệnh xuống robot qua outbox: tạm ngưng → `SUSPEND` (robot đang làm việc thì chờ về trạm, `pending: true`), kích hoạt
  lại và đưa về hoạt động → `ACTIVATE`, bảo trì → `MAINTENANCE` (dừng tại chỗ, đóng phiên sạc). INIT mang `mode`
  (ACTIVE/SUSPENDED/MAINTENANCE); `rmms_robot.py` bỏ qua `order` khi không ở ACTIVE.
- "Gửi đi sạc" robot đang bảo trì: giống engine, robot ra khỏi bảo trì (`ACTIVATE`) rồi đi sạc (`CHARGE`), cùng một transaction.
- Robot mới là INACTIVE + `AwaitingFirstConnection`, hiện "Chờ kết nối" (không phải "Mất kết nối") đến khi gửi trạng thái đầu
  tiên. Robot không có trong world Webots giữ nguyên trạng thái này, Webots không bị ảnh hưởng.
- Loại robot: số ngăn × tải mỗi ngăn ≤ tải trọng; mỗi mặt hàng đang dùng: sức chứa mỗi ngăn × kg ≤ tải mỗi ngăn. Mã loại không đổi.
- Không có xoá hẳn robot (từ 30/12/2026): "Ngừng dùng" gỡ robot khỏi đội và bản đồ, giữ lịch sử. Bảng "Robot đã ngừng dùng" có nút "Dùng lại" (`POST /robots/{id}/restore`), robot chờ tín hiệu đầu tiên như robot mới. Không đăng ký robot mới bằng mã đã ngừng dùng.
- `GET /robots/{code}` có `blockers` (robotBlockers) để hộp xoá hiện lý do chặn ngay như engine; `today` tính ở backend, chưa có
  thành phần "sẵn sàng" (avail) trong điểm.
- Khối "Giả lập" ở SC-14 chỉ hiện khi `VITE_USE_MOCK=true` (`POST /dev/robots/{id}/simulate` chỉ có ở mock).
- Mọi thay đổi robot, loại robot đẩy SignalR `robot.updated` ngay và `robots.changed` (mọi tầng); frontend nạp lại.
- Tạm ngưng robot đang bảo trì bị từ chối (`ROBOTS_IN_MAINTENANCE`) ở cả backend và mock; engine cho phép.
- `RobotService`, `RobotTypeService.UpdateAsync` cũ giữ lại cho tool trong `database/tools`, controller không gọi nữa.

**Chạy thật (Webots F2, Local; web bằng Admin12345 do người dùng đăng nhập; SC-14 gọi API bằng Operator1 qua script):**

| Việc | Kết quả |
| --- | --- |
| Khởi động | 5 robot F2 nhận INIT có `"mode":"ACTIVE"`; robot F3 "Mất kết nối" (không mở world F3) |
| Đăng ký MED-09 (không có trong world) trên web | Dòng mới "Chờ kết nối", sau 15 giây vẫn vậy; Webots chạy bình thường |
| Tạm ngưng, kích hoạt lại MED-01 trên web | Toast "MED-01 đã tạm ngưng, không nhận việc mới"; `SUSPEND`, `ACTIVATE` đều có `COMMAND_DONE` |
| Sửa MED_CART 6 kg/ngăn; 4 kg/ngăn | "4 ngăn × 6 kg = 24 kg, vượt tải trọng 20 kg…"; "NaCl 0,9% 500 ml: 8 chai × 0,55 kg = 4,4 kg, vượt 4 kg mỗi ngăn…" (chỉ trong hộp thoại) |
| Sửa SUP-01 (có lịch sử): đổi, xoá ghi chú | Loại, tầng bị khoá; "Đã lưu SUP-01", ghi chú hiện dưới mã rồi mất |
| Xoá MED-09 | Chuyển sang "Robot đã xoá (1)", người xoá là tên Admin |
| Operator1: chi tiết MED-02 | `typeName`, `slotKg`, `today` (3 nhiệm vụ, điểm 100), `blockers` rỗng, `lastSeenSeconds` 1 |
| Bảo trì MED-02 hai lần; đưa về; gửi sạc | 200; 409 "MED-02 đang bảo trì"; 200; 200 — MQTT `MAINTENANCE`, `ACTIVATE`, `CHARGE` đều `COMMAND_DONE` |
| Bảo trì rồi gửi sạc MED-01 | `MAINTENANCE`, rồi `ACTIVATE` + `CHARGE`, đều `COMMAND_DONE` |
| Operator1 bảo trì MED-03 (F3) | 403 `FLOOR_FORBIDDEN` |
| Operator1 tạm ngưng MED-02 đang về trạm; WASTE-01 rảnh | `pending: true`; `suspended` và tab Admin tự đổi "Tạm ngưng" (SignalR), bấm "Kích hoạt lại" về "Sẵn sàng" |
| Lịch sử MED-02 | 9 chuyến, 9 sự cố, 5 phiên sạc |

Cùng thao tác trên web với `VITE_USE_MOCK=true` (Admin, Operator tầng 2, Supervisor) cho cùng câu và cùng kết quả: đăng ký (tự
đánh lại mã khi đổi loại, mã sai, mã đã xoá), "Chờ kết nối" rồi "Sẵn sàng", sửa (khoá loại, tầng khi đã có lịch sử), tạm ngưng,
kích hoạt lại, xoá (CLEAN-01 đang chạy bị chặn ngay trong hộp, WASTE-02 vào bảng đã xoá), hai luật loại robot, SC-14 gửi bảo
trì, đưa về, gửi sạc, Giả lập (ngắt, kết nối lại, báo lỗi), mở SC-14 từ Bản đồ trực tiếp và Hiệu suất robot (kiểu B).

Test: backend 217/217 (thêm `RobotAdminTests` 6 test, sửa URL trong `IncidentTests`, `TripTests`); AI 63/63; `rmms_robot.py`
py_compile; frontend build, lint sạch. `FloorMapAdminTests.A_new_map_keeps_the_webots_world_and_the_locations` thỉnh thoảng trả
409 ở bước phát hành (có lần lỗi khi chạy riêng lớp đó), không liên quan code robot; lần chạy cuối đạt.

**Mock khác backend (chấp nhận):**
- Lịch sử robot ở mock dạng rút gọn, `charges` luôn rỗng.
- Gửi sạc robot đang báo lỗi (ERROR): engine cho phép, backend vẫn trả 409 `ROBOTS_NOT_AVAILABLE` (xử lý qua sự cố).
- ~~Gửi sạc robot đã đứng ở trạm nhà: real hiện "Sẵn sàng", phiên kẹt QUEUED.~~ **Đã sửa ở 7d** (§3.21): lệnh CHARGE sạc tới 100 %,
  ít nhất 5 giây; web hiện "Về trạm" → "Đang sạc" → "Sẵn sàng" như mock.
- Admin không mở được SC-14 (về màn Tầng), giống mock.

**Chưa kiểm:**
- SC-14 trên web real mode: các lệnh gọi API bằng Operator1 qua script (mật khẩu đọc trong tiến trình, không gõ vào trình duyệt);
  giao diện SC-14 chỉ thử ở mock. Supervisor ở real mode. F3.
- Lưu loại robot thành công trên real mode (chỉ thử hai lỗi); giảm số ngăn khi robot đang chở (chỉ test xUnit).
- Robot đã tạm ngưng khi đang chạy: chưa xem Webots làm nốt chuyến rồi dừng (chỉ test xUnit cho `pending`).

**Dữ liệu test để lại trong Local:** MED-09 (đã xoá mềm); phiên sạc của MED-01, MED-02; lệnh outbox và nhật ký Admin, Operator1
(tạm ngưng, kích hoạt, bảo trì, sạc, sửa SUP-01). MED_CART giữ nguyên 4 ngăn × 5 kg, ghi chú SUP-01 đã xoá.

### 3.20 Kết quả giai đoạn 7, phiên 7c: SC-08 Danh mục hàng, SC-06 Loại nhiệm vụ & luật, SC-07 Nhật ký, Tin nhắn MQTT (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). **Không có script SQL mới** (các cột cần đã có). Không ghi gì lên
bản thử Supabase hay database chung. Bốn màn chuyển sang kiểu A, giữ giao diện và câu chữ của engine.

**Ghi chú mã màn:** đề bài phiên 7c gọi SC-06 là Mặt hàng, SC-08 là Cấu hình luật; code (`src/constants/navigation.js`) đặt
ngược lại: **SC-06 = Loại nhiệm vụ & luật (`ConfigPage`), SC-08 = Danh mục hàng (`ItemsPage`)**. Tài liệu dùng mã như trong code.

**Quyết định của phiên:**
- Mặt hàng: kiểm tra theo `saveItem` của engine; `capPerSlot × kg` vượt tải mỗi ngăn bị chặn (409 `ITEMS_OVER_SLOT`) với gợi ý
  số tối đa mỗi ngăn. Không đổi gì trả `changed:false` (toast “Không có thay đổi”). Thêm `POST /items`, `PATCH status` ở backend và
  mock (engine không có), web chưa có nút cho hai thao tác này.
- Loại nhiệm vụ: kiểm tra theo `saveMtype`; tắt bị chặn khi còn nhiệm vụ chưa xong; khi tắt báo số lịch định kỳ bị ngừng,
  `ScheduleWorker` bỏ qua loại đang tắt.
- Cấu hình: `PUT /config` nhận đúng hình `GET /config`. “Pin thấp” đặt cả ngưỡng cảnh báo và ngưỡng nhận việc. **Có hiệu lực
  ngay ở backend, AI và worker:** `CatalogChangeNotifier` đặt `catalog.Stale`, gọi `RobotConnectionMonitor.ReloadSettings()` và đẩy
  `catalog.changed`; planner đọc cấu hình mỗi lần gọi `/plan`. **Robot Webots giữ ngưỡng pin cố định 15/10 %** (người dùng chốt),
  hợp đồng MQTT không đổi.
- Nhật ký: nhãn hành động tiếng Việt và mã công khai ở `FrontendLogContracts.cs`; `obj` không còn GUID; dòng đăng nhập/đăng xuất
  hiện tên tài khoản; ẩn `AUTH_REFRESH`. Lọc ở server (`who`, `act`, `q`), mặc định 300 dòng mới nhất.
- Xuất nhật ký: CSV UTF-8 có BOM, dấu phẩy, CRLF (người dùng chốt), chống chèn công thức Excel, tối đa 50.000 dòng.
- Tin nhắn MQTT: `MqttMessageTapWorker` dùng client riêng `{ClientId}-tap` nghe `rmms/#`, giữ trong bộ nhớ 400 tin `state` và riêng 400 tin
  khác (từ 24/12: để chung thì `state` mỗi giây đẩy hết `order`, `command` ra sau chưa tới một phút); endpoint chỉ
  có ở Development, AdminOnly; mặc định ẩn tin `state` định kỳ.
- Đường ghi cũ (`ItemCatalogService`, `MissionTypeService`, `ConfigurationService` Create/Update, request DTO cũ) đã xoá hoặc thu gọn;
  logic ghi gom về `Business/Features/Catalog` (`CatalogAdminService`).

**Chạy thật (Webots F2, Local; web bằng Admin12345 do người dùng đăng nhập, cùng một tab):**

| Việc | Kết quả |
| --- | --- |
| Sửa TH-NACL tối đa mỗi ngăn vượt tải | Lỗi trong hộp thoại kèm gợi ý giảm, giống mock |
| Sửa TH-NACL 8 → 9 → 8; lưu lại khi không đổi | “Đã lưu mặt hàng” hai lần, “Không có thay đổi”; nhật ký “tối đa mỗi ngăn 8 → 9”, “9 → 8” |
| Cấu hình sai thứ tự mức ưu tiên | Câu lỗi của `saveCfg` |
| Cấu hình pin thấp 25, mất kết nối 7, trọng số Khẩn 8, β 0.01 | DB đổi ngay; màn Trạm sạc đổi ngưỡng 25 % ngay; nhật ký “pin thấp 20 → 25; mất kết nối 5 → 7; trọng số AI Khẩn 6 → 8; β 0.005 → 0.01”; trả về 20/5/6/0.005 |
| Tắt rồi bật Gom rác | “3 lịch định kỳ sẽ không chạy”; bật lại bình thường |
| MEDICINE_DELIVERY thời gian chờ 20; 200; 180 | “Thời gian chờ khoa lấy hàng phải từ 30 đến 1800 giây”; lưu 3:20; trả về 3:00 |
| Nhật ký: 747 dòng, hiển thị 300; lọc “Đăng nhập”; tìm “pin thấp” | Lọc đúng (tìm ra 8 dòng); không còn mã thô (`TRIP_*`, `MISSION_*`) |
| Xuất CSV toàn bộ | `D:\RMMS\_logs\RMMS_nhat-ky_20261206-1233.csv`: 72 KB, BOM, 748 dòng CRLF, 5 cột mọi dòng, không GUID |
| Tin nhắn MQTT | Không có tin lệnh: “Chưa có tin nhắn…”; bật hiện state: 80 tin `← robot` của 5 robot F2, khớp `mosquitto_sub -t 'rmms/#'` (cùng topic, cùng toạ độ, pin) |
| Màn khác dùng chung items/missionTypes/config (Robot, Trạm sạc, Vị trí, Người dùng, Tầng) | Mở bình thường, không lỗi console (ngoài lúc khởi động lại backend) |

Cùng thao tác với `VITE_USE_MOCK=true` cho cùng câu và cùng kết quả (mặt hàng, cấu hình, loại nhiệm vụ có việc đang mở bị chặn, nhật
ký lọc và xuất CSV, MQTT có và không có state).

**Khôi phục:** chụp giá trị ban đầu (chỉ SELECT trong READ ONLY) trước khi thử; sau khi thử so lại 31 dòng (20 khoá `SystemSettings`,
TH-NACL, 5 loại nhiệm vụ, 5 điểm lấy hàng): **giống hệt**. Dữ liệu test còn lại trong Local chỉ là các dòng nhật ký của phiên.

Test: backend **228/228** (thêm `AdminCatalogTests`, `LogsTests`); frontend build, lint sạch. `FloorMapAdminTests.A_new_map_keeps_the_webots_world_and_the_locations`
lúc đầu phiên trả 409 (cả trên bản HEAD sạch), lần chạy cuối đạt: test này chập chờn, không do 7c.

**Mock khác backend (chấp nhận):**
- Nhật ký mock lấy từ engine nên có ít loại hành động hơn; backend có thêm nhãn cho sự kiện chuyến (`Robot nhận chuyến`, `Robot tới
  điểm giao`…) và các dòng hệ thống của worker.
- Tin MQTT ở mock là tin giả lập của engine; backend lấy thật từ broker, chỉ ở Development (môi trường khác trả 404).
- `POST /items`, `PATCH /items/{code}/status`: mock ghi thẳng `S.items` (engine không có thao tác này).
- `today` của loại nhiệm vụ ở mock đếm trên dữ liệu giả lập.

**Chưa kiểm:**
- AI nhận trọng số, β mới qua `/plan` chỉ kiểm bằng xUnit (`FakeAiScheduler`), chưa xem `ai.log` lúc chạy thật.
- Heartbeat 7 giây và robot chuyển pin thấp theo ngưỡng mới chưa quan sát được (pin robot 95–100 %); chỉ kiểm DB, màn Trạm sạc và xUnit.
- Tin lệnh `→ robot` trên màn MQTT ở real mode (lúc thử không phát lệnh kế hoạch nào); chỉ kiểm bằng test đơn vị và mock.
- Supervisor ở real mode (chỉ xem nhật ký; đã test quyền bằng xUnit). F3. Màn Điều phối, Tạo nhiệm vụ, Bản đồ trực tiếp không mở lại ở real mode sau đổi.
- File CSV mới kiểm bằng script; người dùng tự mở bằng Excel.

### 3.21 Kết quả giai đoạn 7, phiên 7d: SC-15 Lịch định kỳ, SC-18 Sạc (phiên sạc), SC-19 Lịch sử nhiệm vụ (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). **Không có script SQL mới** (mã `LD-…` có từ 020, mã `NV-…`
từ 024). Không ghi gì lên bản thử Supabase hay database chung. Ba màn của Operator đã chuyển sang kiểu A, giữ giao diện, câu chữ và
nút của engine. Màn Sạc giữ nguyên giao diện, chỉ thêm API, mock và realtime (người dùng chốt).

**Sửa trước: gửi sạc robot đang đứng ở trạm (§3.19).**
- Webots (`rmms_robot.py`): lệnh `CHARGE` sạc tới 100 % và ở `CHARGING` ít nhất 5 giây mô phỏng (người dùng chốt). Robot tự về
  sau chuyến vẫn dùng ngưỡng 95 %. `CANCEL`, `MAINTENANCE`, `SUSPEND` bỏ chế độ này. Hợp đồng MQTT v1.2 ở cả hai repo chỉ ghi
  hành vi, không đổi định dạng tin.
- `RobotLiveStore`: một `CHARGING` ngắn giữa hai lần ghi không còn bị mất (`UnwrittenCharging`), nên phiên có `StartedAt`, pin đầu.
  Cờ `Charged` giữ hiển thị "Đang sạc" tới lúc ghi trạng thái mới, hết nháy "Về trạm" ở cuối lượt sạc.
- `ChargingSessionService.FollowRobotAsync`: phiên `QUEUED` có lệnh `CHARGE` đã giao mà robot báo `IDLE` sau đó thì đóng phiên
  (không còn kẹt `QUEUED`, robot không kẹt `CHARGING` trong DB).
- `FrontendRobotContracts.DisplayState`: robot báo `IDLE`, DB `CHARGING`, chưa thấy `CHARGING` thì hiện "Về trạm", giống mock.

**Quyết định của phiên:**
- Lịch: route theo mã `LD-…` (backend cấp từ `LD-100`, mock từ `LD-06`); body `{missionType, floor, time, recurrence, stops?}`;
  câu lỗi theo `saveSched`; `rec`, `robot`, `last` tính ở `FrontendScheduleContracts.cs` theo `runSchedule`, `schedRobot`.
  "Chạy thử ngay" đánh giá ngay (không chờ worker 30 giây); robot bận thì tạo lượt chờ (tối đa `schedWait` phút), bấm lại khi còn
  lượt chờ trả 409. Xoá là xoá mềm, chặn khi còn lượt mở. `ScheduleChangeNotifier` đẩy `schedules.changed`.
- Nhiệm vụ sinh từ lịch: mã `NV-…` (trước là `SCH-xxxxxxxx`), ghi chú "Từ lịch LD-…" (trước là câu tiếng Anh). Dữ liệu cũ trong
  Local giữ mã `SCH-…`.
- Phiên sạc: `GET /charging-sessions` theo mã robot, mã trạm, không GUID, trạng thái theo FinalDB (bỏ `ToUpperInvariant`).
  `charging.changed` đẩy khi phiên được xếp, bắt đầu, xong.
- Lịch sử: `GET /tasks?view=history` (tab và số đếm như `pgMHist`, `q`, `from`/`to` mặc định hôm nay); timeline ghép từ lịch sử
  trạng thái và điểm dừng của chuyến, câu y như `mTimeline`. `GET /tasks` thường trả DTO Frontend, `robotId` là mã robot.

**Chạy thật (Webots F2, Local; Operator1 và Supervisor1 trên cùng một tab):**

| Việc | Kết quả |
| --- | --- |
| Gửi sạc MED-01 đang ở trạm, pin 95 % | Web: "Sẵn sàng" → "Về trạm" (0,6 s) → "Đang sạc" → "Sẵn sàng" (13 s), không nháy ở cuối; phiên `COMPLETED` có `StartedAt`, pin 95 → 100, chờ 8 s; robot `AVAILABLE` |
| SC-18 realtime | Gửi sạc MED-02: bảng chuyển "đang tới F2 – Sạc · Phòng thuốc" → "Đang sạc" → "Sẵn sàng" không cần tải lại |
| Tạo LD-100 (Lau hành lang F2, giờ = vài phút sau) từ SC-15 | Worker tự chạy đúng giờ: CLEAN-01 chạy chuyến CH-137 trên Webots; cột "Lần gần nhất" đổi "đang chạy" → "xong" |
| "Chạy thử ngay" khi CLEAN-01 bận; bấm lại | "Lịch LD-100: CLEAN-01 chưa sẵn sàng, chờ tối đa 15 phút", lần gần nhất "chờ robot (tối đa 15 phút)"; lần hai 409 "Lịch đang có lượt chờ robot, chưa chạy thêm được"; lượt chờ tự chạy khi robot rảnh |
| Hộp thoại bỏ trống giờ; Operator1 tạo cho F3 | "Chọn giờ chạy" trong hộp thoại; 403 `FLOOR_FORBIDDEN` (hộp thoại chỉ có tầng 2) |
| Tắt LD-100; xoá LD-100 | Chip "Đang tắt"; xoá 204, không còn trong danh sách |
| Lịch LD-101 sau khi sửa mã nhiệm vụ, chạy thử | "Chạy thử: CLEAN-01 bắt đầu lau hành lang F2"; nhiệm vụ `NV-1057` "Từ lịch LD-101", chuyến CH-140; timeline "Tạo nhiệm vụ (PENDING) · sinh từ lịch LD-101", "Phát lệnh cho CLEAN-01 (ASSIGNED)", "Hoàn thành (COMPLETED)"; sau đó xoá LD-101 |
| Phát kế hoạch L-150 (CH-138, MED-01, NV-1054 Paracetamol → Hồi sức tích cực) | Giao xong; SC-19 có tab và số đếm; timeline: Tạo, Phát lệnh MED-01 ngăn 1, Đã xếp vào ngăn rời điểm lấy, Robot tới khoa mở ngăn, Cảm biến báo ngăn trống |
| Supervisor1 | SC-15 thấy 5 lịch của F2, F3, không có nút, chip "Đang bật"; SC-19 thấy mọi tầng, không có nút; SC-18 chỉ xem, 25 phiên F2 + F3, gửi sạc 403 |

Cùng thao tác với `VITE_USE_MOCK=true` cho cùng câu và cùng kết quả (chạy thử khi robot bận, 409, bật/tắt, tạo lịch hằng tuần, lỗi
trong hộp thoại, tab lịch sử và hộp thông tin, `GET /charging-sessions` và lỗi `VALIDATION`). Mock mở lại SC-15, SC-18, SC-20–23
bình thường.

**Test:** backend **239/239** (thêm `ScheduleApiTests`, `ChargingSessionApiTests`, `TaskHistoryTests`, ca sạc trong `TripTests`); phá tạm luật 409 của lượt chờ và cờ `Charged` thì test tương ứng đỏ;
AI 63/63; frontend build, lint sạch; `py_compile rmms_robot.py` đạt.

**Mock khác backend (chấp nhận):**
- Mã lịch mới: mock `LD-06`…, backend `LD-100`….
- Mock tự chạy lịch theo giờ, không xét ngày trong tuần (như engine); backend xét `recurrence`.
- Cột "Lần gần nhất" của lịch seed ở mock là "07:00 hôm nay · xong" (chuỗi của engine); backend "07:00 · xong".
- Sổ phiên sạc của mock ở bộ nhớ trình duyệt, bắt đầu rỗng và chỉ ghi từ lúc mở trang.
- Câu "Lịch LD-04 … đồng hồ giả lập" và gợi ý giờ theo đồng hồ giả lập chỉ có ở mock; real đặt giờ mặc định = bây giờ + 3 phút.

**Dữ liệu test còn lại trong Local:** LD-100, LD-101 (đã xoá mềm) cùng các lượt chạy, nhiệm vụ `SCH-3e3c86dc`,
`SCH-b8479579`, `NV-1057`, chuyến CH-137, CH-140; kế hoạch L-150, chuyến CH-138, NV-1054; các phiên sạc của MED-01, MED-02; lượt tự
chạy của LD-02 lúc 14:00 (vận hành bình thường). So với ảnh chụp trước phiên (SELECT trong READ ONLY): LD-01 đến LD-05 giữ nguyên giờ, ngày và trạng thái bật. Hai phiên sạc kẹt `QUEUED`
và trạng thái `CHARGING` của MED-01, MED-02 có từ trước (lỗi §3.19) đã tự đóng; không còn phiên mở.

**Chưa kiểm:**
- Operator2, tầng F3 ở real mode (chỉ xUnit).
- Lịch hằng tuần tự chạy đúng thứ trên Webots; lượt chờ quá 15 phút sinh `SCHEDULE_LATE` (chỉ xUnit).
- Nhiệm vụ giao không thành công, giao tay, huỷ trong timeline ở real mode (chỉ xUnit `TaskHistoryTests`).
- `dotnet build RobotMissionMS.sln` khi backend đang chạy bị khoá DLL: đã build mọi project qua test (thư mục `bin/alt`).

### 3.22 Kết quả giai đoạn 7, phiên 7e: SC-20 Tổng quan, SC-21 Báo cáo vận hành, SC-22 Lịch sử điều phối, SC-23 Hiệu suất robot; rà soát cuối giai đoạn 7 (06/12/2026, database Local)

Chỉ chạy trên database cục bộ (`dev-up.ps1 -Db Local -Webots F2`). **Không có script SQL mới.** Không ghi gì lên bản thử Supabase
hay database chung. Bốn màn Supervisor đã chuyển sang kiểu A, giữ giao diện, câu chữ và nút của engine. Mã màn theo `navigation.js`:
SC-22 là Lịch sử điều phối, SC-23 là Hiệu suất robot.

**Sửa trước: test phát hành bản đồ chập chờn.** `MapRepository.PublishAsync` đổi bản cũ sang `ARCHIVED` và bản nháp sang `PUBLISHED`
trong một `SaveChanges`; EF xếp hai câu UPDATE theo khoá GUID, nên khoảng một nửa số lần UPDATE bản mới chạy trước và vấp
`UX_MapVersions_OnePublished` (23505 → 409 `CONCURRENT_UPDATE`). Đây cũng là lỗi thật: Admin phát hành bản đồ bị từ chối ngẫu nhiên.
Sửa: lưu bản cũ trước rồi mới lưu bản mới, trong cùng transaction. `FloorMapAdminTests` dùng mã tầng không trùng, dọn tầng trong
`DisposeAsync`, thêm test phát hành 6 bản liên tiếp. Toàn bộ test backend chạy **3 lần liền, đều đạt**.

**Quyết định của phiên (người dùng chốt):**
- SC-21 thêm nút "Xuất báo cáo (.xlsx)" cạnh nút .csv; mock và real đều tải file thật. CSV: một bảng theo ngày, 18 cột, UTF-8 BOM,
  dấu phẩy, CRLF, chặn chèn công thức như nhật ký 7c. XLSX: sheet Tổng hợp, Theo ngày, Giao trễ theo khoa, Sự cố theo Operator.
  Tên file `RMMS_bao-cao-van-hanh_yyyyMMdd-HHmm.csv|xlsx`.
- Real mode bỏ vế "các ngày trước là dữ liệu mẫu" khỏi câu dưới tiêu đề SC-21 và không hiện dòng "N ngày trước hôm nay là dữ liệu
  mẫu" (`sampleDays = 0`); mock giữ nguyên.
- Màn chưa đăng nhập ở real mode dùng ảnh tĩnh `src/assets/login-f2.svg`, **file sinh**: chụp một lần từ `mapSVG('F2')` của mock
  (bỏ `data-act`, nền trong suốt), không nạp engine. Mock giữ robot chạy.
- `GET /plans/{code}` route theo mã `L-…` (trả `{batch, tasks}`); `POST /plans` thôi trả GUID ở `Location`. `GET /plans` có thêm
  `date` (dd/MM); SC-22 gọi `pageSize=100` và ghi ngày trước giờ cho lô không thuộc hôm nay (chỉ real).
- Luật tính chung ở `Business/Features/Reports/Services/OperationsMetrics.cs`; `RobotAdminService.TodayAsync` (phần "hôm nay" của
  SC-14) dùng lại, nên điểm của SC-14 có thêm độ sẵn sàng và khớp SC-23.
- Xoá `Business/Features/Dashboard/*`, `OperationsReportService` cũ, `AddDashboardServices`, và hai công cụ
  `database/tools/DashboardCheck`, `database/tools/OperationsReportCheck` (đọc DTO cũ, có ghi trong transaction rollback).

**Cách tính của backend so với engine:**

| Chỉ số | Engine (`engine.js`) | Backend | Lệch |
| --- | --- | --- | --- |
| Ngày | ngày mô phỏng từ 06:00 (`DAY0`) | ngày Việt Nam: số đếm trọn ngày (00:00–24:00); độ sẵn sàng và byHour từ 06:00 | đơn tạo 00:00–06:00 được đếm |
| "Trong ngày" (Tổng quan, Hiệu suất) | mọi đơn trong `S.tasks` (mô phỏng chỉ có một ngày) | đơn tạo hôm nay, đóng hôm nay, hoặc còn mở từ ngày trước | đơn chuyển từ hôm trước vẫn hiện (vd. NV-0110 quá hạn) |
| Xong | `completed` | `COMPLETED` + `COMPLETED_BY_HUMAN` | giao tay tính là xong. Riêng Hiệu suất robot (28/12/2026): `done` chỉ là `COMPLETED`, giao tay đếm riêng ở `byHuman` và tính là việc robot không làm được |
| Trễ | `isLate`: giao ≥ hạn + 60 s | như engine; lúc giao = lúc robot tới khoa (`ArrivedAt`), không có thì `CompletedAt` | – |
| Nguyên nhân trễ | INCIDENT → WAIT_ROBOT → WAIT_PLAN → TRANSIT | như engine: sự cố gắn đơn/chuyến; từng `DispatchPlanTask` `WAITING`; chờ phát lệnh dài hơn thời gian giao | – |
| Quãng đường | đo khi robot chạy | dự kiến: `DispatchPlanTrip.EstimatedDistanceM`; chuyến không có kế hoạch (định kỳ) lấy độ dài đường home → điểm dừng → home trên đồ thị bản đồ; chỉ chuyến `COMPLETED` | không phải quãng đường đo |
| So với xếp tuần tự (báo cáo, từ 28/12/2026) | ước theo mét của lô | `plans`: thời gian chạy và phút trễ của đúng những đơn lô đó chở, xếp theo thứ tự tạo; mét chỉ ghi kèm | trước đó so bằng mét nên AI trông như thua (vd. L-151: 155 m so với 101 m), dù AI tối ưu thời gian |
| Độ sẵn sàng | thời gian lỗi, mất kết nối, bảo trì trong mô phỏng | cửa sổ max(06:00, ngày tạo robot) → bây giờ; lỗi từ telemetry (`ERROR`, kể cả dòng cuối trước 06:00); bảo trì, tạm ngưng từ nhật ký lệnh + telemetry; mất kết nối từ sự cố `DISCONNECTED` (robot mất kết nối không có sự cố mở thì tính từ `LastHeartbeatAt`); robot "Chờ kết nối" → trống | robot không chạy Webots cả ngày có sẵn sàng 0 % (robot F3 khi chỉ mở F2) |
| Điểm | `mkScore` 0,4/0,25/0,35, đổi trọng số | như engine, làm tròn AwayFromZero | – |
| Robot đã xoá | `retired` mọi tầng | đếm mọi robot `DecommissionedAt` (mọi tầng) | – |
| Ngày mẫu | `histDay` sinh ngẫu nhiên có hạt | không có, `sampleDays = 0` | ngày không có dữ liệu là 0 |
| `groupBy` (docs/02) | – | bỏ: màn chỉ gộp theo ngày | – |

**Chạy thật (Webots F2, Local; một tab, người dùng đăng nhập từng tài khoản):**

| Việc | Kết quả |
| --- | --- |
| Operator1 tạo YC-1050, YC-1051 (NV-1058, NV-1059, hạn +30 phút) và phát lô **L-151** (script, mật khẩu đọc trong tiến trình) | MED-01, MED-02 giao xong trên Webots; SC-20 đổi realtime, đúng hạn 2/2 |
| SC-20 so với SELECT READ ONLY | 20 nhiệm vụ, 18 xong, 1 thất bại, chạy/chờ 0/1, 1 quá hạn (NV-0110), 2 sự cố mở / 24 trong ngày: khớp; "Xem sự cố" mở `/incidents?id=SC-129` |
| SC-21 7 ngày, 30 ngày | 38 nhiệm vụ, 17 lô (9 hôm nay, AI 1714 m / 1646 m), 38 sự cố, Khoa Hô hấp trễ 1/1: khớp SELECT; không có câu dữ liệu mẫu |
| Xuất từ web | Nút .xlsx tải file 30 ngày (07/11–06/12), 4 sheet. Mẫu `D:\RMMS\_logs\RMMS_bao-cao-van-hanh_20261206-1618.csv` (BOM, CRLF 8/8 dòng, 18 cột mọi dòng) và `.xlsx` (mở lại bằng `xlsx`, đủ 4 sheet) |
| SC-23 | 9 robot, điểm TB 82, lọc F3 đúng, "Không gồm 1 robot đã xoá"; MED-01 96 điểm khớp SC-14 |
| SC-22 | 17 lô; lô cũ ghi "30/11 08:27"; mở L-151 hiện NV-1058, NV-1059 với chip trạng thái |
| Phân quyền | Operator gõ `/dashboard`, `/reports/operations`, `/dispatch/history` bị đưa về Bản đồ; API trả 403 `FORBIDDEN`; Operator2 xem `GET /plans/L-151` (F2) trả 403 `FLOOR_FORBIDDEN` |
| Màn đăng nhập real | Ảnh tĩnh tầng 2; không tải `legacy/engine`, `mocks/server` |

Cùng thao tác với `VITE_USE_MOCK=true` (Supervisor1): số của SC-20, SC-21 (7 và 30 ngày), SC-23 (tất cả, F3) khớp `todayStats`,
`fleetState`, `repAgg(rangeDays(n))`, `fleetStats`; SVG biểu đồ cột và đường khớp từng nét với `colChart`, `lineChart` của engine;
tooltip, lọc tầng, mở lô, chuyển sang chi tiết robot chạy; CSV mock đạt BOM, CRLF, 18 cột; XLSX mock 4 sheet; `format=pdf` trả
"Chỉ xuất được báo cáo dạng .csv hoặc .xlsx".

**Mock khác backend (chấp nhận):**
- Mock có ngày mẫu (`sampleDays`), backend không.
- CSV: ngày mock `dd/MM`, backend `dd/MM/yyyy`.
- Chip nhiệm vụ của lô: backend chưa có biến thể "chờ xác nhận", "giao tay bởi…", "lấy nhầm".
- Robot SC-20: mock lấy `jobs` theo engine (`robotJob`); backend lấy chuyến `DISPATCHED`/`IN_PROGRESS` và điểm dừng đầu chưa xong,
  robot đang về trạm sau giao chỉ ghi "Giao hàng".

**Test:** backend **245/245** (thêm `SupervisorReportTests`: quyền, ân hạn 60 s, gộp ngày VN và nguyên nhân trễ, CSV/XLSX và chặn
công thức, điểm và độ sẵn sàng bỏ thời gian tạm ngưng, `/plans/{code}`; `FloorMapAdminTests` phát hành liên tiếp); frontend build,
lint sạch. Lần chạy cuối phiên ở mục cuối.

**Dữ liệu test còn lại trong Local:** YC-1050, YC-1051, NV-1058, NV-1059, lô L-151 và hai chuyến của nó (vận hành bình thường).

**Rà soát cuối giai đoạn 7:**
- Không còn `useSim`, `SimUi`, `data-act`, `legacy/engine` trong `src/features`, `src/components`; còn `src/routes/AppRoutes.jsx`
  gọi `setSimNavigator` (cầu nối nhỏ, engine vẫn nạp động) và `AuthLayout.jsx` nạp engine **chỉ ở mock**. Không còn việc lớn phải
  ghi lại.
- Bảng màn × vai trò, thử ở real mode ngày 06/12/2026 (Local, Webots F2). "Real" = mở màn, có dữ liệu, không báo lỗi, không lỗi
  console của app (lỗi "message channel closed" là của extension Chrome); thao tác ghi của từng màn đã kiểm ở phiên tương ứng.
  "—" = vai trò không có màn này.

| Màn | Admin | Operator F2 | Operator F3 | Supervisor | Thao tác đã chạy thật ở |
| --- | --- | --- | --- | --- | --- |
| SC-01 Đăng nhập | real | real | real | real | 5a |
| SC-02 Người dùng & vai trò | real | — | — | — | 5a |
| SC-03 Tầng & bản đồ | real | — | — | — | 7a |
| SC-04 Vị trí & điểm dừng | real | — | — | — | 7a |
| SC-05 Robot | real | — | — | — | 7b |
| SC-06 Loại nhiệm vụ & luật | real | — | — | — | 7c |
| SC-07 Nhật ký hoạt động | real | — | — | real | 7c |
| SC-08 Danh mục hàng | real | — | — | — | 7c |
| SC-10 Tạo nhiệm vụ | — | real | real | — | 5b |
| SC-11 Điều phối | — | real | real | — | 5c |
| SC-12 Hàng chờ | — | real | real | real | 5b |
| SC-13 Bản đồ trực tiếp | — | real | real | real | 5c |
| SC-14 Chi tiết robot | — | real | real | real | 7b |
| SC-15 Lịch định kỳ | — | real | real | real | 7d |
| SC-16 Cảnh báo & sự cố | — | real | real | real | 5d, 6b |
| SC-17 Chuyến đang chạy | — | real | real | real | 5c |
| SC-18 Trạm sạc | real | real | real | real | 7a, 7d |
| SC-19 Lịch sử nhiệm vụ | — | real | real | real | 7d |
| SC-20 Tổng quan | — | — | — | real | 7e |
| SC-21 Báo cáo vận hành | — | — | — | real | 7e |
| SC-22 Lịch sử điều phối | — | — | — | real | 7e |
| SC-23 Hiệu suất robot | — | — | — | real | 7e |
| DEMO Tin nhắn MQTT | real | — | — | — | 7c |

Không có màn SC-09 trong code. Operator F3: mọi màn chỉ mới **mở** ở real mode; thao tác ghi trên tầng 3 (tạo, phát lệnh, chuyến
trên Webots F3) chỉ có xUnit, vì Webots chỉ chạy F2.

**Chưa kiểm:**
- Thao tác ghi của Operator2 trên tầng 3 ở real mode (Webots F3 không chạy).
- SC-20 khi có robot pin thấp và sự cố mở do robot (chỉ có sự cố lịch quá hạn); nút "Xem hàng đợi", "Xem bản đồ" chỉ thử ở mock.
- Tooltip biểu đồ ở real mode (cùng component, đã thử ở mock); biểu đồ đường 30 ngày ở real có rất ít điểm.
- Hộp xin phép tải nhiều file của Chrome: lần bấm .xlsx thứ hai liên tiếp ở mock không ra file (đã kiểm nội dung xlsx mock trong trang).
- Đổi mật khẩu, quên mật khẩu ở real mode trong phiên này.

### 3.17 Việc còn lại cho Giai đoạn 7

**15 màn kiểu B** (đọc thẳng mô phỏng qua `useSim`, phải chuyển sang kiểu A):

| Nhóm | Màn | File |
| --- | --- | --- |
| Admin | ~~SC-03 Tầng, SC-04 Vị trí~~ (xong 7a), ~~SC-05 Robot~~ (xong 7b), ~~SC-06 Loại nhiệm vụ & luật, SC-08 Danh mục hàng, SC-07 Nhật ký, Tin nhắn MQTT~~ (xong 7c) | – |
| Operator | ~~SC-14 Chi tiết robot~~ (xong 7b), ~~SC-15 Lịch định kỳ, SC-18 Trạm sạc, SC-19 Lịch sử nhiệm vụ~~ (xong 7d) | – |
| Supervisor | ~~SC-20 Tổng quan, SC-21 Báo cáo vận hành, SC-22 Lịch sử điều phối, SC-23 Hiệu suất robot~~ (xong 7e) | – |

**Hết màn kiểu B** (7e): không trang nào còn import `sim/useSim`, `sim/SimUi` hay dùng `data-act`. `src/sim/useSim.js`, `SimUi.jsx`
giữ lại theo luật CLAUDE.md nhưng không màn nào dùng; `src/sim/engine.js` chỉ còn là cầu nối điều hướng cho engine ở mock và màn
đăng nhập mock. Engine và mock server chỉ được nạp động khi `VITE_USE_MOCK=true` (bundle real: chunk chính không chứa `pgDash`,
`mapSVG`).

**46 API** cho các màn này: bảng 1.8, đã đủ (7e thêm `GET /reports/robot-performance` và `GET /plans/{code}`). Trước 7e còn **thiếu 1** (`GET /reports/robot-performance`; `GET /dev/mqtt-messages` đã thêm ở 7c;
`DELETE /floors/{code}`, `DELETE /locations/{code}` đã thêm ở 7a); lệch `/schedules` và `/charging-sessions` đã sửa ở 7d. (Cạnh dùng GUID và bảo trì tầng chưa được xét: đã sửa ở 7a. Route robot theo GUID và vòng đời không gửi MQTT: đã sửa ở 7b.) `charge` và `run` lịch đã hết hỏng (6c).

Robot Webots dùng ngưỡng pin cố định 15/10 %, không theo cấu hình “Pin thấp” (chốt ở 7c); muốn đồng bộ phải nâng hợp đồng MQTT.

Việc khác còn mở: WRONG_SLOT, CONGESTION, WRONG_WAY, NO_ROUTE, MEET chưa có từ Webots; robot tránh nhau (B7); điểm chờ hàng chờ
cập nhật theo giờ và báo quá hạn (docs/05 mục 6); `rmms/v1/+/alert`; các mục docs/05 mục 9 cần chốt với nhóm.

**Script SQL chưa chạy** (theo `BE/docs/database-setup.md`):

| Database | Chưa chạy |
| --- | --- |
| Bản thử Supabase (`DefaultConnection`) | 026, 027, 028 |
| Database chung (`SharedConnection`, chỉ đọc với Claude) | 016, 017, 018, 019, 020, 021, 022, 023, 024, 025, 026, 027, 028 (và Seeder không chạy) |

Code nhánh hiện tại cần 016–021, 023–028: chạy script trước khi triển khai code lên database nào.

## 4. AI scheduler

**Đã nối ở phiên 6a (xem 3.12).** Hợp đồng `contracts/ai-api.md` **v0.2** (repo Simulator-AI) theo engine.js; bảng khảo sát cũ đã xử lý như sau:

| Mục | Trước 6a | Sau 6a |
| --- | --- | --- |
| Ưu tiên, trọng số | URGENT/NORMAL; code 3/2/1 | NORMAL/HIGH/URGENT, 6/3/1 (`config.priorityWeight`) |
| Mục tiêu | phút trễ × trọng số + mét ÷ 100 | hai tầng như `better()`: trễ = Σ w·max(0, giao − (hạn + GRACE 60 s))/60 trước, rồi Σ w·giao/60 + β 0,005 × mét |
| BR-10 | `onePickupPerTrip` mặc định false | mặc định true; backend vẫn kiểm lại |
| BR-11, BR-13 | có | = |
| BR-12 | không | mỗi lần gọi một tầng |
| Chuyến | không về trạm, hạn mặc định cho đơn không hạn, xếp hàng ở điểm lấy, kiểm pin cả chuyến | nhà → điểm lấy → các khoa → nhà; đơn không hạn không trễ; xếp hàng và pin cả chuyến thành tuỳ chọn, mặc định tắt như engine |
| Đơn chưa giao được | không tính | ước giờ giao theo hàng robot như `evaluate()` (`busyRobots`, NEXT_ROUND 600 s, 7200 s khi không có robot) |
| Thứ tự giao | chèn | vét cạn khi ≤ 5 đơn như `bestSeq` |
| `distances` | – | backend gửi từ `MapRoutes` (Dijkstra, bỏ cạnh khoá) |
| Thời gian dừng | 30 s | `serviceSeconds` 60 (Webots: tuỳ cấu hình) |

Dự phòng (quyết định 16): `POST /plan` lỗi mạng, quá `Ai:TimeoutSeconds` (5 s), mã lỗi, JSON sai, hoặc kế hoạch phạm BR-10/11/13 hay trùng đơn → `Fallback` (BR-15), nguồn `FALLBACK`, một sự cố `AI_DOWN` (đã có sự cố mở thì không tạo thêm). `Ai:BaseUrl` rỗng → dự phòng, không tạo sự cố. `aiDown` của `/dev/state` → không gọi AI, như AI không trả lời. Không gọi HTTP khi đang giữ transaction. `GET /health` chưa dùng. Lần sau AI trả kế hoạch dùng được thì sự cố `AI_DOWN` đang mở tự đóng (3.13).

## 5. Cách chạy trên Windows

### 5.1 Máy hiện tại

| Thành phần | Trạng thái |
| --- | --- |
| Mosquitto | Cài ở `D:\Mosquitto\`, service `mosquitto` **đang chạy**, tự khởi động, nghe 127.0.0.1 và ::1, cổng 1883. Không có trong PATH |
| Webots | R2027a ở `%LOCALAPPDATA%\Programs\Webots` (24/12/2026; trước đó R2025a ở `D:\Webots\`). Không có trong PATH, `dev-up` tự tìm |
| .NET SDK | 8.0.428 (khớp `global.json`), 9.0.301 |
| Node | 22.16.0 |
| Python | 3.14.5, bản WindowsApps. Có `paho-mqtt` 2.1.0, Pillow 13.0.0 (cài 05/12/2026, chỉ cần khi sinh lại world). Webots cấu hình lệnh `python`, chạy đúng bản 3.14.5 này: đủ thư viện |
| Docker | Có client; Docker Desktop đang tắt (30/11/2026) |
| PostgreSQL client | `pg_dump`, `psql`, `pg_restore` 17.12 ở `C:/Program Files/PostgreSQL/17/bin` (không trong PATH, không có service server) |
| supabase CLI | Không có |

### 5.2 Lệnh

**Chạy cả hệ thống** (chạy nền, log và file pid ở `D:\RMMS\_logs`, ngoài các repo):

```
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1 -Webots F3        # kèm Webots tầng 3; -Webots F2,F3 mở cả hai
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-up.ps1 -Db Supabase      # database bản thử qua pooler; mặc định -Db Local (Docker rmms-pg, 3.14)
powershell -ExecutionPolicy Bypass -File D:\RMMS\dev-down.ps1
```

- `dev-up`: kiểm service Mosquitto (tắt thì thử bật, cần quyền Administrator), rồi chạy backend, AI, frontend. Với `-Db Local` (mặc định) bật container `rmms-pg` và dùng `LocalConnection`; `-Db Supabase` dùng `DefaultConnection`. Không khởi động backend nếu chuỗi được chọn trùng `SharedConnection`, thiếu chuỗi được chọn, hoặc có biến môi trường ghi đè chuỗi kết nối. Thiếu `SharedConnection`: `-Db Supabase` dừng; `-Db Local` cảnh báo rồi chạy tiếp nếu `LocalConnection` trỏ vào `127.0.0.1`/`localhost` (06/12/2026, cho bạn trong nhóm không có chuỗi database chung; nạp database bằng `tools/rmms-dev/db-import.ps1`, docs/07 mục 3). Phần nào cổng đã bận thì không chạy thêm. Thiếu `node_modules` thì tự `npm install`.
- Biến đặt sẵn cho backend: `Mqtt__Enabled=true`, tài khoản MQTT, log SQL của EF mức Warning. `VITE_USE_MOCK` đọc từ `.env.local` của frontend (không có file thì là mock).
- Mật khẩu MQTT: lần chạy đầu `dev-up` sinh ngẫu nhiên vào `_secrets\mqtt.json` (ngoài các repo) và cấu hình Mosquitto với ba tài khoản: `rmms-backend`, `rmms-sim` (robot, không gửi được `order`), `rmms-viewer` (chỉ đọc).
- Webots được tìm theo `WEBOTS_HOME`, registry, `%LOCALAPPDATA%\Programs\Webots`, `C:\Program Files\Webots`, `D:\Webots`. Không thấy thì `dev-up` báo lỗi rõ, còn web, backend và AI vẫn chạy.
- `RMMS_PG_CONTAINER`: dùng một container Postgres khác `rmms-pg` (cùng cổng 55432) để thử mà không đụng dữ liệu đang có.
- `-Webots`: mỗi tầng một cửa sổ Webots (`--batch --mode=realtime`, chạy ngay, không có hộp thoại chặn), đặt `RMMS_LOG=1` nên log controller ở `sim/simulator/logs/<robot>.log` và `NURSE-<tầng>.log`. Tầng đã mở thì không mở thêm.
- `dev-down`: chỉ dừng tiến trình do `dev-up` chạy (khớp PID và giờ bắt đầu), gồm cả Webots mở bằng `-Webots`. Giữ service Mosquitto; Webots mở tay thì tự đóng. Container `rmms-pg` chỉ bị `docker stop`, dữ liệu giữ trong volume. Log bị ghi đè ở lần `dev-up` sau.
- `_logs\mqtt.log` là mọi tin `rmms/#`.
- **Chạy Webots kèm backend là có ghi vào bản thử** (xem B3 ở 3.4); chạy ngắn, xong thì đóng Webots.

Chạy từng phần:

| Phần | Thư mục | Lệnh | Cổng |
| --- | --- | --- | --- |
| MQTT | – | Đã chạy sẵn. Xem tin: `& 'D:\Mosquitto\mosquitto_sub.exe' -t 'rmms/#' -v` | 1883 |
| Backend | repo BE | `dotnet run --project RobotMissionMS.Api --launch-profile http` | 5224 (profile https: 7256) |
| AI | repo sim | `python ai-scheduler/server.py` | 8000 |
| Frontend | capstone-project | `npm install` rồi `npm run dev` | 5173 |
| Webots | repo sim | `& '<thư mục Webots>\msys64\ucrt64\bin\webotsw.exe' simulator\worlds\rmms_F2.wbt` (R2025a: `mingw64` thay cho `ucrt64`; hoặc `rmms_F3.wbt`; thêm `--mode=pause` để mở ở trạng thái dừng), bấm ▶. Hai tầng chạy cùng lúc được: client id robot là `webots-<mã robot>`, y tá là `webots-nurse-<tầng>` và chỉ nghe robot của tầng mình | – |
| Demo không cần backend | repo sim | `python demo/mini_backend.py` (`--offline --dry-run` để chỉ xem) | – |
| Gửi lệnh tay cho robot | repo sim, `simulator` | `python tools/send_order.py MED-01 F2-PHARM F2-WARD-A` (không tạo chuyến trong database) | – |
| Test AI | repo sim | `python -m unittest discover -s ai-scheduler/tests -v` | – |

### 5.3 Cấu hình

- **User Secrets của Api:** `ConnectionStrings:DefaultConnection`, `Jwt:Issuer`, `Jwt:Audience`, `Jwt:SigningKey` (Base64, ≥ 32 byte). Tuỳ chọn `Jwt:AccessTokenMinutes`, mặc định 30. Thiếu thì API không khởi động.
- **Database (A13):** `Database:LockTimeout` (mặc định 5 s), `Database:IdleInTransactionTimeout` (15 s), đặt bằng `SET LOCAL` đầu mỗi transaction vì pooler bỏ qua tham số khởi động.
- **MQTT backend:** `appsettings.Development.json` đã bật `Mqtt:Enabled`, localhost:1883. Simulator dùng `MQTT_HOST`, `MQTT_PORT`, mặc định 127.0.0.1:1883, và `MQTT_USER`, `MQTT_PASS` khi broker có mật khẩu (`dev-up` tự đặt). Chỉ dùng trên máy phát triển.
- **Docker compose** của backend cũng mở 1883. Chỉ chạy **một** broker: muốn dùng Docker thì phải dừng service trước.
- **World:** chuẩn `sim/simulator/worlds/rmms_F2.wbt` (khai báo R2023b; **đã chạy được** bằng R2025a và R2027a). `webots/worlds/hospital_f2.wbt` (R2025a) chỉ để tham khảo.
- **Frontend:** chưa có proxy `/api`, `/hubs`; nối thật cần thêm proxy tới 5224 và `.env.local` với `VITE_USE_MOCK=false`.
- **Sinh lại bản đồ:** `fe_to_map.py` trỏ sẵn đường dẫn máy khác; đặt biến `FE_ENGINE` tới `capstone-project\src\legacy\engine.js`.
- README simulator nhắc các task VS Code nhưng repo không có `.vscode`.
- `database-setup.md` ghi 24 bảng, "chưa triển khai API": đã cũ.

### 5.4 Kết quả chạy thử (30/11/2026)

| Phần | Kết quả |
| --- | --- |
| `dev-up`, `dev-down` | Bật, tắt, bật lại, bật khi đang chạy: đạt |
| Backend | swagger 200; `/health/database` = connected; đăng nhập `Admin12345` 200 |
| MQTT | `mosquitto_sub -t "rmms/#" -v` nhận tin |
| AI | `/health` ok; `/plan` với mẫu trong `ai-api.md` 200; 55/55 test đạt |
| Frontend | `http://localhost:5173` trả 200 (mock); chưa thao tác giao diện |
| Webots → MQTT | 5 robot F2 gửi `state`, `connection` ONLINE; MED-01 chạy hết lệnh tay PHARM → WARD-A → về trạm, có SLOT và STOP_DONE. Kill Webots thì cả 5 có OFFLINE (last will) |
| Webots → backend | `GET /robots`: `isConnected=true`, vị trí và pin có đổi, nhưng **trễ** (B1). **`status`/`displayState` không đổi** theo robot (B2). Robot dừng gửi thì về `isConnected=false`, cũng trễ (B1) |
| Ghi telemetry | Dòng có đủ IDLE, MOVING, AT_STOP, RETURNING, CHARGING |

---

## 6. Câu hỏi cần trả lời trước khi code

Đã trả lời: xem **6.3 Quyết định đã chốt**.

### 6.1 Từ docs/05 mục 9

| # | Câu hỏi | Khuyến nghị |
| --- | --- | --- |
| 1 | Giờ `HH:MM` hay ISO? | API màn A trả `HH:MM` giờ Việt Nam; DB lưu UTC; SignalR và API nội bộ dùng ISO |
| 2 | Trường hiển thị do ai trả? | Backend trả, theo `dto.js` |
| 3 | `displayState` chi tiết? | Backend tính từ telemetry mới nhất |
| 4 | `messages` kèm response? | Trả kèm; thông báo tự sinh đẩy qua SignalR `toast` |
| 5 | Phân trang? | Theo mock cho màn A; `{items,page,pageSize,total}` cho màn B |
| 6 | Không có kế hoạch nháp? | 204 (`apiClient.js` đã đổi thành null) |

### 6.2 Phát sinh

| # | Câu hỏi | Khuyến nghị |
| --- | --- | --- |
| 7 | Schema theo EF/FinalDB hay DBML v2? | EF/FinalDB; DBML v2 chỉ tham khảo |
| 8 | ID công khai là mã (MED-01, NV-…, username) ở mọi API? | Có; GUID chỉ nội bộ |
| 9 | Baseline trước 001 rồi chạy 001–015, hay gộp? 004 vào Seeder? | Baseline trước 001; chuyển dữ liệu 004 vào Seeder |
| 10 | Mã lỗi: sửa `ApiError.js` đọc `type`? | Có, và backend thêm `detail` tiếng Việt |
| 11 | Simulator-AI làm chuẩn, topic `event`? | Có |
| 12 | `path` do backend tính? | Có; dùng chung Dijkstra với AI |
| 13 | Giao xong robot tự về trạm? Hàng hụt về điểm lấy? | Tự về trạm; hàng hụt thì có điểm RETURN trước |
| 14 | RESUME chạy tiếp hay đứng chờ? | Chạy tiếp |
| 15 | F3 có world Webots không? Mẫu XN chỉ F2? | Demo F2 trước; XN chỉ F2 |
| 16 | Trọng số AI, lúc gọi, lưu điểm? | 6/3/1 và β theo frontend; gọi khi Operator lập và khi robot rảnh; có lưu |
| 17 | Đồng hồ demo (tốc độ, tạm dừng)? | Bỏ khi chạy Webots |
| 18 | Mật khẩu tạm hết hạn, khoá sau nhiều lần sai? | Chưa làm |
| 19 | Trạng thái ngăn: bảng riêng hay suy từ telemetry? | Bảng riêng, cập nhật từ `event` |
| 20 | Thêm ZoneId vào nhật ký cho `/events`? | Có |
| 21 | Mẫu Excel theo mock hay backend? | Theo mock; parser nhận cả hai kiểu tiêu đề |
| 22 | Bật RLS cho toàn bộ bảng Supabase? | Có; backend nối trực tiếp, trình duyệt không cần |
| 23 | Tài khoản seed: mật khẩu mẫu đặt ở đâu? | Biến cấu hình; không ghi trong code |
| 24 | Bộ số của prototype (docs/01 mục 12) đã chốt chưa? | Cần nhóm xác nhận |
| 25 | Telemetry lưu bao lâu, mấy giây một dòng? | 5 giây, giữ 30 ngày |

### 6.3 Quyết định đã chốt (30/11/2026)

**Khi mục này khác với phần khảo sát ở trên, mục này thắng.** Số thứ tự theo câu hỏi ở 6.1 và 6.2.

| # | Quyết định |
| --- | --- |
| 1 | API màn A trả `HH:MM` giờ Việt Nam; DB lưu UTC; SignalR và API nội bộ dùng ISO 8601 |
| 2 | Backend trả trường hiển thị theo `dto.js`, **chỉ ở DTO tương thích của Api (`Contracts/Frontend*`)**; không đưa vào entity hay Business |
| 3 | `displayState` do backend tính từ telemetry mới nhất (dữ liệu trong bộ nhớ, xem câu 25) |
| 4 | Trả `messages` kèm response; thông báo tự sinh đẩy qua SignalR `toast` |
| 5 | Phân trang theo mock cho màn A; `{items,page,pageSize,total}` cho màn B |
| 6 | Không có kế hoạch nháp: 204 |
| 7 | Theo EF/FinalDB. **Bỏ DBML v2** (file đã xoá khỏi `docs/`) |
| 8 | API dùng mã công khai (MED-01, NV-…, username); GUID chỉ dùng nội bộ |
| 9 | **Đổi kế hoạch:** chép database chung sang project riêng, xem bên dưới |
| 10 | Sửa `ApiError.js` đọc `type`; backend thêm `detail` tiếng Việt |
| 11 | **Simulator-AI là chuẩn**, giữ topic `event`. Thư mục `webots/` trong backend **chỉ để tham khảo**: không chạy, không phát triển tiếp |
| 12 | Backend tính `path` bằng Dijkstra, dùng chung với AI |
| 13 | Như mock: giao nốt các điểm còn lại → đem hàng hụt về điểm lấy (RETURN, **Giai đoạn 6**) → về trạm |
| 14 | RESUME chạy tiếp lệnh đang dở |
| 15 | Demo F2 trước. Mẫu xét nghiệm chỉ ở F2. **F3 đã có world** `rmms_F3.wbt` (05/12/2026, xem 3.10); chạy riêng hoặc cùng F2, mỗi tầng một Webots |
| 16 | Trọng số và β theo frontend (6/3/1, β 0,005). Gọi AI khi Operator lập kế hoạch và khi robot rảnh (giống `plan.drafted`). Có lưu điểm AI |
| 17 | Bỏ đồng hồ mô phỏng của backend khi chạy Webots. Frontend ẩn nút tốc độ/tạm dừng khi `VITE_USE_MOCK=false`. Giữ `/dev/scenarios` ở Development nếu làm được qua Webots (cần cho demo) |
| 18 | Chưa làm hết hạn mật khẩu tạm và khoá sau nhiều lần sai |
| 19 | Trạng thái ngăn: bảng riêng, cập nhật từ `event` |
| 20 | Thêm `ZoneId` vào nhật ký |
| 21 | Mẫu Excel theo mock; parser nhận cả hai kiểu tiêu đề |
| 22 | Bật RLS cho mọi bảng |
| 23 | Mật khẩu tài khoản mẫu đọc từ User Secrets (`Seeder:DefaultPassword`), không ghi trong code. Tên tài khoản: `Admin12345` (Admin cố định), `Supervisor1`, `Operator1` (F2), `Operator2` (F3), `Operator3` (F2, đang khoá) |
| 24 | Tạm dùng bộ số của frontend. **Đây là giả định, chờ nhóm xác nhận** (danh sách ở docs/01 mục 12) |
| 25 | Vị trí trực tiếp đẩy qua SignalR **từ bộ nhớ**. Database chỉ ghi khi đổi trạng thái, và **tối đa một dòng mỗi 30 giây mỗi robot**; giữ 7 ngày |
| 26 | Điểm giao trong `order` MQTT là `DELIVER`; vẫn nhận `DROP` nếu gặp. Database, API và frontend giữ `DROP` |

#### Câu 9: nguồn database

- `ConnectionStrings:SharedConnection` = database chung của nhóm, **CHỈ ĐỌC**. `ConnectionStrings:DefaultConnection` = project Supabase riêng.
- Giai đoạn 2 chép nguyên schema và dữ liệu từ chung sang riêng, **trừ dữ liệu bảng `RefreshTokens`**.
- `database/scripts/000_baseline_schema.sql` = **schema dump thật** của database chung, không viết từ model.
- **Dựng database mới:** chạy `000`, rồi `016` trở đi. Không chạy 001–015.
- **Database đã có:** chỉ chạy `016` trở đi.
- Dữ liệu của 004 chuyển vào Seeder.

Cách chạy trên chỉ đúng nếu database chung đã có **đủ** 001–015. Nếu thiếu script nào, phần thiếu phải đưa vào `016`.

**Kết quả kiểm tra database chung (30/11/2026, transaction READ ONLY, chỉ catalog và số đếm):**

| Mục | Kết quả |
| --- | --- |
| Phiên bản | Postgres 17.11, dung lượng 20 MB. Đích 17.12 → dùng client **17** |
| Script 001–015 | **Đủ.** Mọi bảng, enum, cột, ràng buộc, index mà các script tạo đều có tên trong database. Đã xem định nghĩa CHECK lệnh outbox (013), CHECK telemetry (012), index và cột sạc (011); các ràng buộc khác mới đối chiếu theo tên |
| 004 (dữ liệu) | Đã chạy: 16/16 mặt hàng có kg, 5 điểm lấy, tải MED 5/20 và SUPPLY 10/30. `SpeedMs` của 4 loại và tải của WASTE, CLEAN vẫn trống |
| Bảng, enum | 38 và 29, khớp model. Không thấy cột nào của entity bị thiếu (so theo tên) |
| Dữ liệu nền | Roles 3, Users 2, Zones 2, Locations 50, ChargingStations 8, Items 16, MissionTypes 5, RobotTypes 4, SystemSettings 20, MapVersions 2 (60×10 m), MapNodes 50, MapEdges 48, Robots 1 |
| Dữ liệu vận hành | ActivityLogs 43, TelemetrySnapshots 517, RefreshTokens 28, PasswordResetRequests 2, RobotCommandOutbox 4. **Missions, Trips, Batches, Requests, Alerts, kế hoạch, lịch, sạc: 0** |
| Outbox | 2 STOP, 2 RESUME, đều **SENT**: không có lệnh chờ gửi |
| RLS | Đã bật ở cả 38 bảng, 0 policy; `anon`/`authenticated` không có quyền SELECT |
| Khác | 1 function `rls_auto_enable` cùng event trigger `ensure_rls`; 0 trigger bảng, 0 view; 2 sequence (ActivityLogs, TelemetrySnapshots) phải đặt lại giá trị sau khi chép |
| Mã vị trí | Vẫn là mã cũ `F2-CHARGE-MED`, `F2-WASTE-01`, `F2-CORRIDOR-01` (lỗi A7) |
| Hai chuỗi kết nối | Khác database. `DefaultConnection` trỏ đúng project MCP đang nối |

Kết luận: `000` (dump thật) đã gồm 001–015, nên thứ tự "000 rồi 016+" dùng được. Event trigger không thuộc schema nên `pg_dump -n public` **không lấy** `ensure_rls`; `000` giữ RLS của 38 bảng, còn bảng mới trong 016+ phải tự `ENABLE ROW LEVEL SECURITY`.

#### Công cụ dump

`pg_dump` phải **cùng hoặc mới hơn** phiên bản chính của server nguồn, nên chốt sau khi biết phiên bản database chung. Docker Desktop đang tắt. Các cách, theo thứ tự khuyên dùng:

| Cách | Lệnh (NN = phiên bản chính) | Ghi chú |
| --- | --- | --- |
| A. Bộ cài PostgreSQL qua winget, chỉ chọn Command Line Tools | `winget install --id PostgreSQL.PostgreSQL.NN --source winget --interactive` | Bỏ chọn PostgreSQL Server, pgAdmin, Stack Builder. Không dùng chế độ im lặng vì sẽ cài cả server |
| B. Bản zip của EDB, giải nén vào thư mục riêng | – | Không cài service, dễ xoá |
| C. Docker `postgres:NN` | – | Phải bật Docker Desktop |

Dump qua Session pooler cổng 5432 (không dùng Transaction pooler 6543), schema `public`, `--no-owner`. Chuỗi kết nối nạp từ User Secrets vào biến môi trường của tiến trình con, không ghi trên dòng lệnh. Kết nối nguồn đặt `default_transaction_read_only=on` nếu pooler cho phép.

Project đích (MCP, chỉ đọc): Postgres **17.12**, schema `public` **0 bảng**. Đã chọn **cách A, NN = 17** (30/11/2026).

#### Rủi ro khi chép dữ liệu, xử lý ở giai đoạn 2

1. **RobotCommandOutbox:** lúc kiểm không có dòng chờ gửi. Kiểm lại ngay trước khi chép; nếu có PENDING/PROCESSING thì backend sẽ gửi lệnh cũ xuống robot.
2. **RefreshTokens: ĐÃ CHỐT (30/11/2026): không chép dữ liệu bảng này** (vẫn giữ cấu trúc bảng); mọi bảng khác chép nguyên. Người dùng đăng nhập lại.
3. **TelemetrySnapshots** chỉ 517 dòng, chép được cả.
4. Dữ liệu có tài khoản thật và hash mật khẩu: file dump dữ liệu không được commit.
5. Mã vị trí và bản đồ chép sang vẫn mang lỗi A7. Seeder chỉ thêm, không sửa dòng cũ, nên đổi mã phải nằm trong script `016+`.
6. `000` dump từ Supabase có thể chứa GRANT/RLS của `anon`, `authenticated`; chỉ lấy schema `public`.
7. Enum, cột của `016+` phải tương thích với dữ liệu đã chép.

### 6.4 Thay đổi ở giai đoạn 2 (database, Seeder) và lý do

Trạng thái chạy: xem `docs/database-setup.md` của repo backend.

| Script | Thay đổi | Lý do (theo frontend) |
| --- | --- | --- |
| 016 | RLS và thu hồi quyền `anon`, `authenticated` | Câu 22. Hai role này có TRUNCATE trên 36/38 bảng của database chung (bản thử: 38/38); RLS không chặn TRUNCATE |
| 017 | `Locations.Rect*`, `MapVersions.CorridorY` | `locationDto.room`, `corridorY` của bản đồ |
| 017 | `RobotTypes.PayloadUnit`, `SlotLiters` | `payloadUnit` của CLEAN_BOT là L |
| 017 | `Items.CapacityLimitNote` | `limitedBy` là câu chữ; `CapacityLimitReason` chỉ có 3 mã nên giữ nguyên |
| 017 | `MissionTypes.Description`, `Robots.Note` | `description` của `/mission-types`; ghi chú robot |
| 018 | `Users.DeletedAt`, `IsFixed`, unique `lower(Username)` | Xoá mềm, Admin cố định, đăng nhập không phân biệt hoa thường |
| 018 | `ActivityLogs.ZoneId`, `EventKind`, `DisplayText` | Câu 20; `/events` lọc theo tầng và có nội dung tiếng Việt |
| 019 | enum `trip_kind`, `Trips.PlanId` | `tripDto.kind`; nối lịch sử điều phối với chuyến |
| 019 | `Missions.PartNo/PartCount/FailCount/OnboardSince/ReturnedAt/Version` | `part/parts`, `failCount`, `onboard` của `taskDto` (A10) |
| 019 | Hạn chờ ở `TripStops` | Bộ đếm A1, A2, A5 không mất khi khởi động lại |
| 019 | Bảng `RobotCompartments`, `MissionDeliveryAttempts` | Câu 19; `slots` của chuyến, lịch sử các lần giao |
| 020 | Mã SC-, L-, LD-, FILE- | Câu 8. Sequence bắt đầu từ 100; 1–99 dành cho demo |
| 020 | Điểm AI, phút trễ, giải thích; người xử lý, robot thay thế | Câu 16; `incidentDto.human`, `proposal.target` |
| 020 | `incident_action` thêm FAIL | Mock `incidents.js` có hành động FAIL |
| 021 | Telemetry nhận RETURNING; outbox thêm 8 lệnh | A5, mục 3.2 |
| 022 | Mã và tên vị trí, tên tầng (gạch dài), mô tả loại robot, TH-CEFT, TH-INSU, VT-TBANG, pin cảnh báo 20 | A7, mục 2.5. Frontend lấy tên ngắn của tầng từ phần trước dấu ` — ` |
| 023 | Unique tên đăng nhập chỉ cho tài khoản chưa xoá; mã `YM-` cho yêu cầu đặt lại | Mock cho tạo lại tên đã xoá; `resetRequestDto.id` ngắn |
| 024 | Sequence `NV-`, `YC-` (từ 1000), `NH-`, `DR-` (từ 100) | Câu 8: mã nhiệm vụ, yêu cầu, lô import và lô nháp như mock (NV-0112, YC-0048, NH-003, DR-001) |
| 024 | `BatchRows.QuantityText`, `PriorityText` | Bảng xem trước hiện đúng chữ đã gõ (0, "hai", "gấp"); số lượng 0 trước đây phạm CHECK và gây lỗi 500 |
| 024 | `Batches.HospitalFileId` | File bệnh viện chỉ thành "đã import" khi tạo nhiệm vụ (mock), CHECK của `HospitalFiles` không cho nối lô nháp |
| 024 | `SortOrder` ở Items, Locations, MissionTypes, RobotTypes | Thứ tự danh mục, ô chọn sẵn ở form và thứ tự robot giống mock |
| 025 | `TripCode_seq`, mặc định `Trips.TripCode` = `CH-…` | `tripDto.id` như mock (CH-100) |
| 025 | `DispatchPlans.CandidateRobotIds`, `BaselineLateCount` | `robotsAtPlan` của engine (chuyển đơn chỉ sang robot của nháp); `baseLateCount` |
| 025 | CHECK outbox: `DISPATCH_TRIP` không bắt `PlanId` | Chuyến định kỳ đi qua outbox (A6) |
| 022 | `DepartDelaySec`, `WaitTimeoutSec` của gom rác và lau: 10/180 → 0/0 | EF coi 0 là "chưa đặt" nên lưu giá trị mặc định; mapping đã thêm sentinel −1 |

Code kèm theo: entity và mapping cho các cột trên; bổ sung `HasPostgresEnum` cho 5 enum còn thiếu và giá trị QUEUED;
`RobotStateSubscriberWorker` nhận `RETURNING` (A5). `displayState` "về trạm" chưa trả ra API.

Giữ nguyên: `ColorHex` (validator đòi `#RRGGBB`; ánh xạ sang `var(--r-…)` ở `Contracts/Frontend*`), các bảng hệ thống, tên mọi cột cũ.

**Phát hiện thêm, chưa sửa:**

- ~~`ScheduleWorker` chạy bù mọi lịch đã qua giờ trong ngày khi API khởi động~~ Sửa ở 6c (3.16): không chạy bù, worker bật lại (database Local không còn lượt chạy tay WAITING_FOR_ROBOT nên không phải dọn).
- MED-01 chép từ database chung ở INACTIVE nhưng `AwaitingFirstConnection = false`, nên kết nối MQTT không đưa nó về AVAILABLE. `--demo` đặt lại.
- **(Đã sửa ở 5a, xem 3.6)** Backend lọc người dùng chưa xét `DeletedAt` và `IsFixed`; đăng nhập vẫn phân biệt hoa thường. Cột đã có, logic làm ở giai đoạn API.

---

## 7. Đề xuất nội dung `D:\RMMS\CLAUDE.md`

Đã duyệt và ghi vào `D:\RMMS\CLAUDE.md` ngày 30/11/2026, có bổ sung theo mục 6.3.

````markdown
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

## Quy ước
- Trả lời và viết giao diện bằng tiếng Việt.
- Trạng thái theo FinalDB, có dấu gạch dưới (`IN_PROGRESS`, `DELIVERY_FAILED`). Không đổi enum bằng `ToString().ToUpperInvariant()`.
- API trả mã công khai (MED-01, NV-…), GUID chỉ dùng nội bộ.
- Lỗi là ProblemDetails: mã ở `type`, câu tiếng Việt ở `detail`.
- Đổi hợp đồng MQTT hoặc AI: sửa cả code và file hợp đồng ở **cả hai** repo.
- Simulator-AI là chuẩn. Thư mục `webots/` trong backend chỉ để tham khảo, không chạy và không phát triển tiếp.
- Trường hiển thị (nhãn, màu) chỉ ở `Api/Contracts/Frontend*`, không đưa vào entity hay Business.
- Vị trí robot đẩy SignalR từ bộ nhớ; telemetry chỉ ghi DB khi đổi trạng thái và tối đa 30 giây một dòng mỗi robot, giữ 7 ngày.
- Làm trên nhánh riêng; không merge `main` khi nhóm chưa xem. Chỉ commit/push khi được yêu cầu.
- `VITE_USE_MOCK=true` phải luôn chạy được.
- Không báo xong khi chưa build và chạy thử; nêu rõ phần chưa kiểm.

## Luật bắt buộc
1. **Database chung của nhóm (`ConnectionStrings:SharedConnection`) CHỈ ĐỌC, không có ngoại lệ.** Chỉ SELECT trong transaction READ ONLY. Không chạy API, Seeder, script hay tool có ghi trên nó. Không dùng nó thay cho `DefaultConnection` hoặc ngược lại.
2. **Database:** không chạy INSERT, UPDATE, DELETE, TRUNCATE, DROP, ALTER, CREATE khi chưa được duyệt từng lần, kể cả qua Supabase MCP, psql, tool trong `database/tools`, hay Seeder (`--preview` cũng INSERT rồi rollback). Trước khi chạy: nêu tên script, việc nó làm và database đích.
3. **Schema:** mọi thay đổi là một file mới đánh số trong `database/scripts`, kèm Entities, DbContext và enum. Không sửa script đã chạy. Không dùng `EnsureCreated`, `Migrate`, `dotnet ef database update`. Dựng mới: `000` rồi `016` trở đi; database đã có: chỉ `016` trở đi.
4. **Bí mật:** không in, ghi log hay commit mật khẩu, chuỗi kết nối, khoá JWT, token. Không chạy `dotnet user-secrets list`, không hiển thị nội dung `secrets.json` (tool được tự nạp trong tiến trình). Không commit file dump dữ liệu. Chỉ báo "đã có" hoặc "chưa có".
5. **File sinh tự động:** không sửa tay `src/legacy/engine.js`, `simulator/map/*.json`, `simulator/worlds/*.wbt`.
````

---

## 8. Phần chưa kiểm

- **Cuối Giai đoạn 7 (06/12/2026):** xem bảng màn × vai trò và "Chưa kiểm" ở 3.22. Còn: thao tác ghi của Operator tầng 3 trên Webots F3; chạy lâu nhiều giờ; các script 026–028 trên bản thử và 016–028 trên database chung (chưa chạy).
- Giai đoạn 3 đã chạy API, MQTT, AI, Webots (mục 5.4). **Còn chưa kiểm:** frontend với `VITE_USE_MOCK=false` và thao tác trên giao diện; SignalR; luồng backend gửi `order` qua outbox và STOP/RESUME; AI gọi từ backend (chưa có); sự cố pin, mất mạng, hết giờ chờ (tạo sự cố: **Giai đoạn 6**); chuyến thật (**Giai đoạn 5, phiên 5c**); chạy lâu; `dev-up` khi service Mosquitto tắt hoặc thiếu `node_modules`; nhánh từ chối khi trùng SharedConnection.
- Chưa đọc hết: repository của backend (trừ một phần Auth, User), Robot/Item/Report/Floor/Map service, các project trong `database/tools`, phần giữa `planner.py`, `build_world.py`, `rmms_nurse.py`, các màn kiểu B và phần lớn `engine.js`. Nhận xét ở 1.8 chủ yếu dựa trên controller và DTO.
