# RMMS v8 – Xử lý cảnh báo và sự cố

Nov 10, 2026 · @Dinh Minh Tri

## 1. Phần này đang làm gì

Web RMMS (bản React chuyển từ prototype v8.2) hiện thực màn **Cảnh báo & sự cố (SC-16)** của Operator theo tài liệu “RMMS – Sự cố và luồng xử lý” ngày 05/11/2026. Tài liệu có **26 tình huống** chia 5 nhóm; v8 xử lý trực tiếp 19 tình huống, 2 tình huống chạy ngầm không cần Operator, còn nhóm D (bản đồ) và E2 (trạm sạc đầy) thuộc phần Admin hoặc chưa có luật.

Nguyên tắc chung trong v8:

- **Cảnh báo** không dừng robot (A1, A4, A5, B6 pin 15%, E1, E3). Robot vẫn đứng hoặc chạy như cũ trong lúc chờ Operator chọn.
- **Sự cố** dừng robot (B1–B5, B6 pin dưới 10%, E4). Cách xử lý phụ thuộc vào việc **hàng đã lên robot hay chưa**: hàng còn ở điểm lấy theo B1, hàng đã trên robot theo B2.
- Nhiệm vụ đã phát lệnh **không bị huỷ**. Kết quả cuối chỉ có thể là COMPLETED, COMPLETED\_BY\_HUMAN, DELIVERY\_FAILED (rồi Giao lại thành RESCHEDULED hoặc Huỷ thành CANCELLED).
- Robot tự xác nhận giao hàng bằng **cảm biến báo ngăn trống** ở mỗi ngăn, cộng nút vật lý “Đã lấy hàng”. Ngăn phải được lấy hết hàng, cảm biến báo trống thì đơn mới COMPLETED. Không có vai trò nhân viên khoa.
- Mỗi cảnh báo có mã SC-xxx, gắn **mã tình huống của tài liệu** (A1, B2…) và **trạng thái trong tài liệu** (Đã có hướng / Có hướng còn chỗ chờ chốt / Đề xuất / Chưa có hướng), để nhóm thấy chỗ nào prototype đang tự giả định.
- Mỗi Operator chỉ thấy và xử lý cảnh báo của robot thuộc **tầng mình được gán**. Cảnh báo hệ thống không gắn robot (E3 AI Scheduler, E4 MQTT broker) thì mọi Operator đều thấy. Supervisor xem mọi tầng.

Màn SC-16 có 5 tab lọc: Đang mở, Robot, Nhiệm vụ, Hệ thống, Tất cả. Bên trái là chi tiết cảnh báo gồm dòng thời gian, đề xuất của hệ thống và các nút Operator được bấm. Supervisor xem cùng màn ở chế độ chỉ xem. Mỗi nút của Operator gửi POST /incidents/{id}/actions với action tương ứng (ACCEPT, HUMAN kèm assignee, HUMAN\_DONE kèm after…), theo bảng ở mục 9 tài liệu Danh sách API backend. Bấm một sự cố ở khung bên phải Bản đồ trực tiếp cũng mở thẳng sự cố đó.

Các thông số web đang dùng (dữ liệu mô phỏng):

| Thông số | Giá trị | Dùng cho |
| --- | --- | --- |
| Thời gian chờ khoa lấy hàng | theo loại nhiệm vụ (cấu hình) | A1, A3 |
| Robot tự đi khi ngăn trống mà không ai bấm nút (X) | 15 giây | A2 |
| Thời gian chờ Operator chọn sau A1 | 120 giây | A1 |
| Mất heartbeat thì báo | 5 giây | B5 |
| Robot tự thử vượt vật cản | 3 lần, mỗi lần 8 giây | B3 |
| Ngưỡng pin không nhận chuyến | 20% | B6, phân công |
| Pin coi là sự cố | dưới 10% (đề xuất cũ) | B6 |
| Lịch định kỳ chờ robot tối đa | 15 phút | E1 |

## 2. Tổng cộng bao nhiêu loại sự cố

Tổng **26 tình huống** trong tài liệu 05/11 (13 đã có hướng, 2 có hướng còn chờ chốt, 4 đề xuất, 7 chưa có hướng), cộng **1 trường hợp prototype thêm**: robot rảnh báo lỗi. Trong code v8 các tình huống này quy về **14 mã loại cảnh báo** (cột cuối), chia 3 nhóm: Robot, Nhiệm vụ, Hệ thống.

