import type { Language } from '../core/contracts'
import { hour, minute } from './dates'
import type { Hit, Settings } from './types'

export function formatTime(ms: number, vi = false) {
  const secs = Math.floor(ms / 1000)
  const parts = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60]
  const units = vi ? [' giờ', ' phút', ' giây'] : ['h', 'm', 's']
  if (!secs) return (ms > 0 ? '<1' : '0') + units[2]
  return parts
    .map((p, i) => (p ? p + units[i] : ''))
    .filter(Boolean)
    .join(' ')
}
export function workdays(ms: number) {
  return ms / (8 * hour)
}
export function projection(ms: number) {
  return ms * 52
}
export type Tone = Pick<Settings, 'intensity' | 'profanity'>
export type Context =
  | 'warning'
  | 'limit'
  | 'return'
  | 'focus'
  | 'focusReview'
  | 'review'
  | 'improved'
  | 'after'
  | 'afterReview'
  | 'returnReview'
  | 'goal'
const prompts = {
  warning: [
    [
      'How much of your life are you prepared to piss away? Get back to work now.',
      'Mày còn định ném bao nhiêu thời gian cuộc đời vào đống rác này? Quay lại việc chính ngay.',
    ],
    [
      'You’re close to the limit. Is this shit worth the rest? Shut it down.',
      'Sắp chạm hạn mức rồi. Cái đống này đáng để mày đốt nốt thời gian còn lại à? Dẹp mẹ nó đi.',
    ],
  ],
  limit: [
    [
      'You set a fucking limit. Are you going to break it yourself? Get back to work.',
      'Hết hạn mức. Mày đặt ra để chính tay mày phá à? Đóng cái tab chó chết này. Làm việc chính ngay.',
    ],
    [
      'That’s your limit. How far past it will you go for this shit? Stop now.',
      'Hết hạn mức rồi. Mày định vượt bao nhiêu nữa vì cái thứ chó rách này? Dừng ngay.',
    ],
  ],
  return: [
    [
      'Back again. What the hell will another visit finish for you? Close this tab and finish one thing.',
      'Lại mở đúng chỗ này. Thêm một lần nữa thì xong được cái đéo gì? Đóng tab. Làm xong một việc.',
    ],
    [
      'Same place, more time gone. What makes this visit worth it? Break the damn loop. Get to work.',
      'Lại chỗ cũ, lại mất giờ. Lần này có cái đéo gì đáng để quay lại? Dứt ra. Làm việc chính ngay.',
    ],
  ],
  afterReview: [
    [
      'The warning was on screen. More time went down the drain. Next time, close the damn tab on the first alert.',
      'Cảnh báo đã hiện mà mày vẫn mất thêm giờ. Lần sau vừa thấy nó là đóng ngay cái tab chó chết ấy.',
    ],
    [
      'Look at the time you lost after the warning. How many reminders do you need? Act on the first damn one.',
      'Nhìn thời gian mất thêm sau cảnh báo đi. Mày cần nhắc đến bao giờ? Lần sau dừng mẹ ngay từ lần đầu.',
    ],
  ],
  returnReview: [
    [
      'Add up the return visits. Still think each one costs nothing? Kill the fucking loop. Finish your next task first.',
      'Cộng thời gian mấy lần quay lại đi. Còn thấy mỗi lần một tí là đéo đáng kể không? Làm xong việc chính trước.',
    ],
    [
      'You went back and lost more time. What will the next visit cost? Shut the damn tab before it happens.',
      'Mày quay lại rồi mất thêm giờ. Định để lần tới lấy đi bao nhiêu nữa? Đóng hẳn cái tab chết tiệt ấy.',
    ],
  ],
  goal: [
    [
      'You picked a goal. Is this shit more important? Get back to your goal and finish the next step.',
      'Mày chọn mục tiêu hôm nay rồi. Cái đống này quan trọng hơn à? Quay lại làm cho xong bước tiếp theo.',
    ],
    [
      'What gets your next ten minutes, your goal or this crap? Open the work. Start now.',
      'Mười phút tới dành cho mục tiêu hay cho mấy việc chó rách này? Mở việc chính ra. Làm ngay.',
    ],
  ],
  focusReview: [
    [
      'Part of the time you set aside for Focus went to distractions. What was it worth? Cut that shit out next session.',
      'Mày đã mất cả thời gian dành riêng để tập trung. Có đáng không? Phiên tới đóng mẹ chỗ gây xao nhãng trước khi bắt đầu.',
    ],
    [
      'Look at what ate into Focus. A running timer won’t do a damn thing for you. Clear that distraction before you start.',
      'Nhìn xem cái gì đã cắt ngang phiên tập trung. Đồng hồ đéo làm hộ mày đâu. Dẹp nó trước khi vào phiên tới.',
    ],
  ],
  focus: [
    [
      'Your Focus timer is running. Is this what you set it for? Close the damn tab and do the work.',
      'Đồng hồ tập trung vẫn chạy. Mày bật nó để làm mấy việc chó rách này à? Đóng tab, làm việc chính ngay.',
    ],
    [
      'The clock keeps moving. Is your work moving too? Get the fuck back to your task.',
      'Đồng hồ cứ chạy. Việc của mày có chạy theo không? Dẹp mẹ cái tab này. Quay lại làm ngay.',
    ],
  ],
  review: [
    [
      'That part of your life is gone. What the hell will you do with the next ten minutes? Give them to your priority.',
      'Từng ấy thời gian cuộc đời mất hẳn rồi. Mày định làm cái quái gì với mười phút tới? Dành hết cho việc chính.',
    ],
    [
      'You can’t get a second of it back. What deserves your next hour? Pick it and fucking start.',
      'Ngần ấy thời gian, mày đéo lấy lại được một giây. Giờ tiếp theo đáng dành cho việc gì? Chọn ngay rồi bắt đầu.',
    ],
  ],
  improved: [
    [
      'You wasted less time. That’s a real win. Don’t hand it straight back to the damn feed. Start with your goal.',
      'Mày đã bớt lãng phí thời gian. Làm tốt đấy. Đừng đem phần vừa giành lại ném mẹ vào bảng tin. Làm mục tiêu trước.',
    ],
    [
      'You got time back. What will you do with it? Put it toward the one thing you give a damn about.',
      'Mày giành lại được thời gian rồi. Dùng nó làm gì đây? Dành ngay cho việc mày thật sự muốn làm cho xong.',
    ],
  ],
  after: [
    [
      'A warning came up. You’re still losing time. How much more will you give this crap? Get back to work.',
      'Đã có cảnh báo mà mày vẫn mất thêm thời gian. Còn định ném bao nhiêu vào cái đống này? Dừng mẹ lại.',
    ],
    [
      'The first warning didn’t stop the clock. What will? Close the fucking tab and get to work.',
      'Cảnh báo lần trước đéo dừng được đồng hồ. Mày còn chờ gì? Đóng tab. Bắt tay vào việc chính ngay.',
    ],
  ],
} as const
export function feedback(kind: Context, language: Language, tone: Tone, variant = 0) {
  const vi = language === 'vi'
  if (tone.intensity === 0) return ''
  if (kind === 'improved' && (!tone.profanity || tone.intensity < 5))
    return variant % 2
      ? vi
        ? 'Bạn đã bớt lãng phí thời gian. Giữ đà này nhé.'
        : 'You cut down on wasted time. Keep it up.'
      : vi
        ? 'Đã giảm thời gian lãng phí. Tiếp tục ưu tiên việc chính.'
        : 'Less wasted time. Keep putting your priority first.'
  if (tone.profanity && tone.intensity === 5) return prompts[kind][variant % 2][vi ? 1 : 0]
  if (variant % 2)
    return (
      vi
        ? [
            '',
            'Chọn việc quan trọng nhất tiếp theo.',
            'Bắt đầu với một bước nhỏ.',
            'Dừng ở đây. Tiếp tục việc chính.',
            'Đừng bỏ thêm một phút nào. Làm ngay.',
            'Đủ rồi đấy. Dứt ra. Quay lại làm ngay.',
          ]
        : [
            '',
            'Choose your next priority.',
            'Start with one small step.',
            'Stop here. Resume your task.',
            'Don’t give this another minute. Act now.',
            'Enough. Break away. Get right back to work.',
          ]
    )[tone.intensity]
  const clean = vi
    ? [
        '',
        'Hãy xem lại việc chính.',
        'Quay lại mục tiêu của bạn.',
        'Dừng lại. Làm bước tiếp theo.',
        'Đủ rồi. Quay lại làm việc ngay.',
        'Đừng mất thêm một phút. Quay lại việc chính ngay.',
      ]
    : [
        '',
        'Check your priority.',
        'Return to your goal.',
        'Stop here. Take the next step.',
        'Enough. Get back to work now.',
        'Don’t lose another minute. Get back to your priority now.',
      ]
  return clean[tone.intensity]
}
// Alerts display whole seconds. A late timer tick should not turn the
// threshold itself into an overrun. Keep the last fraction left visible.
export function displayBudgetDelta(used: number, limit: number) {
  const delta = used - limit
  return delta > 0 && delta < 1000 ? 0 : delta
}

export function budgetFact(hit: Hit, language: Language) {
  const vi = language === 'vi'
  const limit = hit.budget.minutes * minute
  const delta = displayBudgetDelta(hit.used, limit)
  return (
    formatTime(hit.used, vi) +
    ' / ' +
    formatTime(limit, vi) +
    (delta > 0 ? ' · ' + formatTime(delta, vi) + (vi ? ' vượt mức' : ' over') : '')
  )
}
