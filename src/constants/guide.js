import { ROLES } from './roles'

// Nội dung bảng Hướng dẫn (nút ? cạnh tiêu đề mỗi màn).
export const FLOWS = {
  [ROLES.OPERATOR]: [
    ['taskNew', 'Nhập yêu cầu của khoa: tạo lẻ hoặc import file Excel của bệnh viện.'],
    ['queue', 'Đơn vừa tạo vào hàng chờ: đơn Khẩn lên đầu, còn lại xếp theo điểm ưu tiên. Sửa hoặc huỷ nếu cần.'],
    ['dispatch', 'Bấm Lập kế hoạch: AI gom các đơn đang chờ thành chuyến cho robot rảnh. Xem lại rồi bấm Phát lệnh.'],
    ['live', 'Xem robot chạy trên bản đồ tầng và chuyến đang chạy theo thời gian thực.'],
    ['trips', 'Xem toàn trang chi tiết từng điểm dừng, từng ngăn hàng của các chuyến đang chạy.'],
    ['incidents', 'Robot gặp sự cố thì xử lý theo đề xuất của hệ thống.'],
    ['taskHistory', 'Xem kết quả: hoàn thành, giao không thành công, chờ giao lại.'],
    ['schedules', 'Gom rác, lau hành lang chạy theo lịch đặt sẵn hoặc bấm Chạy ngay.'],
  ],
  [ROLES.SUPERVISOR]: [
    ['dashboard', 'Nắm tình hình trong ngày: nhiệm vụ, robot, sự cố.'],
    ['live', 'Xem robot trên bản đồ.'],
    ['incidents', 'Theo dõi sự cố (chỉ xem, Operator xử lý).'],
    ['robotPerf', 'So hiệu suất từng robot.'],
    ['opsReport', 'Báo cáo theo ngày, xuất file.'],
    ['dispatchHistory', 'Xem lại từng đợt phát lệnh: AI hay dự phòng, kết quả.'],
    ['logs', 'Tra ai làm gì, lúc nào.'],
  ],
  [ROLES.ADMIN]: [
    ['floors', 'Tầng và bản đồ của tầng.'],
    ['locations', 'Các điểm trên bản đồ: khoa, kho, trạm sạc, số cổng sạc.'],
    ['robots', 'Thêm, tạm ngưng, kích hoạt lại, xoá robot.'],
    ['items', 'Danh mục hàng và sức chứa mỗi ngăn.'],
    ['config', 'Loại nhiệm vụ, ngưỡng pin, thời gian chờ, điểm ưu tiên.'],
    ['users', 'Tạo tài khoản, đặt lại mật khẩu.'],
    ['logs', 'Tra nhật ký hoạt động.'],
  ],
}