| Mã | Tình huống | Trạng thái tài liệu | Trong v8 | Mã loại trong code |
| --- | --- | --- | --- | --- |
| A1 | Người nhận vắng | Có hướng, còn chờ chốt | Cảnh báo, Operator chọn | NOT\_RECEIVED |
| A2 | Lấy hàng nhưng quên bấm nút | Đã có hướng | Robot tự đi sau 15 giây, không tạo cảnh báo | — |
| A3 | Bấm nút khi ngăn còn hàng | Đã có hướng | Robot không đi, báo tại chỗ; hết giờ thì sang A1 | — / NOT\_RECEIVED |
| A4 | Lấy nhầm ngăn của điểm khác | Đề xuất | Cảnh báo, cử người giao bù | WRONG\_SLOT |
| A5 | Điểm lấy chưa xếp đủ hàng | Đề xuất | Cảnh báo, Operator chọn | PICKUP\_SHORT |
| B1 | Robot hỏng khi chưa lấy hàng | Đã có hướng | Sự cố; có robot thay thì hệ thống tự giao | FAULT |
| B2 | Robot hỏng khi đã lấy hàng | Đã có hướng | Sự cố, giao tay | FAULT |
| B3 | Robot bị chặn đường | Đã có hướng | Robot tự xử lý; thất bại thì sang B1/B2 | OBSTACLE, CONGESTION, WRONG\_WAY |
| B4 | Không còn đường đi | Đề xuất | Sự cố, Operator chọn | NO\_ROUTE |
| B5 | Robot mất kết nối | Chưa có hướng | Sự cố, Operator chọn chờ hoặc coi như hỏng | DISCONNECTED |
| B6 | Pin yếu giữa chuyến | Chưa có hướng | 15%: cảnh báo; dưới 10%: sự cố như robot hỏng | LOW\_BATTERY |
| B7 | Hai robot gặp nhau trên một đoạn | Chưa có hướng | Robot đến sau tự dừng chờ rồi đi | MEET |
| C1 | Dòng import sai | Đã có hướng | Loại dòng khi import, ghi lý do | (màn Import) |
| C2 | Số lượng vượt định mức một ngăn | Đã có hướng | Tự tách thành nhiều nhiệm vụ cùng mã YC | (màn Import) |
| C3 | Món không chở bằng robot | Đã có hướng | Chặn dòng, báo cho kho | (màn Import) |
| C4 | Operator tạo nhầm | Đã có hướng | Sửa/huỷ khi còn PENDING | (màn Hàng chờ) |
| C5 | Không có robot rảnh | Có hướng, còn chờ chốt | Đơn nằm chờ, điểm ưu tiên tăng dần | (màn Hàng chờ) |
| D1 | File bản đồ lỗi | Đã có hướng | Phần Admin, chưa làm trong v8 | — |
| D2 | Bản đồ mới bỏ node đang dùng | Đã có hướng | Phần Admin, chưa làm trong v8 | — |
| D3 | Đoạn đường tạm đóng | Đã có hướng | Phần Admin, chưa làm trong v8 | — |
| D4 | Đổi đường đi khi đang có chuyến | Đã có hướng | Phần Admin, chưa làm trong v8 | — |
| D5 | Đơn khẩn tới lúc đang bảo trì | Đề xuất | Phần Admin, chưa làm trong v8 | — |
| E1 | Tới giờ lịch mà không có robot | Chưa có hướng | Cảnh báo ghi nhận | SCHEDULE\_LATE |
| E2 | Trạm sạc đầy | Chưa có hướng | Robot đứng chờ cổng sạc, không tạo cảnh báo | — |
| E3 | AI Scheduler không phản hồi | Chưa có hướng | Cảnh báo, lập kế hoạch bằng thuật toán dự phòng | AI\_DOWN |
| E4 | MQTT broker ngừng chạy | Chưa có hướng | Sự cố hệ thống, Operator xác nhận broker chạy lại | BROKER\_DOWN |
| Thêm | Robot rảnh báo lỗi | Không có trong tài liệu | Sự cố, gửi bảo trì hoặc về sạc | FAULT |

