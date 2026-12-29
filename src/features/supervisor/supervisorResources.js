import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { rangeOf } from '../../utils/days'
import { saveBlob } from '../../utils/download'
import { supervisorService } from './supervisorService'

const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`

// floor bỏ trống = mọi tầng
const reportOf = ({ days, floor }) => ({ ...rangeOf(days), floor: floor === 'all' ? undefined : floor })

defineResource('supervisor.dashboard', { fetch: supervisorService.dashboard, tags: ['tasks', 'trips', 'incidents', 'robots', 'plans', 'config'] })
defineResource('supervisor.report', { fetch: (p) => supervisorService.report(reportOf(p)), tags: ['tasks', 'plans', 'incidents'] })
defineResource('supervisor.performance', { fetch: ({ floor }) => supervisorService.performance(floor), tags: ['tasks', 'trips', 'incidents', 'robots'] })
defineResource('plans.detail', { fetch: ({ id }) => supervisorService.plan(id), tags: ['plans', 'tasks'] })

defineCommand('reports.export', {
  run: async ({ format, ...p }) => {
    const blob = await supervisorService.exportReport(reportOf(p), format)
    saveBlob(blob, `RMMS_bao-cao-van-hanh_${stamp(new Date())}.${format}`)
  },
  success: (_r, a) => `Đã tải báo cáo (.${a.format})`,
})
