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
type Context =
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
      'You’re running out of fucking time. Get back to work.',
      'Sắp hết mẹ giờ rồi. Quay lại làm việc đi mày.',
    ],
    ['Don’t piss away the rest. Close this and start.', 'Đừng đốt mẹ nốt phần còn lại. Đóng tab. Làm đi.'],
  ],
  limit: [
    [
      'You set the fucking limit. It’s up. Get back to work.',
      'Chính mày đặt giới hạn đấy. Hết mẹ rồi. Quay lại làm đi.',
    ],
    [
      'Out of time. Don’t give this another fucking minute. Get out.',
      'Hết giờ. Đừng ném mẹ thêm một phút nào nữa. Thoát đi mày.',
    ],
  ],
  return: [
    [
      'Back here again? Break the fucking loop. Do the next step.',
      'Lại mò vào à? Dứt mẹ cái vòng này đi. Làm bước tiếp theo.',
    ],
    [
      'Same detour again. Shut the damn tab. Finish one thing.',
      'Lại rẽ vào đây. Đóng mẹ tab. Làm xong một việc đi mày.',
    ],
  ],
  afterReview: [
    [
      'The warning came up. You still burned time. Break the fucking pattern. Start now.',
      'Cảnh báo đã hiện. Mày vẫn đốt thêm giờ. Cắt mẹ cái vòng này. Làm ngay.',
    ],
    [
      'More time down the drain after the warning. Make the next damn minute count.',
      'Cảnh báo hiện rồi mà mày vẫn ném thời gian đi. Giành mẹ lại phút tiếp theo.',
    ],
  ],
  returnReview: [
    [
      'You circled back to a time sink. Break the fucking loop. Do the next step.',
      'Mày quay lại đúng chỗ ngốn giờ. Dứt mẹ vòng lặp. Làm bước tiếp theo.',
    ],
    [
      'Another visit. More time gone. Cut the damn detour. Start working.',
      'Mày lại vào. Lại mất giờ. Bỏ mẹ đường vòng. Làm việc đi.',
    ],
  ],
  goal: [
    [
      'You set a goal. Give it the next ten fucking minutes. Start now.',
      'Mày đặt mục tiêu rồi. Dành mẹ mười phút tới cho nó. Làm ngay.',
    ],
    [
      'Your goal won’t finish itself. Quit burning the damn clock. Start now.',
      'Mục tiêu đéo tự xong đâu. Đừng đốt giờ nữa. Bắt tay vào làm ngay.',
    ],
  ],
  focusReview: [
    [
      'You burned through Focus time. Cut the fucking detour. Get back to work.',
      'Mày đốt cả thời gian Focus rồi. Dẹp mẹ đường vòng. Quay lại làm đi.',
    ],
    [
      'You set aside time to focus, then blew part of it. Take the next damn step.',
      'Đã dành giờ tập trung mà mày vẫn đốt mất một phần. Làm mẹ bước tiếp theo đi.',
    ],
  ],
  focus: [
    [
      'The focus clock is running. Stop pissing this session away. Get back to it.',
      'Đồng hồ Focus đang chạy. Đừng đốt mẹ cả phiên. Quay lại làm đi.',
    ],
    [
      'A timer won’t do the fucking work. Get back to your task.',
      'Đồng hồ đéo làm hộ mày đâu. Quay lại việc chính đi.',
    ],
  ],
  review: [
    [
      'That’s time you can’t get the fuck back. Protect the next ten minutes.',
      'Chỗ thời gian đấy mày đéo lấy lại được đâu. Giữ lấy mười phút tới.',
    ],
    [
      'You can’t unspend it. Give the next ten damn minutes to your priority.',
      'Mày đéo lấy lại được đâu. Dành ngay mười phút tới cho việc chính.',
    ],
  ],
  improved: [
    [
      'Less time down the fucking drain. Keep it up. Start with your priority.',
      'Đỡ đốt thời gian rồi đấy. Giữ mẹ cái đà này. Làm việc chính trước.',
    ],
    [
      'That’s real fucking progress. Protect the next block too.',
      'Tiến bộ thật đấy. Giữ mẹ lấy cả phiên tiếp theo đi mày.',
    ],
  ],
  after: [
    [
      'You’ve already had a warning. Don’t burn another fucking minute. Leave.',
      'Tao đã nhắc mày rồi. Đừng đốt mẹ thêm phút nào nữa. Thoát đi.',
    ],
    [
      'The warning didn’t stop the clock. Close the damn tab.',
      'Cảnh báo đéo làm thời gian dừng lại. Đóng mẹ tab đi mày.',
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
        'Hết viện cớ. Dừng ngay. Làm việc chính.',
      ]
    : [
        '',
        'Check your priority.',
        'Return to your goal.',
        'Stop here. Take the next step.',
        'Enough. Get back to work now.',
        'No more excuses. Stop now. Do the work.',
      ]
  return clean[tone.intensity]
}
export function budgetFact(hit: Hit, language: Language) {
  const vi = language === 'vi'
  const limit = hit.budget.minutes * minute
  return (
    formatTime(hit.used, vi) +
    ' / ' +
    formatTime(limit, vi) +
    (hit.used > limit ? ' · ' + formatTime(hit.used - limit, vi) + (vi ? ' vượt mức' : ' over') : '')
  )
}