Khi Operator chọn “Coi như robot hỏng” ở B4, B5 hay B6, cảnh báo đó chuyển sang luồng B1 hoặc B2; API ghi mã dạng “B5 → B2” (`doc.code`), màn SC-16 không hiện mã.

## 3. Nhóm A – Giao nhận hàng (5 tình huống)

Nhóm A xảy ra khi robot đang đứng ở khoa hoặc ở điểm lấy. Robot không hỏng, nên hầu hết là cảnh báo và robot tự đi tiếp nếu Operator không phản hồi.

### A1 – Người nhận vắng

**Phát hiện:** hết thời gian chờ ở khoa mà cảm biến vẫn thấy hàng trong ngăn.

1. Hệ thống tạo cảnh báo “Khoa chưa lấy hàng”, nêu rõ ngăn nào còn hàng. Đề xuất: cho robot đi tiếp.
2. Operator chọn trong 2 phút:
   - **Chờ thêm 2 phút**: robot đứng chờ tiếp; hết giờ thì cảnh báo lại.
   - **Cho robot đi tiếp**, hoặc không phản hồi sau 2 phút: robot tự đi.
3. Nhiệm vụ của ngăn còn hàng thành **DELIVERY\_FAILED**, lý do mặc định “Người nhận vắng”.
4. Robot giao nốt các điểm còn lại, rồi quay về điểm lấy để kho dỡ hàng ra.
5. Sau khi hàng về kho, ở màn Hàng chờ Operator chọn **Giao lại** (về hàng chờ, RESCHEDULED) hoặc **Huỷ** (CANCELLED).

Prototype áp dụng đề xuất chưa chốt: chỉ cho huỷ sau khi hàng đã về kho; nhiệm vụ thất bại 2 lần hiện nhãn “Đã thất bại 2 lần” và không tự giao lại.

### A2 – Lấy hàng nhưng quên bấm nút

**Phát hiện:** cảm biến báo các ngăn của điểm này đã trống nhưng không ai bấm nút “Đã lấy hàng”.

Robot tự đi sau **15 giây**. Nhiệm vụ thành COMPLETED. Không tạo cảnh báo, chỉ ghi một dòng vào nhật ký. Trong prototype khoảng 1/5 số ngăn tự rơi vào trường hợp này.

### A3 – Bấm nút khi ngăn còn hàng

**Phát hiện:** có người bấm nút nhưng cảm biến vẫn thấy hàng.

1. Robot không đi, báo tại chỗ “ngăn còn hàng”.
2. Khoa lấy nốt hàng thì robot đi bình thường (COMPLETED).
3. Hết giờ vẫn còn hàng thì chuyển sang luồng A1.

### A4 – Lấy nhầm ngăn của điểm khác

**Phát hiện:** ở khoa hiện tại, ngăn dành cho một khoa giao sau bị trống.

1. Hệ thống cảnh báo “Lấy nhầm ngăn”, nêu ngăn nào và của khoa nào. Robot vẫn chạy tiếp; khi tới khoa sau, ngăn đó được bỏ qua.
2. Operator gọi khoa để xác nhận, rồi bấm **Cử người mang hàng giao bù cho đúng khoa** và nhập tên người đi giao.
3. Giao xong, Operator bấm **Đã giao bù xong**. Nhiệm vụ thành **COMPLETED\_BY\_HUMAN**.

### A5 – Điểm lấy chưa xếp đủ hàng

**Phát hiện:** hết thời gian xếp hàng ở điểm lấy mà còn ngăn được phân chưa có hàng.

1. Hệ thống cảnh báo, nêu ngăn còn trống. Đề xuất: chờ thêm.
2. Operator chọn:
   - **Chờ thêm**: kho có thêm 60 giây xếp nốt, xong thì robot đi giao.
   - **Đi với phần đã có**: đơn thiếu rời chuyến, về hàng chờ với trạng thái **RESCHEDULED**; điểm giao không còn đơn nào bị bỏ khỏi chuyến.
   - **Không phản hồi**: robot đứng chờ tại chỗ.

## 4. Nhóm B – Robot gặp sự cố (7 tình huống + 1 trường hợp thêm)

