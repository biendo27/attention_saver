import type { Language } from '../core/contracts'
import type { Entry } from './quotes'
import { siteActions } from './site-actions'
import { focusLines } from './focus-lines'
import { goalLines } from './goal-lines'
import { returnLines } from './return-lines'

export type QuoteContext =
  { kind: 'focus'; seconds: number } | { kind: 'goal'; title: string } | { kind: 'return'; visits: number }

const templates = { focus: focusLines, goal: goalLines, return: returnLines }

function detail(language: Language, context: QuoteContext) {
  if (context.kind === 'return') return String(context.visits)
  if (context.kind === 'goal') {
    const title = context.title.trim().replace(/\s+/gu, ' ')
    // Keep the full heading above the prompt. Never split a grapheme here.
    const chars = Array.from(new Intl.Segmenter(language).segment(title), (item) => item.segment)
    if (chars.length <= 36 && title.length <= 42) return '‘' + title + '’'
    // Emoji can occupy many UTF-16 units. Leave room for the activity and the entire instruction.
    let short = ''
    for (const char of chars.slice(0, 35)) {
      if (short.length + char.length > 41) break
      short += char
    }
    return '‘' + short.trimEnd() + '…’'
  }
  if (context.seconds === 0) return language === 'vi' ? 'chưa đầy một giây' : 'under a second'
  const minutes = context.seconds >= 60
  const n = minutes ? Math.floor(context.seconds / 60) : context.seconds
  if (language === 'vi') return n + (minutes ? ' phút' : ' giây')
  return n + (minutes ? ' minute' : ' second') + (n === 1 ? '' : 's')
}

export function contextQuotes(language: Language, siteId: string, context: QuoteContext): Entry[] {
  const lines = templates[context.kind]
  const actions = siteActions[siteId]
  const value = detail(language, context)
  const column = language === 'vi' ? 0 : 1
  // Each of the four passes uses all 50 punchlines with different site habits.
  // Neither the user's words nor the live counter belong in a saved identity.
  return Array.from({ length: lines.length * 4 }, (_, index) => {
    const batch = Math.floor(index / lines.length)
    const pattern = index % lines.length
    const activity = (pattern + batch * 5) % actions.length
    const template = lines[pattern][column]
    const text = template.replace(/@|\{(?:time|goal|n)\}/g, (token, offset: number) => {
      if (token === '@') return actions[activity][column]
      if (token === '{time}' && (offset === 0 || /[.!?] $/.test(template.slice(0, offset))))
        return value[0].toUpperCase() + value.slice(1)
      return value
    })
    return {
      key: siteId + ':' + context.kind + ':' + index,
      text,
      author: '',
      activity,
      batch,
      pattern,
    }
  })
}