// TIPS: mẹo vận hành theo từng màn — đặt trong bảng ? để màn hình chính gọn, ít chữ.
export const TIPS = {
  live: [
    'Vòng tròn đánh số trên tuyến là các điểm dừng còn lại của chuyến.',
    'Khi robot dừng chờ khoa lấy hàng, cảm biến xác nhận ngăn trống mới hoàn thành. Hết giờ mà ngăn còn hàng sẽ báo Operator; không phản hồi sau 2 phút robot tự đi tiếp.',
    'Bấm vào bất kỳ robot nào trên bản đồ hoặc danh sách để mở Chi tiết robot.',
    'Dừng khẩn: robot đứng yên ngay và giữ nguyên chuyến. Chỉ khi bấm “Chạy tiếp” robot mới đi lại.',
  ],
  taskNew: [
    'Mỗi dòng yêu cầu hợp lệ sẽ tự tách theo sức chứa ngăn và đưa vào Hàng chờ.',
    'Các dòng lỗi trong file Excel sẽ bị bỏ qua và lưu vào lịch sử import.',
    'Đơn Khẩn luôn đứng đầu hàng chờ nhưng vẫn qua bước Điều phối để ghép chuyến.',
  ],
  queue: [
    'Đơn Khẩn luôn đứng đầu. Các đơn còn lại xếp theo điểm: mức ưu tiên + hạn chót sắp tới + thời gian chờ + số lần giao lại.',
    'Đơn chờ lâu sẽ tự tăng điểm để không bị bỏ quên.',
    'Chỉ sửa/huỷ được khi chưa phát lệnh. Đơn giao thất bại sau khi robot mang hàng về điểm lấy có thể chọn Giao lại hoặc Huỷ.',
  ],
  dispatch: [
    'Mỗi lần phát lệnh tạo một lô điều phối (L-…), xem lại ở Lịch sử điều phối.',
    'AI gom đơn cùng điểm lấy cho robot rảnh, đủ ngăn và đủ pin. Sau khi phát lệnh chuyến bị khoá.',
    'Nếu AI không phản hồi sau 5 giây, hệ thống chuyển sang thuật toán dự phòng (mỗi chuyến 1 đơn, đơn Khẩn trước rồi theo điểm ưu tiên).',
    'Khi có robot về trạm mà còn đơn chờ, hệ thống tự soạn kế hoạch nháp nhưng chỉ chạy khi Operator bấm Phát lệnh.',
  ],
  robotDetail: [
    'Cảm biến ngăn chỉ báo còn hàng hoặc trống. Khoa cần lấy hết hàng trong ngăn thì đơn mới ghi Hoàn thành.',
    'Bấm nút “Đã lấy hàng” trên robot để đi ngay; quên bấm thì robot tự đi sau 15 giây khi ngăn đã trống.',
    'Robot đang thực hiện chuyến không thể gửi sạc/bảo trì trực tiếp để tránh mất nhiệm vụ.',
    'Dừng khẩn: robot đứng yên ngay và giữ nguyên chuyến. Chỉ khi bấm “Chạy tiếp” robot mới đi lại.',
  ],
  floors: [
    'Ảnh nền hỗ trợ PNG, JPG hoặc SVG (≤ 2 MB, khuyến nghị tỉ lệ ngang 1000×440) để làm lớp mặt bằng mờ dưới sơ đồ phòng.',
    'Bản đồ dẫn đường dùng file JSON theo mẫu (widthM, heightM, corridorY, nodes, edges); tải JSON mẫu hoặc bản đang dùng ngay trong mục Bản đồ dẫn đường.',
    'Mã tầng gắn với vị trí và lịch sử nên không đổi được; chỉ xoá được tầng khi không còn robot hoặc nhiệm vụ đang mở.',
  ],
  robots: [
    'Tạm ngưng: robot không nhận việc mới; nếu đang chạy sẽ tạm ngưng sau khi về trạm.',
    'Xoá: chỉ thực hiện được khi robot không có chuyến và không còn sự cố mở.',
    'Mỗi robot gắn cố định một tầng và không thay thế cho loại robot khác.',
  ],
  items: [
    'Tối đa mỗi ngăn × khối lượng 1 đơn vị không được vượt tải mỗi ngăn của robot.',
    'Thay đổi sức chứa chỉ áp dụng cho các yêu cầu tạo mới.',
  ],
  config: [
    'Điểm ưu tiên = điểm mức cơ bản + cộng hạn chót (≤30p +25, ≤60p +15, ≤120p +5) + cộng thời gian chờ (tối đa +20).',
    'AI cho đơn Khẩn đi trước, rồi tối thiểu hoá tổng phút trễ có trọng số, sau đó mới rút ngắn thời điểm giao và quãng đường (theo hệ số β).',
    'Loại robot chỉnh ở màn Robot; danh mục mặt hàng chỉnh ở màn Danh mục hàng.',
  ],
  charging: [
    'Robot tự sạc tới 95% rồi nhận việc lại; bấm Gửi đi sạc thì sạc tới 100%. Bản mô phỏng sạc nhanh hơn thật để dễ theo dõi.',
    'Robot dưới ngưỡng pin thấp sẽ không nhận chuyến mới và tự về trạm sạc.',
  ],
  schedules: ['Tới giờ chạy mà robot bận hoặc pin thấp, hệ thống chờ tối đa theo cấu hình trước khi báo Operator.'],
  robotPerf: [
    'Điểm = 40% hoàn thành + 25% đúng hạn + 35% độ sẵn sàng (phần chưa có dữ liệu được loại trừ và chuẩn hoá lại).',
    'Độ sẵn sàng trừ thời gian lỗi, mất kết nối và bảo trì (không trừ thời gian tạm ngưng).',
    'Mốc đánh giá: ≥90 Tốt, ≥75 Ổn định, ≥60 Cần theo dõi.',
  ],
  opsReport: [
    'Dự phòng: lô lập bằng thuật toán dự phòng khi AI không phản hồi. Chỉnh tay: số lần Operator thay đổi trước khi phát lệnh.',
    'Nguyên nhân giao trễ tự phân loại từ lịch sử đơn (sự cố, chờ robot rảnh, chờ phát lệnh lâu hoặc chuyến chạy dài).',
    'Thời gian xử lý sự cố tính từ lúc phát hiện đến lúc Operator xác nhận; sự cố tự đóng không tính cho Operator.',
  ],
  incidents: [
    'Sự cố do robot hoặc hệ thống tự báo. Xử lý theo tình trạng hàng đã lên xe hay chưa để không làm thất lạc nhiệm vụ.',
    'Robot mất mạng có thể vẫn đang chạy và giao tiếp. Muốn coi như robot hỏng thì phải tới xem hàng đang ở đâu rồi trả lời trong hộp thoại.',
    'Khi demo có thể dùng nút “Giả lập tình huống” ở thanh công cụ phía trên.',
  ],
  users: [
    'Hệ thống nội bộ không có tự đăng ký. Tài khoản mới dùng mật khẩu tạm và buộc đổi khi đăng nhập lần đầu.',
    'Operator chỉ thao tác trên tầng được gán; Supervisor xem toàn bệnh viện (chỉ xem).',
  ],
}