Mọi sự cố làm robot dừng đều đi về một trong hai luồng gốc: **B1** nếu hàng còn ở điểm lấy, **B2** nếu hàng đã lên robot. Hệ thống biết hàng ở đâu nhờ cảm biến ngăn và điểm dừng hiện tại của chuyến.

&#91;embedded content: luồng B1/B2 · 3 nhánh theo vị trí hàng\]

Chỉ một nhánh hệ thống tự làm không cần Operator: hàng còn ở điểm lấy và có robot cùng loại rảnh. Sau mọi nhánh, robot hỏng chuyển sang bảo trì; ở B2 phải lấy hết hàng ra trước.

### B1 – Robot hỏng khi chưa lấy hàng

**Phát hiện:** robot báo lỗi, cảm biến thấy các ngăn còn trống.

1. Chuyến cũ thành ABORTED, robot thành ERROR.
2. Còn robot cùng loại, cùng tầng, đang rảnh và đủ pin?
   - **Có**: hệ thống **tự giao cả chuyến** cho robot đó, chạy lại từ điểm lấy. Cảnh báo tự đóng, người xử lý ghi “Hệ thống”. Nhiệm vụ kết thúc COMPLETED.
   - **Không**: Operator chọn **Đưa về hàng chờ ưu tiên cao** (RESCHEDULED) hoặc **Cử người lấy hàng ở điểm lấy và giao tay** (COMPLETED\_BY\_HUMAN).
3. Robot hỏng chuyển sang bảo trì.

### B2 – Robot hỏng khi đã lấy hàng

**Phát hiện:** robot báo lỗi, cảm biến thấy hàng trong ngăn.

1. Chuyến dừng, robot thành ERROR.
2. Operator bấm **Cử người đến giao tay**, nhập tên. Người đó tới chỗ robot, lấy hàng và giao các điểm còn lại. **Không xuất kho lần 2.**
3. Giao xong, Operator bấm **Đã giao tay xong** và chọn robot đi bảo trì. Các nhiệm vụ thành **COMPLETED\_BY\_HUMAN**; hàng còn sót được thu hồi trước khi robot đi bảo trì.

### B3 – Robot bị chặn đường

**Phát hiện:** robot báo có vật cản, đường đông hoặc đi sai hướng. Trong code là 3 mã: OBSTACLE, CONGESTION, WRONG\_WAY.

1. Robot dừng và **tự xử lý tối đa 3 lần, mỗi lần 8 giây** (thử lại, chờ, đi tuyến khác). Operator chỉ theo dõi.
2. Thành công: cảnh báo tự đóng, robot tiếp tục chuyến.
3. Sau 3 lần vẫn không được: robot đứng yên, cảnh báo chuyển sang **B1 hoặc B2** tuỳ hàng đã lên robot hay chưa (màn hiện “B3 → B2”). Đường tự thông khi chưa cử ai: cảnh báo tự đóng, robot chạy tiếp. Đã cử người: robot bị giữ lại chờ người tới.
4. Có người dọn đường xong: Operator bấm **Đường đã thông, cho robot chạy tiếp** (27/12/2026). Robot giữ nguyên hàng và đi nốt chuyến, không phải lấy hàng ra. Robot đang mất kết nối thì nút bị mờ, vì lệnh không tới được robot.

### B4 – Không còn đường đi

**Phát hiện:** đoạn bị khoá, không có tuyến vòng tới điểm kế tiếp.

Robot dừng ở điểm gần nhất và báo Operator. Operator chọn **Đường đã thông, cho robot chạy tiếp** hoặc **Coi như robot hỏng** (sang B1/B2).

### B5 – Robot mất kết nối

**Phát hiện:** không nhận heartbeat quá 5 giây. Robot giữ trạng thái cũ trong database, cờ IsConnected = false.

Tài liệu chưa chốt mất bao lâu thì coi là hỏng, nên prototype để Operator chọn:

- **Chờ robot kết nối lại**: robot kết nối lại thì cảnh báo tự đóng và chạy tiếp.
- **Coi như robot hỏng**: sang B1/B2.

