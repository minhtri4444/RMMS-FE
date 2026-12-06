import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { saveBlob } from '../../utils/download'
import { supervisorService } from './supervisorService'

const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`

// n ngày tính tới hôm nay (giờ Việt Nam), dạng yyyy-MM-dd
export function rangeOf(n) {
  const day = (offset) => new Date(Date.now() - offset * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
  return { from: day(n - 1), to: day(0) }
}

defineResource('supervisor.dashboard', { fetch: supervisorService.dashboard, tags: ['tasks', 'trips', 'incidents', 'robots', 'plans', 'config'] })
defineResource('supervisor.report', { fetch: ({ days }) => supervisorService.report(rangeOf(days)), tags: ['tasks', 'plans', 'incidents'] })
defineResource('supervisor.performance', { fetch: ({ floor }) => supervisorService.performance(floor), tags: ['tasks', 'trips', 'incidents', 'robots'] })
defineResource('plans.detail', { fetch: ({ id }) => supervisorService.plan(id), tags: ['plans', 'tasks'] })

defineCommand('reports.export', {
  run: async ({ days, format }) => {
    const blob = await supervisorService.exportReport(rangeOf(days), format)
    saveBlob(blob, `RMMS_bao-cao-van-hanh_${stamp(new Date())}.${format}`)
  },
  success: (_r, a) => `Đã tải báo cáo (.${a.format})`,
})
