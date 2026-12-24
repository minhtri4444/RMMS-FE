/** Pin để hiện: null khi robot chưa gửi trạng thái lần nào (pin trong DB chỉ là giá trị mặc định lúc đăng ký). */
export const robotBattery = (robot) => (robot?.receivedAt === null ? null : robot?.battery)

/** Robot đang chạy một chuyến, đang về trạm hoặc đang tự gỡ vật cản thì có nút Dừng khẩn; đứng yên ở trạm thì không cần. */
export const canStop = (robot) =>
  robot.isConnected && !robot.operatorStopped && (['moving', 'stopped', 'returning'].includes(robot.displayState) || robot.incident?.phase === 'self')
