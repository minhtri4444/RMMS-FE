# src/legacy

`engine.js` là lõi mô phỏng lấy nguyên từ prototype v8.2 (một file HTML): dữ liệu mẫu, luật ghép chuyến, sự cố, bộ đếm giờ.

- **Chỉ chạy ở chế độ giả lập** (`VITE_USE_MOCK=true`), khi không có backend: `src/mocks/server/` gọi lõi này để trả lời như API thật.
- Chế độ thật không tải file này: mọi màn hình lấy dữ liệu từ backend qua `src/services/api`.
- File sinh tự động, **không sửa tay**. Cần đổi hành vi của bản giả lập thì sửa trong `src/mocks/server/`.
