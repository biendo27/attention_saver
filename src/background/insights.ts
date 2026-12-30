import { tabReply } from '../insights/tab-message'
import type { AppState } from '../core/contracts'
import { check, string } from '../core/state-validation'
import { sites } from '../feeds/catalog'
import { authorize } from './messages'
import { access, canNotify, releaseTracking, syncObserver, remainingAccess } from '../insights/access'
import {
  backToWork,
  budgetAlarm,
  maintenanceAlarm,
  nextReview,
  openInsights,
  reviewAlarm,
  schedule,
} from '../insights/alerts'
import { editVisit, settingsChange } from '../insights/commands'
import { allowed, domain, eligible, identify, samePage } from '../insights/context'
import { spent } from '../insights/budgets'
import { dayKey, shift, validDay, minute } from '../insights/dates'
import { savedScopes } from '../insights/source-address'
import { foreground } from '../insights/observer'
import { Recorder } from '../insights/recorder'
import type { Change, Command, InsightMessage, PopupContext } from '../insights/protocol'
import { policy, ruleKey } from '../insights/rules'
import { canEditRule, popupLocation, popupRule } from '../insights/popup-rule'
import type { PageContext } from '../insights/types'

type Serial = <T>(work: () => Promise<T>) => Promise<T>
export class InsightsWorker extends Recorder {
  private state!: AppState
  private serial!: Serial
  private bound = false
  private first = true
  private closings: { at: number; tab?: number }[] = []

