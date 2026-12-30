# RMMS v8 – Danh sách API backend

Nov 10, 2026 · @Dinh Minh Tri

Danh sách API REST mà backend .NET cần có để chuyển [prototype v8.2](https://claude.ai/artifact/Sp1DBxdetWS9ZJKw4qMzr1) thành frontend ReactJS chạy thật. Mọi logic đang nằm trong prototype (chia ngăn, lập kế hoạch, xử lý sự cố, mô phỏng robot) chuyển sang backend; frontend chỉ hiển thị và gọi API. Nghiệp vụ chi tiết xem [RMMS v8 – Scope hệ thống](./01-scope-he-thong.md) và [RMMS v8 – Xử lý cảnh báo và sự cố](./03-xu-ly-canh-bao-su-co.md).

## 1. Quy ước chung

Tổng cộng **97 endpoint REST chia 10 nhóm (mục 2–11), 1 hub realtime SignalR, và 1 endpoint chỉ dùng khi demo**. Danh sách này là đề xuất; tên và trường có thể đổi khi nhóm backend thiết kế chi tiết.

- **Đường dẫn gốc:** `/api/v1`. JSON, tên trường camelCase. Thời gian theo ISO 8601 có múi giờ (`2026-11-10T09:30:00+07:00`). Bộ lọc `from`, `to` chỉ ghi ngày (`2026-11-10`) là ngày Việt Nam, tính cả ngày `to`.
- **Xác thực:** JWT Bearer. Access token 30 phút, refresh token 7 ngày.
- **Phân quyền:** theo vai trò `OPERATOR`, `SUPERVISOR`, `ADMIN`. Cột “Vai trò” trong các bảng dưới ghi vai trò được gọi; Supervisor được gọi mọi API `GET` của phần vận hành nhưng không được gọi API ghi.
- **Danh sách:** `?page=1&pageSize=20&sort=createdAt:desc`, trả về `{ items, page, pageSize, total }`.
- **Lỗi:** chuẩn ProblemDetails của ASP.NET: `{ type, title, status, detail, errors }`. Mã lỗi nghiệp vụ nằm trong `type`, ví dụ `BR-11_SLOT_FULL`, `BR-14_PLAN_LOCKED`, `TASK_NOT_PENDING`.
- **Ghi đồng thời:** kế hoạch nháp có `version` (mã kế hoạch + số lần sửa, ví dụ `L-123.2`); màn Điều phối gửi `If-Match` khi sửa, bỏ, phát lệnh, bản đã cũ thì trả 409 `PLAN_CHANGED`. Sự cố và nhiệm vụ: backend khoá dòng và kiểm trạng thái khi ghi, chưa dùng `If-Match`.
- **Nhật ký:** mọi API ghi đều tự ghi một dòng vào nhật ký hoạt động (ai, lúc nào, làm gì), frontend không phải gọi riêng.

**Phạm vi tầng:** mỗi tài khoản Operator có trường `floor`. Backend tự lọc mọi API đọc của Operator theo tầng đó (robot, nhiệm vụ, hàng chờ, kế hoạch, chuyến, sự cố, lịch, trạm sạc, vị trí), frontend không cần gửi `floor`. Operator gọi API ghi lên bản ghi của tầng khác thì nhận 403 `FLOOR_FORBIDDEN`. Sự cố hệ thống không gắn robot (AI\_DOWN, BROKER\_DOWN) mọi Operator đều thấy. Supervisor và Admin thấy mọi tầng, có thể lọc bằng `?floor=`.

Các enum dùng chung:

| Enum | Giá trị |
| --- | --- |
| TaskStatus | PENDING, RESCHEDULED, ASSIGNED, IN\_PROGRESS, COMPLETED, COMPLETED\_BY\_HUMAN, DELIVERY\_FAILED, CANCELLED |
| Priority | NORMAL, HIGH, URGENT |
| MissionType | MEDICINE\_DELIVERY, SUPPLY\_DELIVERY, SPECIMEN\_TRANSPORT, WASTE\_COLLECTION, CORRIDOR\_CLEANING |
| RobotType | MED\_CART, SUPPLY\_CART, WASTE\_CART, CLEAN\_BOT |
| RobotStatus | INACTIVE, AVAILABLE, ON\_TRIP, CHARGING, ERROR, MAINTENANCE (theo FinalDB; kết nối là cờ riêng IsConnected) |
| IncidentType | NOT\_RECEIVED, WRONG\_SLOT, PICKUP\_SHORT, FAULT, OBSTACLE, CONGESTION, WRONG\_WAY, NO\_ROUTE, DISCONNECTED, LOW\_BATTERY, MEET, SCHEDULE\_LATE, AI\_DOWN, BROKER\_DOWN |
| IncidentAction | ACCEPT, REASSIGN, REQUEUE, HUMAN, HUMAN\_DONE, RESUME, WAIT\_MORE, GO\_ON, GO\_PARTIAL, WAIT\_CONN, AS\_FAULT, BROKER\_UP, MAINTENANCE, CHARGE, NOTIFY |
| TripStatus | PLANNED, DISPATCHED, IN\_PROGRESS, COMPLETED, ABORTED (theo FinalDB) |
| LocationKind | PHARMACY, STORAGE, SPECIMEN, DEPT, WASTE\_STATION, WASTE\_POINT, CHARGER, CLEAN\_STATION, CORRIDOR |

API và database trả tên theo FinalDB; frontend tự đổi sang tên tiếng Việt để hiển thị như prototype. Bảng đối chiếu:

| Tên trên màn hình (robot) | `status` | `isConnected` |
| --- | --- | --- |
| Sẵn sàng | AVAILABLE | true |
| Đang chạy, Dừng tại điểm | ON\_TRIP | true |
| Về trạm (còn trong chuyến, mang hàng về) | ON\_TRIP | true |
| Về trạm (đã xong chuyến) | AVAILABLE | true |
| Đang sạc | CHARGING | true |
| Báo lỗi | ERROR | true |
| Bảo trì | MAINTENANCE | true |
| Tạm ngưng | INACTIVE | true |
| Chờ kết nối (robot mới đăng ký) | INACTIVE | false |
| Mất kết nối | giữ giá trị trước đó | false |

| Tên trên màn hình (chuyến) | Trip `status` |
| --- | --- |
| Chuyến trong kế hoạch đang soạn | PLANNED |
| Đã phát lệnh, robot tới hoặc đang xếp hàng ở điểm lấy | DISPATCHED |
| Đang chạy (đã rời điểm lấy, đang giao hoặc mang hàng về) | IN\_PROGRESS |
| Hoàn thành | COMPLETED |
| Dừng giữa chừng (sự cố) | ABORTED |

## 2. Xác thực và người dùng

Màn đăng nhập, màn đặt mật khẩu lần đầu và SC-02 Người dùng & vai trò. RMMS là web nội bộ nên **không có API đăng ký**: Administrator tạo tài khoản, backend sinh mật khẩu tạm, người dùng bắt buộc đổi mật khẩu ở lần đăng nhập đầu.

1. Admin gọi `POST /users`. Backend sinh mật khẩu tạm, trả về **đúng một lần** trong response, đặt `mustChangePassword = true`.
2. Admin đưa tên đăng nhập và mật khẩu tạm cho nhân viên.
3. Nhân viên gọi `POST /auth/login` bằng mật khẩu tạm. Response có `mustChangePassword: true`; frontend chuyển sang màn “Đặt mật khẩu mới”, chưa cho vào hệ thống.
4. Nhân viên gọi `POST /auth/change-password`. Thành công thì `mustChangePassword = false` và vào màn đầu của vai trò.
5. Đăng xuất: nút Đăng xuất trên thanh trên gọi `POST /auth/logout`, frontend xoá token và về màn đăng nhập để đăng nhập tài khoản khác.

**Quên mật khẩu.** Hệ thống nội bộ không gửi email đặt lại (tài khoản không có email). Người dùng gửi yêu cầu, Administrator xác minh rồi đặt lại:

1. Ở màn đăng nhập bấm “Quên mật khẩu?”, nhập tên đăng nhập và ghi chú (không bắt buộc). Frontend gọi `POST /auth/forgot-password`, không cần token.
2. Backend luôn trả 202 với cùng một nội dung, dù tên đăng nhập có tồn tại hay không. Nếu tài khoản tồn tại, đang hoạt động và chưa có yêu cầu đang mở thì tạo một yêu cầu (OPEN).
3. Admin thấy số yêu cầu chờ ở menu Người dùng & vai trò và danh sách ở đầu màn SC-02 (`GET /password-reset-requests`).
4. Admin xác minh đúng người rồi gọi `POST /users/{id}/reset-password` (yêu cầu thành DONE, nhận mật khẩu tạm để đưa cho nhân viên), hoặc từ chối bằng `POST /password-reset-requests/{id}/reject` (REJECTED, mật khẩu giữ nguyên).
5. Nhân viên đăng nhập bằng mật khẩu tạm và đặt mật khẩu mới như lần đăng nhập đầu. Nếu nhân viên nhớ lại và đăng nhập được bằng mật khẩu cũ thì yêu cầu tự huỷ (CANCELLED).

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| POST | `/auth/login` | Tất cả | Đăng nhập bằng username, password. Trả accessToken, refreshToken, thông tin người dùng, vai trò, tầng được gán và `mustChangePassword`. Sai tên hoặc sai mật khẩu đều trả 401 `INVALID_CREDENTIALS` với cùng một thông báo. Tài khoản bị khoá: 403 `ACCOUNT_LOCKED`. Đăng nhập thành công thì huỷ yêu cầu đặt lại mật khẩu đang mở của chính tài khoản đó |
| POST | `/auth/change-password` | Tất cả | Đổi mật khẩu: `currentPassword`, `newPassword`. Dùng cho lần đăng nhập đầu (currentPassword là mật khẩu tạm) và khi người dùng tự đổi. Thành công: `mustChangePassword = false`, thu hồi mọi refresh token cũ, trả cặp token mới |
| POST | `/auth/forgot-password` | Không cần đăng nhập | Gửi yêu cầu đặt lại mật khẩu: `username`, `note` (tuỳ chọn, tối đa 120 ký tự). Luôn trả 202 với cùng nội dung để không lộ tài khoản nào tồn tại. Chỉ tạo yêu cầu khi tài khoản tồn tại, đang hoạt động và chưa có yêu cầu OPEN. Giới hạn số lần gọi theo IP |
| POST | `/auth/refresh` | Tất cả | Đổi refresh token lấy access token mới |
| POST | `/auth/logout` | Tất cả | Đăng xuất: thu hồi refresh token. Frontend xoá token và về màn đăng nhập |
| GET | `/auth/me` | Tất cả | Người đang đăng nhập, vai trò, `floor` (tầng của Operator; null với Supervisor và Admin), `mustChangePassword`, danh sách màn được xem và màn chỉ xem (để frontend dựng menu) |
| GET | `/auth/password-rules` | Không cần đăng nhập | Danh sách quy tắc mật khẩu dạng câu tiếng Việt (rules: \[…\]) để frontend hiện dưới ô mật khẩu mới ở màn đặt mật khẩu lần đầu và hộp Đổi mật khẩu |
| GET | `/users` | Admin | Danh sách người dùng kèm `floor`, `active`, `mustChangePassword` (hiện nhãn “Chờ đổi mật khẩu”), `hasOpenResetRequest` (hiện nhãn “Yêu cầu đặt lại”), `lastLoginAt`; lọc `role`, `floor`, `active` |
| POST | `/users` | Admin | Tạo người dùng: username, họ tên, vai trò, `floor` (bắt buộc khi vai trò là Operator, bỏ trống với vai trò khác). Admin không gửi mật khẩu: backend tự sinh mật khẩu tạm, trả `tempPassword` một lần trong response, đặt `mustChangePassword = true` |
| PUT | `/users/{id}` | Admin | Sửa họ tên, vai trò, `floor`. Đổi sang Operator thì phải có `floor`; đổi sang vai trò khác thì `floor` về null |
| PATCH | `/users/{id}/status` | Admin | Khoá hoặc mở khoá tài khoản (`active: false`); khoá thì thu hồi refresh token của người đó |
| DELETE | `/users/{id}` | Admin | Xoá tài khoản (nút Xoá ở SC-02). Xoá mềm: đánh dấu deletedAt, ẩn khỏi danh sách, không đăng nhập được, thu hồi refresh token; tên vẫn giữ trong nhật ký và sự cố. Từ chối với tài khoản Administrator cố định (400 ADMIN\_FIXED) và với chính mình |
| POST | `/users/{id}/reset-password` | Admin | Đặt lại mật khẩu: mật khẩu cũ hết hiệu lực ngay, backend sinh mật khẩu tạm mới và trả `tempPassword` một lần, đặt `mustChangePassword = true`, thu hồi refresh token, đóng (DONE) mọi yêu cầu đặt lại đang mở của người đó. Admin không gọi được cho chính mình (dùng `/auth/change-password`) |
| GET | `/password-reset-requests` | Admin | Yêu cầu đặt lại mật khẩu: mã, người dùng, vai trò, tầng, ghi chú, thời điểm gửi, trạng thái (OPEN, DONE, REJECTED, CANCELLED), người xử lý. Lọc `status` (mặc định OPEN) |
| POST | `/password-reset-requests/{id}/reject` | Admin | Từ chối một yêu cầu OPEN khi không xác minh được người gửi; mật khẩu giữ nguyên |

Ví dụ tạo Operator tầng 3 (`floor` phải là mã tầng đang có, sai thì 400):

```json
POST /users
{ "username": "tam.vm", "fullName": "Võ Minh Tâm", "role": "OPERATOR", "floor": "F3" }

201 Created
{ "id": 6, "username": "tam.vm", "fullName": "Võ Minh Tâm", "role": "OPERATOR", "floor": "F3",
  "active": true, "mustChangePassword": true, "tempPassword": "Zp9p7QAMgh" }
```

Lần đăng nhập đầu của tài khoản đó:

```json
POST /auth/login
{ "username": "tam.vm", "password": "Zp9p7QAMgh" }

200 OK
{ "accessToken": "...", "refreshToken": "...", "mustChangePassword": true,
  "user": { "id": 6, "username": "tam.vm", "fullName": "Võ Minh Tâm", "role": "OPERATOR", "floor": "F3" } }

POST /auth/change-password
{ "currentPassword": "Zp9p7QAMgh", "newPassword": "Tam@12345" }

200 OK
{ "accessToken": "...", "refreshToken": "...", "mustChangePassword": false }
```

Quy tắc backend phải giữ:

- **Chặn khi chưa đổi mật khẩu:** token của tài khoản còn `mustChangePassword = true` chỉ gọi được `/auth/change-password`, `/auth/me`, `/auth/logout`. Mọi API khác trả 403 `PASSWORD_CHANGE_REQUIRED`. Chặn ở backend, không chỉ ở frontend.
- **Quy tắc mật khẩu mới:** ít nhất 8 ký tự, có cả chữ và số, khác tên đăng nhập (400 `WEAK_PASSWORD`), khác mật khẩu đang dùng (400 `PASSWORD_SAME_AS_OLD`). `currentPassword` sai: 400 `WRONG_CURRENT_PASSWORD`.
- **Mật khẩu tạm:** 10 ký tự chữ và số, sinh ngẫu nhiên ở backend, chỉ trả một lần. Không có API nào xem lại; làm mất thì Admin đặt lại.
- **Lưu trữ:** chỉ lưu hash (PasswordHasher của ASP.NET Core Identity). Không ghi mật khẩu hay mật khẩu tạm vào nhật ký; nhật ký chỉ ghi “Thêm người dùng”, “Đặt lại mật khẩu”, “Đổi mật khẩu” kèm tên tài khoản.

Không có API nào cho người dùng tự đặt lại mật khẩu khi chưa đăng nhập: `/auth/forgot-password` chỉ tạo yêu cầu, việc đặt lại luôn qua Admin. Nhật ký ghi “Yêu cầu đặt lại mật khẩu” (người thực hiện: chưa đăng nhập), “Từ chối yêu cầu”, “Huỷ yêu cầu”.

Hai điểm prototype chưa làm, nhóm quyết có cần không: mật khẩu tạm có hết hạn không (ví dụ sau 72 giờ), và có tạm khoá đăng nhập sau nhiều lần nhập sai không. Nếu sau này tài khoản có email, có thể thêm đặt lại qua email mà không đổi các API trên.

### Tài khoản có sẵn (seed)

Không ghi mật khẩu ở đây. Bản chạy mock (VITE_USE_MOCK=true) dùng mật khẩu trong `src/legacy/engine.js`; database thật dùng `Seeder:DefaultPassword` trong User Secrets, đặt khác các mật khẩu mock.

Backend tạo sẵn các tài khoản dưới đây khi khởi động lần đầu, `mustChangePassword = false` để đăng nhập được ngay. Tên đăng nhập lưu đúng chữ hoa/thường như đã gõ, nhưng khi đăng nhập và kiểm tra trùng thì không phân biệt hoa thường.

| Vai trò | Tên đăng nhập | Ghi chú |
| --- | --- | --- |
| Administrator | `Admin12345` | Tài khoản cố định, duy nhất |
| Supervisor | `Supervisor1` | Xem mọi tầng |
| Operator | `Operator1` | Tầng 2 |
| Operator | `Operator2` | Tầng 3 |
| Operator | `Operator3` | Tầng 2, đang khoá (dữ liệu mẫu) |

Hệ thống chỉ có **một tài khoản Administrator**:

- `POST /users` và `PUT /users/{id}` chỉ nhận vai trò OPERATOR hoặc SUPERVISOR; gửi ADMIN thì trả 400 `ADMIN_FIXED`.
- Tài khoản Administrator không xoá, không khoá, không đổi vai trò được (400 `ADMIN_FIXED`). Administrator vẫn tự đổi mật khẩu bằng `/auth/change-password`.
- `/auth/forgot-password` với tên đăng nhập của Administrator không tạo yêu cầu (không có ai khác để đặt lại), vẫn trả 202. Quên mật khẩu Administrator thì đặt lại bằng cấu hình hoặc lệnh seed ở backend.
- Tài khoản Operator và Supervisor do Administrator tạo thêm vẫn nhận mật khẩu tạm ngẫu nhiên và phải đổi ở lần đăng nhập đầu; mật khẩu mẫu chỉ dành cho các tài khoản seed ở bảng trên.

Mật khẩu mặc định chỉ nên dùng cho demo; khi chạy thật, đặt qua biến cấu hình thay vì ghi trong code.

Xoá người dùng là xoá mềm, không xoá cứng, vì nhật ký và sự cố còn trỏ tới tên người xử lý. Muốn tạm dừng mà sau này mở lại thì khoá (PATCH /users/{id}/status).

## 3. Tầng, bản đồ, vị trí, trạm sạc

Màn SC-03 Tầng & bản đồ, SC-04 Vị trí & điểm dừng; bản đồ còn dùng cho SC-13 Bản đồ trực tiếp. Bản đồ gồm node (vị trí) và đoạn đường (edge) nối các node.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/floors` | Tất cả | Danh sách tầng: mã, tên, mô tả, `mode` (`NORMAL`, `DRAINING`, `MAINTENANCE`), `hasBackground`; riêng Admin thêm `usage {locations, robots, openTasks, schedules}` |
| POST | `/floors` | Admin | Thêm tầng `{code, name, description, copyFrom}`; `copyFrom` chép bản đồ đang dùng và vị trí của tầng đó (đổi tiền tố mã). Trả 201 `{floor, copied}`. Lỗi `FLOOR_DUPLICATE_NAME`, `FLOOR_DUPLICATE_CODE` |
| PUT | `/floors/{floorCode}` | Admin | Sửa tên, mô tả, ảnh nền (`background`: data URL ảnh ≤ 2 MB, rỗng để gỡ; quá cỡ 413 `PAYLOAD_TOO_LARGE`). Trả `{floor, changed}` |
| DELETE | `/floors/{floorCode}` | Admin | Xoá tầng (nút Xoá tầng ở SC-03). Chỉ được khi tầng không còn robot, nhiệm vụ đang mở hay lịch định kỳ; ngược lại 409 FLOOR\_IN\_USE kèm danh sách đang dùng. Gỡ ảnh nền thì gọi PUT với ảnh nền rỗng |
| GET | `/floors/{floorCode}/map` | Tất cả | Bản đồ đang phát hành: `version`, `background`, `sizeM [rộng, cao]`, vị trí, `nodes [{code, type, x, y}]` (px), `edges [{code, from, to, length (m), bidirectional, blocked, reason}]`; mã cạnh là `from~to` |
| POST | `/floors/{floorCode}/map-versions` | Admin | Tải file bản đồ mới (multipart `file`, JSON mét: `widthM, heightM, corridorY, nodes [{code, nodeType, x, y}], edges [{from, to, distanceMeters, isBidirectional}]`) thành bản nháp. Lỗi D1: 400 `MAP_INVALID` kèm `errors`. Trả 201 `{version, warnings, affectedLocations}` (D2 và điểm mới chưa có trong world Webots) |
| GET | `/floors/{floorCode}/map-versions` | Admin | Lịch sử bản đồ của tầng: `{items: [{version, status, nodes, edges, importedAt, importedBy, publishedAt}]}`, mới nhất trước |
| POST | `/floors/{floorCode}/map-versions/{versionNo}/publish` | Admin | Phát hành bản nháp. Từ chối: `MAP_VERSION_NOT_DRAFT`; thiếu điểm của vị trí đang dùng 409 `MAP_NODE_IN_USE`; đổi kích thước tầng hoặc dời điểm đã có quá 0,05 m 409 `MAP_WORLD_MISMATCH` (world Webots dựng theo bản đang dùng). Cả hai kèm `references`. Tầng đã có bản đồ mà chưa bảo trì hoặc còn chuyến đang chạy: 409 `MAP_NEEDS_MAINTENANCE` (bản đồ đầu tiên của tầng mới thì không cần). Phát hành xong gửi `map.changed` |
| PATCH | `/floors/{floorCode}/edges/{edgeCode}` | Admin | Khoá hoặc mở một đoạn đường tạm thời (D3), không cần file mới. Body `{blocked, reason}`, trả `{code, blocked, reason}`. Kế hoạch mới tìm đường vòng; điểm không còn đường tới thì nhiệm vụ ở lại hàng chờ (`MAP_NO_ROUTE`) |
| POST | `/floors/{floorCode}/maintenance` | Admin | Bật hoặc tắt bảo trì tầng `{enabled}`: ngừng lập kế hoạch và phát chuyến mới (409 `FLOOR_MAINTENANCE`), chuyến đang chạy làm nốt (D4). Trả `{floor, operationMode, activeTripCount}` |
| GET | `/locations` | Tất cả | Vị trí; lọc `floor`, `kind`. Dùng cho ô chọn khoa, điểm lấy. Riêng Admin thêm `usedBy` (cột “Đang được dùng”) và `blockers` (lý do chưa xoá được) |
| POST | `/locations` | Admin | Thêm vị trí: mã, tên, tầng, loại, `x, y` (px như bản đồ) hoặc `mapNodeCode`, `ports` với trạm sạc. Backend gắn vào điểm STOP/CHARGER còn trống gần nhất (≤ 3 m) của bản đồ đang dùng, không có thì 400 `MAP_NODE_NOT_FOUND` |
| PUT | `/locations/{code}` | Admin | Sửa tên, loại, toạ độ; với trạm sạc có thêm số cổng (1–8, không ít hơn số robot đang sạc). Trả `{location, changed}` |
| PATCH | `/locations/{code}/status` | Admin | Ngừng dùng một vị trí; từ chối nếu đang có đơn chờ hoặc lịch dùng nó (trả danh sách chỗ đang dùng) |
| DELETE | `/locations/{code}` | Admin | Xoá vị trí (nút Xoá ở SC-04). Từ chối nếu vị trí đang là trạm nhà của robot, điểm lấy của loại nhiệm vụ, hoặc có đơn chờ, lịch dùng nó: 409 LOCATION\_IN\_USE kèm danh sách (màn SC-04 hiện cột “Đang được dùng”) |
| GET | `/charging-stations` | Tất cả | Trạm sạc (SC-18): `{items: [{code, name, floor, kind, status, ports, used, free, charging [{robot, battery, since}], queued [{robot}]}]}` |
| PATCH | `/charging-stations/{code}` | Admin | Sửa số cổng sạc `{capacity}` (1–8); ít hơn số robot đang sạc thì 409 `CHARGING_STATIONS_CAPACITY_IN_USE` |

Nhóm bản đồ (`map-versions`, `edges`, `maintenance`) theo nhóm sự cố D, prototype v8 chưa có màn cho phần này.

## 4. Robot và loại robot

Màn SC-05 Robot (Admin), SC-14 Chi tiết robot, SC-13 Bản đồ trực tiếp. Vị trí và pin thay đổi liên tục nên frontend lấy ảnh chụp ban đầu bằng `GET /robots`, sau đó nhận cập nhật qua realtime (mục 12).

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/robot-types` | Tất cả | 4 loại robot: số ngăn, kích thước và tải mỗi ngăn, tải trọng, tốc độ, loại trạm nhà |
| PUT | `/robot-types/{type}` | Admin | Sửa thông số; kiểm tra số ngăn × tải mỗi ngăn ≤ tải trọng |
| GET | `/robots` | Tất cả | Danh sách robot kèm trạng thái hiện tại: tầng, toạ độ, pin, `status` (FinalDB), `isConnected`, `operatorStopped` (đang dừng khẩn), chuyến đang chạy, việc đang làm. Lọc `floor`, `type`, `status`, `isConnected`. Operator chỉ nhận robot tầng mình |
| GET | `/robots/{id}` | Tất cả | Chi tiết: trạng thái, từng ngăn (nhiệm vụ, cảm biến báo còn hàng hay trống), chuyến hiện tại, sự cố đang mở |
| GET | `/robots/{id}/history` | Tất cả | Chuyến, sự cố, lần sạc trong khoảng thời gian `from`, `to` |
| POST | `/robots` | Admin | Thêm robot: mã, loại, tầng, trạm nhà, ghi chú. Robot mới là INACTIVE, `isConnected = false` tới khi gửi trạng thái đầu tiên |
| PUT | `/robots/{id}` | Admin | Sửa trạm nhà, ghi chú. Trạm phải nằm trong phòng của loại robot: thuốc ở Phòng thuốc, vật tư ở Kho vật tư, rác ở Trạm rác (400 `ROBOTS_HOME_INVALID`) |
| DELETE | `/robots/{id}` | Admin | Ngừng dùng robot: rời đội và bản đồ, giữ lịch sử; từ chối nếu đang ON\_TRIP |
| POST | `/robots/{id}/restore` | Admin | Dùng lại robot đã ngừng dùng; robot chờ gửi trạng thái đầu tiên như robot mới. Lỗi: `ROBOTS_NOT_RETIRED`, `ROBOTS_FLOOR_DELETED`, `ROBOTS_HOME_MISSING` |
| POST | `/robots/{id}/suspend` | Operator, Admin | Tạm ngưng: robot làm nốt chuyến đang chạy rồi thành INACTIVE |
| POST | `/robots/{id}/resume` | Operator, Admin | INACTIVE → AVAILABLE |
| POST | `/robots/{id}/charge` | Operator | Gửi robot AVAILABLE về sạc |
| POST | `/robots/{id}/maintenance` | Operator | Đưa robot vào MAINTENANCE |
| POST | `/robots/{id}/back-to-service` | Operator | Bảo trì xong: MAINTENANCE hoặc ERROR → AVAILABLE |
| POST | `/robots/{id}/commands` | Operator, Admin | Dừng khẩn `{ "command": "STOP" }`, chạy tiếp `{ "command": "RESUME" }`. Robot đứng yên và giữ chuyến, không mở sự cố. Lỗi: `ROBOTS_OFFLINE`, `ROBOTS_OPEN_INCIDENT` (đang có sự cố thì cho chạy tiếp ở màn Sự cố) |

Các lệnh trên được backend chuyển thành tin MQTT `rmms/v1/{robotId}/command` gửi xuống robot.

## 5. Danh mục hàng, loại nhiệm vụ, cấu hình

Màn SC-08 Danh mục hàng, SC-06 Loại nhiệm vụ & luật. Danh mục hàng còn dùng cho ô chọn món ở SC-10 và để sinh file mẫu Excel.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/items` | Tất cả | Danh mục hàng: mã, tên, loại việc, đơn vị, đóng gói, kg mỗi đơn vị, sức chứa tối đa mỗi ngăn (`capPerSlot`), giới hạn bởi gì. Lọc `missionType`, `active`: không ghi thì chỉ trả mặt hàng đang dùng, `active=false` thì chỉ trả mặt hàng đã tắt (SC-08 dùng để bật lại) |
| POST | `/items` | Admin | Thêm mặt hàng; kiểm tra `capPerSlot × kg ≤ tải mỗi ngăn` của loại robot |
| PUT | `/items/{code}` | Admin | Sửa mặt hàng; đơn đã tạo không bị chia lại |
| PATCH | `/items/{code}/status` | Admin | Ngừng hoặc bật lại một mặt hàng |
| GET | `/mission-types` | Tất cả | 5 loại nhiệm vụ: loại robot, theo lô hay theo lịch, loại điểm lấy, thời gian chờ khoa lấy hàng, đang bật không |
| PUT | `/mission-types/{type}` | Admin | Sửa thời gian chờ xác nhận, điểm lấy theo từng tầng |
| PATCH | `/mission-types/{type}/status` | Admin | Bật hoặc tắt một loại nhiệm vụ |
| GET | `/config` | Tất cả | Cấu hình luật: ngưỡng pin (20%), thời gian dừng ở điểm lấy (60 giây), thời gian mất heartbeat (5 giây), lịch chờ tối đa (15 phút), điểm ưu tiên theo mức, trọng số AI, β |
| PUT | `/config` | Admin | Sửa cấu hình luật |

Hình request và response (phiên 7c). Lỗi là ProblemDetails: mã ở `type`, câu tiếng Việt của engine ở `detail`.

- `POST /items`, `PUT /items/{code}`: `{code, missionType, name, unit, pack, kg, capPerSlot, limitedBy}` (`code`, `missionType` chỉ dùng khi thêm; khi sửa không đổi được). Trả `{item, active, changed}`, `item` đúng hình một dòng của `GET /items`. Kiểm tra theo thứ tự `saveItem`: tên, đơn vị; tên trùng (`ITEMS_DUPLICATE_NAME`); `0 < kg ≤ 30`; `capPerSlot` số nguyên 1–500 (`ITEMS_CAPACITY_INVALID`); `capPerSlot × kg ≤ tải mỗi ngăn` của loại robot, nếu vượt trả 409 `ITEMS_OVER_SLOT` với câu “8 chai × 0,55 kg = 4,4 kg, vượt 4 kg mỗi ngăn của Xe thuốc. Giảm tối đa mỗi ngăn xuống 7.”. Không đổi gì: `changed:false`.
- `PATCH /items/{code}/status`: `{active}`. Trả `{item, active, changed}`. Mặt hàng tắt không còn trong `GET /items` (chỉ còn khi hỏi `?active=false`), không đặt và không nhập Excel được; đơn đã tạo vẫn giao.
- `GET /mission-types`: mỗi loại thêm `pickupKind`, `pickups` (tầng → `{code, name}` hoặc rỗng), `pickupOf` (các điểm chọn được theo tầng) và `today` (số nhiệm vụ hôm nay).
- `PUT /mission-types/{type}`: `{name, robotType, description, pickups:{F2:"F2-PHARM", F3:""}, confirmTimeout}`; `confirmTimeout` 30–1800 giây (“Thời gian chờ khoa lấy hàng phải từ 30 đến 1800 giây”). Trả `{missionType, changed, schedules}`. Lỗi `MISSION_TYPES_DUPLICATE_NAME`, `MISSION_TYPES_ROBOT_NO_SLOTS`, `MISSION_TYPES_ITEM_OVER_SLOT`, `MISSION_TYPES_PICKUP_LOCATION_NOT_FOUND`.
- `PATCH /mission-types/{type}/status`: `{active}`. Còn nhiệm vụ chưa xong thì 409 `MISSION_TYPES_ACTIVE_WORK_EXISTS`. Khi tắt, `schedules` là số lịch định kỳ sẽ không chạy (ScheduleWorker bỏ qua loại đang tắt).
- `PUT /config`: cùng hình `GET /config`: `{stopProd, lowBat, schedWait, timeout, levels:{NORMAL,HIGH,URGENT}, w:{NORMAL,HIGH,URGENT}, beta}`. Thiếu trường thì giữ giá trị cũ. Sai khoảng hoặc mức, trọng số không tăng dần trả `CONFIG_INVALID_REQUEST` với câu của `saveCfg`. Trả `{config, changed}`. Có hiệu lực ngay ở backend, AI và các worker: điều phối dùng ngay ngưỡng pin mới, `/plan` gửi AI trọng số và β mới, bộ theo dõi heartbeat nạp lại thời gian mất kết nối. Robot Webots giữ ngưỡng pin cố định 15/10%, hợp đồng MQTT không đổi.
- Thay đổi ở nhóm này đẩy SignalR `catalog.changed`; frontend nạp lại `items`, `missionTypes`, `config`, `robotTypes`, `logs`.

## 6. Tạo nhiệm vụ và import Excel

Màn SC-10 Tạo nhiệm vụ. Import đi theo 2 bước: **tải lên để kiểm tra** (chưa tạo gì) rồi **xác nhận** (tạo nhiệm vụ từ các dòng hợp lệ). Việc chia ngăn `⌈SL / sức chứa⌉` làm ở backend.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| POST | `/requests/preview` | Operator | Xem trước một đơn lẻ: khoa, mã hàng, số lượng → hợp lệ không, sẽ chia thành mấy ngăn, khối lượng hàng từng ngăn tính từ danh mục |
| POST | `/requests` | Operator | Tạo đơn lẻ. Trả mã yêu cầu YC-xxxx và các nhiệm vụ đã tạo (PENDING). Header `Idempotency-Key`: gửi lại đúng form đó thì trả đơn cũ, không tạo thêm. Mã khác mà cùng khoa, món, số lượng với đơn trong 2 phút qua → 409 `REQUEST_DUPLICATE`, gửi lại kèm `confirmDuplicate: true` nếu cần thêm thật. Không gửi header thì mỗi lần gọi là một đơn mới |
| GET | `/requests/{requestCode}` | Tất cả | Một yêu cầu và mọi nhiệm vụ tách từ nó |
| GET | `/imports/template` | Operator | Tải file mẫu .xlsx “RMMS-YC v3” sinh từ danh mục hiện tại (sheet YeuCau, DanhMuc, `_RMMS`) |
| POST | `/imports` | Operator | `multipart/form-data`, field `file` (.xlsx). Đọc và kiểm tra từng dòng, lưu lô ở trạng thái DRAFT. Với Operator, dòng của khoa ở tầng khác bị loại, lý do “Operator tầng X nhập dòng này”. Trả bảng dòng: hợp lệ không, lý do (C1, C3), cách chia ngăn; cảnh báo nếu mẫu cũ |
| GET | `/imports/{importId}` | Operator, Supervisor | Chi tiết một lô import |
| POST | `/imports/{importId}/commit` | Operator | Tạo nhiệm vụ từ các dòng hợp lệ; lô thành COMMITTED, ghi số dòng nhận, loại, số nhiệm vụ sinh ra. Có dòng giống hệt dòng đã nhập trước đó (cùng mã yêu cầu, khoa, món, số lượng; không có mã thì giống cả dòng trong 12 giờ qua; đơn đã huỷ hết thì không tính) mà không nói rõ: 409 `IMPORT_DUPLICATE`, chưa tạo gì. Gửi lại kèm `{includeImported: false}` để chỉ tạo dòng mới, `true` để tạo cả dòng đã nhập. Trả `{id, status, fileName, accepted, skipped, rejected, tasks}` |
| DELETE | `/imports/{importId}` | Operator | Bỏ lô đang DRAFT |
| GET | `/imports` | Operator, Supervisor | Lịch sử import; lọc `date`, `status` |
| GET | `/hospital-files` | Operator | Hộp thư file bệnh viện gửi xuống (tên file, người gửi, giờ, đã import chưa); chỉ file có dòng giao cho tầng của mình |
| POST | `/hospital-files/{fileId}/import` | Operator | Import thẳng một file trong hộp thư; kết quả giống `POST /imports` |

Ví dụ kết quả `POST /imports`:

```json
{
  "importId": "NH-003",
  "fileName": "nhu-cau-dot-9h.xlsx",
  "templateVersion": "RMMS-YC v3",
  "status": "DRAFT",
  "totalRows": 10, "validRows": 6, "invalidRows": 4, "tasksToCreate": 11,
  "rows": [
    {"rowNo": 5, "requestCode": "YC-0104", "department": "F2-ICU", "itemCode": "TH-NACL",
     "quantity": 20, "priority": "NORMAL", "deadline": "11:00", "valid": true,
     "split": [8, 8, 4]},
    {"rowNo": 8, "department": "F2-CARD", "itemCode": "MAY-THO", "valid": false,
     "errorCode": "C3", "error": "Không có trong danh mục hàng robot chở"}
  ]
}
```

## 7. Nhiệm vụ, hàng chờ, lịch sử

Màn SC-12 Hàng chờ, SC-19 Lịch sử nhiệm vụ. Một nhiệm vụ = một ngăn = một món cho một khoa.

Hạn giao có hai trường: `deadline` luôn là `HH:mm` (ô nhập giờ và phép so sánh đọc nó), `deadlineText` là câu để hiển thị: cùng ngày thì `11:00`, ngày mai thì `08:00 sáng mai`, ngày khác thì `30/12 08:00`. Màn hình hiện `deadlineText`.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/tasks/queue` | Operator, Supervisor | Nhiệm vụ chờ phát lệnh (PENDING, RESCHEDULED): đơn Khẩn đứng đầu, còn lại xếp theo điểm ưu tiên, kèm từng thành phần điểm (mức, hạn, chờ, giao lại), dự kiến trễ. Lọc `floor`, `type` |
| GET | `/tasks` | Tất cả | Tìm nhiệm vụ: lọc `status` (nhiều giá trị), `floor`, `type`, `department`, `robotId` (mã robot), `requestCode`, `importId`, `from`, `to`, `q`. Trả `{items, page, pageSize, total}`. Với `view=history` trả dạng Lịch sử (xem dưới) |
| GET | `/tasks/{id}` | Tất cả | Chi tiết: món, số lượng, kg, khoa, ngăn, robot, chuyến, số lần thất bại, sự cố liên quan, người giao tay |
| GET | `/tasks/{id}/timeline` | Tất cả | Dòng thời gian `{items:[{t, text, detail}]}` (`t` là "HH:mm", ngày khác thì "dd/MM HH:mm"), câu như `mTimeline`: tạo, phát lệnh, rời điểm lấy, tới khoa, cảm biến báo trống, thất bại (lý do), hàng về điểm lấy, giao lại, giao tay, huỷ. Tầng khác: 403 `FLOOR_FORBIDDEN`; không có: 404 `NOT_FOUND` |
| PUT | `/tasks/{id}` | Operator | Sửa khi còn PENDING/RESCHEDULED: số lượng (≤ sức chứa ngăn), ưu tiên, hạn giao, ghi chú. Lỗi `TASK_NOT_PENDING` nếu đã phát lệnh (C4) |
| POST | `/tasks/{id}/cancel` | Operator | Huỷ kèm lý do. Chỉ khi PENDING/RESCHEDULED (C4), hoặc DELIVERY\_FAILED và hàng đã về kho (A1) |
| POST | `/tasks/{id}/redeliver` | Operator | Giao lại đơn DELIVERY\_FAILED đã về kho → RESCHEDULED. Trả cảnh báo nếu đã thất bại 2 lần |

**Lịch sử (SC-19), `GET /tasks?view=history`** (phiên 7d): tham số `tab` ∈ `all`, `COMPLETED`, `COMPLETED_BY_HUMAN`, `DELIVERY_FAILED` (từng giao không thành công), `RESCHEDULED`, `CANCELLED`, `sched` (sinh từ lịch); `q` (mã, mã yêu cầu, mã hoặc tên hàng); `from`, `to` (ngày, mặc định hôm nay giờ Việt Nam; `from > to` là 400 `VALIDATION`). Tập gốc như `pgMHist`: nhiệm vụ đã kết thúc, hoặc từng thất bại, hoặc từng được giao lại. Trả `{tab, tabs:[{key, label, count}], items}` (không phân trang); mỗi item là nhiệm vụ như `/tasks` (`id`, `itemText`, `department`, `status`, `statusLabel`, `robotId`, `slot`…) thêm `failCount`, `createdAt`, `doneAt` (HH:mm, ngày khác thì dd/MM HH:mm), `pickupName`, `cancelReason`, `failReason`. Operator chỉ thấy tầng mình.

Trường `actions` trong kết quả `GET /tasks/{id}` liệt kê thao tác được phép (`EDIT`, `CANCEL`, `REDELIVER`) để frontend bật/tắt nút, không phải tự suy từ trạng thái.

## 8. Điều phối (kế hoạch) và chuyến

Màn SC-11 Điều phối, SC-17 Chuyến đang chạy, SC-22 Lịch sử điều phối. Tại mỗi thời điểm có tối đa **một kế hoạch nháp** (`current`). Thuật toán AI, thuật toán dự phòng và 4 luật ghép chuyến (BR-10, 11, 13, cùng tầng) chạy ở backend.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/plans/current` | Operator, Supervisor | Kế hoạch nháp của tầng (Operator: tầng mình; Supervisor: `?floor=`): `version`, nguồn (AI hoặc FALLBACK), lý do lập, từng chuyến PLANNED (robot, điểm lấy, thứ tự điểm giao, giờ dự kiến, quãng đường), đơn phải chờ và lý do, đơn dự kiến trễ và vì sao, so sánh với cách xếp đơn giản, số lần chỉnh tay. 204 nếu chưa có |
| POST | `/plans` | Operator | Lập hoặc lập lại kế hoạch cho tầng của Operator từ hàng chờ (ghi đè nháp cũ). AI không phản hồi thì dùng thuật toán dự phòng (mỗi chuyến 1 đơn, đơn Khẩn trước rồi theo điểm ưu tiên từ cao xuống) và tạo cảnh báo AI\_DOWN |
| PATCH | `/plans/current/tasks/{taskId}` | Operator | Chuyển đơn sang robot khác hoặc về chờ (`robotId: null`). Lỗi `BR-11_SLOT_FULL`, `BR-10_PICKUP_MISMATCH`, `BR-13_WRONG_TYPE`, `FLOOR_FORBIDDEN`. Trả kế hoạch đã tính lại |
| PATCH | `/plans/current/tasks/{taskId}/priority` | Operator | Đổi ưu tiên một đơn ngay trong kế hoạch; trả kế hoạch đã tính lại |
| DELETE | `/plans/current/trips/{robotId}` | Operator | Bỏ một chuyến PLANNED; các đơn của chuyến đó về chờ |
| DELETE | `/plans/current` | Operator | Bỏ kế hoạch |
| POST | `/plans/current/release` | Operator | Phát lệnh: kiểm tra lại robot (phải còn AVAILABLE, `isConnected`), chuyến PLANNED → DISPATCHED, robot → ON\_TRIP, nhiệm vụ → ASSIGNED, gửi MQTT `order`. Nếu có robot không còn sẵn sàng: 409 `PLAN_STALE` kèm kế hoạch mới đã lập lại |
| GET | `/plans` | Operator, Supervisor | Lịch sử các lần điều phối: giờ, người phát, tầng, nguồn, số chuyến, số đơn, số lần chỉnh tay, trễ dự kiến so với thực tế. Lọc `floor`, `from`, `to` |
| GET | `/plans/{planId}` | Operator, Supervisor | Chi tiết một lần điều phối đã phát |
| GET | `/trips` | Tất cả | Chuyến đang chạy và 50 chuyến kết thúc gần nhất; lọc `status` (DISPATCHED và IN\_PROGRESS cho SC-17; COMPLETED, ABORTED cho bảng chuyến đã kết thúc), `kind` (DELIVERY, REASSIGN, WASTE, CLEAN), `robotId`, `floor`, `from`, `to` |
| GET | `/trips/{tripId}` | Tất cả | Chi tiết chuyến: `status`, điểm dừng, điểm hiện tại, từng ngăn (nhiệm vụ, cảm biến báo còn hàng hay trống, lúc nào trống) |

Các lệnh ghi vào `/plans/current` (chuyển đơn, đổi ưu tiên, bỏ chuyến, bỏ kế hoạch, phát lệnh) nhận `If-Match: "<version>"`. Nháp đã sửa hoặc đã được soạn lại: 409 `PLAN_CHANGED`, không ghi gì. Không gửi `If-Match` thì hiểu là bản nháp hiện tại.

Backend tự soạn kế hoạch khi một robot vừa rảnh mà còn đơn chờ đúng loại, rồi bắn sự kiện realtime `plan.drafted` để màn Điều phối hiện thông báo. Sau khi phát lệnh, chuyến chỉ đổi được qua API sự cố (BR-14).

Đang có bản nháp mà có đơn vào hàng chờ (tạo đơn lẻ, import, giao lại, trả về sau sự cố) thì backend soạn lại bản nháp cho có đơn đó, `why` ghi lý do. Bản nháp đã chỉnh tay (`adjust` > 0) thì giữ nguyên (BR-14); màn Điều phối so hàng chờ với bản nháp và nhắc Operator lập lại. Chưa có bản nháp thì không tự soạn.

Mỗi kế hoạch và mỗi lô so với **xếp tuần tự**: đúng những đơn kế hoạch này chở, lấy theo thứ tự tạo, đầy robot này mới tới robot kế. `duration`, `baseDuration` là số giây tới lúc chuyến cuối về trạm; `finish`, `baseFinish` là giờ đó (HH:mm); `late`, `baseLate` là phút trễ nhân mức ưu tiên; `distance`, `baseDistance` là số mét. Màn hình chấm bằng giờ xong và phút trễ, vì AI tối ưu thời gian chứ không tối ưu mét.

## 9. Cảnh báo và sự cố

Màn SC-16 Cảnh báo & sự cố. Backend phát hiện sự cố từ tin MQTT hoặc từ bộ đếm giờ (hết giờ chờ, mất heartbeat), tính đề xuất, và tự xử lý các trường hợp không cần người (B1 có robot thay, B3 robot tự vượt, A2, A1 quá 2 phút không phản hồi). Frontend chỉ cần **một API hành động** cho mọi nút.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/incidents` | Operator, Supervisor | Danh sách; lọc `status` (OPEN, RESOLVED), `category` (ROBOT, MISSION, SYSTEM), `type`, `robotId`, `from`, `to` |
| GET | `/incidents/{id}` | Operator, Supervisor | Chi tiết: loại, mức độ, robot, chuyến, hàng đang ở đâu (`cargo`: ONBOARD, PICKUP, ROUTE, NONE), nhiệm vụ bị ảnh hưởng, giai đoạn (SELF, DECIDE, HUMAN, DONE), đề xuất, danh sách hành động được phép kèm nhãn, mã tình huống tài liệu (A1, B5 → B2…) và trạng thái tài liệu, dòng thời gian |
| POST | `/incidents/{id}/actions` | Operator | Thực hiện một hành động (bảng dưới). Sai giai đoạn hoặc không được phép: 409 `ACTION_NOT_ALLOWED` |
| GET | `/incidents/stats` | Operator, Supervisor | Đang mở, đã xử lý (do Operator / tự động), thời gian xử lý trung bình, số nhiệm vụ giao tay; trừ “đang mở” thì là số của hôm nay |

Nội dung gửi lên `POST /incidents/{id}/actions`:

| `action` | Dùng cho | Trường thêm | Kết quả |
| --- | --- | --- | --- |
| ACCEPT | Mọi sự cố có đề xuất | — | Làm đúng đề xuất của hệ thống |
| GO\_ON | A1 | `reason` (mặc định “Người nhận vắng”) | Robot đi tiếp, nhiệm vụ còn hàng DELIVERY\_FAILED |
| WAIT\_MORE | A1, A5 | — | A1: chờ thêm 2 phút. A5: kho có thêm 60 giây |
| GO\_PARTIAL | A5 | — | Đi với phần đã có, đơn thiếu RESCHEDULED |
| HUMAN | A4, B1, B2, chuyến định kỳ | `assignee` (tên người đi) | Sự cố sang giai đoạn HUMAN |
| HUMAN\_DONE | Sau HUMAN | `after`: MAINTENANCE hoặc CHARGE (không cần cho A4) | Nhiệm vụ COMPLETED\_BY\_HUMAN, đóng sự cố |
| REASSIGN | B1, chuyến định kỳ | `targetRobotId` (tuỳ chọn) | Giao cả chuyến cho robot cùng loại |
| REQUEUE | B1 | — | Nhiệm vụ về hàng chờ ưu tiên cao (RESCHEDULED) |
| RESUME | B3 (robot tự xử lý không được), B4 | — | Đường đã thông, robot giữ nguyên hàng và chạy tiếp chuyến. Robot mất kết nối: 409 `ROBOTS_OFFLINE`, sự cố vẫn mở |
| WAIT\_CONN | B5 | — | Chờ robot kết nối lại; kết nối lại thì tự đóng |
| AS\_FAULT | B4, B5, B6 | `cargo` (PICKUP hoặc ONBOARD) và `received` (mã các đơn khoa đã nhận), bắt buộc khi `decision.cargoCheck` khác null | Coi như robot hỏng, tính lại đề xuất theo B1/B2 |
| BROKER\_UP | E4 | — | Xác nhận broker chạy lại, kết nối lại các robot |
| MAINTENANCE, CHARGE | Robot rảnh báo lỗi | — | Gửi robot đi bảo trì hoặc về sạc |
| NOTIFY | B6 15%, E1, E3 | `note` (tuỳ chọn) | Ghi nhận, đóng cảnh báo |

Ví dụ: `POST /incidents/SC-014/actions` với `{"action":"HUMAN","assignee":"Phạm Văn Khoa"}`, giao xong gọi tiếp `{"action":"HUMAN_DONE","after":"MAINTENANCE"}`.

**Hỏi hàng đang ở đâu (22/12/2026).** Robot mất mạng vẫn chạy và giao tiếp, nên khi robot đang mất kết nối (hoặc hệ thống biết mình bị thiếu tin) mà chuyến còn đơn chưa giao, chi tiết sự cố trả thêm `decision.cargoCheck`: `{ pickupName, canBeAtPickup, tasks: [{ id, departmentName, slot, itemName, quantity, unit }] }`. Khi đó màn hình phải hỏi Operator rồi mới gửi AS\_FAULT (kể cả khi AS\_FAULT là đề xuất), ví dụ `{"action":"AS_FAULT","cargo":"ONBOARD","received":["NV-0112"]}` hoặc `{"action":"AS_FAULT","cargo":"PICKUP"}`. Thiếu câu trả lời: 400 `VALIDATION`. Đơn trong `received` ghi COMPLETED\_BY\_HUMAN; `canBeAtPickup: false` thì không nhận PICKUP.

## 10. Lịch định kỳ và sạc

Màn SC-15 Lịch định kỳ, SC-18 Trạm sạc. Tới giờ, backend tự tạo chuyến gom rác hoặc lau hành lang cho robot đúng loại; robot bận quá 15 phút thì tạo cảnh báo SCHEDULE\_LATE (E1).

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/schedules` | Operator, Supervisor | `{items}`. Operator chỉ thấy tầng mình (S, A: mọi tầng, lọc `floor`) |
| POST | `/schedules` | Operator | Tạo lịch: `missionType` (WASTE\_COLLECTION, CORRIDOR\_CLEANING), `floor`, `time` (`HH:mm`), `recurrence` (thứ 1–7, bỏ trống là hằng ngày), `stops` tuỳ chọn. 201 `{schedule, changed, messages}` |
| PUT | `/schedules/{id}` | Operator | Sửa lịch, cùng body; `{schedule, changed, messages}` |
| PATCH | `/schedules/{id}/status` | Operator | `{active}` (vẫn nhận `isActive`): bật hoặc tắt lịch |
| POST | `/schedules/{id}/run` | Operator | Chạy ngay một lượt, đánh giá ngay (không chờ worker). Header `Idempotency-Key` (thiếu thì server tự sinh). `{schedule, changed, messages}` |
| DELETE | `/schedules/{id}` | Operator | Xoá mềm, 204 |
| GET | `/charging-sessions` | Tất cả | Lịch sử sạc, phân trang `{items, page, pageSize, total}`. Lọc `robotId` (mã robot), `station`, `from`, `to`. Operator chỉ thấy tầng mình |

**Hình dữ liệu (phiên 7d).** `id` của lịch là mã công khai `LD-…` (backend cấp từ `LD-100`).
- Lịch: `{id, type, typeName, robotType, typeEnabled, floor, robot, time, rec, days, on, last, stops}`. `rec` là "Hằng ngày" hoặc "Hằng tuần · T2, T5"; `robot` theo luật `schedRobot` (đúng loại, cùng tầng, không tạm ngưng; ưu tiên robot rảnh, pin đủ); `last` là "07:00 · xong" (ngày khác thêm `dd/MM`), kết quả: `đang chạy`, `xong`, `đã dừng`, `chờ robot (tối đa N phút)`, `không chạy (…)`, chưa chạy là "—".
- `messages`: `[{message, kind}]`, `kind` rỗng (thông báo thường) hoặc `crit`, như `toast` của engine. Ví dụ: "Chạy thử: CLEAN-01 bắt đầu lau hành lang F2", "Lịch LD-03: CLEAN-01 chưa sẵn sàng, chờ tối đa 15 phút", crit "Tầng F3 chưa có robot …, lịch sẽ chờ", crit "Loại “Gom rác” đang tắt, lịch LD-01 không chạy".
- Lỗi: 400 `SCHEDULES_INVALID_REQUEST` ("Chọn loại nhiệm vụ chạy theo lịch", "Chọn tầng", "Chọn giờ chạy"), 403 `FLOOR_FORBIDDEN`, 404 `SCHEDULES_NOT_FOUND`, 409 `SCHEDULES_RUN_IN_PROGRESS` (lịch đang có lượt chờ robot), 409 `SCHEDULES_HAS_OPEN_RUN` (xoá khi có lượt mở).
- Nhiệm vụ sinh từ lịch có mã `NV-…` như nhiệm vụ thường, ghi chú "Từ lịch LD-…".
- Phiên sạc: `{robot, station, stationName, floor, date, queuedAt, startedAt, endedAt, batteryStart, batteryEnd, status, statusLabel, waitSeconds}`; `status` ∈ `QUEUED` (Đang về trạm), `CHARGING` (Đang sạc), `COMPLETED` (Sạc xong), trạng thái khác của FinalDB là Ngắt sạc. Query sai: 400 `CHARGING_SESSIONS_INVALID_QUERY`.
- Lệnh gửi sạc (`POST /robots/{code}/charge`): robot sạc tới 100 % và ở `CHARGING` ít nhất 5 giây (hợp đồng MQTT v1.2), kể cả khi đã đứng ở trạm.

Trạng thái trạm sạc hiện tại nằm ở `GET /charging-stations` (mục 3). Robot tự về sạc khi pin dưới 20% là việc của backend, không cần API.

## 11. Tổng quan, báo cáo, nhật ký

Màn SC-20 Tổng quan, SC-21 Báo cáo vận hành, SC-23 Hiệu suất robot, SC-07 Nhật ký. Các số tổng hợp tính ở backend, frontend chỉ vẽ.

| Method | Endpoint | Vai trò | Mô tả |
| --- | --- | --- | --- |
| GET | `/dashboard/overview` | Supervisor | Hôm nay, mọi tầng: số nhiệm vụ, đúng hạn, đang chạy/chờ, quá hạn, sự cố mở, nhiệm vụ xong theo giờ và theo loại, việc đang làm của từng robot (trạng thái và pin robot lấy từ `/robots` realtime) |
| GET | `/reports/operations` | Supervisor | Báo cáo vận hành theo `from`, `to`, `floor`, gộp theo ngày: điều phối (thời gian chạy và phút trễ so với xếp tuần tự, dự phòng, chỉnh tay), giao trễ (nguyên nhân, khoa), xử lý sự cố (Operator, loại) |
| GET | `/reports/operations/export` | Supervisor | Xuất báo cáo ra file, `format` = xlsx hoặc csv |
| GET | `/reports/robot-performance` | Supervisor | Từ 06:00 hôm nay, theo từng robot: điểm, hoàn thành, đúng hạn, độ sẵn sàng, quãng đường, số chuyến, sự cố; lọc `floor` |
| GET | `/logs` | Supervisor, Admin | Nhật ký hoạt động: thời gian, người (hoặc Hệ thống), hành động, nội dung. Lọc `actor`, `action`, `from`, `to`, `q` |
| GET | `/logs/export` | Supervisor, Admin | Xuất nhật ký ra csv |
| GET | `/events` | Tất cả | Sự kiện vận hành gần nhất cho khung “Diễn biến” trên bản đồ; `since` để lấy phần bị lỡ khi mất kết nối realtime |

Tổng quan và báo cáo (phiên 7e). Mã lỗi: `REPORT_INVALID_QUERY` "Khoảng ngày của báo cáo không hợp lệ", `REPORT_RANGE_TOO_LARGE` "Chỉ xem được báo cáo trong tối đa 93 ngày mỗi lần", `REPORT_FORMAT_INVALID` "Chỉ xuất được báo cáo dạng .csv hoặc .xlsx", `NOT_FOUND` khi tầng không còn. Operator, Admin: 403.
- `GET /dashboard/overview` → `{kpi:{total, done, failed, run, queue, dlN, lateN, ontime}, incidents:[{id:"SC-…", typeName, robot, openSeconds}], incidentsToday, overdue:["NV-…"], lowBat, series:[{key, name, color}], byHour:[{h, v:[số theo series]}], nowHour, jobs:{"MED-01":{kind, place}}}`. Xong gồm `COMPLETED_BY_HUMAN`; trễ khi giao ≥ hạn + 60 giây; byHour từ 6 giờ tới max(12, giờ hiện tại).
- `GET /reports/operations?from=yyyy-MM-dd&to=yyyy-MM-dd&floor=` (ngày Việt Nam, tối đa 93 ngày) → `{from, to, sampleDays:0, days:[{date, label:"dd/MM", dow, today, sample, tasks, deliv, bat, fb, adj, adjB, plans:{duration, baseDuration, saving, late, baseLate, distance, baseDistance}, completion, avgMin, dl, late, incN, incOpen}], totals:{…, plans, ontime, fbRate, adjRate}, causes:[{key, label, hint, count}], departments:[{code, label, n, late, rate, cause, causeLabel}] (6 khoa), incidents:{op, auto, avgOp, maxOp, byOperator:[{name, n, avg, max}], byType:[{type, label, n, avg}]}}`. Bỏ `groupBy`. `plans` cộng số dự kiến lúc phát lệnh của các lô; `saving` = 1 − `duration` / `baseDuration`, `null` khi không có lô nào có thời gian.
- `GET /reports/operations/export?…&format=csv|xlsx`: CSV một bảng theo ngày, 22 cột (Ngày dd/MM/yyyy, Thứ, Nhiệm vụ, Giao hàng, Hoàn thành (%), Thời gian giao TB (phút), Đơn có hạn đã giao, Đơn giao trễ, Đúng hạn (%), Số lô, Lô dự phòng, Số lần chỉnh tay, Lô chỉnh tay, Thời gian chạy (phút), Thời gian nếu xếp tuần tự (phút), Xong sớm hơn (%), Phút trễ dự kiến, Phút trễ nếu xếp tuần tự, Quãng đường (m), Quãng đường nếu xếp tuần tự (m), Sự cố, Sự cố đang mở), UTF-8 BOM, dấu phẩy, CRLF, chặn công thức như `/logs/export`. XLSX 4 sheet: Tổng hợp, Theo ngày, Giao trễ theo khoa, Sự cố theo Operator. Tên file `RMMS_bao-cao-van-hanh_yyyyMMdd-HHmm.csv|xlsx`.
- `GET /reports/robot-performance?floor=all|F2…` → `{floor, robots:[{id, type, typeName, floor, score, done, byHuman, failed, dlN, lateN, completion, ontime, avail, dist, trips, incs, incsOpen}], fleet:{score, scoredN, count, done, byHuman, failed, dlN, lateN, completion, ontime, avail}, retired}`. `done`, đúng hạn chỉ tính đơn robot tự giao; `byHuman` là đơn của chuyến đó mà người phải giao tay; `completion` = done / (done + byHuman + failed). Không gồm robot đã xoá; `retired` đếm mọi robot đã xoá. Điểm = 40% hoàn thành + 25% đúng hạn + 35% sẵn sàng, phần thiếu thì bỏ ra và tính lại trọng số. `dist` là quãng đường dự kiến của các chuyến đã xong.
- `GET /plans/{code}` (mã `L-…`, Operator tầng mình, Supervisor) → `{batch, tasks:[{id, destName, priority, robotId, chips:[{text, tone, plain, title}]}]}`; 404 `NOT_FOUND` "Không có lô điều phối này", 403 `FLOOR_FORBIDDEN`. `GET /plans` có thêm `date` (dd/MM) trong mỗi lô.

Nhật ký (phiên 7c):
- `GET /logs?who=&act=&q=&from=&to=&page=&pageSize=`: `who` là tên hiển thị (hoặc “Hệ thống”), `act` là nhãn tiếng Việt, `q` tìm không phân biệt hoa thường trong người, hành động, đối tượng: gõ đúng mã đang hiện (`NV-…`, `CH-…`, `MED-…`), mã chuyến ra mọi dòng của chuyến đó, không tìm trong GUID bị ẩn. Mặc định 300 dòng mỗi trang, dòng mới nhất ở trang 1; màn SC-07 gọi 50 dòng mỗi trang. Trả `{items:[{id, t, at, who, role, act, obj}], total, page, pageSize, actors[], actions[]}`. `t` là HH:mm, dòng của ngày khác là dd/MM HH:mm; `at` là thời điểm đầy đủ. `obj` là mã công khai hoặc câu mô tả, không có GUID; dòng huỷ nhiệm vụ có lý do, dòng cử người có tên người được cử. Không trả dòng `AUTH_REFRESH`.
- `GET /logs/export` cùng bộ lọc: CSV UTF-8 có BOM, dấu phẩy, CRLF, mọi ô văn bản đặt trong nháy kép; ô bắt đầu bằng `= + - @` có thêm `'` để Excel không chạy công thức. Cột: Thời điểm (yyyy-MM-dd HH:mm:ss giờ máy chủ), Người / hệ thống, Vai trò, Hành động, Đối tượng. Tên file `RMMS_nhat-ky_yyyyMMdd-HHmm.csv`. Quá 50.000 dòng: 409 `LOG_EXPORT_LIMIT_EXCEEDED` “Quá 50.000 dòng. Hãy lọc bớt rồi xuất lại.”.

## 12. Realtime cho frontend và cầu nối MQTT

Frontend không nói chuyện trực tiếp với MQTT. Backend nghe MQTT từ robot, cập nhật dữ liệu, rồi đẩy thay đổi xuống trình duyệt qua **SignalR** (WebSocket của .NET).

### SignalR hub `/hubs/ops`

Kết nối kèm access token. Sau khi kết nối, client gọi `JoinFloor(floorCode)` để chỉ nhận sự kiện của tầng đang xem; Operator chỉ được vào tầng của mình, Supervisor và Admin vào tầng nào cũng được. Sự kiện hệ thống (AI\_DOWN, BROKER\_DOWN) gửi cho mọi người.

| Sự kiện server gửi | Khi nào | Dữ liệu | Màn dùng |
| --- | --- | --- | --- |
| `robot.updated` | Mỗi lần robot gửi state (khoảng 1 giây), đổi trạng thái, đổi kết nối | id, floor, x, y, battery, status, isConnected, tripId, điểm đang tới | SC-13, SC-14, SC-17, SC-18 |
| `task.updated` | Nhiệm vụ đổi trạng thái | id, status, robotId, slot, reason | SC-12, SC-17, SC-19 |
| `trip.updated` | Tới hoặc rời điểm dừng, ngăn được lấy, chuyến kết thúc | tripId, idx, stops, slots | SC-17, SC-13 |
| `incident.created` / `incident.updated` | Có cảnh báo mới hoặc sự cố đổi giai đoạn | bản tóm tắt sự cố | SC-16, thông báo góc màn hình |
| `plan.drafted` | Backend tự soạn kế hoạch (robot vừa rảnh) | planId, lý do | SC-11 |
| `queue.changed` | Thêm, sửa, huỷ nhiệm vụ chờ | số đơn chờ theo tầng | SC-12, menu đếm số |
| `import.received` | File mới vào hộp thư bệnh viện | fileId, tên file | SC-10 |
| `event.logged` | Sự kiện vận hành mới | thời gian, loại, nội dung | Khung diễn biến SC-13 |
| `map.changed` | Thêm, sửa, xoá tầng hoặc vị trí; tải, phát hành bản đồ; khoá cạnh; bảo trì tầng; sửa số cổng | floor | SC-03, SC-04, SC-13, SC-18 |
| `schedules.changed` | Tạo, sửa, bật/tắt, xoá, chạy thử lịch; worker tạo lượt, lượt đổi kết quả | floor, mã lịch | SC-15 |
| `charging.changed` | Phiên sạc được xếp, bắt đầu, xong hoặc bị ngắt | floor, robot | SC-18, SC-14 |

Thêm một sự kiện chỉ gửi cho Admin: `passwordReset.requested` (mã yêu cầu, username, thời điểm), để menu Người dùng & vai trò hiện số yêu cầu chờ và màn SC-02 tự cập nhật.

### Cầu nối MQTT (nội bộ backend)

| Topic | Backend làm gì |
| --- | --- |
| Nghe `rmms/v1/+/state` | Cập nhật vị trí, pin, heartbeat. Xử lý sự kiện ARRIVED (bắt đầu đếm giờ chờ), COMPARTMENT\_EMPTY (nhiệm vụ COMPLETED, hoặc WRONG\_SLOT nếu sai khoa), BUTTON\_PRESSED, STOP\_COMPLETED |
| Nghe `rmms/v1/+/alert` | Tạo sự cố, tính đề xuất, tự xử lý nếu được |
| Gửi `rmms/v1/{id}/order` | Khi phát lệnh, giao lại chuyến (REASSIGN), chạy lịch, thêm điểm RETURN |
| Gửi `rmms/v1/{id}/command` | CLOSE\_AND\_CONTINUE, dừng, tiếp tục, về sạc, bảo trì |
| Theo dõi kết nối broker | Mất broker thì tạo một sự cố BROKER\_DOWN (E4), không tạo hàng loạt B5 |

Bộ đếm giờ chạy nền (BackgroundService) cần có: hết giờ chờ ở khoa (A1), 15 giây tự đi (A2), 2 phút chờ Operator (A1), hết giờ xếp hàng (A5), heartbeat 5 giây (B5), giờ lịch định kỳ và 15 phút chờ (E1), điểm chờ tăng dần trong hàng chờ.

### Endpoint chỉ dùng khi demo

Khung “Giả lập tình huống” và các nút điều khiển đồng hồ mô phỏng không có trong hệ thống thật: sự cố đến từ Webots. Frontend hiện gọi các endpoint dưới đây vào backend giả (mock). Nếu nhóm muốn giữ khi demo với backend thật, chỉ bật ở môi trường Development; backend gửi lệnh tạo tình huống sang controller Webots.

- `GET /dev/scenarios?code=B2` (Operator): danh sách kịch bản theo nhóm, robot đang ở đúng trạng thái, robot có thể tua nhanh, gợi ý và bảng cách tạo từng tình huống.
- `POST /dev/scenarios` (Operator) với `{ "code": "B2", "robotId": "MED-01" }` (robotId tuỳ chọn): tạo tình huống, trả `incidentId` của sự cố vừa sinh (nếu có).
- `GET /dev/state` và `PATCH /dev/state` với `{ frozen, speed, aiDown, simulateNoShow }`: tạm dừng / chạy đồng hồ mô phỏng, tốc độ (1, 5, 10, 30, 60), giả lập AI không phản hồi (E3), giả lập có khoa không lấy hàng (A1). Dùng cho các nút ở thanh trên.
- `POST /imports/sample` (Operator): tạo lô DRAFT từ bộ 10 dòng mẫu, thay cho việc chọn file khi demo.
- `GET /dev/mqtt-messages?includeState=` (Admin, chỉ môi trường Development, nơi khác 404): 80 tin MQTT gần nhất lấy thật từ broker (client riêng `{ClientId}-tap` nghe `rmms/#`, giữ 400 tin trong bộ nhớ, bỏ tin retained). Trả `{items:[{t:"HH:mm:ss", dir:"→ robot"|"← robot", topic, payload}]}`; `payload` là JSON nếu đọc được, không thì là chuỗi. Mặc định ẩn tin `state` định kỳ; `includeState=true` để hiện.

## 13. Màn hình gọi API nào, và thứ tự nên làm

| Màn | API khi mở màn | API khi bấm nút | Realtime |
| --- | --- | --- | --- |
| Đăng nhập, đặt mật khẩu lần đầu, đổi mật khẩu, quên mật khẩu, đăng xuất, menu | — | `POST /auth/login`, `GET /auth/me`, POST /auth/change-password, POST /auth/forgot-password, POST /auth/logout | — |
| SC-13 Bản đồ trực tiếp | `GET /floors/{f}/map`, `GET /robots?floor=`, `GET /events` | commands (dừng khẩn, chạy tiếp) | robot.updated, trip.updated, event.logged |
| SC-14 Chi tiết robot | `GET /robots/{id}`, `GET /robots/{id}/history` | commands (dừng khẩn, chạy tiếp), suspend, resume, charge, maintenance, back-to-service | robot.updated |
| SC-10 Tạo nhiệm vụ | `GET /items`, `GET /locations?kind=DEPT`, `GET /hospital-files`, `GET /imports` | `POST /requests/preview`, `POST /requests`, `GET /imports/template`, `POST /imports`, `POST /imports/{id}/commit`, `DELETE /imports/{id}` | import.received |
| SC-12 Hàng chờ | `GET /tasks/queue`, `GET /tasks?status=DELIVERY_FAILED` | `PUT /tasks/{id}`, `POST /tasks/{id}/cancel`, `POST /tasks/{id}/redeliver` | queue.changed, task.updated |
| SC-11 Điều phối | `GET /plans/current` | `POST /plans`, `PATCH .../tasks/{id}`, `PATCH .../priority`, `DELETE .../trips/{robotId}`, `DELETE /plans/current`, `POST /plans/current/release` | plan.drafted, robot.updated |
| SC-17 Chuyến đang chạy | `GET /trips?status=DISPATCHED,IN_PROGRESS` | — | trip.updated, task.updated |
| SC-16 Cảnh báo & sự cố | `GET /incidents`, `GET /incidents/{id}`, `GET /incidents/stats` | `POST /incidents/{id}/actions` | incident.created, incident.updated |
| SC-15 Lịch định kỳ | `GET /schedules` | POST, PUT, status, run, DELETE lịch | schedules.changed, task.updated, trip.updated |
| SC-19 Lịch sử nhiệm vụ | `GET /tasks?view=history`, `GET /tasks/{id}/timeline` | — | task.updated |
| SC-18 Trạm sạc | `GET /charging-stations`, `GET /charging-sessions` | `PATCH /charging-stations/{code}` (Admin) | robot.updated, charging.changed, map.changed |
| SC-20 Tổng quan | `GET /dashboard/overview` | — | robot.updated, incident.created |
| SC-21 Báo cáo vận hành | `GET /reports/operations` | `GET /reports/operations/export` | — |
| SC-22 Lịch sử điều phối | `GET /plans`, `GET /plans/{code}` | — | — |
| SC-23 Hiệu suất robot | `GET /reports/robot-performance` | — | — |
| SC-07 Nhật ký | `GET /logs` | `GET /logs/export` | — |
| SC-02 Người dùng | `GET /users` | POST, PUT, status, reset-password; GET /password-reset-requests và reject | — |
| SC-03, SC-04 Tầng, vị trí | `GET /floors`, `GET /floors/{f}/map`, `GET /locations` | API nhóm 3 | — |
| SC-05 Robot | `GET /robot-types`, `GET /robots` | API nhóm 4 | robot.updated |
| SC-06, SC-08 Luật, danh mục | `GET /mission-types`, `GET /config`, `GET /items` | API nhóm 5 | — |

### Thứ tự nên làm

Làm theo thứ tự dưới để mỗi bước có thể demo được ngay.

1. Xác thực, người dùng, menu theo vai trò (nhóm 2).
2. Dữ liệu nền và seed: tầng, vị trí, loại robot, danh mục hàng, loại nhiệm vụ, cấu hình (nhóm 3, 5; chỉ cần các API GET trước).
3. Robot + cầu nối MQTT + SignalR `robot.updated`: bản đồ trực tiếp thấy robot Webots chạy.
4. Tạo nhiệm vụ, import Excel, hàng chờ (nhóm 6, 7).
5. Lập kế hoạch, phát lệnh, chuyến (nhóm 8): bắt đầu bằng thuật toán dự phòng vì đơn giản, thêm AI sau.
6. Giao hàng bằng cảm biến và các bộ đếm giờ A1, A2; dòng thời gian nhiệm vụ.
7. Cảnh báo và sự cố (nhóm 9), bắt đầu từ A1, B1, B2 rồi tới các loại còn lại.
8. Lịch định kỳ và sạc (nhóm 10).
9. Tổng quan, báo cáo, nhật ký, các API ghi của Admin (nhóm 11 và phần còn lại của 3, 4, 5).
