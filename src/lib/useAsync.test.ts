import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useAsync } from './useAsync'

describe('useAsync', () => {
  it('reports loading, then the data', async () => {
    const { result } = renderHook(() => useAsync(async () => 'done'))

    expect(result.current).toEqual({ status: 'loading' })
    await waitFor(() => expect(result.current).toEqual({ status: 'success', data: 'done' }))
  })

  it('reports errors', async () => {
    const failure = new Error('failed')
    const { result } = renderHook(() => useAsync(async () => Promise.reject(failure)))

    await waitFor(() => expect(result.current).toEqual({ status: 'error', error: failure }))
  })

  it('reloads when the dependencies change and aborts the old request', async () => {
    const signals: AbortSignal[] = []
    const load = vi.fn(async (signal: AbortSignal) => {
      signals.push(signal)

      return signals.length
    })
    const { result, rerender } = renderHook(({ id }) => useAsync(load, [id]), { initialProps: { id: 1 } })

    await waitFor(() => expect(result.current).toEqual({ status: 'success', data: 1 }))
    rerender({ id: 2 })

    await waitFor(() => expect(result.current).toEqual({ status: 'success', data: 2 }))
    expect(signals[0].aborted).toBe(true)
  })
})
