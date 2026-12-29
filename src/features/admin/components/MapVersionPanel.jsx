import { useState } from 'react'
import { Check, Copy, Download, FileJson, Upload } from 'lucide-react'
import { Chip } from '../../../components/ui/Chips'
import { useCommand } from '../../../hooks/useCommand'
import { useResource } from '../../../hooks/useResource'
import { EdgeLockModal } from './AdminModals'

const STATUS = { DRAFT: ['Bản nháp', 'warn'], PUBLISHED: ['Đang dùng', 'ok'], ARCHIVED: ['Đã thay', 'muted'] }
const MODE = { NORMAL: ['Hoạt động', 'ok'], DRAINING: ['Chờ chuyến xong rồi bảo trì', 'warn'], MAINTENANCE: ['Đang bảo trì', 'crit'] }
const small = { fontSize: 13 }

function saveJson(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// Tạo file JSON mẫu đúng chuẩn MapService.ValidatePackage (upload tạo bản nháp được ngay)
function buildSampleJson(floorCode) {
  const f = floorCode || 'F4'
  return {
    widthM: 100,
    heightM: 44,
    corridorY: 22,
    nodes: [
      { code: `${f}-J1`, nodeType: 'WAYPOINT', x: 15, y: 22 },
      { code: `${f}-J2`, nodeType: 'WAYPOINT', x: 50, y: 22 },
      { code: `${f}-PHARM`, nodeType: 'STOP', x: 15, y: 31 },
      { code: `${f}-WARD-A`, nodeType: 'STOP', x: 50, y: 31 },
      { code: `${f}-CHG-1`, nodeType: 'CHARGER', x: 15, y: 36 },
    ],
    edges: [
      { from: `${f}-J1`, to: `${f}-J2`, distanceMeters: 35, isBidirectional: true },
      { from: `${f}-J1`, to: `${f}-PHARM`, distanceMeters: 9, isBidirectional: true },
      { from: `${f}-PHARM`, to: `${f}-CHG-1`, distanceMeters: 5, isBidirectional: true },
      { from: `${f}-J2`, to: `${f}-WARD-A`, distanceMeters: 9, isBidirectional: true },
    ],
  }
}

// Xuất bản đồ đang dùng thành file JSON (mét, y hướng bắc) để sửa rồi tải lên lại
function downloadCurrent(map) {
  const [w, h] = map.sizeM
  const r2 = (v) => Math.round(v * 100) / 100
  saveJson(`ban-do-${map.floor.code}-v${map.version}.json`, {
    widthM: w,
    heightM: h,
    corridorY: r2(h - map.corridorY / 10),
    nodes: map.nodes.map((n) => ({ code: n.code, nodeType: n.type, x: r2(n.x / 10), y: r2(h - n.y / 10) })),
    edges: map.edges.map((e) => ({ from: e.from, to: e.to, distanceMeters: Math.max(0.1, e.length), isBidirectional: e.bidirectional })),
  })
}

export function MapVersionPanel({ floor, map, admin, deny }) {
  const run = useCommand()
  const versions = useResource('floors.mapVersions', { floor: floor.code }, { skip: !admin }).data?.items || []
  const [result, setResult] = useState(null)
  const [lock, setLock] = useState(null)
  const [copied, setCopied] = useState(false)
  const edges = map?.edges || []
  const locked = edges.filter((e) => e.blocked)
  const [modeLabel, modeTone] = MODE[floor.mode] || MODE.NORMAL
  const replacing = versions.some((v) => v.status === 'DRAFT') && versions.some((v) => v.status === 'PUBLISHED')
  const sample = buildSampleJson(floor.code)
  const sampleText = JSON.stringify(sample, null, 2)

  const upload = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!admin) return deny()
    setResult(null)
    try {
      setResult(await run('maps.upload', { floor: floor.code, file }, { silent: true }))
    } catch (err) {
      setResult({ errors: err.extra?.errors || [err.message] })
    }
  }
  const act = (name, args) => (admin ? run(name, args).catch(() => {}) : deny())

  const copySample = async () => {
    try {
      await navigator.clipboard.writeText(sampleText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // trình duyệt chặn clipboard
    }
  }

  return (
    <>
      <input id={`navIn-${floor.code}`} type="file" accept=".json,application/json" hidden onChange={upload} />
      {/* Mặc định gọn lại vì khung Thiết lập tầng đã có nút chính; tự mở khi có lỗi file hoặc người dùng bấm xem. */}
      <details className="map-nav" style={{ marginTop: 14 }} open={result?.errors ? true : undefined}>
      <summary>
        <b>Bản đồ dẫn đường</b>{' '}
        <span className="muted" style={small}>
          {map?.version ? `bản ${map.version} · ${map.nodes.length} điểm · ${edges.length} đoạn${locked.length ? ` · ${locked.length} đang khoá` : ''}` : 'chưa phát hành'}
        </span>{' '}
        <Chip tone={modeTone} plain>
          {modeLabel}
        </Chip>
      </summary>
      <div className="actions" style={{ marginTop: 10 }}>
        <label className="btn sm pri" htmlFor={`navIn-${floor.code}`}>
          <Upload size={14} />
          Tải lên JSON
        </label>
        <button type="button" className="btn sm" onClick={() => saveJson(`mau-ban-do-${floor.code}.json`, sample)}>
          <FileJson size={14} />
          Tải JSON mẫu
        </button>
        {map?.version && (
          <button type="button" className="btn sm" onClick={() => downloadCurrent(map)}>
            <Download size={14} />
            Tải bản đang dùng
          </button>
        )}
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className={`btn sm ${floor.mode === 'NORMAL' ? '' : 'pri'}`}
          onClick={() => act('floors.maintenance', { floor: floor.code, enabled: floor.mode === 'NORMAL' })}
        >
          {floor.mode === 'NORMAL' ? 'Bảo trì tầng' : 'Tắt bảo trì'}
        </button>
      </div>

      <details style={{ marginTop: 10 }}>
        <summary className="muted" style={small}>
          Xem cấu trúc JSON mẫu
        </summary>
        <div style={{ marginTop: 8, padding: 12, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
          <div className="trip-h" style={{ marginBottom: 8 }}>
            <span className="muted" style={{ fontSize: 12.5 }}>
              Đơn vị: mét (khung chuẩn 100 × 44 m) · <span className="mono">nodeType</span>: WAYPOINT | STOP | CHARGER
            </span>
            <button type="button" className="btn sm" onClick={copySample}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Đã chép' : 'Sao chép'}
            </button>
          </div>
          <pre className="json" style={{ maxHeight: 220, overflow: 'auto', color: 'var(--fg)' }}>{sampleText}</pre>
        </div>
      </details>

      {result?.errors && (
        <div className="note crit block" style={{ marginTop: 10 }}>
          <b>File chưa dùng được:</b>
          <ul className="plain" style={{ margin: '6px 0 0' }}>
            {result.errors.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {result?.version && (
        <div className="note block" style={{ marginTop: 10 }}>
          Đã tạo bản nháp {result.version.version}: {result.version.nodes} điểm, {result.version.edges} đoạn.
          {result.warnings.map((w) => (
            <div key={w} style={{ color: 'var(--warn)', marginTop: 4 }}>
              {w}
            </div>
          ))}
        </div>
      )}
      {replacing && floor.mode !== 'MAINTENANCE' && (
        <div className="note block" style={{ marginTop: 10 }}>
          {floor.mode === 'DRAINING'
            ? 'Đang chờ các chuyến chạy xong. Khi tầng ghi “Đang bảo trì” thì phát hành được bản nháp.'
            : 'Tầng này đang chạy theo bản đồ cũ. Muốn phát hành bản nháp: bấm “Bảo trì tầng”, chờ các chuyến đang chạy xong rồi bấm “Phát hành”.'}
        </div>
      )}
      {versions.length > 0 && (
        <div className="tbl-wrap" style={{ marginTop: 10 }}>
          <table>
            <thead>
              <tr>
                <th>Bản</th>
                <th>Trạng thái</th>
                <th>Điểm / đoạn</th>
                <th>Tải lên</th>
                <th>Phát hành</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.version}>
                  <td className="num">{v.version}</td>
                  <td>
                    <Chip tone={STATUS[v.status]?.[1]} plain>
                      {STATUS[v.status]?.[0] || v.status}
                    </Chip>
                  </td>
                  <td className="num muted">
                    {v.nodes} / {v.edges}
                  </td>
                  <td className="muted" style={small}>
                    {v.importedAt}
                    {v.importedBy ? ` · ${v.importedBy}` : ''}
                  </td>
                  <td className="muted" style={small}>
                    {v.publishedAt || '—'}
                  </td>
                  <td>
                    {v.status === 'DRAFT' && (
                      <button type="button" className="btn sm pri" onClick={() => act('maps.publish', { floor: floor.code, version: v.version, maintenance: floor.mode !== 'NORMAL' })}>
                        Phát hành
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edges.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary className="muted" style={small}>
            Đoạn đường ({edges.length}
            {locked.length ? `, ${locked.length} đang khoá` : ''})
          </summary>
          <div className="tbl-wrap" style={{ maxHeight: 260, overflow: 'auto', marginTop: 6 }}>
            <table>
              <thead>
                <tr>
                  <th>Đoạn</th>
                  <th>Dài</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {edges.map((e) => (
                  <tr key={e.code}>
                    <td className="mono" style={small}>
                      {e.from} — {e.to}
                    </td>
                    <td className="num muted">{e.length} m</td>
                    <td style={small}>{e.blocked ? <Chip tone="crit" plain>Khoá{e.reason ? `: ${e.reason}` : ''}</Chip> : <span className="muted">Mở</span>}</td>
                    <td>
                      {e.blocked ? (
                        <button type="button" className="btn sm" onClick={() => act('maps.edge', { floor: floor.code, code: e.code, blocked: false })}>
                          Mở
                        </button>
                      ) : (
                        <button type="button" className="btn sm" onClick={() => (admin ? setLock(e) : deny())}>
                          Khoá
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {lock && <EdgeLockModal floor={floor.code} edge={lock} onClose={() => setLock(null)} />}
      </details>
    </>
  )
}
