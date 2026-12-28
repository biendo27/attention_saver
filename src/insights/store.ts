import type { Aggregate, Delivery, History, Range, Segment, Settings } from './types'
import type { SourceNames } from './source-names'
import { initialSettings } from './rules'
import { dayKey, shift } from './dates'
import type { Cursor, Tick } from './tracker'

const tables = ['segments', 'totals', 'deliveries', 'meta']
type Checkpoint = {
  generation: number
  cursor?: Cursor
  due?: number
  waiting?: string[]
  paused?: boolean
  pruned?: string
  gaps?: string[]
  partial?: string[]
  daily?: string
  weekly?: string
  prompted?: string
}
export type Snapshot = { settings: Settings; checkpoint: Checkpoint; sourceNames?: SourceNames }
function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
function open() {
  const request = indexedDB.open('attention-insights', 1)
  request.onupgradeneeded = () => {
    const db = request.result
    const segments = db.createObjectStore('segments', { keyPath: 'id' })
    segments.createIndex('day', 'day')
    segments.createIndex('visit', 'visit')
    db.createObjectStore('totals', { keyPath: ['day', 'site', 'group'] }).createIndex('day', 'day')
    db.createObjectStore('deliveries', { keyPath: 'id' }).createIndex('day', 'day')
    db.createObjectStore('meta')
  }
  return result(request)
}
function checkpoint(tx: IDBTransaction): Promise<Checkpoint> {
  return result(tx.objectStore('meta').get('checkpoint')).then((c) => c ?? { generation: 0 })
}
async function current(tx: IDBTransaction, generation: number) {
  const state = await checkpoint(tx)
  if (generation !== state.generation) throw new Error('Conflict')
  return state
}
function markGap(c: Checkpoint, now: number) {
  const cutoff = shift(dayKey(now), -89)
  const dates = [dayKey(now)]
  if (c.cursor) dates.push(c.cursor.tail.day)
  c.gaps = [...new Set([...(c.gaps ?? []), ...dates])]
    .filter((day) => day >= cutoff)
    .sort()
    .slice(-90)
}
// Starting or stopping partway through a day is intentional. Exclude
// these dates from progress claims without displaying a recording error.
function markPartial(c: Checkpoint, dates: string[]) {
  c.partial = [...new Set([...(c.partial ?? []), ...dates])].sort().slice(-90)
}
function save(tx: IDBTransaction, c: Checkpoint) {
  tx.objectStore('meta').put(c, 'checkpoint')
}
function byDay<T>(tx: IDBTransaction, table: string, range?: IDBKeyRange): Promise<T[]> {
  return result(tx.objectStore(table).index('day').getAll(range))
}
function sorted(segments: Segment[]) {
  return segments.sort((a, b) => a.start - b.start || a.end - b.end)
}
export function aggregate(rows: Segment[]) {
  const totals = new Map<string, Aggregate>()
  for (const { day, page, decision, start, end } of rows) {
    const site = page.site,
      group = decision.group
    const key = [day, site, group].join('|')
    const entry = totals.get(key) ?? { day, site, group, ms: 0 }
    entry.ms += end - start
    totals.set(key, entry)
  }
  return [...totals.values()]
}