**Phải biết hàng đang ở đâu trước (22/12/2026).** Robot mất mạng vẫn chạy và giao tiếp, nên tin cuối cùng có thể đã cũ. Bấm “Coi như robot hỏng” thì màn hình hỏi: robot đã lấy hàng chưa, khoa nào đã nhận. Operator tới xem robot, gọi khoa rồi trả lời:

- Chưa lấy hàng → B1. Đã lấy hàng → B2 cho những đơn còn lại; đơn khoa đã nhận ghi COMPLETED\_BY\_HUMAN, không phải giao lại.
- Khoa nào cũng nhận rồi → không cử ai, chỉ đưa robot đi bảo trì.

Robot có mạng lại sau đó: hệ thống ra lệnh dừng lần nữa và cập nhật những gì robot đã giao. Nếu chuyến đã đóng mà robot vẫn đang chở hàng, đơn đó được lấy ra khỏi hàng chờ và cử người giao tay (không xuất kho lần 2).

Mất kết nối khi robot đang rảnh cũng tạo cảnh báo này, nhưng không có hàng cần xử lý.

### B6 – Pin yếu giữa chuyến

Tài liệu chưa chốt ngưỡng. Prototype dùng 2 mức:

- **Pin 15% khi đang chạy**: chỉ cảnh báo. Robot chạy nốt chuyến rồi tự về sạc. Operator có thể bấm Ghi nhận hoặc Coi như robot hỏng.
- **Pin dưới 10%**: theo đề xuất cũ, coi là sự cố. Robot dừng, xử lý theo B1/B2, sau đó robot về sạc.

Robot rảnh có pin dưới 20% thì không nhận chuyến và tự về sạc, không tạo cảnh báo.

### B7 – Hai robot gặp nhau trên một đoạn

Tài liệu chưa có luật (đã gác từ 31/10). Prototype cho **robot đến sau dừng chờ rồi đi tiếp**, giống cơ chế tự xử lý của B3. Chỉ hiện cảnh báo mức thông tin.

### Thêm – Robot rảnh báo lỗi

Robot đang ở trạm, không chở hàng, báo lỗi. Không có nhiệm vụ nào bị ảnh hưởng; Operator chọn **Gửi đi bảo trì** hoặc **Gửi về sạc**.

## 5. Nhóm C – Tạo đơn và import (5 tình huống)

Nhóm C không tạo cảnh báo trên SC-16. Hệ thống chặn hoặc xử lý ngay tại màn **Tạo nhiệm vụ (SC-10)** và **Hàng chờ (SC-12)**, trước khi có robot nào chạy.

| Mã | Phát hiện | Cách xử lý trong v8 | Kết thúc |
| --- | --- | --- | --- |
| C1 | Khi đọc file Excel: mã khoa không có trên bản đồ, không phải nơi nhận hàng, số lượng không phải số nguyên dương, hạn giao đã qua, ưu tiên sai | Dòng sai bôi đỏ kèm lý do, không được nhận. Dòng đúng vẫn nhận. Lịch sử import ghi số dòng nhận và loại | PENDING (dòng đúng) |
| C2 | Số lượng lớn hơn định mức một ngăn của món | Tự tách thành nhiều nhiệm vụ, mỗi nhiệm vụ một ngăn, chung một mã yêu cầu YC-xxxx. Ví dụ NaCl 0,9% cần 20 chai, định mức 8 chai/ngăn → 8 + 8 + 4. Operator xem cột “Chia ngăn” trước khi bấm Lưu | PENDING |
| C3 | Món không có trong danh mục hàng robot chở (thiết bị lớn) | Dòng bị chặn, báo “kho cho người vận chuyển” | Không tạo nhiệm vụ |
| C4 | Operator thấy mình tạo sai | Nhiệm vụ còn PENDING: có nút **Sửa** và **Huỷ** ở Hàng chờ. Đã phát lệnh: không còn nút huỷ | CANCELLED |
| C5 | Không có robot đúng loại, đủ pin, đang rảnh | Đơn nằm trong hàng chờ; điểm ưu tiên cộng thêm 1 điểm mỗi 3 phút chờ, tối đa 20 | PENDING |

