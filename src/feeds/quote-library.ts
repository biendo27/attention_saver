import type { Labels } from '../core/contracts'

// Slots are stable across languages. Append new entries so earlier exclusions keep
// their meaning. See docs/credits.md for the original texts and translations.
export const originals: (Labels & { author?: string })[] = [
  {
    vi: 'Cứ mở thêm một tab thì việc nào sẽ tự xong? Đóng hết những thứ đéo liên quan. Làm cho xong một việc.',
    en: 'Which task will finish itself if you open another tab? Close the useless shit. Finish one thing.',
  },
  {
    vi: 'Bước nhỏ nhất mày làm được ngay là gì? Nếu nghĩ ra rồi thì còn chờ cái đéo gì nữa? Làm ngay.',
    en: 'What’s the smallest step you can take right now? Got it? Then what the fuck are you waiting for? Do it.',
  },
  {
    vi: 'Thử nghĩ đến ngày này năm sau. Mày vẫn định viết lại cái mục tiêu chó chết ấy à? Làm bước đầu hôm nay.',
    en: 'Picture this day next year. Still writing down the same damn goal? Get the first step done today.',
  },
  {
    vi: 'Đốt một tiếng mỗi ngày, 365 ngày là mất 15 ngày 5 tiếng cuộc đời. Mày còn định đốt cả giờ này à? Làm việc chính ngay.',
    en: 'Waste an hour a day for 365 days and you lose 15 days and 5 hours of your life. Piss away this hour too? Get to work.',
  },
  {
    vi: 'Mày mở tab này để làm gì? Nói đúng một việc. Nếu đéo nghĩ ra thì đóng tab, quay lại việc đang dở.',
    en: 'What the hell did you open this tab for? Name one thing. If you can’t, close it and go finish what you started.',
  },
  {
    vi: 'Việc gì để đến tối sẽ khiến mày phải trả giá? Dẹp mẹ mấy việc có thể chờ. Làm ngay việc đó.',
    en: 'What will cost you if you leave it until tonight? Drop the shit that can wait. Start the one thing that can’t.',
  },
  {
    vi: 'Nếu tối nay chỉ kịp tiếc một việc chưa xong, đó là việc gì? Đừng chờ đến tối mới chửi mình. Làm ngay năm phút.',
    en: 'Which unfinished job will piss you off most tonight? Don’t wait until tonight to find out. Give it five minutes now.',
  },
  {
    vi: 'Thêm năm năm sống y như hôm nay, mày có chịu nổi không? Nếu đéo chịu nổi, thay đổi một việc ngay trong giờ này.',
    en: 'Could you stand five more years of days exactly like today? If the answer is hell no, change one thing in the next hour.',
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
    vi: 'Nếu hôm nay chỉ còn một tiếng rảnh, mày định đưa bao nhiêu cho Facebook? Giữ mẹ nó lại. Làm việc chính ngay.',
    en: 'If you had one free hour left today, how much would you give Facebook? Keep the damn hour. Start your priority.',
  },
  {
    vi: 'Mỗi ngày nộp Facebook một tiếng, một năm mất hơn 15 ngày cuộc đời. Mày chịu nộp luôn hôm nay à? Đóng mẹ tab.',
    en: 'Give Facebook an hour a day for a year and you lose over 15 days of your life. Paying up again today? Close the damn tab.',
  },
  {
    vi: 'Mày đã nhờ tao chặn bảng tin Facebook. Còn cái tab này ai đóng hộ? Tự đóng đi, quay lại mục tiêu ngay.',
    en: 'You asked me to block your Facebook feed. Who’s going to close this damn tab? You are. Get back to your goal.',
  },
  {
    vi: 'Nếu Facebook trả công cho từng phút mày lướt thì còn hiểu được. Còn nếu đéo được gì, ở đây làm gì? Đóng tab.',
    en: 'If Facebook paid for every minute of scrolling, fine. If you’re getting jack shit out of it, why stay? Close the tab.',
  },
  {
    vi: 'Xem hết việc thiên hạ làm được trên Facebook thì việc mày có xong không? Đóng mẹ nó. Làm một thứ của riêng mày.',
    en: 'Will watching everyone else get things done on Facebook finish your job? Shut it down. Make something of your own.',
  },
  {
    vi: 'Việc đéo gì trên Facebook gấp đến mức phải bỏ dở việc chính? Có thì vào thẳng chỗ đó. Không thì thoát ngay.',
    en: 'What on Facebook is so damn urgent you have to drop your work? Go straight there or get the hell out.',
  },
  {
    vi: 'Cần đúng một bài Facebook à? Đọc xong thì thoát. Đừng để mấy bình luận chó chết lấy luôn cả buổi.',
    en: 'Need one Facebook post? Read it and leave. Don’t let a damn comment thread take the rest of your afternoon.',
  },
  {
    vi: 'Facebook đang mở. Mày định làm gì ở đây? Nếu phải ngồi nghĩ mới ra lý do thì đóng mẹ tab, quay lại làm việc.',
    en: 'Facebook is open. What did you come for? If you have to sit here inventing a reason, close the fucking tab. Get to work.',
  },
]
