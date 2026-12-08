import { useState } from 'react'
import { Download } from 'lucide-react'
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
            <Download size={15} />
            Tải file mẫu (.xlsx)
          </button>
        }
      >
        Tạo đơn lẻ cho nhu cầu đột xuất hoặc import file Excel theo mẫu. Số lượng vượt sức chứa một ngăn sẽ tự tách thành nhiều nhiệm vụ cùng mã yêu cầu.
      </PageHeader>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'single'} className={tab === 'single' ? 'on' : ''} onClick={() => setTab('single')}>
          Tạo đơn lẻ
        </button>
        <button type="button" role="tab" aria-selected={tab === 'import'} className={tab === 'import' ? 'on' : ''} onClick={() => setTab('import')}>
          Import Excel
        </button>
      </div>
      {tab === 'single' ? <SingleRequestForm /> : <ImportPanel />}
    </>
  )
}
