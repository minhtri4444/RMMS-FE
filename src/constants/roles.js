export const ROLES = { OPERATOR: 'OPERATOR', SUPERVISOR: 'SUPERVISOR', ADMIN: 'ADMIN' }

export const ROLE_LABEL = { OPERATOR: 'Operator', SUPERVISOR: 'Supervisor', ADMIN: 'Administrator' }

export const PRIORITY_LABEL = { NORMAL: 'Thường', HIGH: 'Cao', URGENT: 'Khẩn' }
export const PRIORITIES = Object.keys(PRIORITY_LABEL)

// tone của API → class màu của chip
export const TONE_CLASS = { ok: 'ok', accent: 'acc', warn: 'warn', crit: 'crit', pause: 'pause', muted: '' }
