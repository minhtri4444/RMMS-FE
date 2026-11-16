import { useCallback } from 'react'
import { useDispatch } from 'react-redux'
import { commandRequested } from '../store/commands'

// run(name, args, { silent }) → Promise. Lỗi được saga báo bằng thông báo, trừ khi silent (form tự hiện lỗi).
export function useCommand() {
  const dispatch = useDispatch()
  return useCallback(
    (name, args, options = {}) =>
      new Promise((resolve, reject) => dispatch(commandRequested(name, args, { resolve, reject, silent: options.silent }))),
    [dispatch],
  )
}
