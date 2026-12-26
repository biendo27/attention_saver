import type { Language } from '../core/contracts'
import type { Hit } from './types'
import { minute } from './dates'
import { feedback, formatTime, type Context, type Tone } from './feedback'

type Situation = Extract<Context, 'warning' | 'limit' | 'goal' | 'return' | 'focus' | 'after'>

// Use the same whole seconds as the numeric receipt. A wake-up one millisecond
// past 24:00 must not make 24:00 + 5:59 look like a 29:59 budget.
function duration(ms: number, vi: boolean) {
  if (!vi && ms >= minute && ms % minute === 0) {
    const n = ms / minute
    return n + (n === 1 ? ' minute' : ' minutes')
  }
  return formatTime(ms, vi)
}

function lastChance(kind: Situation, left: string, vi: boolean, second: boolean) {
  if (second && kind === 'focus')
    return vi
      ? 'Còn ' + left + '. Mày muốn hết phiên chỉ để nhìn đồng hồ chạy à? Quay mẹ lại việc đang làm.'
      : 'Just ' + left + ' left. Is watching a timer run your idea of focus? Get the fuck back to the task.'
  if (second && kind === 'return')
    return vi
      ? 'Quay lại để ném nốt ' + left + ' à? Cắt đứt cái vòng chó chết này. Đóng tab ngay.'
      : 'Back to throw away the last ' + left + '? End this bullshit. Close the tab and finish your task.'
  if (second && kind === 'after')
    return vi
      ? 'Còn ' + left + '. Lần trước cảnh báo đã hiện. Lần này mày định làm gì khác? Dẹp mẹ nó ngay.'
      : 'Just ' + left + ' left. You got a warning before. What changes this time? Close the damn tab.'
  if (kind === 'focus')
    return vi
      ? 'Phiên tập trung vẫn chạy. Mày định đốt nốt ' + left + ' ở đây à? Đóng mẹ tab. Làm tiếp ngay.'
      : 'Focus is running. Burning the last ' + left + ' here too? Close the damn tab. Finish the next step.'
  if (kind === 'return')
    return vi
      ? 'Lại mở đúng chỗ này. Mày định ném nốt ' + left + ' cho nó à? Dứt mẹ ra. Làm việc chính ngay.'
      : 'Back again. Is this shit worth the last ' + left + ' too? Break the loop. Get back to work.'
  if (kind === 'after')
    return vi
      ? 'Đã có cảnh báo rồi. Phải mất nốt ' + left + ' mày mới chịu dừng à? Đóng cái tab chó chết này ngay.'
      : 'A warning already came up. Will it take another ' +
          left +
          ' to make you stop? Close the fucking tab.'
  if (second)
    return vi
      ? 'Còn ' +
          left +
          ' là hết hạn mức. Đống rác này đáng để mày bỏ cả mục tiêu hôm nay à? Dẹp mẹ nó. Làm tiếp.'
      : 'Just ' + left + ' left. Is this crap worth ditching today’s goal for? Shut it down and get to work.'
  return vi
    ? 'Định đốt nốt ' +
        left +
        ' vào mấy việc chó rách này à? Quay lại mục tiêu chính hôm nay ngay, thằng loser chó rách!'
    : 'Going to piss away the last ' +
        left +
        ' on this shit too? Get back to today’s goal right now, you fucking loser.'
}

// Only the in-page notification may use the measured durations. Retries
// display a labelled historical snapshot, never a stale countdown.
export function pageWarning(
  hit: Hit,
  kind: Situation,
  language: Language,
  tone: Tone,
  variant: number,
  retry: boolean,
) {
  const vi = language === 'vi'
  const limit = hit.budget.minutes * minute
  const used = Math.floor(hit.used / 1000) * 1000
  const left = limit - used
  const remaining = left > 0 && !retry ? duration(hit.used > limit - 1000 ? limit - hit.used : left, vi) : ''
  const fallback = feedback(kind, language, tone, variant)
  if (retry) return { headline: fallback }
  if (!tone.intensity) return { headline: '' }
  const spent = duration(used || hit.used, vi)
  const strong = tone.intensity === 5 && tone.profanity
  const headline = strong
    ? vi
      ? 'Mày đã mất ' + spent + ' cuộc đời.'
      : 'You’ve lost ' + spent + ' of your life.'
    : vi
      ? 'Đã lãng phí ' + spent + '.'
      : 'Time wasted today: ' + spent + '.'
  if (!strong) {
    const status = remaining
      ? vi
        ? 'Còn ' + remaining + ' là hết hạn mức. '
        : remaining + ' left. '
      : vi
        ? 'Đã hết hạn mức. '
        : 'Budget reached. '
    return { headline, detail: status + fallback }
  }
  if (remaining) return { headline, detail: lastChance(kind, remaining, vi, !!(variant % 2)) }
  if (left < 0) {
    const over = duration(-left, vi)
    return {
      headline,
      detail: vi
        ? 'Vượt ' + over + ' rồi. Mày còn định phá hạn mức đến bao giờ? Đóng mẹ tab này. Quay lại làm ngay.'
        : 'You’re ' +
          over +
          ' over budget. How much more will you throw away? Close the fucking tab. Get to work.',
    }
  }
  return { headline, detail: fallback }
}

// Deliberately accepts no usage data, URLs, budget names or goal text.
export function systemWarning(kind: Situation, language: Language, tone: Tone, variant: number) {
  const vi = language === 'vi'
  const line = feedback(kind, language, tone, variant)
  return (
    (line || (vi ? 'Đến mốc cảnh báo.' : 'Budget threshold reached.')) +
    (vi ? ' Bấm để quay lại.' : ' Click to return to work.')
  )
}
