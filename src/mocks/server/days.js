import { dayBack } from '../../utils/days'

// Mô phỏng chỉ có dữ liệu của hôm nay: khoảng from/to không chứa hôm nay thì không có dòng nào
export const hasToday = ({ from, to }) => (!from || from <= dayBack(0)) && (!to || to >= dayBack(0))
