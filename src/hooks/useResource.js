import { useCallback, useEffect, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { resourceActions, resourceKey } from '../store/resources'

// Đọc một resource từ store; tự tải khi màn hình mở và tự tải lại khi có tin realtime liên quan.
// options.skip: chưa đủ điều kiện để gọi (ví dụ chưa chọn tầng).
export function useResource(name, params, options = {}) {
  const dispatch = useDispatch()
  const key = resourceKey(name, params)
  const skip = !!options.skip
  const stableParams = useMemo(() => params, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (skip) return undefined
    dispatch(resourceActions.subscribed({ key, name, params: stableParams }))
    return () => dispatch(resourceActions.unsubscribed({ key }))
  }, [dispatch, key, name, stableParams, skip])

  const entry = useSelector((s) => s.resources[key])
  const reload = useCallback(() => dispatch(resourceActions.invalidated({ tags: [name] })), [dispatch, name])

  return {
    data: entry?.data,
    loading: !entry || entry.status === 'idle' || entry.status === 'loading',
    error: entry?.status === 'error' ? entry.error : null,
    reload,
  }
}