  private recordSafely(task: () => Promise<unknown>) {
    void this.serial(() => task().catch(() => this.fail()))
  }
  listen(serial: Serial) {
    this.serial = serial
    const sample = (stop = false, tab?: number) => {
      const at = Date.now()
      if (!this.first && !this.settings.enabled) return
      if (this.first && stop) this.closings.push({ at, tab })
      this.recordSafely(async () => {
        if (!this.settings.enabled || (tab !== undefined && this.checkpoint.cursor?.sample.tab !== tab))
          return
        await this.capture(this.state, at, false, stop)
      })
    }
    let toolbarTimer: ReturnType<typeof setTimeout> | undefined
    chrome.runtime.onConnect.addListener((port) => {
      const sender = port.sender
      if (
        port.name !== 'attention-toolbar' ||
        !sender ||
        sender.tab ||
        sender.id !== chrome.runtime.id ||
        sender.url !== chrome.runtime.getURL('popup.html')
      )
        return
      clearTimeout(toolbarTimer)
      port.onDisconnect.addListener(() => {
        // Chrome may still report WINDOW_ID_NONE while focus settles. Start
        // at a fresh foreground observation, never backfill time in the popup.
        if (!this.settings.enabled && !this.first) return
        clearTimeout(toolbarTimer)
        toolbarTimer = setTimeout(() => {
          sample()
          toolbarTimer = setTimeout(() => {
            if (!this.checkpoint.cursor) sample()
          }, 450)
        }, 100)
      })
    })
    chrome.tabs.onActivated.addListener(() => sample())
    chrome.tabs.onUpdated.addListener((id, info, tab) => {
      if (info.url || info.discarded || info.status === 'loading') {
        sample(false, tab.active ? undefined : id)
      } else if (info.status === 'complete' && tab.active && tab.url && !tab.incognito) {
        // A missing observer sends no heartbeat after navigation. Let queued
        // samples finish before deciding if this tab still needs a check.
        if (!this.first && !this.settings.enabled) return
        this.recordSafely(async () => {
          if (!this.checkpoint.cursor) await this.capture(this.state, Date.now())
        })
      }
    })
    chrome.tabs.onRemoved.addListener((id) => sample(true, id))
    chrome.windows.onFocusChanged.addListener((id) => sample(id === chrome.windows.WINDOW_ID_NONE))
    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === budgetAlarm) sample()
      else if ([maintenanceAlarm, reviewAlarm].includes(alarm.name))
        this.recordSafely(async () => {
          const now = Date.now()
          await this.maintenance(now)
          await this.badge(now)
          await schedule(reviewAlarm, nextReview(this.settings, now))
        })
    })
    this.bound = true
    this.optionalEvents()
  }
  private onIdle = (status: string) => {
    const now = Date.now()
    if (this.first && status === 'locked') this.closings.push({ at: now })
    if (this.first || this.settings.enabled)
      this.recordSafely(() => this.capture(this.state, now, false, status === 'locked'))
  }
  private onNotification = (id: string) => {
    if (id.startsWith('insights-'))
      void this.serial(async () => {
        await this.ready()
        const delivery = await this.ledger.delivery(id)
        if (
          !delivery ||
          delivery.channel !== 'system' ||
          (delivery.clicked && !delivery.navigationFailed) ||
          !this.settings.enabled
        )
          return
        await this.click(id, 'work')
        await chrome.notifications.clear(id)
      }).catch(() => {})
  }
  private optionalEvents() {
    if (!this.bound) return
    // Chrome can replace an optional API object when access is re-granted
    // before the queued permission change runs.
    const idle = chrome.idle?.onStateChanged
    if (idle && !idle.hasListener(this.onIdle)) idle.addListener(this.onIdle)
    const clicks = chrome.notifications?.onClicked
    if (clicks && !clicks.hasListener(this.onNotification)) clicks.addListener(this.onNotification)
  }
  async changed(state: AppState, wake: string | null, at: number) {
    const prior = this.state
    this.state = state
    if (!this.first && !wake && prior?.revision === state.revision) return
    const starting = this.first
    await this.ready(at)
    if (starting || wake === 'install' || wake === 'permissions' || wake === 'boot') {
      await this.maintenance(at)
      if (await this.disableIfRevoked()) {
        await this.clearNotices()
        await releaseTracking(this.settings, this.state)
      }
      this.optionalEvents()
      if (this.settings.enabled && chrome.idle) chrome.idle.setDetectionInterval(this.settings.idleSeconds)
      await syncObserver(this.settings, wake === 'install' && this.settings.enabled)
      if (starting) await this.resume(at)
      if (this.settings.revision) {
        await schedule(reviewAlarm, nextReview(this.settings, at))
        await this.badge(at)
      }
    }
    this.first = false
    if (starting && this.closings.length) {
      // Closing a window can report several unrelated tabs before the
      // active one. Only the first matching stop bounds this checkpoint.
      const tracked = this.checkpoint.cursor?.sample.tab
      const end = this.closings.find((event) => event.tab === undefined || event.tab === tracked)
      this.closings = []
      if (end) {
        await this.capture(state, end.at, false, true)
        return
      }
    }
    if (this.settings.enabled && (wake || prior?.timer !== state.timer || prior?.goal !== state.goal))
      await this.capture(state, at, starting)
  }
  private async disableIfRevoked() {
    if (!this.settings.enabled || (await access(this.settings))) return false
    const next = {
      ...this.settings,
      enabled: false,
      revision: this.settings.revision + 1,
      scopeVersion: this.settings.scopeVersion + 1,
    }
    this.checkpoint = await this.ledger.change(this.checkpoint.generation, () => [], {
      settings: next,
      stop: true,
      partialDay: dayKey(Date.now()),
    })
    this.settings = next
    await this.cancel()
    return true
  }
  private due(now: number) {
    const day = dayKey(now),
      date = new Date(now)
    if (!this.settings.enabled || date.getHours() < this.settings.reviewHour) return null
    if (this.settings.weeklyDay === date.getDay() && this.checkpoint.weekly !== day) return 'weekly'
    if (this.settings.dailyReview && this.checkpoint.daily !== day) return 'daily'
    return null
  }
  private async badge(now: number) {
    await chrome.action.setBadgeText({ text: this.storageError ? '!' : this.due(now) ? '•' : '' })
  }
  private async status() {
    return {
      settings: this.settings,
      sourceNames: this.sourceNames,
      generation: this.checkpoint.generation,
      access: await access(this.settings),
      remaining: await remainingAccess(this.settings),
      system: await canNotify(),
      gaps: this.checkpoint.gaps ?? [],
      partial: this.checkpoint.partial ?? [],
      storageError: this.storageError,
      due: this.checkpoint.due,
    }
  }
  private async clearNotices() {
    if (chrome.notifications) {
      const shown = await chrome.notifications.getAll().catch(() => ({}))
      for (const id of Object.keys(shown))
        if (id.startsWith('insights-')) await chrome.notifications?.clear(id).catch(() => false)
    }
    for (const tab of await chrome.tabs.query({})) {
      if (tab.id !== undefined && !tab.incognito)
        void chrome.tabs.sendMessage(tab.id, { kind: 'insights-clear' }, { frameId: 0 }).catch(() => {})
    }
  }
  private async configure(change: Change, preview = false, token?: string) {
    const before = this.settings
    const { settings, different, update, resetWaiting } = settingsChange(change, before)
    if (change.applyRule || change.replace)
      check(change.generation === this.checkpoint.generation, 'Conflict')
    if (preview) {
      const to = dayKey(Date.now())
      return update((await this.ledger.read({ from: shift(to, -89), to })).segments).length
    }
    if (settings.enabled && !(await access(settings))) throw Error('Permission denied')
    const now = Date.now()
    if (before.enabled && !this.storageError) await this.capture(this.state, now, false, different)
    const savedSources = savedScopes(settings)
    const sourceNames = Object.fromEntries(
      Object.entries(this.sourceNames).filter(([scope]) => savedSources.has(scope)),
    )
    this.checkpoint = await this.ledger.change(this.checkpoint.generation, update, {
      settings,
      sourceNames,
      stop: different || this.storageError,
      partialDay:
        (before.enabled || settings.enabled) && settings.scopeVersion !== before.scopeVersion
          ? dayKey(now)
          : undefined,
      interrupted: this.storageError ? now : undefined,
      history: !!(change.applyRule || change.replace),
      keepWaiting: !resetWaiting && !this.storageError,
    })
    this.settings = settings
    this.savedSources = savedSources
    this.sourceNames = sourceNames
    await this.recovered()
    this.invalidate()
    await this.cancel()
    await this.clearNotices()
    let denied = false
    if (different || before.notifications !== settings.notifications) {
      try {
        await releaseTracking(settings, this.state, token)
      } catch {
        denied = true
      }
    }
    const disabled = await this.disableIfRevoked()
    if (different || disabled) await syncObserver(this.settings, true)
    this.optionalEvents()
    if (this.settings.enabled && chrome.idle) chrome.idle.setDetectionInterval(this.settings.idleSeconds)
    await this.maintenance(now, !this.settings.enabled)
    await schedule(reviewAlarm, nextReview(this.settings, now))
    await this.badge(now)
    await this.refreshFilters()
    if (this.settings.enabled) await this.capture(this.state, Date.now())
    if (denied || disabled) throw Error('Permission denied')
    return this.status()
  }
  private async refreshFilters() {
    const matches = sites
      .filter((s) => this.state.sites[s.id].enabled)
      .flatMap((s) => s.hosts.map((h) => 'https://' + h + '/*'))
    if (matches.length)
      for (const tab of await chrome.tabs.query({ url: matches })) {
        if (tab.id !== undefined)
          void chrome.tabs.sendMessage(tab.id, { kind: 'attention-refresh' }, { frameId: 0 }).catch(() => {})
      }
  }
  private async popup(includeBudget: boolean): Promise<PopupContext | null> {
    const current = await foreground(this.settings, false)
    if (!current) return null
    const { page, url } = current
    const site = sites.find((s) => s.hosts.includes(url.hostname))
    const filter = !!site && this.state.sites[site.id].enabled
    if (!filter && !allowed(url.hostname, this.settings)) return null
    const { decision, feed, guard } = policy(this.settings)(page)
    const location = popupLocation(current.tab, page, url)
    const match = popupRule(location, this.settings.rules)
    const scope = page.scope ?? (location.group ? 'group:' + location.group : undefined)
    await this.rememberSource(page, current.sourceName)
    const nickname =
      match.rule?.nickname ??
      (scope ? this.settings.rules.find((r) => r.kind === 'scope' && r.value === scope)?.nickname : undefined)
    const budget =
      includeBudget && this.settings.enabled && !this.storageError
        ? this.settings.budgets.find((b) => b.kind === 'all')
        : undefined
    const day = budget ? await this.today(Date.now()).catch(() => undefined) : undefined
    return {
      ...location,
      ...match,
      sourceName: nickname ?? (scope ? this.sourceNames[scope] : undefined) ?? current.sourceName,
      disconnected: !current.observation,
      daily:
        budget && day
          ? {
              used: spent(budget, day.segments),
              limit: budget.minutes * minute,
              warning: this.settings.warning,
            }
          : undefined,
      category: decision.category,
      feed,
      guard,
      revision: this.settings.revision,
      categories: this.settings.categories,
      names: this.settings.names,
      filter,
    }
  }
  private async command(body: Command, popup: boolean) {
    const now = Date.now()
    // Keep recovery controls reachable when even pruning could not commit.
    const recovery =
      body.op === 'status' ||
      body.op === 'due' ||
      body.op === 'erase' ||
      body.op === 'cleanup' ||
      (body.op === 'save' && !body.change.settings.enabled && !body.change.applyRule && !body.change.replace)
    await this.ready(now, recovery)
    if (body.op === 'popup' || body.op === 'quick') {
      check(popup)
      const data = await this.popup(body.op === 'popup' && !body.recheck)
      if (body.op === 'popup') return data
      check(
        data &&
          body.revision === this.settings.revision &&
          canEditRule(data, body, body.rule, this.settings.rules),
        'Conflict',
      )
      const rules = this.settings.rules.filter((r) => ruleKey(r) !== ruleKey(body.rule))
      if (
        body.rule.nickname ||
        body.rule.category !== null ||
        body.rule.feed !== 'inherit' ||
        body.rule.guard !== 'inherit'
      )
        rules.push(body.rule)
      await this.configure({ settings: { ...this.settings, rules } })
      return
    }
    check(!popup)
    switch (body.op) {
      case 'cleanup':
        await releaseTracking(this.settings, this.state, body.token)
        return this.status()
      case 'status':
        // Keep the dashboard's generation in sync with the first query
        // after midnight. A failed prune must still allow stop and erase.
        if (!this.storageError && this.checkpoint.pruned !== dayKey(now))
          await this.ready(now).catch(() => this.fail())
        return this.status()
      case 'due':
        return this.due(now)
      case 'review-open': {
        const day = dayKey(now)
        this.checkpoint = await this.ledger.mark(this.checkpoint.generation, { daily: day, weekly: day })
        await this.badge(now)
        return
      }
      case 'work':
        return backToWork(this.state)
      case 'locate': {
        string(body.id, 80)
        const day =
          body.type === 'alert'
            ? (await this.ledger.delivery(body.id))?.day
            : await this.ledger.visitDay(body.id)
        return day ?? null
      }
      case 'query': {
        const { from, to } = body.range
        check(validDay(from) && validDay(to) && from <= to)
        return { ...(await this.ledger.read({ from, to })), generation: this.checkpoint.generation }
      }
      case 'preview':
      case 'save':
        return this.configure(body.change, body.op === 'preview', body.op === 'save' ? body.token : undefined)
      case 'visit': {
        string(body.visit, 80)
        check(
          body.expected === this.settings.revision && body.generation === this.checkpoint.generation,
          'Conflict',
        )
        this.checkpoint = await this.ledger.change(
          this.checkpoint.generation,
          (rows) => editVisit(this.settings, rows, body.category, body.reflection),
          { visit: body.visit, keepWaiting: !body.category },
        )
        this.invalidate()
        await this.cancel()
        await this.clearNotices()
        if (this.settings.enabled) await this.capture(this.state, now)
        return
      }
      case 'erase': {
        check(
          body.expected === this.settings.revision && body.generation === this.checkpoint.generation,
          'Conflict',
        )
        if (body.day !== undefined) check(validDay(body.day))
        if (body.site !== undefined) check(!!body.site && domain(body.site) === body.site)
        this.checkpoint = await this.ledger.erase(
          this.checkpoint.generation,
          body.day,
          body.site,
          this.settings.enabled ? dayKey(now) : undefined,
        )
        this.invalidate()
        await this.recovered()
        await this.cancel()
        await this.clearNotices()
        await this.badge(now)
        return
      }
      default:
        throw Error()
    }
  }
  async handle(message: InsightMessage, sender: chrome.runtime.MessageSender, at: number) {
    if (message.kind === 'insights') {
      const who = authorize({ kind: 'read' }, sender)
      check(who.dashboard || who.popup)
      return this.command(message.body, !!who.popup)
    }
    check(
      sender.id === chrome.runtime.id &&
        sender.frameId === 0 &&
        sender.tab?.id !== undefined &&
        !sender.tab.incognito &&
        sender.url,
    )
    const url = new URL(sender.url)
    check(
      eligible(url) &&
        (!sender.origin || sender.origin === url.origin) &&
        allowed(url.hostname, this.settings),
    )
    if (message.kind === 'insights-pulse') {
      if (!sender.tab.active && this.checkpoint.cursor?.sample.tab !== sender.tab.id) return
      try {
        return await this.capture(this.state, at)
      } catch (error) {
        await this.fail()
        throw error
      }
    }
    check(
      message.kind === 'insights-action' &&
        ['work', 'evidence', 'review', 'dismiss'].includes(message.action),
    )
    check(sender.tab.active)
    const current = await foreground(this.settings)
    check(current?.observation && current.tab === sender.tab.id)
    // A banner can outlive a visit when Chrome lost focus. Require proof from
    // the current top document that it still hosts this exact notice.
    const cursor = this.checkpoint.cursor
    const visit =
      cursor &&
      cursor.sample.tab === current.tab &&
      cursor.sample.document === current.observation.document &&
      cursor.sample.navigation === current.observation.navigation
        ? cursor.tail.visit
        : undefined
    const activeNotice = () => tabReply<number>(current.tab, { kind: 'insights-seen', id: message.id })
    const prompted = this.checkpoint.prompted
    if (prompted && message.id === 'reason-' + prompted) {
      check(visit === prompted || (await activeNotice()))
      if (message.action === 'review') return openInsights('visit/' + prompted)
      if (message.action === 'work') return backToWork(this.state)
      return
    }
    const entry = await this.ledger.delivery(message.id)
    check(
      entry &&
        entry.channel === 'page' &&
        (!entry.clicked || entry.navigationFailed) &&
        message.action !== 'review',
    )
    const seen = entry.visit !== visit || !entry.displayed ? await activeNotice() : undefined
    check(entry.visit === visit || seen)
    // A trusted interaction is positive evidence even when the original
    // display acknowledgment timed out. Never backdate it to the request.
    const displayed =
      entry.displayed ?? (seen && seen >= entry.requested && seen <= Date.now() ? seen : Date.now())
    return this.click(entry.id, message.action, displayed)
  }
  private async click(id: string, action: 'work' | 'evidence' | 'dismiss', displayed?: number) {
    const target =
      action === 'work' && this.state.goal?.url && !this.state.goal.done ? this.state.goal.id : undefined
    await this.ledger.delivery(id, {
      action,
      clicked: Date.now(),
      target,
      navigationFailed: false,
      ...(displayed && { displayed }),
    })
    this.invalidate()
    try {
      if (action === 'evidence') await openInsights('alert/' + id)
      if (action === 'work') await backToWork(this.state)
    } catch (error) {
      await this.ledger.delivery(id, { navigationFailed: true, target: undefined })
      throw error
    }
  }
  protection(url: URL, page: PageContext) {
    if (!eligible(url) || !samePage(identify(url, page.scope, page.via, page.clip), page)) return
    const classify = policy(this.settings)
    const decision = classify(page)
    // An inline creator exception must never reveal or hide the whole feed.
    const route = page.clip ? classify(identify(url)) : decision
    const feed = route.feed
    const guard = decision.guard
    if (feed === 'inherit' && guard === 'inherit') return
    if (
      page.clip &&
      guard === 'off' &&
      (page.area === 'feed' ? route : classify({ site: page.site, area: page.area, verified: false }))
        .guard === 'off'
    )
      return { feed, guard, page, wholeRoute: true }
    return { feed, guard, page }
  }
}
