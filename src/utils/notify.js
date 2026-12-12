import { toast } from 'sonner'
import { cleanUiText } from './format'

let navigate = null
export const setNotifyNavigator = (fn) => (navigate = fn)

// kind: '' | 'crit' | 'draft' | 'file'. go: đường dẫn mở khi bấm "Mở".
export function notify(message, kind = '', go = null) {
  toast(cleanUiText(message), {
    unstyled: true,
    className: 'toast ' + kind,
    duration: kind === 'crit' ? 7000 : 4500,
    action: go && navigate ? { label: 'Mở', onClick: () => navigate(go) } : undefined,
  })
}
