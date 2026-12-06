# Giai đoạn 7: 15 màn kiểu B (45 API), chia 5 phiên

Mỗi phiên: `/clear` → plan mode (Shift+Tab) → dán NGUYÊN khung của phiên đó → kế hoạch hiện ra chọn "Yes, and use auto mode". Docker Desktop phải đang chạy. Xong phiên: tự commit theo message Claude đề xuất.

## Phiên 7a: Tầng, bản đồ, vị trí, trạm sạc (14 API)

```
Giai đoạn 7, phiên 7a: màn Admin Tầng và bản đồ (SC-03), Vị trí (SC-04) và Trạm sạc. API docs/02: POST/PUT/DELETE /floors, map-versions (tải lên, lịch sử, phát hành), PATCH edges, POST maintenance, POST/PUT/PATCH status/DELETE /locations, GET/PATCH /charging-stations (docs/06 mục 1.8, 3.17). DELETE /floors và DELETE /locations backend còn thiếu.
Chỉ dùng database cục bộ (LocalConnection) qua D:\RMMS\dev-up.ps1 -Db Local -Webots F2 khi cần robot; không ghi vào bản thử Supabase hay database chung. Làm theo D:\RMMS\CLAUDE.md, docs/02, docs/04, docs/06 (quyết định 6.3) và src/legacy/engine.js. Test xUnit dùng Postgres tạm bằng Docker.
Với từng màn của phiên này:
1) Backend: so với docs/02 và cách engine.js đang làm; sửa cho khớp (dùng mã công khai thay GUID theo quyết định 8, ProblemDetails có câu tiếng Việt, quyền, lọc tầng), thêm API còn thiếu. Viết test cho các luật.
2) Mock: thêm handler cho các API này trong src/mocks/server (dùng chính engine mô phỏng, DTO trong dto.js) để VITE_USE_MOCK=true vẫn chạy y như cũ.
3) Frontend: chuyển màn từ kiểu B (useSim, data-act, đọc thẳng engine) sang kiểu A (useResource/useCommand, *Service.js, *Resources.js) như 8 màn đã làm; GIỮ NGUYÊN giao diện, câu chữ, nút, thông báo. Không sửa src/legacy/engine.js.
4) Chạy thử trên web: VITE_USE_MOCK=true và false, thao tác như người dùng, hai bên cho cùng kết quả. Đăng nhập theo luật trong CLAUDE.md. Các màn chưa chuyển vẫn phải chạy như cũ.
Cách viết code theo phong cách sẵn có của từng repo; comment tối thiểu, không để code thử hay code bị comment-out. Script SQL mới (nếu có): số tiếp theo, chỉ chạy trên database cục bộ sau khi tôi duyệt, ghi vào docs/database-setup.md là chưa chạy trên bản thử và database chung.
Cuối cùng đánh dấu docs/05 mục 4, ghi kết quả vào docs/06. KHÔNG commit, KHÔNG push: liệt kê file đã thay đổi ở từng repo và đề xuất message commit. Không báo xong khi chưa chạy thử trên web; nêu rõ phần chưa kiểm.
Riêng phiên này: bản đồ phát hành mới phải dùng được ngay cho Bản đồ trực tiếp, lập kế hoạch (đường đi) và không làm lệch world Webots hiện có; khoá cạnh và bảo trì tầng phải có tác dụng lên lập kế hoạch.
```

## Phiên 7b: Robot (11 API)

```
Giai đoạn 7, phiên 7b: màn Admin Robot và loại robot (SC-05) và Chi tiết robot (SC-14). API docs/02: PUT /robot-types/{type}; POST/PUT/DELETE /robots; GET /robots/{id}, GET /robots/{id}/history; POST /robots/{id}/suspend, resume, charge, maintenance, back-to-service (docs/06 mục 1.8, 3.17). Hiện các API robot nhận GUID; chuyển sang mã robot (MED-01…). Tạm ngưng, chạy lại, bảo trì phải gửi lệnh MQTT xuống robot Webots và cập nhật realtime.
Chỉ dùng database cục bộ (LocalConnection) qua D:\RMMS\dev-up.ps1 -Db Local -Webots F2 khi cần robot; không ghi vào bản thử Supabase hay database chung. Làm theo D:\RMMS\CLAUDE.md, docs/02, docs/04, docs/06 (quyết định 6.3) và src/legacy/engine.js. Test xUnit dùng Postgres tạm bằng Docker.
Với từng màn của phiên này:
1) Backend: so với docs/02 và cách engine.js đang làm; sửa cho khớp (dùng mã công khai thay GUID theo quyết định 8, ProblemDetails có câu tiếng Việt, quyền, lọc tầng), thêm API còn thiếu. Viết test cho các luật.
2) Mock: thêm handler cho các API này trong src/mocks/server (dùng chính engine mô phỏng, DTO trong dto.js) để VITE_USE_MOCK=true vẫn chạy y như cũ.
3) Frontend: chuyển màn từ kiểu B (useSim, data-act, đọc thẳng engine) sang kiểu A (useResource/useCommand, *Service.js, *Resources.js) như 8 màn đã làm; GIỮ NGUYÊN giao diện, câu chữ, nút, thông báo. Không sửa src/legacy/engine.js.
4) Chạy thử trên web: VITE_USE_MOCK=true và false, thao tác như người dùng, hai bên cho cùng kết quả. Đăng nhập theo luật trong CLAUDE.md. Các màn chưa chuyển vẫn phải chạy như cũ.
Cách viết code theo phong cách sẵn có của từng repo; comment tối thiểu, không để code thử hay code bị comment-out. Script SQL mới (nếu có): số tiếp theo, chỉ chạy trên database cục bộ sau khi tôi duyệt, ghi vào docs/database-setup.md là chưa chạy trên bản thử và database chung.
Cuối cùng đánh dấu docs/05 mục 4, ghi kết quả vào docs/06. KHÔNG commit, KHÔNG push: liệt kê file đã thay đổi ở từng repo và đề xuất message commit. Không báo xong khi chưa chạy thử trên web; nêu rõ phần chưa kiểm.
Riêng phiên này: kiểm luật số ngăn × tải mỗi ngăn ≤ tải trọng và tối đa mỗi ngăn × kg ≤ tải ngăn khi sửa loại robot; thêm hay xoá robot không làm hỏng Webots (robot không có trong world thì hiện chưa kết nối).
```

