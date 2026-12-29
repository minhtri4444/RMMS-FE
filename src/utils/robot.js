/** Pin để hiện: null khi robot chưa gửi trạng thái lần nào (pin trong DB chỉ là giá trị mặc định lúc đăng ký). */
export const robotBattery = (robot) => (robot?.receivedAt === null ? null : robot?.battery)

/** Robot đang chạy một chuyến, đang về trạm hoặc đang tự gỡ vật cản thì có nút Dừng khẩn; đứng yên ở trạm thì không cần. */
export const canStop = (robot) =>
  robot.isConnected && !robot.operatorStopped && (['moving', 'stopped', 'returning'].includes(robot.displayState) || robot.incident?.phase === 'self')

const GROUP = {
  moving: 'work',
  stopped: 'work',
  returning: 'work',
  idle: 'idle',
  charging: 'charge',
  waiting: 'wait',
  maintenance: 'maint',
  suspended: 'susp',
  fault: 'fault',
  offline: 'fault',
}

/** Đếm đội robot theo trạng thái. Robot vừa đăng ký, chưa nối lần nào thì là "chờ kết nối": chưa nhận được việc, nhưng cũng không phải sự cố. */
export function fleetState(robots) {
  const count = { work: 0, idle: 0, charge: 0, wait: 0, maint: 0, susp: 0, fault: 0 }
  robots.forEach((robot) => {
    if (GROUP[robot.displayState]) count[GROUP[robot.displayState]]++
  })
  return count
}
