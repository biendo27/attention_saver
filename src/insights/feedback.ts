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
      "You're trading your life for this shit. How much more, you fucking loser? Get back to work.",
      'Mày đang bán rẻ đời mình cho đống rác này đấy, thằng chó rách. Dẹp mẹ nó. Làm việc chính ngay!',
    ],
    [
      "One more scroll? That's your fucking life you're burning. Get back to work, you dumbass.",
      'Lướt thêm tí nữa à? Thứ mày đang đốt là đời mày đấy, thằng ngu. Dẹp mẹ nó. Làm việc chính ngay!',
    ],
  ],
  limit: [
    [
      "Time's up. You set the fucking limit. Keep your damn word, you loser. Get to work.",
      'Hết hạn mức. Chính mày đặt ra đấy. Giữ lấy lời mình đi, thằng chó rách. Quay lại làm ngay!',
    ],
    [
      'Limit hit. Gonna waste more of your life on this bullshit, you fucking loser? Get to work.',
      'Hết hạn mức rồi. Mày định cúng nốt cả ngày cho đống rác này à, thằng loser chó rách? Làm ngay!',
    ],
  ],
  return: [
    [
      'Back here again? What the fuck did you expect to finish here? Break the loop and get to work.',
      'Lại mò về đây. Mày định làm xong cái đéo gì ở đây hả thằng chó rách? Dứt ra. Quay lại việc chính!',
    ],
    [
      'Same place. More time gone. How many laps around this shit do you need, you loser? Get to work.',
      'Lại chỗ cũ, lại phí giờ. Mày định chạy lòng vòng đến bao giờ hả thằng ngu? Làm việc chính ngay!',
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
      "You picked a goal. Now you're ditching it for this shit? Finish the next step, you fucking loser.",
      'Mục tiêu tự tay mày chọn mà mày bỏ đấy vì mấy việc chó rách này à? Làm cho xong bước tiếp theo ngay!',
    ],
    [
      'Your goal or another hit of this garbage? Make up your fucking mind and start working.',
      'Mục tiêu của mày hay đống rác này? Đừng hứa suông nữa, thằng chó rách. Bắt tay vào làm ngay!',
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
      'Your Focus timer is running. Is the clock doing all the fucking work? Get back to it, you loser.',
      'Đồng hồ tập trung đang chạy. Mày tính để nó làm hộ luôn à, thằng chó rách? Quay lại làm ngay!',
    ],
    [
      "You set aside time to focus and you're spending it on this shit? Get back to the damn task.",
      'Mày dành riêng giờ tập trung để làm mấy việc chó rách này à? Tắt mẹ nó. Làm tiếp việc đang dở!',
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
      'Already warned. Still burning your life on this shit? Get back to work, you fucking loser.',
      'Cảnh báo rồi mà mày vẫn ném thời gian vào đống rác này à, thằng chó rách? Quay lại làm ngay!',
    ],
    [
      "How many fucking warnings will it take? You're still losing time. Shut this down and work.",
      'Cần bao nhiêu lần nhắc nữa hả thằng loser? Mày vẫn đang đốt đời mình đấy. Dẹp mẹ nó. Làm ngay!',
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
