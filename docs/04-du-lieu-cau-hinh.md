# RMMS — Dữ liệu cấu hình đang dùng trong project

Nov 14, 2026 · @Dinh Minh Tri

Giá trị dưới đây đọc trực tiếp từ dữ liệu mô phỏng đang chạy trong project frontend (`src/legacy/engine.js`), không phải từ tài liệu thiết kế. Tên trường ở tiêu đề cột là tên trong tài liệu; trong code hiện đặt là `slotKg`, `payload`, `pack`, `kg`, `lim`.

**Cần chốt:** tầng 3 không có điểm lấy cho vận chuyển mẫu xét nghiệm. Tài liệu Scope (mục 10 và 12) đã ghi đây là chủ ý: mẫu xét nghiệm chỉ chạy ở tầng 2, nhóm chỉ cần xác nhận lại.

## 1. Tải của robot có ngăn

| Loại robot | Số ngăn | MaxLoadPerSlotKg | MaxPayloadKg | Kích thước ngăn |
| --- | --- | --- | --- | --- |
| MED\_CART (Xe thuốc) | 4 | 5 | 20 | 40 × 30 × 20 cm |
| SUPPLY\_CART (Xe vật tư) | 3 | 10 | 30 | 60 × 40 × 30 cm |

Cả hai loại đều khớp: số ngăn × tải mỗi ngăn = tải trọng xe.

## 2. Mười sáu mặt hàng đang dùng

Nhóm TH và XN đi xe thuốc (MED\_CART), nhóm VT đi xe vật tư (SUPPLY\_CART).

| Mã | Tên | Packaging | KgPerUnit | Tối đa mỗi ngăn | Một ngăn đầy (kg) | CapacityLimitReason |
| --- | --- | --- | --- | --- | --- | --- |
| TH-PARA | Paracetamol 500 mg | hộp 10 vỉ × 10 viên | 0,1 | 30 hộp | 3 | Thể tích ngăn |
| TH-AMOX | Amoxicillin 500 mg | hộp 10 vỉ × 10 viên | 0,12 | 30 hộp | 3,6 | Thể tích ngăn |
| TH-CEFT | Ceftriaxone 1 g (tiêm) | lọ bột pha tiêm | 0,03 | 60 lọ | 1,8 | Khay chia ô 60 lọ |
| TH-NACL | NaCl 0,9% 500 ml | chai nhựa 500 ml | 0,55 | 8 chai | 4,4 | Khối lượng (≤ 5 kg/ngăn) |
| TH-INSU | Insulin bút tiêm | bút 3 ml, kèm túi giữ lạnh | 0,04 | 20 bút | 0,8 | Túi giữ lạnh chiếm chỗ |
| TH-NORA | Noradrenalin 1 mg/ml | ống thuỷ tinh 4 ml | 0,01 | 50 ống | 0,5 | Khay chống sốc 50 ô |
| TH-SALB | Salbutamol khí dung | hộp 20 ống 2,5 ml | 0,15 | 20 hộp | 3 | Thể tích ngăn |
| XN-MAU | Ống mẫu máu | ống 4 ml có nắp | 0,01 | 40 ống | 0,4 | Giá đỡ 40 lỗ |
| XN-KHIMAU | Ống khí máu (kèm đá) | ống trong túi đá | 0,15 | 10 ống | 1,5 | Hộp giữ lạnh 10 ô |
| XN-NTIEU | Lọ nước tiểu | lọ 60 ml có nắp | 0,08 | 20 lọ | 1,6 | Giá đỡ 20 lỗ |
| VT-GANG-S | Găng tay khám size S | hộp 100 chiếc | 0,55 | 15 hộp | 8,25 | Thể tích ngăn |
| VT-GANG-M | Găng tay khám size M | hộp 100 chiếc | 0,55 | 15 hộp | 8,25 | Thể tích ngăn |
| VT-GAC | Gạc vô khuẩn 10 × 10 cm | gói 10 miếng | 0,05 | 80 gói | 4 | Thể tích ngăn |
| VT-BOM5 | Bơm tiêm 5 ml | hộp 100 cái | 0,9 | 10 hộp | 9 | Khối lượng (≤ 10 kg/ngăn) |
| VT-TBANG | Bộ dụng cụ thay băng | bộ tiệt khuẩn đóng túi | 0,4 | 20 bộ | 8 | Thể tích ngăn |
| VT-KTRANG | Khẩu trang y tế | hộp 50 cái | 0,25 | 24 hộp | 6 | Thể tích ngăn |

Không mặt hàng nào vượt tải ngăn khi xếp đầy. Sát giới hạn nhất là TH-NACL (4,4 kg trên ngăn 5 kg) và VT-BOM5 (9 kg trên ngăn 10 kg).

## 3. Điểm lấy theo loại nhiệm vụ và tầng

| Loại nhiệm vụ | Robot thực hiện | Tầng 2 | Tầng 3 |
| --- | --- | --- | --- |
| MEDICINE\_DELIVERY | MED\_CART | F2-PHARM (Phòng thuốc) | F3-PHARM (Phòng thuốc) |
| SUPPLY\_DELIVERY | SUPPLY\_CART | F2-STORE (Kho vật tư) | F3-STORE (Kho vật tư) |
| SPECIMEN\_TRANSPORT | MED\_CART | F2-BLOOD (Phòng lấy máu) | **chưa đặt** |

Cả ba loại nhiệm vụ đều đang bật.

### Cần chốt: mẫu xét nghiệm ở tầng 3

SPECIMEN\_TRANSPORT đang bật nhưng bản đồ F3 không có phòng lấy mẫu, nên tầng 3 chưa có điểm lấy. Màn Loại nhiệm vụ & luật của Administrator cũng đang hiện “F3: chưa đặt”. Tài liệu Scope đang chọn cách thứ hai. Hai lựa chọn:

- Thêm một phòng lấy mẫu ở F3 (ví dụ F3-BLOOD) để loại nhiệm vụ này chạy được ở cả hai tầng.
- Ghi rõ trong tài liệu là vận chuyển mẫu xét nghiệm chỉ áp dụng cho F2.

### Cách hệ thống xác định điểm lấy

Điểm lấy không ghi cứng theo từng cặp loại nhiệm vụ + tầng. Mỗi loại nhiệm vụ gắn với một loại vị trí (phòng thuốc, kho vật tư, phòng thu mẫu); hệ thống lấy vị trí thuộc loại đó trên tầng tương ứng. Administrator có thể chỉ định riêng một điểm cho từng tầng ở hộp “Sửa” của loại nhiệm vụ.
