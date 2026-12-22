import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Ellipsis } from 'lucide-react'
import type { AppState } from '../core/contracts'
import { greetingPeriod, type Commands } from './helpers'

type Props = Commands & Pick<AppState, 'language' | 'prefs'> & { date: Date; editingGoal: boolean }

function ClockOptions({ t, run, prefs }: Pick<Props, 't' | 'run' | 'prefs'>) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    const node = menu.current
    const button = trigger.current
    if (!open || !node || !button) return
    const place = () => {
      const anchor = button.getBoundingClientRect()
      node.style.left = Math.max(8, Math.min(anchor.left, innerWidth - node.offsetWidth - 8)) + 'px'
      node.style.top =
        (anchor.bottom + node.offsetHeight + 16 > innerHeight
          ? Math.max(8, anchor.top - node.offsetHeight - 6)
          : anchor.bottom + 6) + 'px'
    }
    place()
    node.querySelector('input')?.focus({ preventScroll: true })
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', place, true)
    }
  }, [open, prefs.clock24])
  return (
    <>
      <button
        className="ad-time-more"
        popoverTarget={id}
        ref={trigger}
        aria-label={t('clockOptions')}
        title={t('clockOptions')}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Ellipsis />
      </button>
      <div
        className="ad-clock-menu"
        role="dialog"
        aria-label={t('clockOptions')}
        id={id}
        ref={menu}
        popover="auto"
        onToggle={(e) => setOpen(e.currentTarget.matches(':popover-open'))}
      >
        <label className="ad-switch">
          <input
            type="checkbox"
            role="switch"
            checked={prefs.clock24}
            onChange={(e) => run({ type: 'preferences', patch: { clock24: e.target.checked } })}
          />
          {t('clock24')}
        </label>
      </div>
    </>
  )
}

function Greeting({ date, prefs, editingGoal, run, t }: Props) {
  const [name, setName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const label = t(greetingPeriod(date.getHours()))
  const greeting = label + (prefs.name ? ', ' + prefs.name : '') + '.'
  const edit = () => setName(prefs.name)
  async function save() {
    if (name === null || saving) return
    const next = name.trim()
    if (next === prefs.name) return setName(null)
    setSaving(true)
    if (await run({ type: 'preferences', patch: { name: next } })) setName(null)
    setSaving(false)
  }
  if (name !== null)
    return (
      <span className="ad-greeting">
        {label},{' '}
        <input
          autoFocus
          aria-label={t('name')}
          autoComplete="off"
          maxLength={60}
          readOnly={saving}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229 || saving) return
            if (e.key === 'Escape') setName(null)
            if (e.key === 'Enter') {
              e.preventDefault()
              void save()
            }
          }}
        />
      </span>
    )
  if (editingGoal) return <span className="ad-greeting">{greeting}</span>
  return (
    <span
      className="ad-greeting"
      tabIndex={0}
      role="button"
      title={t('editName')}
      onDoubleClick={edit}
      onClick={(e) => {
        if (e.detail === 0) edit()
      }}
      onKeyDown={(e) => {
        if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          edit()
        }
      }}
    >
      {greeting}
    </span>
  )
}

export function Welcome(props: Props) {
  const { prefs, language, date, editingGoal } = props
  return (
    <div className="ad-welcome">
      {prefs.showClock && (
        <div className="ad-time-wrap">
          <time>
            {new Intl.DateTimeFormat(language, {
              hour: prefs.clock24 ? '2-digit' : 'numeric',
              minute: '2-digit',
              hourCycle: prefs.clock24 ? 'h23' : 'h12',
            })
              .formatToParts(date)
              .map((part, i) =>
                part.type === 'dayPeriod' ? <small key={i}>{part.value}</small> : part.value.trim(),
              )}
          </time>
          {!editingGoal && <ClockOptions {...props} />}
        </div>
      )}
      {prefs.showGreeting && <Greeting {...props} />}
    </div>
  )
}
