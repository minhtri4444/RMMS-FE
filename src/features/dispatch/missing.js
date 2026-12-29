/** Đơn đang ở hàng chờ mà kế hoạch không nhắc tới: không vào chuyến nào, cũng không nằm ở "chờ đợt sau". */
export function missingFrom(plan, queue) {
  const known = new Set([...plan.trips.flatMap((t) => t.tasks), ...plan.waiting].map((t) => t.id))
  return queue.filter((t) => !known.has(t.id))
}

/** "NV-1007 (Hồi sức tích cực), NV-1008 (Khoa Nội B) và 2 đơn khác" */
export function taskNames(tasks, max = 3) {
  const names = tasks.slice(0, max).map((t) => `${t.id} (${t.departmentName})`).join(', ')
  return tasks.length > max ? `${names} và ${tasks.length - max} đơn khác` : names
}