## Phiên 7c: Danh mục, cấu hình, nhật ký, MQTT (9 API)

```
Giai đoạn 7, phiên 7c: màn Admin Mặt hàng và Loại nhiệm vụ (SC-06), Cấu hình luật (SC-08), Nhật ký (SC-07) và Tin nhắn MQTT (Admin). API docs/02: POST/PUT/PATCH status /items; PUT/PATCH status /mission-types; PUT /config; GET /logs, GET /logs/export; GET /dev/mqtt-messages (backend còn thiếu) (docs/06 mục 1.8, 3.17).
Chỉ dùng database cục bộ (LocalConnection) qua D:\RMMS\dev-up.ps1 -Db Local -Webots F2 khi cần robot; không ghi vào bản thử Supabase hay database chung. Làm theo D:\RMMS\CLAUDE.md, docs/02, docs/04, docs/06 (quyết định 6.3) và src/legacy/engine.js. Test xUnit dùng Postgres tạm bằng Docker.
Với từng màn của phiên này:
1) Backend: so với docs/02 và cách engine.js đang làm; sửa cho khớp (dùng mã công khai thay GUID theo quyết định 8, ProblemDetails có câu tiếng Việt, quyền, lọc tầng), thêm API còn thiếu. Viết test cho các luật.
2) Mock: thêm handler cho các API này trong src/mocks/server (dùng chính engine mô phỏng, DTO trong dto.js) để VITE_USE_MOCK=true vẫn chạy y như cũ.
3) Frontend: chuyển màn từ kiểu B (useSim, data-act, đọc thẳng engine) sang kiểu A (useResource/useCommand, *Service.js, *Resources.js) như 8 màn đã làm; GIỮ NGUYÊN giao diện, câu chữ, nút, thông báo. Không sửa src/legacy/engine.js.
4) Chạy thử trên web: VITE_USE_MOCK=true và false, thao tác như người dùng, hai bên cho cùng kết quả. Đăng nhập theo luật trong CLAUDE.md. Các màn chưa chuyển vẫn phải chạy như cũ.
Cách viết code theo phong cách sẵn có của từng repo; comment tối thiểu, không để code thử hay code bị comment-out. Script SQL mới (nếu có): số tiếp theo, chỉ chạy trên database cục bộ sau khi tôi duyệt, ghi vào docs/database-setup.md là chưa chạy trên bản thử và database chung.
Cuối cùng đánh dấu docs/05 mục 4, ghi kết quả vào docs/06. KHÔNG commit, KHÔNG push: liệt kê file đã thay đổi ở từng repo và đề xuất message commit. Không báo xong khi chưa chạy thử trên web; nêu rõ phần chưa kiểm.
Riêng phiên này: sửa mặt hàng phải chặn khi tối đa mỗi ngăn × kg vượt tải ngăn (kèm gợi ý như mock); đổi cấu hình (ngưỡng pin, heartbeat, trọng số, β…) phải có tác dụng ngay lên backend, AI và các worker; tin MQTT lấy 80 tin gần nhất thật từ broker.
```

## Phiên 7d: Lịch định kỳ, sạc, lịch sử nhiệm vụ (7 API + lịch sử)

