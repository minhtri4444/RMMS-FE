import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { useCommand } from '../../../hooks/useCommand'
import { saveBlob } from '../../../utils/download'
import { SingleRequestForm } from '../components/SingleRequestForm'
import { ImportPanel } from '../components/ImportPanel'

export function CreateTaskPage() {
  const run = useCommand()
  const [tab, setTab] = useState('import')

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
            Tải file mẫu
          </button>
        }
      >
        Tạo đơn lẻ cho việc đột xuất, hoặc import file Excel theo mẫu do bệnh viện gửi. Số lượng vượt sức chứa một ngăn được tự tách thành nhiều nhiệm vụ cùng mã yêu
        cầu.
      </PageHeader>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'single'} className={tab === 'single' ? 'on' : ''} onClick={() => setTab('single')}>
          Tạo đơn lẻ
        </button>
        <button type="button" role="tab" aria-selected={tab === 'import'} className={tab === 'import' ? 'on' : ''} onClick={() => setTab('import')}>
          Import file Excel
        </button>
      </div>
      {tab === 'single' ? <SingleRequestForm /> : <ImportPanel />}
    </>
  )
}
