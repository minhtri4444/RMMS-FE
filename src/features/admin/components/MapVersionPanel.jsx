import { useState } from 'react'
import { Chip } from '../../../components/ui/Chips'
import { useCommand } from '../../../hooks/useCommand'
import { useResource } from '../../../hooks/useResource'
import { EdgeLockModal } from './AdminModals'

const STATUS = { DRAFT: ['Bản nháp', 'warn'], PUBLISHED: ['Đang dùng', 'ok'], ARCHIVED: ['Đã thay', 'muted'] }
const MODE = { NORMAL: ['Hoạt động', 'ok'], DRAINING: ['Chờ chuyến chạy xong rồi bảo trì', 'warn'], MAINTENANCE: ['Đang bảo trì', 'crit'] }
const small = { fontSize: 12.5 }

// Bản đồ đang dùng thành file JSON (mét, y hướng bắc) để sửa rồi tải lên lại
function download(map) {
  const [w, h] = map.sizeM
  const r2 = (v) => Math.round(v * 100) / 100
  const pkg = {
    widthM: w,
    heightM: h,
    corridorY: r2(h - map.corridorY / 10),
    nodes: map.nodes.map((n) => ({ code: n.code, nodeType: n.type, x: r2(n.x / 10), y: r2(h - n.y / 10) })),
    edges: map.edges.map((e) => ({ from: e.from, to: e.to, distanceMeters: Math.max(0.1, e.length), isBidirectional: e.bidirectional })),
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `ban-do-${map.floor.code}-v${map.version}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Khối "Bản đồ dẫn đường" của một tầng (docs/03 D1–D4): tải file JSON thành bản nháp, phát hành,
 * khoá / mở đoạn đường, bảo trì tầng. map: GET /floors/{code}/map (null khi tầng chưa có bản đồ).
 */
export function MapVersionPanel({ floor, map, admin, deny }) {
  const run = useCommand()
  const versions = useResource('floors.mapVersions', { floor: floor.code }, { skip: !admin }).data?.items || []
  const [result, setResult] = useState(null)
  const [lock, setLock] = useState(null)
  const edges = map?.edges || []
  const locked = edges.filter((e) => e.blocked)
  const [modeLabel, modeTone] = MODE[floor.mode] || MODE.NORMAL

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

  return (
    <details className="map-nav" style={{ marginTop: 10 }}>
      <summary>
        <b>Bản đồ dẫn đường</b>{' '}
        <span className="muted" style={small}>
          {map?.version ? `bản ${map.version} · ${map.nodes.length} điểm · ${edges.length} đoạn${locked.length ? ` · ${locked.length} đoạn đang khoá` : ''}` : 'chưa phát hành'}
        </span>{' '}
        <Chip tone={modeTone} plain>
          {modeLabel}
        </Chip>
      </summary>
      <div className="actions" style={{ marginTop: 8 }}>
        <label className="btn sm" htmlFor={`navIn-${floor.code}`}>
          Tải file bản đồ (JSON)
        </label>
        <input id={`navIn-${floor.code}`} type="file" accept=".json,application/json" hidden onChange={upload} />
        {map?.version && (
          <button type="button" className="btn sm" onClick={() => download(map)}>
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
      <p className="muted" style={{ ...small, margin: '6px 0' }}>
        File tải lên thành bản nháp. Bản mới phải giữ nguyên toạ độ các điểm đã có (world Webots dựng theo bản đang dùng) và còn đủ điểm của các vị trí; được thêm điểm
        mới. Bảo trì tầng: không phát chuyến mới, chuyến đang chạy vẫn chạy hết, yêu cầu mới vẫn vào hàng chờ.
      </p>
      {result?.errors && (
        <div className="note crit">
          <b>File chưa dùng được:</b>
          <ul className="plain" style={{ margin: '6px 0 0' }}>
            {result.errors.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {result?.version && (
        <div className="note">
          Đã tạo bản nháp {result.version.version}: {result.version.nodes} điểm, {result.version.edges} đoạn.
          {result.warnings.map((w) => (
            <div key={w} style={{ color: 'var(--warn)' }}>
              {w}
            </div>
          ))}
        </div>
      )}
      {versions.length > 0 && (
        <div className="tbl-wrap">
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
                      <button type="button" className="btn sm pri" onClick={() => act('maps.publish', { floor: floor.code, version: v.version })}>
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
        <details style={{ marginTop: 8 }}>
          <summary className="muted" style={small}>
            Đoạn đường ({edges.length}
            {locked.length ? `, ${locked.length} đang khoá` : ''})
          </summary>
          <div className="tbl-wrap" style={{ maxHeight: 260, overflow: 'auto' }}>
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
  )
}
