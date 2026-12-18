/** Pin để hiện: null khi robot chưa gửi trạng thái lần nào (pin trong DB chỉ là giá trị mặc định lúc đăng ký). */
export const robotBattery = (robot) => (robot?.receivedAt === null ? null : robot?.battery)
