import { describe, expect, it } from 'vitest'
import { cleanUiText, durF, durS, finishGap, formatDuration, minS, pctS } from './format'

// Cách viết thời gian / phần trăm trên mọi màn báo cáo
describe('Định dạng số liệu', () => {
  it.each([
    [45, '45 giây'],
    [120, '2 phút'],
    [3725, '1 giờ 2 phút'],
    [-5, '0 giây'],
  ])('formatDuration(%s) = %s', (s, text) => expect(formatDuration(s)).toBe(text))

  it.each([
    [30, '30 giây'],
    [600, '10 phút'],
    [7260, '2 giờ 1 phút'],
  ])('durS(%s) = %s', (s, text) => expect(durS(s)).toBe(text))

  it('finishGap: kế hoạch xong sớm hay muộn hơn xếp tuần tự', () => {
    expect(finishGap({ duration: 291, baseDuration: 424 })).toEqual({ sooner: true, text: 'Sớm hơn 2 phút 13 giây' })
    expect(finishGap({ duration: 424, baseDuration: 384 })).toEqual({ sooner: false, text: 'Muộn hơn 40 giây' })
    expect(finishGap({ duration: 300, baseDuration: 300 })).toEqual({ sooner: false, text: 'Xong cùng lúc' })
    expect(finishGap({ duration: null, baseDuration: 300 })).toBeNull() // lô phát từ trước khi lưu thời gian
  })

  it('durF ghi cả phút lẫn giây', () => {
    expect(durF(75)).toBe('1 phút 15 giây')
    expect(durF(120)).toBe('2 phút')
  })

  it('không có số liệu thì hiện gạch ngang, không hiện NaN', () => {
    expect(pctS(null)).toBe('—')
    expect(minS(undefined)).toBe('—')
  })

  it('phần trăm làm tròn', () => expect(pctS(0.876)).toBe('88%'))
})

// Backend ghi mã tình huống và mã trạng thái để tra tài liệu; người dùng chỉ đọc tiếng Việt
describe('cleanUiText bỏ mã nội bộ', () => {
  it.each([
    ['Coi như robot hỏng, xử lý theo B1/B2', 'Coi như robot hỏng'],
    ['Mai chọn xử lý như robot hỏng (B2: hàng đã lên robot)', 'Mai chọn xử lý như robot hỏng (hàng đã lên robot)'],
    ['Pin dưới 10% (7%): robot dừng tại chỗ, xử lý như robot hỏng (B6 → B1/B2)', 'Pin dưới 10% (7%): robot dừng tại chỗ, xử lý như robot hỏng'],
    ['MED-03 báo đã gỡ vật cản trên đường (OBSTACLE)', 'MED-03 báo đã gỡ vật cản trên đường'],
    ['Hạnh đã giao tay 1 điểm (COMPLETED_BY_HUMAN), thu hồi hàng', 'Hạnh đã giao tay 1 điểm, thu hồi hàng'],
    ['dừng nhiệm vụ, robot ở trạng thái ERROR, đứng yên tại chỗ', 'dừng nhiệm vụ, robot đứng yên tại chỗ'],
    ['hệ thống không tự giao lại (đề xuất A1). Operator gọi khoa', 'hệ thống không tự giao lại. Operator gọi khoa'],
    ['MED-01 đã đầy 4 ngăn (BR-11)', 'MED-01 đã đầy 4 ngăn'],
    ['Tạo nhiệm vụ (PENDING)', 'Tạo nhiệm vụ (Chờ điều phối)'],
    ['Khoa Ngoại A nhận 2 hộp (Paracetamol 500 mg)', 'Khoa Ngoại A nhận 2 hộp (Paracetamol 500 mg)'],
  ])('%s', (text, expected) => expect(cleanUiText(text)).toBe(expected))
})
