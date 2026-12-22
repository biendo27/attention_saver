import type { Labels, Language, Quote, Quotes } from '../core/contracts'
import { dayKey } from '../core/state-clock'

const originals: Labels[] = [
  { en: 'One thing. See it through.', vi: 'Một việc thôi. Làm đến cùng.' },
  {
    en: 'Start with the smallest step you can finish.',
    vi: 'Hãy bắt đầu bằng bước nhỏ nhất bạn có thể hoàn thành.',
  },
  {
    en: 'Leave a little room for a thought of your own.',
    vi: 'Hãy dành chút khoảng lặng cho suy nghĩ của riêng bạn.',
  },
  { en: 'A quiet minute is still yours to spend.', vi: 'Một phút tĩnh lặng vẫn là thời gian của bạn.' },
  { en: 'What did you come here to do?', vi: 'Bạn đến đây để làm gì?' },
  { en: 'You can come back to the rest later.', vi: 'Những việc khác có thể để sau.' },
  { en: 'Give the next five minutes to what matters.', vi: 'Hãy dành năm phút tới cho điều quan trọng.' },
  {
    en: 'Each time you stop scrolling, you make time for what you chose.',
    vi: 'Mỗi lần dừng cuộn, bạn có thêm thời gian cho việc mình đã chọn.',
  },
]

const facebookPrompts: Labels[] = [
  {
    vi: 'Mồm thì kêu đéo có thời gian. Thế đứa nào vừa mở Facebook đấy?',
    en: 'You keep saying you’ve got no fucking time. Who just opened Facebook?',
  },
  {
    vi: 'Lại ‘lướt tí thôi’ à? Lần trước cái ‘tí’ đấy ngốn mẹ bao lâu?',
    en: '‘Just a quick scroll’ again? How much of your day did that bullshit cost you last time?',
  },
  {
    vi: 'Mày cài cả tiện ích để chặn Facebook rồi vẫn mò vào đây. Mày đang né cái đéo gì?',
    en: 'You installed a blocker and still came back. What the fuck are you avoiding?',
  },
  {
    vi: 'Facebook trả mày bao nhiêu mà mày chăm vào đây hơn chăm lo cho đời mình thế?',
    en: 'How much does Facebook pay you to show up here more often than you show up for yourself?',
  },
  {
    vi: 'Đéo ai làm hộ mày đâu. Mày định ngồi đây xem người khác sống đến bao giờ?',
    en: 'Nobody’s doing your work for you. How long are you going to sit here watching other people live?',
  },
  {
    vi: 'Chuyện thiên hạ có cái đéo gì gấp hơn việc mày đã hứa sẽ làm?',
    en: 'What the fuck is so urgent about someone else’s feed that your own plans can wait?',
  },
  {
    vi: 'Tối nay lại tự chửi mình vì phí cả ngày. Sao đéo làm ngay bây giờ?',
    en: 'Planning to beat yourself up tonight for wasting the day? Why not start the damn thing now?',
  },
  {
    vi: 'Mày mở Facebook để làm gì? Đéo trả lời được thì còn ở đây làm gì nữa?',
    en: 'What did you open Facebook for? If you can’t answer, why the fuck are you still here?',
  },
]

export function dailyQuote(language: Language, quotes: Quotes, now: number, siteId?: string): Quote | null {
  const builtIns = siteId === 'facebook' ? facebookPrompts : originals
  const items: Quote[] = quotes.builtIn ? builtIns.map((q) => ({ text: q[language], author: '' })) : []
  for (const list of quotes.lists) if (list.enabled) items.push(...list.quotes)
  if (!items.length) return null
  const day = Date.parse(dayKey(now)) / 86400000
  return items[((day % items.length) + items.length) % items.length]
}

// Prefix formula-like fields and escape a literal initial apostrophe for round trips.
function field(value: string) {
  const safe = /^(?:'|\s*[=+@-]|[\t\r\n])/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function exportQuotes(items: Quote[]) {
  return ['text,author', ...items.map((q) => field(q.text) + ',' + field(q.author))].join('\r\n')
}

export function importQuotes(input: string): Quote[] {
  const csv = input.replace(/^\uFEFF/, '')
  const items: Quote[] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let closed = false
  let first = true
  const invalid = () => {
    throw new Error('invalid-csv')
  }
  if (csv.length > 3_000_000) invalid()
  for (let i = 0; i <= csv.length; i++) {
    const c = csv[i] ?? '\n'
    if (quoted) {
      if (c !== '"') cell += c
      else if (csv[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (c === ',' || c === '\r' || c === '\n') {
      row.push(cell.replace(/^'(?='|\s*[=+@-]|[\t\r\n])/, '').trim())
      cell = ''
      closed = false
      if (row.length > 2) invalid()
      if (c === ',') continue
      if (c === '\r' && csv[i + 1] === '\n') i++
      const [text, author = ''] = row
      const blank = row.length === 1 && !text
      row = []
      if (blank) continue
      const header = first && /^(text|quote)$/i.test(text) && /^author$/i.test(author)
      first = false
      if (header) continue
      if (!text || text.length > 500 || author.length > 120 || items.length >= 2000) invalid()
      items.push({ text, author })
    } else if (closed) invalid()
    else if (c === '"') {
      if (cell) invalid()
      quoted = true
    } else cell += c
  }
  if (quoted || !items.length) invalid()
  return items
}
