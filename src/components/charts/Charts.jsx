import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fnum } from '../../utils/format'

// Bộ vẽ biểu đồ của engine (colChart, lineChart, hBars, chLegend, chartCard) viết lại bằng React: cùng SVG, class và kích thước.
// Tooltip là portal riêng (class .tip), không dùng data-tip nên không đụng tới tooltip của engine khi chạy mock.

const fmtK = (v) => (v >= 1000 ? (v / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'K' : String(v))

function niceScale(v, n = 4) {
  if (v <= 0) return { max: n, step: 1 }
  const raw = v / n
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  const f = raw / p
  const s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
  return { max: Math.ceil(v / s - 1e-9) * s, step: s }
}

function barPath(x, y, w, h, r, round) {
  if (h <= 0) return ''
  r = round ? Math.min(r, w / 2, h) : 0
  return r ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z` : `M${x},${y}H${x + w}V${y + h}H${x}Z`
}

// tip: { h: tiêu đề, r: [[tên, giá trị, màu]], f: dòng cuối }
function useTip() {
  const [tip, setTip] = useState(null)
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !tip) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    let x = tip.x + 14
    let y = tip.y + 16
    if (x + w > window.innerWidth - 8) x = tip.x - w - 14
    if (y + h > window.innerHeight - 8) y = tip.y - h - 14
    el.style.left = Math.max(8, x) + 'px'
    el.style.top = Math.max(8, y) + 'px'
  })
  const bind = (d) => ({
    onMouseEnter: (e) => setTip({ d, x: e.clientX, y: e.clientY }),
    onMouseMove: (e) => setTip({ d, x: e.clientX, y: e.clientY }),
    onMouseLeave: () => setTip(null),
    onFocus: (e) => {
      const b = e.currentTarget.getBoundingClientRect()
      setTip({ d, x: b.left + b.width / 2, y: b.top + b.height / 2 })
    },
    onBlur: () => setTip(null),
  })
  const node =
    tip &&
    createPortal(
      <div ref={ref} className="tip" role="tooltip">
        <div className="tip-h">{tip.d.h}</div>
        {(tip.d.r || []).map(([name, value, color], i) => (
          <div key={i} className="tip-r">
            <i style={{ background: color || 'transparent' }} />
            <span>{name}</span>
            <b>{value}</b>
          </div>
        ))}
        {tip.d.f ? <div className="tip-f">{tip.d.f}</div> : null}
      </div>,
      document.body,
    )
  return [node, bind]
}

function XLabels({ cats, m, slot, H }) {
  const every = cats.length > 24 ? 3 : cats.length > 14 ? 2 : 1
  return cats.map((c, i) => {
    if (i % every && !c.now) return null
    const cx = m.l + slot * i + slot / 2
    return (
      <g key={i}>
        <text x={cx} y={H - 8} textAnchor="middle" className={c.now ? 'strong' : ''} opacity={c.future ? 0.55 : undefined}>
          {c.l}
        </text>
        {c.now && <line x1={cx - 9} x2={cx + 9} y1={H - m.b + 3} y2={H - m.b + 3} stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />}
      </g>
    )
  })
}

function YGrid({ sc, m, W, y, min = 0 }) {
  const lines = []
  for (let t = min, i = 0; t <= sc.max + 1e-9; i++, t = min + i * sc.step) {
    const yy = y(t)
    lines.push(
      <g key={i}>
        <line className={i === 0 ? 'ax' : 'gl'} x1={m.l} x2={W - m.r} y1={yy.toFixed(1)} y2={yy.toFixed(1)} />
        <text x={m.l - 7} y={(yy + 3.5).toFixed(1)} textAnchor="end">
          {fmtK(t)}
        </text>
      </g>,
    )
  }
  return lines
}

// colChart(): cats [{ l, full, v: [..], now, future, f }], series [{ name, color }]
export function ColumnChart({ cats, series, stacked, h = 220, aria, max }) {
  const [tip, bind] = useTip()
  const W = 640
  const H = h
  const m = { l: 36, r: 8, t: 16, b: 28 }
  const iw = W - m.l - m.r
  const ih = H - m.t - m.b
  const k = series.length
  const gap = 2
  const tot = (c) => c.v.reduce((a, b) => a + b, 0)
  const sc = niceScale(Math.max(1, max || 0, ...cats.map((c) => (stacked ? tot(c) : Math.max(0, ...c.v)))))
  const y = (v) => m.t + ih - (v / sc.max) * ih
  const slot = iw / cats.length
  const bw = stacked ? Math.min(24, slot * 0.56) : Math.min(16, (slot * 0.72 - (k - 1) * gap) / k)
  let best = -1
  let bestV = 0
  cats.forEach((c, i) => {
    const t = stacked ? tot(c) : Math.max(0, ...c.v)
    if (t > bestV) {
      bestV = t
      best = i
    }
  })
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria || 'Biểu đồ cột'}>
        <YGrid sc={sc} m={m} W={W} y={y} />
        {cats.map((c, i) => {
          const cx = m.l + slot * i + slot / 2
          const rows = series.map((se, j) => [se.name, c.v[j], se.color]).filter((r) => !stacked || r[1] > 0)
          if (stacked && rows.length > 1) rows.push(['Tổng', tot(c), null])
          const label = (c.full || c.l) + ': ' + series.map((se, j) => se.name + ' ' + c.v[j]).join(', ')
          const marks = []
          if (!c.future) {
            if (stacked) {
              let acc = 0
              let top = -1
              c.v.forEach((v, j) => {
                if (v > 0) top = j
              })
              c.v.forEach((v, j) => {
                if (v <= 0) return
                const yt = y(acc + v)
                const hh = y(acc) - yt - (acc > 0 ? gap : 0)
                marks.push(<path key={j} className="mk" d={barPath(cx - bw / 2, yt, bw, hh, 4, j === top)} fill={series[j].color} />)
                acc += v
              })
            } else {
              const gw = k * bw + (k - 1) * gap
              c.v.forEach((v, j) =>
                marks.push(<path key={j} className="mk" d={barPath(cx - gw / 2 + j * (bw + gap), y(v), bw, (v / sc.max) * ih, 4, true)} fill={series[j].color} />),
              )
            }
          }
          return (
            <g key={i} className="slot" tabIndex="0" aria-label={label} {...bind({ h: c.full || c.l, r: c.future ? [] : rows.map(([n, v, col]) => [n, String(v), col]), f: c.future ? 'Chưa tới giờ' : c.f })}>
              <rect className="band" x={(m.l + slot * i).toFixed(1)} y={m.t} width={slot.toFixed(1)} height={ih} rx="6" />
              {marks}
              {!c.future && stacked && i === best && bestV > 0 && (
                <text x={cx} y={(y(bestV) - 6).toFixed(1)} textAnchor="middle" className="strong">
                  {bestV}
                </text>
              )}
            </g>
          )
        })}
        <XLabels cats={cats} m={m} slot={slot} H={H} />
      </svg>
      {tip}
    </>
  )
}

// lineChart(): cats [{ l, full, f }], series [{ name, color, vals, area }]
export function LineChart({ cats, series, h = 210, aria, fmt = (v) => fnum(v) }) {
  const [tip, bind] = useTip()
  const W = 640
  const H = h
  const m = { l: 40, r: 14, t: 14, b: 28 }
  const iw = W - m.l - m.r
  const ih = H - m.t - m.b
  const slot = iw / cats.length
  const q = niceScale(Math.max(1, ...series.flatMap((se) => se.vals.filter((v) => v != null))))
  const sc = { min: 0, max: q.max, step: q.step }
  const y = (v) => m.t + ih - ((v - sc.min) / (sc.max - sc.min)) * ih
  const x = (i) => m.l + slot * i + slot / 2
  const p = (pt) => pt[0].toFixed(1) + ',' + pt[1].toFixed(1)
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria || 'Biểu đồ đường'}>
        <YGrid sc={sc} m={m} W={W} y={y} />
        {series.map((se, j) => {
          const pts = se.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean)
          if (!pts.length) return null
          const last = pts[pts.length - 1]
          const base = y(sc.min).toFixed(1)
          return (
            <g key={j}>
              {se.area && pts.length > 1 && (
                <path d={`M${pts[0][0].toFixed(1)},${base}L${pts.map(p).join('L')}L${last[0].toFixed(1)},${base}Z`} fill={se.color} opacity=".10" />
              )}
              <path d={`M${pts.map(p).join('L')}`} fill="none" stroke={se.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={last[0].toFixed(1)} cy={last[1].toFixed(1)} r="4" fill={se.color} stroke="var(--surface)" strokeWidth="2" />
            </g>
          )
        })}
        {cats.map((c, i) => {
          const cx = x(i)
          const rows = series.map((se) => [se.name, se.vals[i] == null ? '—' : fmt(se.vals[i]), se.color])
          return (
            <g key={i} className="slot" tabIndex="0" aria-label={(c.full || c.l) + ': ' + rows.map((r) => r[0] + ' ' + r[1]).join(', ')} {...bind({ h: c.full || c.l, r: rows, f: c.f })}>
              <rect className="band" x={(m.l + slot * i).toFixed(1)} y={m.t} width={slot.toFixed(1)} height={ih} rx="6" />
              <line className="hov xh" x1={cx.toFixed(1)} x2={cx.toFixed(1)} y1={m.t} y2={m.t + ih} />
              {series.map((se, j) =>
                se.vals[i] == null ? null : (
                  <circle key={j} className="hov" cx={cx.toFixed(1)} cy={y(se.vals[i]).toFixed(1)} r="4" fill={se.color} stroke="var(--surface)" strokeWidth="2" />
                ),
              )}
            </g>
          )
        })}
        <XLabels cats={cats} m={m} slot={slot} H={H} />
      </svg>
      {tip}
    </>
  )
}

// hBars(): rows [{ l, sub, segs: [{ v, name, color, fmt }], val, tf }]
export function HBars({ rows, max, pct }) {
  const [tip, bind] = useTip()
  return (
    <>
      <div className="hb">
        {rows.map((r, i) => {
          const total = r.segs.reduce((a, x) => a + x.v, 0)
          const den = pct ? total || 1 : max || Math.max(1, total)
          const shown = r.segs.filter((x) => x.v > 0)
          const tipRows = shown.map((x) => [x.name, x.fmt || fnum(x.v), x.color])
          return (
            <div key={i} className="hb-r">
              <div className="hb-l">
                <b>{r.l}</b>
                {r.sub ? <small>{r.sub}</small> : null}
              </div>
              <div className="hb-t">
                {shown.map((x, j) => (
                  <i
                    key={j}
                    className="hb-s"
                    style={{ width: `${((x.v / den) * 100).toFixed(2)}%`, background: x.color }}
                    tabIndex="0"
                    aria-label={`${r.l}: ${x.name} ${x.fmt || fnum(x.v)}`}
                    {...bind({ h: r.l, r: tipRows, f: r.tf })}
                  />
                ))}
              </div>
              <div className="hb-v">{r.val == null ? '' : r.val}</div>
            </div>
          )
        })}
      </div>
      {tip}
    </>
  )
}

// chLegend(): items [{ name, color, val, line }]
export const ChartLegend = ({ items }) => (
  <div className="lg">
    {items.map((x) => (
      <span key={x.name}>
        <i className={x.line ? 'ln' : ''} style={{ background: x.color }} />
        {x.name}
        {x.val != null ? (
          <>
            {' '}
            <b>{x.val}</b>
          </>
        ) : null}
      </span>
    ))}
  </div>
)

// chartCard()
export const ChartCard = ({ title, sub, right, legend, foot, children }) => (
  <section className="ch-card">
    <div className="ch-head">
      <div>
        <h2>{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {right}
    </div>
    {legend}
    <div className="ch-plot">{children}</div>
    {foot ? <p className="ch-foot">{foot}</p> : null}
  </section>
)