```
Giai đoạn 7, phiên 7d: màn Lịch định kỳ (SC-15), Sạc (SC-18) và Lịch sử nhiệm vụ (SC-19). API docs/02: GET/POST/PUT/PATCH status/POST run/DELETE /schedules; GET /charging-sessions; GET /tasks (tìm kiếm, lọc), GET /tasks/{id}/timeline (docs/06 mục 1.8, 3.16, 3.17). ScheduleWorker đã bật ở 6c.
Chỉ dùng database cục bộ (LocalConnection) qua D:\RMMS\dev-up.ps1 -Db Local -Webots F2 khi cần robot; không ghi vào bản thử Supabase hay database chung. Làm theo D:\RMMS\CLAUDE.md, docs/02, docs/04, docs/06 (quyết định 6.3) và src/legacy/engine.js. Test xUnit dùng Postgres tạm bằng Docker.
Với từng màn của phiên này:
1) Backend: so với docs/02 và cách engine.js đang làm; sửa cho khớp (dùng mã công khai thay GUID theo quyết định 8, ProblemDetails có câu tiếng Việt, quyền, lọc tầng), thêm API còn thiếu. Viết test cho các luật.
2) Mock: thêm handler cho các API này trong src/mocks/server (dùng chính engine mô phỏng, DTO trong dto.js) để VITE_USE_MOCK=true vẫn chạy y như cũ.
3) Frontend: chuyển màn từ kiểu B (useSim, data-act, đọc thẳng engine) sang kiểu A (useResource/useCommand, *Service.js, *Resources.js) như 8 màn đã làm; GIỮ NGUYÊN giao diện, câu chữ, nút, thông báo. Không sửa src/legacy/engine.js.
4) Chạy thử trên web: VITE_USE_MOCK=true và false, thao tác như người dùng, hai bên cho cùng kết quả. Đăng nhập theo luật trong CLAUDE.md. Các màn chưa chuyển vẫn phải chạy như cũ.
Cách viết code theo phong cách sẵn có của từng repo; comment tối thiểu, không để code thử hay code bị comment-out. Script SQL mới (nếu có): số tiếp theo, chỉ chạy trên database cục bộ sau khi tôi duyệt, ghi vào docs/database-setup.md là chưa chạy trên bản thử và database chung.
Cuối cùng đánh dấu docs/05 mục 4, ghi kết quả vào docs/06. KHÔNG commit, KHÔNG push: liệt kê file đã thay đổi ở từng repo và đề xuất message commit. Không báo xong khi chưa chạy thử trên web; nêu rõ phần chưa kiểm.
Riêng phiên này: chạy thật một lịch tạo từ màn Lịch định kỳ với Webots; màn Sạc hiện đúng cổng, hàng chờ cổng và phiên sạc realtime; Lịch sử nhiệm vụ có dòng thời gian đầy đủ của một nhiệm vụ đã giao thật.
```

## Phiên 7e: Supervisor (4 API + lịch sử điều phối)

```
Giai đoạn 7, phiên 7e: màn Supervisor: Dashboard (SC-20), Báo cáo vận hành (SC-21), Hiệu suất robot (SC-22), Lịch sử điều phối (SC-23). API docs/02: GET /dashboard/overview, GET /reports/operations (+ /export csv/xlsx), GET /reports/robot-performance (backend còn thiếu), GET /plans/{id} (docs/06 mục 1.8, 3.17).
Chỉ dùng database cục bộ (LocalConnection) qua D:\RMMS\dev-up.ps1 -Db Local -Webots F2 khi cần robot; không ghi vào bản thử Supabase hay database chung. Làm theo D:\RMMS\CLAUDE.md, docs/02, docs/04, docs/06 (quyết định 6.3) và src/legacy/engine.js. Test xUnit dùng Postgres tạm bằng Docker.
Với từng màn của phiên này:
1) Backend: so với docs/02 và cách engine.js đang làm; sửa cho khớp (dùng mã công khai thay GUID theo quyết định 8, ProblemDetails có câu tiếng Việt, quyền, lọc tầng), thêm API còn thiếu. Viết test cho các luật.
2) Mock: thêm handler cho các API này trong src/mocks/server (dùng chính engine mô phỏng, DTO trong dto.js) để VITE_USE_MOCK=true vẫn chạy y như cũ.
3) Frontend: chuyển màn từ kiểu B (useSim, data-act, đọc thẳng engine) sang kiểu A (useResource/useCommand, *Service.js, *Resources.js) như 8 màn đã làm; GIỮ NGUYÊN giao diện, câu chữ, nút, thông báo. Không sửa src/legacy/engine.js.
4) Chạy thử trên web: VITE_USE_MOCK=true và false, thao tác như người dùng, hai bên cho cùng kết quả. Đăng nhập theo luật trong CLAUDE.md. Các màn chưa chuyển vẫn phải chạy như cũ.
Cách viết code theo phong cách sẵn có của từng repo; comment tối thiểu, không để code thử hay code bị comment-out. Script SQL mới (nếu có): số tiếp theo, chỉ chạy trên database cục bộ sau khi tôi duyệt, ghi vào docs/database-setup.md là chưa chạy trên bản thử và database chung.
Cuối cùng đánh dấu docs/05 mục 4, ghi kết quả vào docs/06. KHÔNG commit, KHÔNG push: liệt kê file đã thay đổi ở từng repo và đề xuất message commit. Không báo xong khi chưa chạy thử trên web; nêu rõ phần chưa kiểm.
Riêng phiên này: số liệu Dashboard và báo cáo tính từ dữ liệu thật (nhiệm vụ, chuyến, sự cố, telemetry), so sánh cách tính với engine.js; file xuất mở được bằng Excel; sau phiên này rà lại toàn bộ: không còn màn nào dùng useSim khi VITE_USE_MOCK=false.
```
