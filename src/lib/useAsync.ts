import { useEffect, useState } from 'react'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: unknown }

const LOADING = { status: 'loading' } as const

/**
 * Run an async loader when the component mounts (and when `deps` change)
 * and track its result. The loader receives an AbortSignal that is aborted
 * when the component unmounts or the dependencies change.
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const key = JSON.stringify(deps)
  const [result, setResult] = useState<{ key: string; state: AsyncState<T> } | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key, state: { status: 'success', data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key, state: { status: 'error', error } })
      },
    )

    return () => controller.abort()
    // The caller controls when to reload through `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Results for older dependencies count as still loading.
  return result?.key === key ? result.state : LOADING
}

/**
 * Keep showing the last result while a reload is under way, so a list does
 * not blank out and lose the reader's place after each change.
 */
export function useKeptWhileLoading<T>(state: AsyncState<T>): AsyncState<T> {
  const [last, setLast] = useState<T | null>(null)
  if (state.status === 'success' && state.data !== last) setLast(state.data)
  if (state.status === 'loading' && last !== null) return { status: 'success', data: last }
  return state
}
