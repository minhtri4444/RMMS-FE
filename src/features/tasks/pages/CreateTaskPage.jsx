import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, Download } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useCommand } from '../../../hooks/useCommand'
import { useResource } from '../../../hooks/useResource'
import { saveBlob } from '../../../utils/download'
import { SCREENS } from '../../../constants/navigation'
import { SingleRequestForm } from '../components/SingleRequestForm'
import { ImportPanel } from '../components/ImportPanel'

const TAB_KEY = 'rmms.taskNew.tab'

export function CreateTaskPage() {
  const run = useCommand()
  // Mở lại đúng tab dùng lần trước trong phiên này
  const [tab, setTab] = useState(() => sessionStorage.getItem(TAB_KEY) || 'import')
  const newFiles = (useResource('hospitalFiles').data?.items || []).filter((f) => !f.imported).length
  const open = (next) => {
    sessionStorage.setItem(TAB_KEY, next)
    setTab(next)
  }

  const downloadTemplate = async () => {
    try {
      saveBlob(await run('imports.template'), 'RMMS_YeuCauGiaoHang_v3.xlsx')
    } catch {
      // lỗi đã hiện ở thông báo
    }
  }

  return (
    <>
      <PageHeader
        screen="taskNew"
        actions={
          <button type="button" className="btn" onClick={downloadTemplate}>
            <Download size={15} />
            Tải file mẫu (.xlsx)
          </button>
        }
      >
        Tạo đơn lẻ cho nhu cầu đột xuất hoặc import file Excel theo mẫu. Số lượng vượt sức chứa một ngăn sẽ tự tách thành nhiều nhiệm vụ cùng mã yêu cầu.
      </PageHeader>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'single'} className={tab === 'single' ? 'on' : ''} onClick={() => open('single')}>
            Tạo đơn lẻ
          </button>
          <button type="button" role="tab" aria-selected={tab === 'import'} className={tab === 'import' ? 'on' : ''} onClick={() => open('import')}>
            Import Excel{newFiles > 0 && <span className="tab-n" title={`${newFiles} file bệnh viện gửi chưa mở`}>{newFiles}</span>}
          </button>
        </div>
        <Link to={SCREENS.schedules.path} className="btn sm ghost" title="Lau hành lang và gom rác chạy theo lịch định kỳ hoặc bấm Chạy ngay">
          <CalendarClock size={14} />
          Lau hành lang / Gom rác ở Lịch định kỳ
          <ArrowRight size={13} />
        </Link>
      </div>
      {tab === 'single' ? <SingleRequestForm /> : <ImportPanel />}
    </>
  )
}
