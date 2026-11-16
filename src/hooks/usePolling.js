import { useEffect, useRef } from 'react'

// Gọi lại fn mỗi `ms` khi màn hình đang mở (dùng cho số đếm ngược, giờ dự kiến tới)
export function usePolling(fn, ms, enabled = true) {
  const ref = useRef(fn)
  useEffect(() => {
    ref.current = fn
  })
  useEffect(() => {
    if (!enabled) return undefined
    const t = setInterval(() => ref.current(), ms)
    return () => clearInterval(t)
  }, [ms, enabled])
}
