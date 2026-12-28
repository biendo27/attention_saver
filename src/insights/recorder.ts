import type { AppState } from '../core/contracts'
import { dayKey, minute, tomorrow } from './dates'
import { tick, captureTime, type Tick } from './tracker'
import { observe } from './observer'
import { Ledger, type Snapshot } from './store'
import { initialSettings } from './rules'
import { patterns } from './patterns'
import { prepareAlerts } from './budgets'
import { canNotify } from './access'
import {
  askReason,
  budgetAlarm,
  deliver,
  isReturn,
  maintenanceAlarm,
  reconcilePending,
  schedule,
} from './alerts'
import type { History, Segment, PageContext } from './types'
import { displayName, type SourceNames } from './source-names'
import { savedScopes } from './source-address'

export class Recorder {
  readonly ledger = new Ledger()
  settings = initialSettings
  protected savedSources = new Set<string>()
  protected sourceNames: SourceNames = {}
  checkpoint: Snapshot['checkpoint'] = { generation: 0 }
  storageError = false
  private cache?: { day: string; history: History }
  private session?: string
  private alarm?: number
  private started = false

  async ready(now = Date.now(), skipPrune = false) {
    if (!this.started) {
      const snapshot = await this.ledger.load()
      this.settings = snapshot.settings
      this.savedSources = savedScopes(this.settings)
      this.sourceNames = snapshot.sourceNames ?? {}
      this.checkpoint = snapshot.checkpoint
      const session = await chrome.storage.session.get(['insightsPaused', 'insightsSession'])
      if (typeof session.insightsSession === 'string') this.session = session.insightsSession
      this.storageError = !!this.checkpoint.paused || !!session.insightsPaused
      this.started = true
    }
    if (!skipPrune && this.checkpoint.pruned !== dayKey(now)) {
      this.checkpoint = await this.ledger.prune(now)
      this.invalidate()
    }
  }
  // Display metadata belongs to saved rules, never to a visit or a decision.
  protected async rememberSource(page: PageContext, input?: string) {
    const { scope } = page
    if (!input || !page.verified || !scope || !this.savedSources.has(scope)) return
    const name = displayName(input)
    if (!name || this.sourceNames[scope] === name) return
    // A post or player can supply a transient name, but a source heading wins.
    if (this.sourceNames[scope] && !['group', 'profile', 'channel'].includes(page.area)) return
    const next = { ...this.sourceNames, [scope]: name }
    try {
      await this.ledger.saveSourceNames(next)
      this.sourceNames = next
      // An already-open report may stay visible in a different window.
      // Signal a metadata refresh without broadcasting names or resetting edits.
      const channel = new BroadcastChannel('insights-changed')
      channel.postMessage('source-names')
      channel.close()
    } catch {
      // A missing label must never interrupt recording or a filter update.
    }
  }
  invalidate() {
    this.cache = undefined
  }
  async today(now: number) {
    const day = dayKey(now)
    if (this.cache?.day !== day) {
      this.cache = { day, history: await this.ledger.read({ from: day, to: day }) }
    }
    return this.cache.history
  }
  async maintenance(now: number, skipPrune = false) {
    await this.ready(now, skipPrune)
    if (this.settings.revision > 0) await schedule(maintenanceAlarm, tomorrow(now))
  }
  async resume(now: number) {
    if (!this.settings.enabled || this.storageError) return
    const day = await this.today(now)
    await reconcilePending(this.ledger, day.deliveries, this.checkpoint.cursor)
    this.invalidate()
  }
  async cancel() {
    await schedule(budgetAlarm)
    this.alarm = undefined
  }
  async fail() {
    if (this.storageError) return
    this.storageError = true
    this.invalidate()
    // A smaller checkpoint can often still commit. If the database is
    // unavailable, persist just a boolean for this browser session.
    try {
      this.checkpoint = await this.ledger.pause(this.checkpoint.generation, Date.now())
    } catch {
      await chrome.storage.session.set({ insightsPaused: true }).catch(() => {})
    }
    await this.cancel().catch(() => {})
    await chrome.action.setBadgeText({ text: '!' }).catch(() => {})
  }
  async recovered() {
    if (this.storageError) await chrome.storage.session.remove('insightsPaused')
    this.storageError = false
  }
  private async append(tick: Tick, now: number) {
    const stored = await this.today(now)
    // Do not publish a longer cached segment until the checkpoint commits.
    const day = { ...stored, segments: stored.segments.slice() }
    const today = dayKey(now)
    const cursor = tick.cursor
    let advance = 0
    const increments: Segment[] = []
    for (const s of tick.writes) {
      if (s.day !== today) continue
      const i = day.segments.findIndex((row) => row.id === s.id)
      const previous = i < 0 ? s.start : day.segments[i].end
      if (i < 0) day.segments.push(s)
      else day.segments[i] = s
      if (s.end > previous) increments.push({ ...s, start: previous })
      if (s.visit === cursor?.tail.visit && s.decision.group === 'wasted') advance += s.end - previous
    }
    const { pending, due, waiting } = prepareAlerts(
      this.settings,
      day.segments,
      day.deliveries,
      cursor,
      increments,
      this.settings.notifications && (await canNotify()),
      this.checkpoint.waiting,
      this.checkpoint.generation,
    )
    this.checkpoint = await this.ledger.record(this.checkpoint.generation, tick, pending, due, now, waiting)
    this.cache = { day: today, history: day }
    return { day, pending, due, advance }
  }
  private delay() {
    return this.checkpoint.due ? Math.max(1, this.checkpoint.due - Date.now()) : undefined
  }
  async capture(state: AppState, at: number, restarting = false, stop = false) {
    if (!this.settings.enabled || this.storageError) return
    try {
      return await this.measure(state, at, restarting, stop)
    } catch (error) {
      await this.fail()
      throw error
    }
  }
  private async measure(state: AppState, at: number, restarting: boolean, stop: boolean) {
    const time = captureTime(this.checkpoint.cursor, at, Date.now())
    if (!time) return this.delay()
    const { now: eventTime, rollback } = time
    await this.ready(eventTime)
    // Inactivity returns undefined. An unexpected browser error leaves the
    // date incomplete even when no visit has started yet.
    const old = this.checkpoint.cursor
    const observation = stop
      ? undefined
      : await observe(
          this.settings,
          state,
          eventTime,
          this.savedSources,
          this.sourceNames,
          old?.sample,
        ).catch(() => null)
    const failed = observation === null
    if (!old && !observation && (!failed || this.checkpoint.gaps?.includes(dayKey(eventTime)))) return
    // A worker stop keeps session storage. A browser restart or extension
    // reload clears it, so even an early blur cannot extend a previous session.
    const disconnected = rollback || (!!old && (!this.session || old.session !== this.session))
    const step = tick(
      disconnected ? undefined : old,
      observation?.sample,
      eventTime,
      restarting,
      observation?.observedAt,
    )
    if (disconnected || failed) step.gap = true
    const now = step.cursor?.at ?? eventTime
    if (old && old.at === now && step.cursor?.tail === old.tail && !restarting) return this.delay()
    if (step.cursor) {
      if (!this.session) {
        const key = crypto.randomUUID()
        await chrome.storage.session.set({ insightsSession: key })
        this.session = key
      }
      step.cursor.session = this.session
      if (dayKey(now) !== dayKey(eventTime)) await this.ready(now)
    }
    const { day, pending, due, advance } = await this.append(step, now)
    if (observation?.sourceName) await this.rememberSource(observation.sample.page, observation.sourceName)
    if (this.alarm !== due || restarting) {
      await schedule(budgetAlarm, due)
      this.alarm = due
    }
    const cursor = step.cursor
    if (!cursor) return
    const { deliveries, segments } = day
    for (const d of deliveries) {
      if (isReturn(d, now, cursor)) {
        d.returned = now
        await this.ledger.delivery(d.id, { returned: now })
      }
    }
    const reopened =
      pending.some((entry) => entry.channel === 'page') &&
      patterns(segments).reopens.some((row) => row.visit === cursor.tail.visit)
    for (const d of pending) {
      const existing = deliveries.findIndex((previous) => previous.id === d.id)
      if (existing < 0) deliveries.push(d)
      else deliveries[existing] = d
      await deliver(
        this.ledger,
        d,
        this.settings,
        state.language,
        cursor,
        deliveries,
        !!state.goal && !state.goal.done,
        reopened,
      )
    }
    if (
      this.settings.askAfter &&
      advance > 0 &&
      !pending.length &&
      !cursor.tail.reflection?.motive &&
      !cursor.tail.reflection?.skipped &&
      cursor.tail.visit !== this.checkpoint.prompted
    ) {
      const ms = segments.reduce(
        (total, s) =>
          s.visit === cursor.tail.visit && s.decision.group === 'wasted' ? total + s.end - s.start : total,
        0,
      )
      if (ms >= this.settings.askAfter * minute && (await askReason(cursor, state.language, ms)) !== false) {
        this.checkpoint = await this.ledger.mark(this.checkpoint.generation, { prompted: cursor.tail.visit })
      }
    }
    return Number.isFinite(due) ? Math.max(1, due - Date.now()) : undefined
  }
}
