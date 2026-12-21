// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, afterEach } from 'vitest'
import { useNotes } from '../../src/dashboard/notes'
import { translate } from '../../src/dashboard/labels'
import type { Dispatch } from '../../src/core/contracts'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const el = document.createElement('div')
document.body.append(el)
let root: ReturnType<typeof createRoot>
function Editor({ value, send }: { value: string; send: Dispatch }) {
  return useNotes(value, send, translate('en')).content
}
afterEach(() => act(() => root.unmount()))
function write(text: string) {
  const field = el.querySelector('textarea')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
it('keeps a conflicting draft until an explicit choice, then uses the current server value', async () => {
  root = createRoot(el)
  const writes: unknown[] = []
  let saved = 'first'
  const send: Dispatch = async (action) => {
    if (action.type !== 'notes') throw Error()
    writes.push(action)
    if (action.previous !== saved) throw Error()
    saved = action.text
  }
  const sync = () => act(() => root.render(<Editor value={saved} send={send} />))
  sync()
  write('draft')
  saved = 'elsewhere'
  sync()
  await act(async () => {
    window.dispatchEvent(new Event('pagehide'))
  })
  expect(el.querySelector('textarea')?.value).toBe('draft')
  expect(el.querySelector('[role=alert]')).toBeTruthy()
  await act(async () => {
    el.querySelector<HTMLButtonElement>('.ad-solid')!.click()
  })
  sync()
  expect(saved).toBe('draft')
  expect(writes).toEqual([
    { type: 'notes', previous: 'first', text: 'draft' },
    { type: 'notes', previous: 'elsewhere', text: 'draft' },
  ])
})
it('flushes the newest change once even if pagehide interrupts another save', async () => {
  root = createRoot(el)
  const writes: unknown[] = []
  let resolve!: () => void
  const waiting = new Promise<void>((done) => {
    resolve = done
  })
  const send: Dispatch = async (action) => {
    writes.push(action)
    await waiting
  }
  act(() => root.render(<Editor value="base" send={send} />))
  write('one')
  act(() => {
    window.dispatchEvent(new Event('pagehide'))
  })
  write('two')
  act(() => {
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))
  })
  await act(async () => {
    resolve()
  })
  expect(writes).toEqual([
    { type: 'notes', previous: 'base', text: 'one' },
    { type: 'notes', previous: 'one', text: 'two' },
  ])
})
