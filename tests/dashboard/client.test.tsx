// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAttention } from '../../src/browser/client'
import { restoreState } from '../../src/core/state-restore'
import { uiVersion } from '../../src/core/protocol'

let client: ReturnType<typeof useAttention>
let root: ReturnType<typeof createRoot>
const sendMessage = vi.fn()
const addListener = vi.fn()
const sample = (revision: number, hiddenQuotes = 0) => ({
  ok: true,
  data: { ...restoreState({ revision }, Date.now()), uiVersion, hiddenQuotes },
})
function View() {
  client = useAttention()
  return null
}
function change(revision: number, visibility = false) {
  addListener.mock.calls[0][0](
    { attention: { newValue: { revision } }, ...(visibility ? { quoteVisibility: { newValue: {} } } : {}) },
    'local',
  )
}
beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('chrome', {
    runtime: { sendMessage, id: 'test' },
    storage: { onChanged: { addListener, removeListener: vi.fn() } },
  })
  sendMessage.mockResolvedValueOnce(sample(1))
  root = createRoot(document.createElement('div'))
  await act(async () => root.render(<View />))
  sendMessage.mockClear()
})
afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  vi.useRealTimers()
})
it('coalesces activation and focus and catches changes arriving after the read began', async () => {
  let done!: (value: unknown) => void
  sendMessage
    .mockReturnValueOnce(
      new Promise((resolve) => {
        done = resolve
      }),
    )
    .mockResolvedValueOnce(sample(2, 1))
  await act(async () => {
    client.activate(false)
    change(2)
    await vi.advanceTimersByTimeAsync(100)
    expect(sendMessage).not.toHaveBeenCalled()
    client.activate(true)
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(100)
    expect(sendMessage).toHaveBeenCalledTimes(1)
    change(2, true)
    done(sample(2))
    await client.refresh()
  })
  expect(sendMessage).toHaveBeenCalledTimes(2)
  expect(client.state?.hiddenQuotes).toBe(1)
})
it('accepts a write response after its storage event and refreshes on failed writes', async () => {
  const action = { type: 'notes', previous: '', text: 'saved' } as const
  sendMessage.mockImplementationOnce(async () => {
    change(2)
    return sample(2)
  })
  await act(async () => {
    await client.dispatch(action)
    await vi.advanceTimersByTimeAsync(100)
  })
  expect(sendMessage).toHaveBeenCalledTimes(1)
  sendMessage
    .mockImplementationOnce(async () => {
      change(3)
      throw Error()
    })
    .mockResolvedValueOnce(sample(3))
  await act(async () => {
    await expect(client.dispatch(action)).rejects.toThrow('Unavailable')
    await vi.advanceTimersByTimeAsync(100)
  })
  expect(sendMessage).toHaveBeenCalledTimes(3)
  expect(client.state?.revision).toBe(3)
})

it('rechecks the visible quote if activated while an inactive read is pending', async () => {
  client.activate(false)
  sendMessage.mockResolvedValueOnce(sample(1)).mockResolvedValueOnce(sample(1, 2))
  await act(async () => {
    const pending = client.refresh()
    client.activate(true)
    await pending
  })
  expect(sendMessage).toHaveBeenCalledTimes(2)
  expect(client.state?.hiddenQuotes).toBe(2)
})

it('keeps the dashboard during a refresh failure and clears the warning on retry', async () => {
  sendMessage.mockRejectedValueOnce(Error('Offline')).mockResolvedValueOnce(sample(2))
  await act(async () => {
    expect(await client.read()).toBe(false)
  })
  expect(client.unavailable).toBe(true)
  expect(client.state?.revision).toBe(1)
  await act(async () => {
    expect(await client.read()).toBe(true)
  })
  expect(client.unavailable).toBe(false)
  expect(client.state?.revision).toBe(2)
})

it('records a brief tab revisit before a later activation can cancel the read', async () => {
  sendMessage.mockResolvedValueOnce(sample(1))
  await act(async () => {
    client.activate(false)
    client.activate(true)
    client.activate(false)
    await vi.advanceTimersByTimeAsync(20)
  })
  expect(sendMessage).toHaveBeenCalledTimes(1)
})