Điểm ưu tiên của một nhiệm vụ trong hàng chờ = mức ưu tiên (Thường 10, Cao 30, Khẩn 60) + điểm hạn giao (còn ≤ 30 phút: 25, ≤ 60 phút: 15, ≤ 120 phút: 5) + điểm chờ (tối đa 20) + 15 nếu là đơn giao lại (RESCHEDULED). Đơn Khẩn luôn đứng đầu hàng chờ, dù một đơn khác chờ lâu có điểm cao hơn (BR-09).

C5 còn chờ chốt: tài liệu chưa có cảnh báo khi đơn sắp trễ hạn. v8 chỉ hiện nhãn trễ hạn trong Hàng chờ, chưa đẩy cảnh báo sang SC-16.

## 6. Nhóm D – Bản đồ và nhóm E – Lịch, sạc, hệ thống (9 tình huống)

### Nhóm D – Bản đồ (5 tình huống, phần của Admin)

Nhóm D thuộc luồng Admin nhập và phát hành bản đồ, không phải màn của Operator. v8 chỉ sửa phần Operator nên **chưa dựng luồng này**; bảng dưới ghi lại hướng của tài liệu để làm sau.

| Mã | Tình huống | Hướng trong tài liệu | Kết thúc |
| --- | --- | --- | --- |
| D1 | File bản đồ lỗi (node ngoài tầng, trùng mã, đoạn trỏ tới node không có, node tách rời) | Liệt kê từng lỗi, không cho phát hành | Giữ bản đồ cũ |
| D2 | Bản đồ mới bỏ node đang dùng | Chỉ ra chỗ đang dùng; Admin gán lại hoặc tắt lịch; hết vướng mới phát hành | PUBLISHED |
| D3 | Đoạn đường tạm đóng | Admin khoá đoạn; chuyến mới đi tuyến khác; mở lại không cần file mới | Bản đồ giữ nguyên |
| D4 | Đổi đường đi khi đang có chuyến | Bật bảo trì: ngừng lập kế hoạch và phát chuyến mới, chuyến đang chạy làm nốt, đơn mới vẫn vào hàng chờ; import, xử lý node, chạy thử, phát hành rồi mở lại | PUBLISHED |
| D5 | Đơn khẩn tới lúc đang bảo trì | Đơn vào hàng chờ, báo Admin có đơn khẩn đang chờ (đề xuất) | PENDING |

B4 ở nhóm B là hệ quả phía Operator của D3: khi Admin khoá đoạn mà robot đang chạy không còn tuyến vòng.

### Nhóm E – Lịch, sạc, hệ thống (4 tình huống)

Cả 4 tình huống đều **chưa có hướng** trong tài liệu. Prototype tự giả định cách làm đơn giản nhất để màn hình có nội dung; nhóm cần chốt lại.

**E1 – Tới giờ lịch mà không có robot.** Lịch định kỳ (thu gom rác, vệ sinh) tới giờ mà robot đúng loại đều bận quá 15 phút. Hệ thống tạo cảnh báo loại Hệ thống, Operator chỉ bấm **Ghi nhận**. Lịch vẫn chờ robot rảnh đầu tiên.

**E2 – Trạm sạc đầy.** Robot cần sạc mà hết cổng thì đứng ở trạm với nhãn “chờ cổng sạc”, có cổng trống thì tự vào sạc. Không tạo cảnh báo. Màn Trạm sạc (SC-18) hiện số cổng đang dùng và hàng chờ sạc.

**E3 – AI Scheduler không phản hồi.** Hệ thống tạo cảnh báo, lần lập kế hoạch sau dùng **thuật toán dự phòng**: mỗi chuyến chở 1 đơn, lấy đơn Khẩn trước rồi theo điểm ưu tiên từ cao xuống, robot rảnh đúng loại, đủ pin, gần điểm lấy nhất nhận trước; không gom đơn. Tài liệu ghi phương án dự phòng đã bị bỏ khỏi Design Brief vì FinalV2 không có, nên đây là chỗ cần quyết.

**E4 – MQTT broker ngừng chạy.** Mọi robot mất kết nối cùng lúc. Hệ thống tạo **một** sự cố hệ thống thay vì hàng chục cảnh báo B5 riêng lẻ. Sau khi IT khởi động lại broker, Operator bấm **Broker đã chạy lại, kết nối lại các robot**; các robot kết nối lại và chạy tiếp. Trong lúc mất broker, robot thật vẫn đi tiếp chuyến đã nhận, giữ lại các tin báo và gửi bù khi nối lại.

