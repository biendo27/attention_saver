import { facebookPrompts } from './quote-library'

// Keep the original Facebook slots so a hidden line stays hidden after upgrading.
export const siteLines: Record<string, [string, string][]> = {
  facebook: facebookPrompts.map(({ vi, en }) => [vi, en]),
  instagram: [
    [
      'Một năm xem thiên hạ khoe thành quả, còn kế hoạch của mày thối mẹ trong ngăn kéo. Muốn thế à? Tắt Instagram đi làm.',
      'Imagine a year of watching other people’s highlights while your own plans rot. Fuck that. Go make something.',
    ],
    [
      'Crush xem story rồi. Mày mở danh sách thêm lần nữa nó cũng đéo thành thiệp cưới.',
      'Your crush saw your Story. Refresh all you want. That viewer list isn’t a fucking wedding invite.',
    ],
    [
      'Định tốn ba tiếng chỉnh màu lưới ảnh à? Màu đéo làm được gì đấy. Tắt Instagram. Làm việc đi.',
      'Three hours matching your grid? That’s the color of getting fuck all done. Close Instagram. Get to work.',
    ],
    [
      'Mày chỉnh bìa Highlights lâu hơn cả chuyến đi. Điểm nhấn đéo gì thế?',
      'You spent longer on the Highlight cover than you did on the trip. How was your stay in Canva?',
    ],
    [
      'Đĩa mì nguội mẹ rồi, mày vẫn thử filter cho story. Chọn cái nào hâm nóng được ấy.',
      'Your noodles went cold six Story filters ago. Find the one that reheats the damn bowl.',
    ],
    [
      'Mày lưu cả trăm quán vào bộ sưu tập Insta rồi vẫn ăn mì gói. Sành ăn vãi.',
      'A hundred cafés saved on Instagram and you’re having instant ramen again. Chef’s fucking kiss.',
    ],
    [
      'Mày tua lại Reel biến hình lần thứ tám. Ừ, áo nó đổi. Đời mày thì đéo.',
      'Eight replays of the same Reel. She changed outfits. What the hell have you changed?',
    ],
    [
      'Đổi nhạc trên Notes nữa đi mày. Chắc người ta đéo rep vì sai tông.',
      'Sure, change the song on your Note again. Maybe they’re ignoring you in the wrong key.',
    ],
  ],
  youtube: [
    [
      'Thuộc mẹ câu chào đầu video mà chưa tự làm được à? Đóng YouTube. Làm thử ngay cho tao.',
      'One more tutorial? If you can recite the intro but can’t do the damn thing, close YouTube and try it now.',
    ],
    [
      'Quảng cáo năm giây mày còn bấm bỏ qua. Định nộp ba tiếng cho Shorts à? Tắt mẹ đi.',
      'Skip a five-second ad but give Shorts three hours? Hit fucking Skip on the whole thing.',
    ],
    [
      'Mày cho clip dạy hết trì hoãn vào Xem sau. Đỉnh mẹ nó rồi.',
      'You put ‘How to Stop Procrastinating’ in Watch Later. I can’t even make this shit up.',
    ],
    [
      'Con bé lofi học hết đại học rồi, mày vẫn đang chọn nhạc để tập trung. Vãi.',
      'Lofi Girl’s gotta have a PhD by now. You’re still picking a goddamn study playlist.',
    ],
    [
      'Định canh nửa tiếng cho clip ba phút à? Đéo ai giành ghế đâu. Tắt đi. Làm việc chính.',
      'Half an hour in line for a three-minute Premiere? They won’t run out of fucking seats. Close it.',
    ],
    [
      'Clip mở hộp hết rồi. Mày mở hộ cái file công việc chết tiệt kia đi.',
      'Cool, he got the box open. Think you can do the same with that fucking spreadsheet?',
    ],
    [
      'Định chôn mẹ cả buổi chiều trên cái đỉnh xem lại ấy à? Tắt đi.',
      'See that Most Replayed spike? Don’t bury your whole damn afternoon there. Close YouTube.',
    ],
    [
      'Mày đéo biết làm gì tiếp theo mà cột Up Next biết rõ ghê.',
      'You have no clue what to do with your day. Up Next has a whole fucking itinerary.',
    ],
  ],
  reddit: [
    [
      'Cãi thắng cả Reddit thì sáng mai deadline có lùi cho mày phút đéo nào không? Quay lại làm đi.',
      'You could spend tonight winning a Reddit argument and still wake up with the same goddamn deadline. Get to work.',
    ],
    [
      'Karma mày đủ trả tiền nhà chưa? Đéo à? Thế đăng thêm ảnh mèo đi.',
      'Landlord taking Reddit karma yet? No? Shit, better post another cat.',
    ],
    [
      'Mày lọc theo Controversial rồi cáu. Tự gọi món xong chê cay đéo chịu được.',
      'You sorted by Controversial and got pissed. You ordered the hot wings, dumbass.',
    ],
    [
      'Mày đang đôi co với AutoModerator đấy. Nó được lập trình sẵn, còn mày thì viện cớ đéo gì?',
      'You’re arguing with AutoModerator. It’s programmed to do this shit. What’s your excuse?',
    ],
    [
      'Mày lội chuỗi bình luận đến mức mỗi dòng còn một chữ. Thụt lề sâu chứ ý đéo sâu.',
      'One word per line this far down the thread. The only thing deep here is the fucking indent.',
    ],
    [
      'OP dùng nick vứt đi. Mày định vứt mẹ buổi chiều để tra xem nó là ai à? Dẹp Reddit đi.',
      'OP used a throwaway. Don’t throw away your whole damn afternoon trying to ID the bastard. Close Reddit.',
    ],
    [
      'Mày vào r/productivity đọc mẹ nó hết mục Top of All Time. Năng suất ghê.',
      'You read every top post on r/productivity. Put that down as the one thing you got done today.',
    ],
    [
      'AMA cho hỏi gì cũng được mà mày đéo hỏi sao mình còn ở đây à?',
      'It’s an AMA. Go ahead. Ask what the fuck you’re still doing here.',
    ],
  ],
  twitter: [
    [
      'Thử tưởng tượng trễ hạn vì ngồi xem người lạ chửi nhau trên X. Phí vãi lồn. Đóng tab đi mày.',
      'Imagine missing your deadline to watch strangers call each other idiots on X. Close the fucking tab.',
    ],
    [
      'Mày cắt tweet còn 280 ký tự mà giữ nguyên được hết chỗ nhảm nhí. Tài vãi.',
      'You cut that tweet to 280 characters without losing a single ounce of bullshit. Hell of an edit.',
    ],
    [
      'Mày quote tweet để bảo đéo ai quan tâm. Cảm ơn đã phát lại cho cả làng.',
      'You quote-tweeted ‘Who gives a shit?’ to everyone you know. We’ve got our first suspect.',
    ],
    [
      'Mày trả tiền mua tích xanh để cãi nhau miễn phí. Thiên tài tài chính vãi.',
      'You pay for a blue check to pick fights you could’ve had for free. Hell of a deal.',
    ],
    [
      'Định mất cả tiếng nghe mấy thằng gào đè nhau à? Tắt mẹ Spaces. Làm việc chính đi.',
      'Give an hour to a shouting match in Spaces? Fuck that noise. Leave the room. Do your job.',
    ],
    [
      'Đến tweet 38 mà vẫn còn mở bài. Mày đọc thread hay kéo dây thun đấy mẹ?',
      'Tweet 38 and we’re still in the intro. How far can this asshole stretch one thought?',
    ],
    [
      'Tweet mày có mười lượt xem. Chín lần mày tự mở, lần kia chắc con bot chết tiệt.',
      'Ten views on your tweet. Nine were you. Be nice to that bot, it’s your whole damn audience.',
    ],
    [
      'Mày đào tweet từ 2012 để thắng cuộc cãi nhau hôm nay. Khảo cổ học cái đéo gì đây?',
      'You dug up a tweet from 2012 to win an argument today. Indiana Jones and the Lost Fucking Point.',
    ],
  ],
  linkedin: [
    [
      'Năm sau mày muốn thả tim bài người ta lên chức hay có sản phẩm của mình? Đóng mẹ LinkedIn rồi làm tiếp.',
      'A year from now, do you want another promotion post to like or a finished project of your own? Go finish the damn thing.',
    ],
    [
      'Ai vừa xem hồ sơ mày à? Chắc cái hạn chót vào xem mày còn sống nhăn không.',
      'Who viewed your profile? Your deadline. It’s checking for a pulse.',
    ],
    [
      'Mày thêm kỹ năng trì hoãn đi. Tao vào xác nhận ngay, đéo cần làm chung công ty.',
      'Add Procrastination to your skills. We’ve never worked together and I’d endorse the shit out of you.',
    ],
    [
      'Chúc mừng mày cán mốc 500+ kết nối. Bao giờ kết nối mẹ nó với công việc?',
      '500+ connections and you still can’t get in touch with your own damn job.',
    ],
    [
      'Thử viết bài ‘Một buổi đéo làm gì đã dạy tôi gì về lãnh đạo’ đi mày. Tư liệu đủ rồi.',
      '‘What Getting Jack Shit Done Taught Me About Leadership.’ There’s your post. You’ve done the research.',
    ],
    [
      'Mày bấm Easy Apply lia lịa. Đến lúc áp dụng cái đã học sao khó bỏ mẹ thế?',
      'You love Easy Apply. Try applying one fucking thing you learned.',
    ],
    [
      'Mừng người ta tròn năm đi làm, mày định kỷ niệm một giờ đéo làm à? Đóng mẹ LinkedIn đi.',
      'Celebrate their work anniversary by doing fuck all for an hour? Close LinkedIn. Get to work.',
    ],
    [
      'Mày cứ ghi ‘Founder’ vào tiêu đề hồ sơ. Hội đéo chịu bắt đầu còn thiếu chủ tịch.',
      'Put ‘Founder’ in your headline. Somebody’s gotta start the Can’t Get Started Club.',
    ],
  ],
  threads: [
    [
      'Mai mày còn nhớ đéo gì vụ cãi nhau trên Threads? Làm cái việc sang năm mày vẫn còn quan tâm đi.',
      'Will you give a shit about this Threads argument tomorrow? Go work on the thing you’ll still care about in a year.',
    ],
    [
      'Bài ma biến mất sau 24 giờ. Đừng để bay mẹ cả buổi vì mấy cú vuốt. Tắt Threads đi.',
      'Ghost posts disappear in 24 hours. Don’t let your whole damn morning disappear too. Close Threads.',
    ],
    [
      'Mày muốn xem spoiler à? Cứ ở đây thì việc đéo tự xong đâu. Đóng Threads. Làm ngay.',
      'Want a spoiler? Stick around and that task still won’t finish its goddamn self. Close Threads. Start now.',
    ],
    [
      'Mày theo bạn từ Insta sang đây để đọc nó than nghiện điện thoại. Cặp bài trùng vãi.',
      'You followed a friend over from Instagram to read about their phone addiction. Buddy, it’s a group chat.',
    ],
    [
      'Mày nén được cả nỗi đời vào 500 ký tự. Nén hộ tao cái giờ hóng chuyện xuống năm phút đi.',
      'You fit a lifetime of bullshit into 500 characters. Try squeezing gossip hour into five minutes.',
    ],
    [
      'Định trả mẹ cả buổi chiều cho vụ chia tiền hẹn hò trên Threads à? Tắt đi.',
      'Pay for a Threads dating fight with your whole afternoon? Fuck that. Close it.',
    ],
    [
      'Mày đọc cả thớt cờ đỏ lúc hẹn hò. Cái cờ đỏ trên lịch báo trễ việc thì mù tịt.',
      'You spotted every dating red flag on Threads. How’d you miss the big fucking one on your calendar?',
    ],
    [
      'Trích bài Threads chửi nhau xong mày còn bê lên Story Insta. Trốn việc đa nền tảng, giỏi vãi.',
      'You took a fight from Threads to Instagram Stories. Now you’re ducking work on two platforms.',
    ],
  ],
  bluesky: [
    [
      'Thử nghĩ cả năm hóng Bluesky, dự án vẫn thối mẹ trong bản nháp. Tắt đi. Mở dự án lên.',
      'Picture a year of hot takes and a project still rotting in drafts. Close fucking Bluesky. Open the project.',
    ],
    [
      'Bỏ đuôi bsky.social làm gì mày? Đổi hẳn tên miền thành deolamgi.example cho đúng nghề.',
      'Dropping bsky.social? Try ididjackshit.example. Finally, a handle that tells us what you do.',
    ],
    [
      'Mày tự viết thuật toán cho bảng tin mà vẫn phải chửi thuật toán làm mày xao nhãng. Hài vãi.',
      'You wrote your own feed algorithm and you’re still blaming the algorithm. Fire the fucking developer.',
    ],
    [
      'Định ngắm chim đến khi nó tha mẹ buổi sáng đi à? Đóng Bluesky ngay.',
      'Birdwatching on Bluesky? Don’t let the little bastards fly off with your morning. Close the damn tab.',
    ],
    [
      'Mày nghiên cứu tự dựng máy chủ PDS. Tự dựng cái mông khỏi ghế đi lấy nước cái đã, lì vãi.',
      'Gonna host your own PDS? See if you can get your ass out of that chair for a glass of water first.',
    ],
    [
      'Mày đăng ký cả đống bộ gắn nhãn. Thiếu mỗi nhãn ‘đang trốn việc’ ngay dưới tên mày.',
      'All those custom labelers and nobody’s slapped ‘Avoiding Work’ under your name yet?',
    ],
    [
      'Mày thuộc AT Protocol như cháo. Giao thức giữa não và tay để bắt đầu việc thì lỗi mẹ rồi.',
      'You know AT Protocol cold. How come your hands still aren’t getting shit from your brain?',
    ],
    [
      'Mày chuyển nhà sang trời xanh để thoát thuật toán cũ. Quên mẹ nó bỏ thói cũ ở lại.',
      'You moved to Bluesky to ditch the algorithm and packed all the same damn habits.',
    ],
  ],
  substack: [
    [
      'Lưu cả trăm bản tin mà bản nháp vẫn trắng thì được cái đéo gì? Đóng Substack. Viết câu đầu, dở cũng được.',
      'Picture a hundred saved newsletters and a blank draft. Fuck that. Close Substack and write the first ugly sentence.',
    ],
    [
      'Mày Restack bài ‘Cứ viết đi’ ba lần trên Notes. Tự viết được cái đéo gì chưa?',
      'You restacked ‘Just Write’ three times on Notes. When do you write some shit of your own?',
    ],
    [
      'Mày đọc đến tường phí thì dừng. Bản nháp của mày miễn phí mà sao đéo ai viết tiếp?',
      'A paywall stopped you from reading. Who the hell’s charging you to finish your draft?',
    ],
    [
      'Gói Founding Member đắt quá hả mày? Mở hội độc giả chưa đọc số nào, mày làm sáng lập mẹ luôn.',
      'Can’t afford Founding Member? Start a club for people who’ve never opened a damn issue.',
    ],
    [
      'Thêm mười thư chào mừng thì bản thảo viết được mấy chữ? Đóng mẹ hộp thư. Viết câu đầu.',
      'Ten more welcome emails won’t write a damn word of your draft. Close the inbox. Write the first line.',
    ],
    [
      'Tác giả đề xuất ba bản tin, mỗi đứa lại giới thiệu ba đứa. Mày nuôi đa cấp trong hộp thư à?',
      'Three newsletters each recommend three more. You’ve got a fucking pyramid scheme in your inbox.',
    ],
    [
      'Mày vào Chat dành cho độc giả trả phí để hỏi tác giả tóm tắt hộ. Sang vãi, thuê cả người đọc.',
      'You paid to ask the author for a recap in Chat. Did you just outsource the reading too?',
    ],
    [
      'Mày mò tới số đầu tiên trong kho bản tin. Số đầu của mày còn nằm mẹ trong mục Bản nháp.',
      'You dug up their first issue. Yours is still buried in Drafts. Need a bigger fucking shovel?',
    ],
  ],
  github: [
    [
      'Một năm gắn sao repo thiên hạ mà đồ của mày vẫn đéo ra mắt thì sao? Mở dự án lên. Sửa một thứ đi.',
      'Imagine a year of starring other people’s repos and never shipping your own shit. Open your project. Fix one thing.',
    ],
    [
      'Mày tô xanh lịch contribution bằng commit sửa dấu chấm. Cỏ đẹp mà repo như cứt.',
      'A period per commit to keep the graph green. Beautiful lawn. House is a shithole.',
    ],
    [
      'Mày fork được cả dự án, merge nổi mỗi cái xao nhãng vào lịch làm việc. Vãi.',
      'You forked a whole damn project. So far all you’ve merged is more bullshit into your day.',
    ],
    [
      'Mười cái badge lấp lánh trên README, code chạy đéo nổi. Mày mở tiệm huy chương à?',
      'Ten badges on the README and the code won’t run. Did it medal in something else?',
    ],
    [
      'Mày nhìn Actions chạy như xem đua ngựa. CI xanh rồi, làm phần của mày mẹ đi.',
      'You’re watching GitHub Actions like you’ve got money on a horse. CI’s green. Get off your ass.',
    ],
    [
      'Blame chỉ ra ai sửa dòng code. Mày đốt mẹ buổi này thì khỏi cần tra. Viết tiếp đi.',
      'Blame shows who changed that line. Piss away today and you won’t need to look it up. Write the next one.',
    ],
    [
      'Mày cất repo vào Stars như mua sách về kê chân bàn. Đéo chạy thử cái nào.',
      'You collect starred repos like books propping up a wobbly desk. Ever run a single damn one?',
    ],
    [
      'Lục hết Trending để tìm stack hoàn hảo nhưng nhánh việc của mày đéo có diff.',
      'Still hunting for the perfect stack on Trending? Your diff’s so clean it’s fucking empty.',
    ],
  ],
  hackernews: [
    [
      'Đọc Show HN cả năm mà đéo có gì để show thì cay không? Làm cho chạy một phần nhỏ nhất đi mày.',
      'Imagine reading every Show HN for a year and still having fuck all to show. Go build the smallest piece that works.',
    ],
    [
      'Mày lội hết Ask HN tìm lời khuyên khởi nghiệp. Việc duy nhất cần làm thì đéo hỏi tới.',
      'All that startup advice on Ask HN and you still haven’t asked what the hell you’re building.',
    ],
    [
      'Mày ngắm Show HN của thiên hạ. Còn Show HN của mày tên là Chưa Làm Cái Đéo Gì.',
      'Nice Show HN posts today. How’s yours coming? Still going with ‘I Built Jack Shit’?',
    ],
    [
      'Mày nghiền Who Is Hiring như đọc thực đơn. Đọc xong vẫn đéo nộp cái đơn nào.',
      'You read Who Is Hiring like a menu. You gonna order something or just sit there and starve?',
    ],
    [
      'Vim hay Emacs mày phân xử hết tầng bình luận HN. Tệp việc của mày thì chưa mở, mẹ.',
      'You read the whole Vim vs. Emacs fight on HN. Which one are you using to leave your file closed?',
    ],
    [
      'Mày bấm Past đọc trang nhất HN năm cũ. Hiện tại của mày cũng sắp thành đồ cổ mẹ rồi.',
      'You clicked Past to see yesterday’s HN front page. Give it a minute and today’ll be in there too.',
    ],
    [
      'Bài trên HN mười dòng, bình luận nghìn dòng. Đến lượt mày viết thì đéo nổi một dòng.',
      'Ten lines in the HN post. A thousand in the comments. Can we get one fucking line out of you?',
    ],
    [
      'Mày dùng HN Algolia đào luận chiến Rust cũ. Khai quật xong task vẫn nguyên một đống cứt.',
      'You dug up a decade of Rust fights on Algolia. Your own pile of shit hasn’t moved an inch.',
    ],
  ],
  'abc-news-au': [
    [
      'Tỷ số trận này có đổi được việc mày phải làm tiếp không? Đéo thì đóng ABC, quay lại làm.',
      'Unless the damn score changes what you need to do next, close ABC and get back to it.',
    ],
    [
      'Mày thuộc từng vùng giá nhà Sydney trên ABC. Cái bàn kiếm tiền của mày thì đéo động.',
      'You know what every house in Sydney costs. Wanna try doing the job that pays for yours?',
    ],
    [
      'Mày canh RBA trên ABC xem lãi suất đổi chưa. Việc của mày thì đéo sinh xu lãi nào.',
      'Refreshing ABC for the RBA rate decision? I’ve got your rate of return on this shit. Zero.',
    ],
    [
      'Định đọc ABC Live cả buổi xem kangaroo lạc đâu à? Đừng để việc mày lạc mẹ luôn. Đóng tab.',
      'Lose a whole morning tracking a lost kangaroo on ABC Live? Get the hell out. Find your task.',
    ],
    [
      'Mày xem Four Corners xong biết hết bốn góc nước Úc. Góc bàn của mày vẫn như cứt.',
      'Four Corners covered half of Australia. Who’s investigating the shitshow on your desk?',
    ],
    [
      'Canh mục dự báo mưa Perth trên ABC từ xa. Mưa deadline ngay đầu mày thì đéo lo.',
      'Checking ABC for rain in Perth? It’s pouring fucking deadlines right where you’re sitting.',
    ],
    [
      'ABC phát 7.30 chất vấn chính khách. Ai chất vấn mày về cái đống việc chưa làm đây?',
      'ABC’s 7.30 grills politicians. Who’s gonna make you explain what the hell you did all day?',
    ],
    [
      'Mày làm lại đố vui tin tuần của ABC tới điểm tuyệt đối. Bài thi việc thật thì ăn cứt.',
      'You finally aced the ABC News quiz. Quick bonus question. What the fuck did you get done today?',
    ],
  ],
}
