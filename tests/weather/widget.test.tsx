// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Weather } from '../../src/dashboard/weather'
import { translate } from '../../src/dashboard/labels'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
it('waits for a visible tab, joins overlapping retries and ignores the previous city', async () => {
  const el = document.createElement('div')
  const root = createRoot(el)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const data = {
    temperatureC: 20,
    code: 1,
    isDay: true,
    stale: true,
    updatedAt: new Date(2026, 5, 1, 15, 37).getTime(),
  }
  let resolve!: (value: typeof data) => void
  const getWeather = vi
    .fn(async () => data)
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
  const view = (name: string, latitude: number) => (
    <Weather
      city={{ name, latitude, longitude: 105 }}
      celsius
      getWeather={getWeather}
      open={() => {}}
      t={translate('en')}
    />
  )
  try {
    act(() => root.render(view('Hanoi', 21)))
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(getWeather).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('online'))
    })
    expect(getWeather).toHaveBeenCalledTimes(1)
    await act(async () => root.render(view('Da Nang', 16)))
    expect(el.textContent).toContain('Last updated')
    expect(el.textContent).toContain(':37')
    await act(async () => resolve({ ...data, temperatureC: 35 }))
    expect(el.textContent).toContain('20°')
    expect(el.textContent).toContain('Da Nang')
    getWeather.mockResolvedValueOnce({ ...data, stale: false, temperatureC: 17 })
    await act(async () => {
      window.dispatchEvent(new Event('online'))
    })
    expect(el.textContent).toContain('17°')
    expect(el.textContent).not.toContain('Last updated')
  } finally {
    act(() => root.unmount())
    hidden.mockRestore()
  }
})
