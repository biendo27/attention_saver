import type { Labels } from '../core/contracts'

// Slots are stable across languages. Append new entries so earlier exclusions keep
// their meaning. See docs/credits.md for the original texts and translations.
export const originals: (Labels & { author?: string })[] = [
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
  {
    en: 'My experience is what I agree to attend to.',
    vi: 'Điều tôi chọn chú tâm sẽ định hình trải nghiệm của tôi.',
    author: 'William James',
  },
  {
    en: 'What good shall I do this day?',
    vi: 'Hôm nay, mình sẽ làm được điều gì tốt đẹp?',
    author: 'Benjamin Franklin',
  },
  { en: 'Confine thyself to the present.', vi: 'Hãy để tâm vào hiện tại.', author: 'Marcus Aurelius' },
  {
    en: 'Our life is frittered away by detail.',
    vi: 'Đời ta hao mòn vì những chuyện vụn vặt.',
    author: 'Henry David Thoreau',
  },
  {
    en: 'Nothing great was ever achieved without enthusiasm.',
    vi: 'Không có nhiệt huyết, chẳng ai làm nên việc lớn.',
    author: 'Ralph Waldo Emerson',
  },
  {
    en: 'I’m not afraid of storms, for I’m learning how to sail my ship.',
    vi: 'Tôi không sợ bão, vì tôi đang học cách lái con thuyền của mình.',
    author: 'Louisa May Alcott',
  },
  {
    en: 'The journey of a thousand li commenced with a single step.',
    vi: 'Hành trình ngàn dặm khởi đầu bằng một bước chân.',
    author: 'Lao Tzu',
  },
  {
    en: 'Better three hours too soon than a minute too late.',
    vi: 'Thà sớm ba giờ còn hơn muộn một phút.',
    author: 'William Shakespeare',
  },
  {
    en: 'When you are going about any action, remind yourself what nature the action is.',
    vi: 'Trước khi bắt tay vào việc, hãy tự nhắc mình việc ấy thực chất là gì.',
    author: 'Epictetus',
  },
  {
    en: 'Where you tend a rose, my lad, a thistle cannot grow.',
    vi: 'Nơi con vun trồng hoa hồng, cỏ gai không thể mọc.',
    author: 'Frances Hodgson Burnett',
  },
]

export const facebookPrompts: Labels[] = [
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
