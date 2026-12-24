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
function Editor({
  value,
  send,
  read = async () => ({ notes: value }),
}: {
  value: string
  send: Dispatch
  read?: () => Promise<{ notes: string }>
}) {
  return useNotes(value, send, translate('en'), read).content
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
  saved = 'changed again'
  sync()
  expect(el.querySelectorAll('textarea')[1].value).toBe('elsewhere')
  await act(async () => {
    el.querySelector<HTMLButtonElement>('.ad-solid')!.click()
  })
  expect(saved).toBe('changed again')
  expect(el.querySelectorAll('textarea')[1].value).toBe('changed again')
  await act(async () => {
    el.querySelector<HTMLButtonElement>('.ad-solid')!.click()
  })
  sync()
  expect(saved).toBe('draft')
  expect(writes).toEqual([
    { type: 'notes', previous: 'first', text: 'draft' },
    { type: 'notes', previous: 'elsewhere', text: 'draft' },
    { type: 'notes', previous: 'changed again', text: 'draft' },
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

it.each([
  ['draft', 'Unavailable', 1, false],
  ['different', 'Unavailable', 1, true],
  ['base', 'Unavailable', 3, true],
  ['base', 'Invalid input', 1, true],
  ['base', 'Conflict', 1, true],
] as const)('reconciles %s after %s with bounded retries', async (saved, error, attempts, failed) => {
  root = createRoot(el)
  const calls: string[] = []
  const send: Dispatch = async () => {
    calls.push('send')
    throw Error(error)
  }
  const read = async () => {
    calls.push('read')
    return { notes: saved }
  }
  act(() => root.render(<Editor value="base" send={send} read={read} />))
  write('draft')
  await act(async () => {
    window.dispatchEvent(new Event('pagehide'))
  })
  expect(calls).toEqual(Array(attempts).fill(['send', 'read']).flat())
  expect(!!el.querySelector('[role=alert]')).toBe(failed)
  if (failed) expect(el.querySelector('textarea')?.value).toBe('draft')
})

it('lets the user check the saved version after a failed recovery read without losing the draft', async () => {
  root = createRoot(el)
  let offline = true
  const read = async () => {
    if (offline) throw Error('Unavailable')
    return { notes: 'newer' }
  }
  const send: Dispatch = async () => {
    throw Error('Unavailable')
  }
  act(() => root.render(<Editor value="base" send={send} read={read} />))
  write('draft')
  await act(async () => window.dispatchEvent(new Event('pagehide')))
  expect(el.textContent).toContain('Check saved notes')
  offline = false
  await act(async () =>
    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent === 'Check saved notes')!
      .click(),
  )
  expect(Array.from(el.querySelectorAll('textarea'), (e) => e.value)).toEqual(['draft', 'newer'])
  expect(el.textContent).toContain('Save my draft')
})
