import { facebookPrompts } from './quote-library'

// Keep the original Facebook slots so a hidden line stays hidden after upgrading.
export const siteLines: Record<string, [string, string][]> = {
  facebook: facebookPrompts.map(({ vi, en }) => [vi, en]),
  instagram: [
    [
      'Thêm một năm xem người ta khoe thành quả trên Instagram, mày có gì để khoe? Dẹp mẹ bảng tin. Làm cho xong một thứ.',
      'Another year watching people post wins on Instagram. What will you have to show for it? Close the damn feed. Finish something.',
    ],
    [
      'Danh sách người xem Story có ai làm hộ việc mày không? Ngừng đếm lượt xem. Quay mẹ lại việc chính.',
      'Is anyone on that Story viewer list doing your job for you? Stop counting views. Get back to your damn work.',
    ],
    [
      'Một Reel nữa, rồi một cái nữa. Đến cái thứ bao nhiêu thì mục tiêu tự xong? Tắt Instagram ngay, thằng loser.',
      'One more Reel, then another. Which one will finish your goal for you? Close Instagram and do the damn work.',
    ],
    [
      'Nếu ảnh của người lạ đáng nửa giờ đời mày, sao việc mày chọn lại đéo đáng nổi năm phút? Đóng Explore. Bắt đầu.',
      'If a stranger’s photo is worth half an hour of your life, can your own goal get five damn minutes? Leave Explore. Start.',
    ],
    [
      'Cần đăng một bài Instagram thì đăng. Mày cần cả bảng tin làm cái đéo gì? Đăng xong rồi thoát.',
      'Got something to post on Instagram? Post it. What the hell do you need the whole feed for? Publish and leave.',
    ],
    [
      'Lưu thêm một bài để xem sau à? Đến bao giờ mày mới dùng đống đã lưu? Mở đúng một bài rồi làm theo ngay.',
      'Another Instagram save for later? When the hell will you use the ones you have? Pick one and put it to work.',
    ],
    [
      'Mày định lấy thời gian làm việc của mình đi so với ảnh đẹp nhất đời người khác à? Tắt Instagram. Lo mục tiêu hôm nay.',
      'Trade your work time for a look at someone else’s best day? Fuck that. Close Instagram and get back to your goal.',
    ],
    [
      'Story hết hạn sau một ngày. Hôm nay của mày cũng thế. Muốn mất cả hai à? Đóng Instagram. Làm ngay.',
      'Stories expire after a day. So does today. Going to lose both? Close Instagram and get to fucking work.',
    ],
  ],
  youtube: [
    [
      'Nếu xem thêm một video YouTube mà việc vẫn nguyên đấy thì ai trả lại phút đời mày vừa mất? Đóng tab. Làm ngay.',
      'If another YouTube video leaves the job untouched, who gives you those minutes back? Shut the damn tab and start.',
    ],
    [
      'Video dài mười phút thì mất mười phút ở tốc độ thường. Cả hàng đề xuất thì sao? Xem đúng thứ cần rồi thoát mẹ đi.',
      'A ten-minute video costs ten minutes at normal speed. What about the whole YouTube queue? Watch what you need. Get out.',
    ],
    [
      'YouTube có nút phát tiếp. Mục tiêu hôm nay có ai làm tiếp hộ mày không? Tắt tự động phát. Quay về làm.',
      'YouTube can autoplay the next video. Who the hell will do the next step of your goal? Turn autoplay off and get to work.',
    ],
    [
      'Định học bằng YouTube à? Xem đến lúc làm được bước đầu thì dừng mẹ video. Tự tay làm luôn.',
      'Learning on YouTube? The minute you can do the first step, pause the damn video. Try it yourself.',
    ],
    [
      'Shorts ngắn, nhưng lướt đến bao giờ thì đéo ai hẹn. Mày còn việc chính hay không? Có thì đóng ngay.',
      'Shorts are short. The feed has no finish line. Got a real job to do? Close the damn thing now.',
    ],
    [
      'Xem người ta tập trung hai tiếng có làm hộ mày hai phút nào không? Tắt YouTube. Bắt đầu phiên của chính mày.',
      'Will watching someone focus for two hours do two minutes of your job? Close YouTube and start your own damn session.',
    ],
    [
      'Muốn tìm một câu trả lời thì gõ thẳng vào ô tìm kiếm YouTube. Để đề xuất chọn hộ là mất mẹ cả buổi đấy.',
      'Need an answer? Search YouTube for it directly. Let recommendations pick and you could lose the whole damn afternoon.',
    ],
    [
      'Thêm một video vào Xem sau thì sao? Đừng quẳng cả việc hôm nay vào đó. Đóng YouTube, làm việc ngay.',
      'Add a video to Watch Later if you want. Don’t put your damn goal there too. Close YouTube and do it today.',
    ],
  ],
  reddit: [
    [
      'Nếu đọc hết cả luồng Reddit, mày giải quyết được việc gì? Không nói được thì đóng mẹ tab. Xử việc của mình.',
      'What problem will reading the entire Reddit thread solve? Can’t say? Close the damn tab. Solve your own.',
    ],
    [
      'Thắng một cuộc cãi nhau trên Reddit, mày được gì ngoài thêm một đống thông báo? Thoát ngay. Làm cho xong việc.',
      'Win a Reddit argument and what do you get besides more damn notifications? Get out and finish your work.',
    ],
    [
      'Xếp bình luận theo Controversial rồi đem cả buổi đi tức à? Mày cần câu trả lời hay cần bực mình? Tắt Reddit.',
      'Sort by Controversial and spend the afternoon pissed off? Did you want an answer or a fight? Close Reddit.',
    ],
    [
      'Reddit có thể cho mày mười cách bắt đầu. Cách đéo nào cũng cần mày tự làm. Chọn một cách rồi thử ngay.',
      'Reddit can give you ten ways to start. Every damn one needs you to act. Pick one and try it now.',
    ],
    [
      'Karma có đổi ra phút đời được không? Nếu đéo, đừng lấy giờ làm việc đi cày karma. Đóng Reddit.',
      'Can you trade Reddit karma back for minutes of your life? No? Stop paying for it with work time. Shut the tab.',
    ],
    [
      'Cần sửa lỗi thì tìm đúng lỗi trên Reddit. Đọc sang chuyện đời thằng khác có sửa được cái đéo gì? Quay về thử cách sửa.',
      'Need a fix? Search Reddit for that exact problem. Will a stranger’s life story fix a damn thing? Go test the solution.',
    ],
    [
      'Một bài ở r/all có đáng để mày bỏ ngang việc quan trọng nhất hôm nay? Đéo đáng thì đóng ngay, đừng mở bài thứ hai.',
      'Is one post on r/all worth dropping today’s biggest task? If not, get the hell out before you open a second.',
    ],
    [
      'Muốn hết giờ với danh sách bài Reddit đã lưu hay một việc đã xong? Bỏ mẹ nút Save. Làm xong một việc ngay.',
      'End the day with saved Reddit posts or a finished task? Forget the damn Save button. Finish one thing.',
    ],
  ],
  twitter: [
    [
      'Trên X có chuyện gì đáng đổi lấy cả buổi làm việc của mày? Nói gọn trong một câu. Đéo nói được thì thoát.',
      'What on X is worth a whole morning of your life? Say it in one sentence. If you can’t, get the hell out.',
    ],
    [
      'Đăng thêm một câu cho hả giận rồi mất cả giờ canh trả lời à? Đóng mẹ X. Đừng để một người lạ lấy cả buổi.',
      'Post one angry reply and spend an hour watching for the comeback? Close X. Don’t give a stranger your damn morning.',
    ],
    [
      'Nếu hôm nay mày chỉ viết được 280 ký tự, muốn để nó ở X hay ở bản nháp quan trọng nhất? Viết vào bản nháp ngay.',
      'If you only wrote 280 characters today, would they go on X or into your draft? Open the damn draft and write them there.',
    ],
    [
      'Xu hướng trên X có thể đổi liên tục. Mục tiêu mày chọn có đổi theo đéo đâu. Tắt bảng tin, làm việc chính ngay.',
      'Trends on X keep changing. Your damn priority doesn’t have to. Close the feed and get back to it.',
    ],
    [
      'Mày định giải thích cho cả X hiểu một vấn đề mà bỏ dở việc của chính mình à? Đóng tab. Giải quyết việc của mày.',
      'Explain something to all of X and leave your own job half done? Fuck that. Close the tab. Fix your own problem.',
    ],
    [
      'Nếu mỗi lần kéo để tải lại X phải trả một phút đời mày, còn muốn kéo mấy lần? Giữ phút tới. Làm việc ngay.',
      'If every refresh on X cost a minute of your life, how many would you buy? Keep the next damn minute. Get to work.',
    ],
    [
      'Cần tin từ một tài khoản trên X? Mở thẳng tài khoản đó. Mày đéo cần đọc cả thế giới mới tìm được một người.',
      'Need an update from one account on X? Go straight there. You don’t have to read the whole damn internet to find one person.',
    ],
    [
      'Đọc hết một luồng trên X có làm xong được một phần mục tiêu không? Đéo thì dừng ở đây. Hoàn thành một bước ngay.',
      'Will finishing a thread on X finish part of your goal? If not, stop here. Get one damn step done.',
    ],
  ],
  linkedin: [
    [
      'Thêm một năm đọc tin người khác được thăng chức, mày có gì để chứng minh mình tiến bộ? Đóng LinkedIn. Làm ra kết quả.',
      'Another year reading about promotions on LinkedIn. What progress will you have to show? Close the feed. Do the damn work.',
    ],
    [
      'Sửa dòng chức danh trên LinkedIn có giúp mày giỏi thêm chút nào không? Bỏ mẹ dòng đó. Tập kỹ năng mày vừa ghi.',
      'Will changing a LinkedIn headline make you any better at the job? Close the damn editor. Practice the skill you’re claiming.',
    ],
    [
      'Muốn đổi việc à? Một hồ sơ gửi đi còn hơn cả buổi ngắm việc đã lưu. Chọn một tin tuyển dụng LinkedIn. Nộp ngay.',
      'Want a new job? One application beats an afternoon of staring at saved LinkedIn jobs. Pick a role and fucking apply.',
    ],
    [
      'Mày cần thêm mối quan hệ hay cần nhắn đúng một người? Mở thẳng cuộc trò chuyện LinkedIn. Gửi tin. Thoát.',
      'Need a bigger LinkedIn network or one actual conversation? Open the right chat. Send the damn message. Get out.',
    ],
    [
      'Học được gì từ lịch dậy 4 giờ sáng của CEO trên LinkedIn nếu giờ này mày đéo làm việc? Tắt nó. Bắt đầu ngay.',
      'What good is a CEO’s 4 a.m. routine on LinkedIn if you don’t use this hour? Get off the damn feed and start.',
    ],
    [
      'Thêm một chứng chỉ trên LinkedIn hay một sản phẩm chạy được? Nếu muốn có cái để khoe, đóng tab và làm cho xong.',
      'Another LinkedIn certificate or something that works? Want something worth showing? Close the tab and build the damn thing.',
    ],
    [
      'Ai xem hồ sơ LinkedIn có quan trọng hơn việc mày sắp đưa vào hồ sơ không? Đóng mẹ danh sách. Làm xong việc đó.',
      'Who viewed your LinkedIn profile? Does it matter more than your next project? Shut the damn list and finish the project.',
    ],
    [
      'Đừng để cuối ngày thành tựu lớn nhất của mày là chúc mừng người khác trên LinkedIn. Rời bảng tin. Làm phần của mày.',
      'Don’t let congratulating strangers on LinkedIn be your biggest achievement today. Close the feed. Earn one of your own.',
    ],
  ],
  threads: [
    [
      'Mỗi bài Threads mất vài giây đọc. Một buổi có bao nhiêu lần ‘vài giây’ hả mày? Đóng mẹ tab trước khi phải tính.',
      'A Threads post takes seconds. How many rounds of ‘just seconds’ fit in an afternoon? Close the damn tab before you find out.',
    ],
    [
      'Câu hỏi gây tranh cãi trên Threads có đòi đúng mày trả lời không? Đéo. Để nó đấy. Về xử câu hỏi trong việc của mày.',
      'Does that fight on Threads need your answer in particular? Hell no. Leave it. Go solve the question in your own work.',
    ],
    [
      'Mày định cho một bài Threads của người lạ quyền quyết định nửa giờ tới à? Dẹp mẹ nó. Tự chọn việc chính.',
      'Hand the next half hour to a stranger’s Threads post? Fuck that. Close it. Choose your own next step.',
    ],
    [
      'Muốn viết một ý lên Threads thì viết. Đọc thêm cả trăm ý khác có viết hộ mày được đâu? Viết xong rồi thoát.',
      'Have something to say on Threads? Say it. A hundred other opinions won’t write it for you. Post and get the hell out.',
    ],
    [
      'Nếu không ai trả lời trên Threads, mày vẫn canh đến bao giờ? Đóng mẹ nó. Quay lại khi việc chính đã xong.',
      'How long will you wait for a reply on Threads if nobody answers? Close the damn tab. Finish your task before checking.',
    ],
    [
      'Threads có cả đống chuyện để bàn. Việc quan trọng nhất của mày cần thêm mấy lời bàn nữa? Bắt tay vào làm ngay.',
      'Threads has plenty to talk about. How much more talk does your own job need? Cut the chatter. Get to fucking work.',
    ],
    [
      'Mày tự quyết giờ tới hay để Threads chọn chuyện làm mày bực? Cất mẹ bảng tin. Làm việc mày đã chọn.',
      'Want to choose your next move or let Threads pick something to piss you off? Close the feed. Start the job you chose.',
    ],
    [
      'Định nhớ cả ngày một câu chọc tức trên Threads mà quên mất mục tiêu hôm nay à? Đóng tab. Đọc lại mục tiêu ngay.',
      'Remember a lousy dig on Threads all day and forget your goal? Close the damn tab. Read your goal and take one step.',
    ],
  ],
  bluesky: [
    [
      'Thử nghĩ đến một năm nữa. Mày đọc đủ tranh cãi trên Bluesky, còn dự án vẫn ở bản nháp. Chịu nổi không? Mở dự án lên.',
      'A year of hot takes on Bluesky and your project still in drafts. Could you stand that? Close the feed. Open the damn project.',
    ],
    [
      'Chọn được bảng tin Bluesky đúng gu mà đéo chọn nổi việc tiếp theo thì được gì? Chọn một việc. Làm cho xong.',
      'What good is a perfect custom feed on Bluesky if your next task is still up in the air? Pick one damn job. Finish it.',
    ],
    [
      'Mày muốn thêm người vào danh sách theo dõi hay thêm một việc vào danh sách đã xong? Đóng Bluesky. Làm tiếp.',
      'Another name on your Bluesky following list or another task crossed off? Shut the damn feed. Finish the task.',
    ],
    [
      'Một bài Bluesky có đáng để mày bỏ dở việc đang làm không? Đéo đáng thì thôi đừng mở luôn cả chuỗi trả lời.',
      'Is a Bluesky post worth dropping the work in front of you? If not, skip the whole damn reply chain. Get back to it.',
    ],
    [
      'Cần một nguồn tin trên Bluesky thì vào thẳng nguồn đó. Thêm một giờ lướt có làm tin đúng hơn không? Kiểm tra rồi thoát.',
      'Need one source on Bluesky? Go there directly. Will an hour of scrolling make it any truer? Verify it and get out.',
    ],
    [
      'Tự chọn được thuật toán trên Bluesky rồi có tự chọn nổi lúc dừng không? Chọn ngay lúc này. Đóng mẹ tab.',
      'You can pick your algorithm on Bluesky. Can you pick when to stop? Pick right now. Close the fucking tab.',
    ],
    [
      'Mày định gom thêm bao nhiêu bộ tài khoản gợi ý trên Bluesky trước khi bắt đầu việc mình muốn làm? Dừng ở đây. Làm ngay.',
      'How many Bluesky starter packs do you need before you start your own damn task? Stop collecting. Get to work.',
    ],
    [
      'Để cả đống tin trên Bluesky chờ một tiếng có chết ai không? Việc của mày thì sao? Tắt nó. Làm thứ đéo thể chờ.',
      'What happens if Bluesky waits an hour? What happens if your job does? Close the feed. Do the thing that can’t wait.',
    ],
  ],
  substack: [
    [
      'Một năm đọc bản tin của người khác mà bài mình vẫn chưa dám viết, mày có chịu được không? Đóng Substack. Viết câu đầu.',
      'A year of other people’s newsletters and your own piece still unwritten. Can you stand that? Close Substack. Write the first line.',
    ],
    [
      'Đăng ký thêm một bản tin Substack rồi lấy giờ nào để đọc? Nếu phải lấy giờ làm việc thì đừng bấm mẹ nút đó.',
      'When will you read another Substack subscription? If it costs time you set aside for work, leave the damn button alone.',
    ],
    [
      'Mày đọc Substack để làm gì? Lấy đúng một ý đáng dùng, đóng tab rồi đem nó vào việc đang làm ngay.',
      'What are you on Substack for? Take one useful idea. Close the damn tab and put it to work before you read another.',
    ],
    [
      'Thêm mười bài đã lưu có giúp xong việc nhanh hơn một lần làm thử không? Bỏ mẹ nút Save trên Substack. Thử ngay.',
      'Will ten saved Substack posts beat one real attempt? Forget the damn Save button. Go try the idea now.',
    ],
    [
      'Định mở một bài rồi đem cả buổi cúng cho Substack Notes à? Đọc đúng bài cần. Thoát trước khi vào bảng tin.',
      'Came for one essay and ready to lose an afternoon to Substack Notes? Read the piece. Get out before the feed gets you.',
    ],
    [
      'Nếu chỉ còn đủ giờ đọc một bản tin Substack hay làm một việc mày đã hứa, mày chọn gì? Giữ lời. Làm ngay.',
      'If you had time for one Substack issue or one promise you made, which would you pick? Keep the damn promise. Act now.',
    ],
    [
      'Đọc thêm một bài về tập trung mà phải bỏ dở việc đang tập trung thì có đáng đéo đâu. Tắt Substack. Làm tiếp ngay.',
      'Breaking focus for another Substack essay on focus? What the hell is the point? Close it and get back to the task.',
    ],
    [
      'Thời gian đọc trên Substack tính bằng phút. Mất cả buổi vì đọc nối bài thì ai tính hộ? Mày tự dừng ở bài này đi.',
      'Substack counts reading time in minutes. Who counts the afternoon if you keep going? Draw the damn line at this article.',
    ],
  ],
  github: [
    [
      'Thêm một năm ngắm dự án trên GitHub, kho của mày có thêm được dòng nào không? Đóng Trending. Viết dòng đầu tiên.',
      'Another year browsing GitHub projects. How many lines will that add to yours? Get off Trending. Write the first damn line.',
    ],
    [
      'Bấm sao cho mười thư viện mà chưa thử nổi một cái thì được gì? Mở đúng một README trên GitHub. Chạy ví dụ ngay.',
      'What do ten GitHub stars buy you if you try none of the libraries? Open one README. Run the damn example.',
    ],
    [
      'Nếu việc chính là sửa lỗi, mày cần GitHub Trending làm cái đéo gì? Mở thẳng issue. Tái hiện lỗi trước.',
      'Fixing a bug? What the hell do you need GitHub Trending for? Open the issue. Reproduce the problem first.',
    ],
    [
      'Mày định tô xanh ô GitHub hay giải quyết một vấn đề thật? Đừng phí giờ ngắm biểu đồ. Làm cho kiểm thử chạy qua.',
      'Want a green square on GitHub or a real problem solved? Quit staring at the graph. Get a damn test passing.',
    ],
    [
      'Xem người khác merge đến bao giờ thì mã của mày tự chạy? Đóng bảng tin GitHub. Chạy thử thay đổi của mình ngay.',
      'How many merges on your GitHub feed before your own code works? Close the feed and test your damn change.',
    ],
    [
      'Định săn thêm công cụ năng suất trên GitHub trong giờ lẽ ra dùng để làm việc à? Dùng cái đang có. Xong một việc đã.',
      'Shopping for productivity tools on GitHub during the time you meant to save? Use what you have. Finish one damn task.',
    ],
    [
      'Nếu GitHub có câu trả lời, tìm thẳng trong mã hoặc issue. Đừng để một lỗi biến thành cả chiều lạc ở bảng tin.',
      'If GitHub has the answer, search the code or issues. Don’t let one bug turn into a whole damn afternoon lost to the feed.',
    ],
    [
      'Mày cần xem PR hay xem cả GitHub hôm nay ai làm gì? Mở đúng PR. Đọc thay đổi. Review xong thì thoát.',
      'Reviewing a pull request or the entire damn day on GitHub? Open the right diff. Finish the review and get out.',
    ],
  ],
  hackernews: [
    [
      'Đọc Show HN cả năm mà đéo có gì để show, mày có cay không? Đóng Hacker News. Làm cho chạy một phần nhỏ nhất ngay.',
      'A year reading Show HN with nothing of your own to show. Would that sting? Close Hacker News. Make one small piece work.',
    ],
    [
      'HN có thể cho mày một trăm ý kiến trái ngược. Định lấy phiếu bầu thay cho thử nghiệm à? Đóng tab. Tự thử ngay.',
      'HN can give you a hundred conflicting answers. Will upvotes settle it? Close the damn tab. Run your own experiment.',
    ],
    [
      'Đọc hết bình luận Hacker News trước cả bài gốc thì mày đang cần dữ kiện hay cần cãi nhau? Mở nguồn. Đọc xong rồi thoát.',
      'Reading Hacker News comments before the source? Do you need facts or a damn argument? Open the original, read it and leave.',
    ],
    [
      'Một bài về công ty triệu đô trên HN có kiếm hộ mày được đồng nào không? Đóng mẹ nó. Quay về làm sản phẩm của mình.',
      'Will another million-dollar startup story on HN earn you a cent? Shut the damn tab. Work on your own product.',
    ],
    [
      'Trang đầu Hacker News đổi liên tục. Đến khi nào mày mới chịu dừng để làm tiếp? Chọn ngay bây giờ. Đóng tab.',
      'The Hacker News front page keeps changing. When the hell will you stop and get back to work? Make it now. Close the tab.',
    ],
    [
      'Mày muốn hỏi Ask HN chuyện gì? Viết ra đúng một câu. Không có câu hỏi thì đừng phí mẹ cả buổi đọc câu trả lời.',
      'What do you need to ask on Ask HN? Write one question. If you have none, don’t waste the damn morning reading answers.',
    ],
    [
      'Mỗi lần tải lại HN là một lần mày chọn tin mới thay cho việc đang làm. Có đáng không? Dừng tay. Làm tiếp.',
      'Every HN refresh is another choice between news and the task in front of you. Worth it? Hands off. Get back to work.',
    ],
    [
      'Đào lại cuộc chiến ngôn ngữ lập trình trên Hacker News có làm mã chạy nhanh hơn không? Đéo. Đo chỗ chậm. Sửa nó.',
      'Will another language war on Hacker News make your code faster? Hell no. Measure the slow part. Fix it.',
    ],
  ],
  'abc-news-au': [
    [
      'Nếu tỷ số trên ABC đổi ngay bây giờ, việc mày cần làm có đổi không? Đéo thì đóng tab. Xử lý việc chính trước.',
      'If the score on ABC changes right now, does your next task change too? If not, shut the damn tab. Work first.',
    ],
    [
      'Cần cảnh báo khẩn thì vào thẳng mục đó trên ABC. Đừng mất mẹ cả buổi vì mấy cái tít chẳng liên quan.',
      'Need an emergency warning? Go straight to the alert on ABC. Don’t burn the whole damn morning on unrelated headlines.',
    ],
    [
      'Định ngồi đợi từng dòng cập nhật trên ABC à? Nếu đéo cần quyết định ngay thì đóng tab. Quay lại sau khi xong việc.',
      'Waiting for every line of the ABC live blog? Unless you need to act now, close the damn tab. Finish your job first.',
    ],
    [
      'Một bản tin ABC có đủ để mày biết việc cần làm chưa? Đủ rồi thì hành động. Đừng mở thêm mười bản tin cho cùng một chuyện.',
      'Did the ABC report tell you what to do? Then fucking do it. Don’t open ten more stories about the same event.',
    ],
    [
      'Tin trên ABC có thể chờ đến giờ nghỉ không? Nếu được, đừng cắt ngang việc khó nhất chỉ để đọc một cái tít. Thoát ngay.',
      'Can ABC News wait until your break? If so, don’t cut your hardest task short for a damn headline. Get out now.',
    ],
    [
      'Nếu mỗi tin nóng trên ABC đòi mười phút đời mày, tin nào đáng trả? Chọn đúng tin đó. Đọc xong rồi đóng tab.',
      'If each breaking story on ABC cost ten minutes of your life, which one would you buy? Pick that one. Read it and leave.',
    ],
    [
      'Đang tìm tin giao thông trên ABC thì xem đúng tuyến mày cần. Đừng để cái bảng tin giữ mày lâu hơn cả đoạn đường.',
      'Checking traffic on ABC? Look up your route and leave. Don’t let the damn news feed take longer than the trip.',
    ],
    [
      'Đọc hết hôm nay thế giới đã làm gì, mày muốn trả lời sao khi tự hỏi mình đã làm gì? Đóng ABC. Hoàn thành một việc.',
      'After reading what the world did today, what will you say you did? Close ABC News. Get one damn thing done.',
    ],
  ],
}
