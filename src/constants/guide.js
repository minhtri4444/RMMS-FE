import { ROLES } from './roles'

// Nội dung bảng Hướng dẫn (nút ? cạnh tiêu đề mỗi màn).
// FLOWS: luồng làm việc theo vai trò — mỗi bước: [màn hình, việc làm ở màn đó]
export const FLOWS = {
  [ROLES.OPERATOR]: [
    ['taskNew', 'Nhập yêu cầu của khoa: tạo lẻ hoặc import file Excel của bệnh viện.'],
    ['queue', 'Đơn vừa tạo vào hàng chờ, tự xếp theo điểm ưu tiên. Sửa hoặc huỷ nếu cần.'],
    ['dispatch', 'Bấm Lập kế hoạch: AI gom các đơn đang chờ thành chuyến cho robot rảnh. Xem lại rồi bấm Phát lệnh.'],
    ['trips', 'Theo dõi từng điểm dừng, từng ngăn hàng của chuyến đang chạy.'],
    ['live', 'Xem robot chạy trên bản đồ tầng theo thời gian thực.'],
    ['incidents', 'Robot gặp sự cố thì xử lý theo đề xuất của hệ thống.'],
    ['taskHistory', 'Xem kết quả: hoàn thành, giao không thành công, chờ giao lại.'],
    ['schedules', 'Gom rác, lau hành lang chạy theo lịch đặt sẵn.'],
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

// TIPS: các ý cần biết thêm ở từng màn (trước đây nằm trong các khung ghi chú trên màn hình)
export const TIPS = {
  taskNew: [
    'Mỗi dòng yêu cầu thành một nhiệm vụ. Nhiệm vụ chưa chạy ngay mà vào Hàng chờ.',
    'Đơn Khẩn được điểm ưu tiên cao nhất, nhưng vẫn phải qua bước Điều phối mới có robot chở.',
  ],
  queue: [
    'Hàng chờ = danh sách đơn chưa có robot. Thứ tự theo điểm ưu tiên (BR-07): mức ưu tiên + hạn chót sắp tới + thời gian đã chờ + giao lại.',
    'Đơn chờ càng lâu càng được cộng điểm, để không bị bỏ quên. Vì vậy một đơn Cao chờ lâu có thể đứng trên đơn Khẩn vừa tạo.',
    'Hàng chờ không tự giao: phải sang Điều phối để lập kế hoạch và phát lệnh.',
  ],
  dispatch: [
    'Điều phối làm theo từng đợt. Mỗi lần bấm Phát lệnh là một đợt (mã L-…), xem lại ở Lịch sử điều phối.',
    'Lập kế hoạch: AI lấy các đơn đang chờ + robot đang rảnh, gom thành chuyến (cùng điểm lấy hàng, đủ ngăn) và xếp thứ tự giao. Robot bận thì đơn để lại chờ đợt sau.',
    'AI không trả lời trong 5 giây thì dùng thuật toán dự phòng: mỗi chuyến 1 đơn, lấy đơn điểm cao nhất trước (BR-15).',
    'Khi một robot về trạm mà còn đơn chờ, hệ thống tự soạn sẵn kế hoạch. Robot chỉ chạy khi Operator bấm Phát lệnh.',
  ],
  floors: ['Mã tầng gắn với mã vị trí và lịch sử nên không đổi được; tên hiển thị thì đổi tự do.', 'Tầng chỉ xoá được khi không còn robot hay vị trí đang dùng.'],
  robots: [
    'Tạm ngưng: robot không nhận việc mới, không vào kế hoạch; đang chạy thì ngưng sau khi về trạm.',
    'Xoá: chỉ khi robot không có chuyến và không còn sự cố mở.',
    'Robot khác loại không thay nhau (BR-13). Mỗi robot gắn cố định một tầng (BR-29).',
    'Số ngăn, tải trọng, thời gian chờ của từng loại robot đặt ở màn Loại nhiệm vụ & luật.',
  ],
  config: ['Loại robot và số ngăn ở màn Robot; danh mục hàng và sức chứa mỗi ngăn ở màn Danh mục hàng.'],
  charging: [
    'Giả định sạc 3% mỗi phút, sạc tới 90%.',
    'Robot dưới ngưỡng pin không nhận chuyến và tự về sạc.',
    'Số cổng sạc do Administrator đặt ở màn Vị trí & điểm dừng.',
  ],
  schedules: ['Tới giờ mà robot đang bận hoặc pin thấp thì lượt chạy chờ tối đa theo cấu hình rồi báo Operator (BR-21).'],
  robotPerf: [
    'Điểm = 40% hoàn thành + 25% giao đúng hạn + 35% độ sẵn sàng; phần chưa có dữ liệu thì bỏ ra và tính lại trọng số.',
    'Hoàn thành = xong / (xong + thất bại). Giao đúng hạn = đơn xong trước hạn / đơn có hạn.',
    'Sẵn sàng = 1 − (thời gian lỗi, mất kết nối, bảo trì) / thời gian quan sát; thời gian tạm ngưng không tính.',
    'Mốc: từ 90 Tốt, 75 Ổn định, 60 Cần theo dõi.',
  ],
  incidents: ['Sự cố do robot hoặc hệ thống tự báo (mất kết nối, pin yếu, kẹt đường, khoa không nhận hàng…). Operator chọn cách xử lý theo đề xuất.'],
}
