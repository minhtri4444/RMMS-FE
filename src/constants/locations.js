// Loại vị trí (LKIND, ROOM_KINDS của engine; backend trả cùng tên ở kindName)
export const LOCATION_KIND = {
  PHARMACY: 'Phòng thuốc (điểm lấy thuốc)',
  STORAGE: 'Kho vật tư (điểm lấy vật tư)',
  SPECIMEN: 'Phòng thu mẫu (điểm lấy mẫu xét nghiệm)',
  DEPT: 'Khoa / phòng nhận',
  WASTE_STATION: 'Trạm rác',
  WASTE_POINT: 'Điểm gom rác',
  CHARGER: 'Trạm sạc',
  CLEAN_STATION: 'Trạm CLEAN (sạc)',
  CORRIDOR: 'Đoạn hành lang',
}
export const ROOM_KINDS = ['PHARMACY', 'STORAGE', 'SPECIMEN', 'DEPT', 'WASTE_STATION']
export const isStationKind = (kind) => kind === 'CHARGER' || kind === 'CLEAN_STATION'
