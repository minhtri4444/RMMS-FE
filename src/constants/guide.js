import { ROLES } from './roles'

// Nội dung bảng Hướng dẫn (nút ? cạnh tiêu đề mỗi màn)
// FLOWS: luồng làm việc theo vai trò — mỗi bước: [màn hình, việc làm ở màn đó]
export const FLOWS = {
  [ROLES.OPERATOR]: [
    ['taskNew', 'Tạo yêu cầu lẻ hoặc import file Excel của bệnh viện.'],
    ['queue', 'Xem đơn đang chờ theo điểm ưu tiên; sửa hoặc huỷ nếu cần.'],
    ['dispatch', 'Bấm Lập kế hoạch: AI xếp đơn vào chuyến. Xem lại rồi bấm Phát lệnh.'],
    ['trips', 'Theo dõi từng điểm dừng và ngăn hàng của chuyến đang chạy.'],
    ['live', 'Xem robot chạy trên bản đồ tầng theo thời gian thực.'],
    ['incidents', 'Có sự cố thì xử lý theo đề xuất của hệ thống.'],
    ['taskHistory', 'Xem kết quả: hoàn thành, giao không thành công, giao lại.'],
    ['schedules', 'Robot gom rác và lau hành lang chạy theo lịch ở đây.'],
  ],
  [ROLES.SUPERVISOR]: [
    ['dashboard', 'Nắm tình hình trong ngày: nhiệm vụ, robot, sự cố.'],
    ['live', 'Xem robot trên bản đồ.'],
    ['incidents', 'Theo dõi sự cố (chỉ xem, Operator xử lý).'],
    ['robotPerf', 'So hiệu suất từng robot, tìm robot cần theo dõi.'],
    ['opsReport', 'Báo cáo theo ngày, xuất file CSV.'],
    ['dispatchHistory', 'Xem lại mỗi lần phát lệnh: AI hay dự phòng, kết quả.'],
    ['logs', 'Tra ai làm gì, lúc nào.'],
  ],
  [ROLES.ADMIN]: [
    ['floors', 'Đặt tên, mô tả cho từng tầng.'],
    ['locations', 'Kiểm tra các điểm trên bản đồ: khoa, kho, trạm sạc…'],
    ['robots', 'Quản lý robot: tạm ngưng, kích hoạt lại, xoá.'],
    ['items', 'Danh mục hàng và số lượng tối đa mỗi ngăn.'],
    ['config', 'Ngưỡng pin, thời gian chờ, điểm ưu tiên, trọng số AI.'],
    ['users', 'Tạo tài khoản, đặt lại mật khẩu.'],
    ['logs', 'Tra nhật ký hoạt động.'],
  ],
}

// TIPS: vài ý cần biết thêm ở từng màn (ngoài đoạn mô tả của màn)
export const TIPS = {
  floors: ['Mã tầng không đổi được vì gắn với mã vị trí và lịch sử; tên hiển thị thì đổi tự do.', 'Bản đồ mới tải lên dạng bản nháp, kiểm xong mới phát hành.'],
  locations: ['Ngừng dùng bị từ chối nếu vị trí còn đơn chờ hoặc lịch định kỳ dùng tới.'],
  robots: ['Tạm ngưng: robot không nhận việc mới, đang chạy thì về trạm rồi mới ngưng.', 'Xoá chỉ khi robot không có chuyến. Mỗi robot gắn cố định một tầng (BR-29).'],
  schedules: ['Tới giờ mà robot bận hoặc pin thấp thì lượt chạy chờ tối đa theo cấu hình rồi báo Operator (BR-21).'],
  robotPerf: [
    'Điểm = 60% hoàn thành + 40% giao đúng hạn; phần chưa có dữ liệu thì bỏ ra.',
    'Hoàn thành = xong / (xong + không thành công). Đúng hạn = đơn xong trước hạn / đơn có hạn.',
    'Mốc: từ 90 Tốt, 75 Ổn định, 60 Cần theo dõi.',
  ],
  dispatch: ['AI không trả lời trong 5 giây thì hệ thống dùng luật dự phòng và mở sự cố E3.'],
  charging: ['Robot dưới ngưỡng pin không nhận chuyến và tự về sạc.'],
}