// This database belongs to the extension worker. No AppState backup, sync or
// update to a normal new tab ever serializes the browsing ledger.
export class Ledger {
  private db?: Promise<IDBDatabase>
  private async run<T>(write: boolean, work: (tx: IDBTransaction) => Promise<T>) {
    this.db ??= open()
      .then((db) => {
        db.onversionchange = () => {
          db.close()
          this.db = undefined
        }
        db.onclose = () => {
          this.db = undefined
        }
        return db
      })
      .catch((error) => {
        this.db = undefined
        throw error
      })
    const tx = (await this.db).transaction(tables, write ? 'readwrite' : 'readonly')
    const committed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('Aborted'))
    })
    try {
      const answer = await work(tx)
      await committed
      return answer
    } catch (error) {
      try {
        tx.abort()
      } catch {
        /* Already aborted. */
      }
      await committed.catch(() => {})
      throw error
    }
  }
  async load(): Promise<Snapshot> {
    return this.run(false, async (tx) => ({
      settings: (await result(tx.objectStore('meta').get('settings'))) ?? initialSettings,
      sourceNames: (await result(tx.objectStore('meta').get('sourceNames'))) ?? {},
      checkpoint: await checkpoint(tx),
    }))
  }
  async saveSourceNames(names: SourceNames) {
    return this.run(true, async (tx) => {
      tx.objectStore('meta').put(names, 'sourceNames')
    })
  }
  async prune(now: number) {
    const today = dayKey(now)
    const cutoff = shift(today, -89)
    return this.run(true, async (tx) => {
      const c = await checkpoint(tx)
      if (c.pruned === today) return c
      const expired = IDBKeyRange.upperBound(cutoff, true)
      const old = await byDay<Segment>(tx, 'segments', expired)
      const summaries = tx.objectStore('totals')
      for (const total of aggregate(old)) {
        const existing: Aggregate | undefined = await result(
          summaries.get([total.day, total.site, total.group]),
        )
        summaries.put({ ...total, ms: total.ms + (existing?.ms ?? 0) })
      }
      for (const row of old) tx.objectStore('segments').delete(row.id)
      for (const id of await result(tx.objectStore('deliveries').index('day').getAllKeys(expired)))
        tx.objectStore('deliveries').delete(id)
      if (c.cursor && c.cursor.tail.day < cutoff) {
        delete c.cursor
        delete c.due
      }
      if (c.gaps) c.gaps = c.gaps.filter((day) => day >= cutoff)
      if (c.partial) c.partial = c.partial.filter((day) => day >= cutoff)
      if (c.daily && c.daily < cutoff) delete c.daily
      if (c.weekly && c.weekly < cutoff) delete c.weekly
      delete c.prompted
      delete c.waiting
      c.pruned = today
      c.generation++
      save(tx, c)
      return c
    })
  }
  async visitDay(id: string) {
    return this.run(false, async (tx) => {
      const row: Segment | undefined = await result(tx.objectStore('segments').index('visit').get(id))
      return row?.day
    })
  }
  async read({ from, to }: Range): Promise<History> {
    const range = IDBKeyRange.bound(from, to)
    return this.run(false, async (tx) => ({
      segments: sorted(await byDay<Segment>(tx, 'segments', range)),
      totals: await byDay<Aggregate>(tx, 'totals', range),
      deliveries: await byDay<Delivery>(tx, 'deliveries', range),
    }))
  }
  async record(
    generation: number,
    tick: Tick,
    deliveries: Delivery[],
    due: number,
    now: number,
    waiting: string[],
  ) {
    return this.run(true, async (tx) => {
      const c = await current(tx, generation)
      for (const segment of tick.writes) tx.objectStore('segments').put(segment)
      const outbox = tx.objectStore('deliveries')
      for (const entry of deliveries) {
        if (entry.retried) outbox.put(entry)
        else outbox.add(entry)
      }
      if (tick.gap) markGap(c, now)
      c.cursor = tick.cursor
      c.waiting = waiting
      c.due = Number.isFinite(due) ? due : undefined
      save(tx, c)
      return c
    })
  }
  async pause(generation: number, now: number) {
    return this.run(true, async (tx) => {
      const c = await current(tx, generation)
      markGap(c, now)
      delete c.cursor
      delete c.due
      delete c.waiting
      c.paused = true
      save(tx, c)
      return c
    })
  }
  async mark(generation: number, patch: Partial<Pick<Checkpoint, 'daily' | 'weekly' | 'prompted'>>) {
    return this.run(true, async (tx) => {
      const c = { ...(await current(tx, generation)), ...patch }
      save(tx, c)
      return c
    })
  }
  async delivery(
    id: string,
    patch?: Partial<
      Pick<
        Delivery,
        | 'accepted'
        | 'displayed'
        | 'clicked'
        | 'action'
        | 'returned'
        | 'failed'
        | 'target'
        | 'navigationFailed'
      >
    >,
  ): Promise<Delivery | undefined> {
    return this.run(!!patch, async (tx) => {
      const store = tx.objectStore('deliveries')
      const entry: Delivery | undefined = await result(store.get(id))
      if (!entry) return
      if (patch) {
        Object.assign(entry, patch)
        store.put(entry)
      }
      return entry
    })
  }
  async change(
    generation: number,
    update: (rows: Segment[]) => Segment[],
    options: {
      settings?: Settings
      sourceNames?: SourceNames
      visit?: string
      stop?: boolean
      partialDay?: string
      interrupted?: number
      history?: boolean
      keepWaiting?: boolean
    },
  ) {
    return this.run(true, async (tx) => {
      const c = await current(tx, generation)
      const store = tx.objectStore('segments')
      const rows: Segment[] = options.visit
        ? await result(store.index('visit').getAll(options.visit))
        : options.history
          ? await result(store.getAll())
          : []
      if (options.visit && !rows.length) throw Error('Conflict')
      // A split at a focus/day boundary can leave a zero-duration tail
      // solely in the checkpoint. Edit it too without writing an empty row.
      const tail = c.cursor?.tail
      if (tail && tail.start === tail.end && (options.visit === tail.visit || options.history))
        rows.push(tail)
      const changed = update(rows)
      for (const row of changed) {
        if (row.end > row.start) store.put(row)
        if (c.cursor?.tail.id === row.id) c.cursor.tail = row
      }
      if (options.settings) {
        tx.objectStore('meta').put(options.settings, 'settings')
        if (options.sourceNames) tx.objectStore('meta').put(options.sourceNames, 'sourceNames')
        delete c.paused
      }
      if (options.partialDay) markPartial(c, [options.partialDay])
      if (options.interrupted) markGap(c, options.interrupted)
      if (options.stop) delete c.cursor
      delete c.due
      if (!options.keepWaiting) delete c.waiting
      c.generation++
      save(tx, c)
      return c
    })
  }
  async erase(generation: number, day?: string, site?: string, activeDay?: string) {
    return this.run(true, async (tx) => {
      const c = await current(tx, generation)
      delete c.cursor
      delete c.due
      delete c.waiting
      delete c.prompted
      delete c.paused
      if (!day || c.daily === day) delete c.daily
      if (!day || c.weekly === day) delete c.weekly
      const range = day ? IDBKeyRange.only(day) : undefined
      const removed = new Set<string>()
      const remaining = new Set<string>()
      if (day || site) {
        for (const row of await byDay<Segment>(tx, 'segments', range)) {
          if (!site || site === row.page.site) {
            tx.objectStore('segments').delete(row.id)
            removed.add(row.day)
          } else remaining.add(row.day)
        }
        for (const total of await byDay<Aggregate>(tx, 'totals', range)) {
          if (!site || site === total.site)
            tx.objectStore('totals').delete([total.day, total.site, total.group])
        }
      } else {
        tx.objectStore('segments').clear()
        tx.objectStore('totals').clear()
      }
      // A site deletion can leave a shorter day behind. Keep only the
      // affected dates that still have rows or are being measured again.
      if (day || site) {
        const keep = (date: string) => (site ? !removed.has(date) || remaining.has(date) : date !== day)
        c.gaps = c.gaps?.filter(keep)
        c.partial = c.partial?.filter(keep)
        if (site)
          markPartial(
            c,
            [...removed].filter((date) => remaining.has(date) || date === activeDay),
          )
      } else {
        delete c.gaps
        delete c.partial
      }
      if (activeDay && !site && (!day || day === activeDay)) markPartial(c, [activeDay])
      // Global alerts can include an erased site's minutes as well.
      if (!day && !site) tx.objectStore('deliveries').clear()
      else
        for (const entry of await byDay<Delivery>(tx, 'deliveries', range))
          if (
            !site ||
            removed.has(entry.day) ||
            entry.hits.some((h) => h.budget.kind === 'site' && h.budget.value === site)
          )
            tx.objectStore('deliveries').delete(entry.id)
      c.generation++
      save(tx, c)
      return c
    })
  }
}