## 7. Cách thử trên web và các điểm cần chốt

Để thử, đăng nhập Operator, mở **Cảnh báo & sự cố**, kéo xuống khung **Giả lập tình huống**, chọn tình huống rồi bấm **Tạo tình huống**. Khung này chỉ có khi web chạy bằng dữ liệu mô phỏng (gọi GET và POST /dev/scenarios); dưới khung có bảng cách tạo từng tình huống theo tài liệu 05/11.

Khung có **22 kịch bản**. Hệ thống tự tìm robot đang ở đúng trạng thái; nếu chưa có thì **tua nhanh** một robot đang chạy, hoặc **tạo chuyến mẫu** 3 điểm giao cho một robot rảnh rồi tua tới đúng lúc.

| Nhóm | Kịch bản | Robot cần ở trạng thái |
| --- | --- | --- |
| A | A1, A2, A3 | Đang đứng ở khoa chờ lấy hàng |
| A | A4 | Đang chờ ở khoa và còn ngăn của điểm sau |
| A | A5 | Vừa nhận chuyến, chưa rời điểm lấy |
| B | B1 có robot thay, B1 không có robot thay | Vừa nhận chuyến, chưa rời điểm lấy |
| B | B2 | Đã lấy hàng, đang đi giao |
| B | B3 tự vượt được, B3 không tự xử lý được, B3 đường đông, B3 đi sai hướng, B4, B7 | Đang di chuyển trong chuyến |
| B | B5 khi đang chạy, B6 pin 15%, B6 pin 8% | Đang chạy chuyến |
| B | B5 khi đang rảnh, Robot rảnh báo lỗi | Đang rảnh ở trạm |
| E | E1, E3, E4 | Không cần chọn robot |

Ngoài ra A1 tự xảy ra khi bật **“Có khoa không lấy hàng”** ở thanh trên, và A2 tự xảy ra với khoảng 1/5 số ngăn. Nhóm C thử ở màn Tạo nhiệm vụ, tab Import file Excel: mở file bệnh viện gửi trong hộp thư (có sẵn dòng lỗi C1 và C3) hoặc bấm “Dùng bộ dòng mẫu”. Ở màn Chi tiết robot còn có nút giả lập nhanh: ngắt và nối lại kết nối, robot báo lỗi, pin còn 15%, vật cản.

### Các điểm nhóm cần chốt

Prototype đang tự giả định ở những chỗ dưới đây. Khi nhóm chốt khác, chỉ cần sửa đúng luồng đó.

- [ ] **A1**: có áp dụng “chỉ huỷ sau khi hàng về kho” và “thất bại 2 lần thì không tự giao lại” không? Chờ thêm bao lâu (prototype: 2 phút)?
- [ ] **A4, A5, B4**: duyệt các đề xuất đang có trong tài liệu.
- [ ] **B5**: mất kết nối bao lâu thì tự coi là robot hỏng? (prototype: Operator tự chọn)
- [ ] **B6**: ngưỡng pin và cách xử lý (prototype: 15% cảnh báo, dưới 10% coi là hỏng).
- [ ] **B7**: luật nhường đường khi hai robot gặp nhau (prototype: robot đến sau dừng chờ).
- [ ] **C5**: có cần cảnh báo khi đơn sắp trễ hạn không, trước bao nhiêu phút?
- [ ] **D5**: duyệt đề xuất báo Admin khi có đơn khẩn lúc bảo trì.
- [ ] **E1**: lịch trễ bao lâu thì báo, có bỏ lượt hay dồn sang lượt sau?
- [ ] **E2**: trạm sạc đầy thì robot chờ tại trạm hay đi trạm khác, có cần cảnh báo không?
- [ ] **E3**: có giữ thuật toán dự phòng (mỗi chuyến 1 đơn, theo điểm ưu tiên) khi AI không phản hồi không? Nếu có, cần đưa lại vào Design Brief và FinalV2.
- [ ] **E4**: xử lý broker ngừng chạy; robot đang chạy giữ nguyên nhiệm vụ hay dừng tại chỗ khi mất broker?
