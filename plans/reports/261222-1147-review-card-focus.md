# Attention 1.3.1 cho Chrome

Bản cài cho máy tính giữ một việc ở giữa tab mới, dùng vòng cung đếm giờ và đặt các công cụ gần nơi bấm. Thẻ núi chỉ còn một nút quay về công việc. [Từ danh sách đến Focus](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/dashboard.mp4), [cách dùng đồng hồ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/focus.mp4), [ảnh YouTube](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/youtube-1440.png), [cách cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ) và [bản ghi kiểm thử](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-1147-tests-attention-1.3.1.txt).

## Đối chiếu thao tác

- [Nghiên cứu Focus](./261222-1200-research-momentum-focus.md) đối chiếu đồng hồ với ảnh và hướng dẫn của Momentum. Vòng cung 270 độ, vị trí số và các điều khiển dựa trên hình mẫu. Không phát được video nhúng từ trang trợ giúp trong trình duyệt thử. Độ cong theo thời gian và thời lượng chuyển cảnh được chọn bằng cách đo trên Attention.
- [Nghiên cứu tab mới](./261222-1207-research-momentum-dashboard.md) đối chiếu cách bố trí bốn góc, chỉnh giờ và tên, làm việc với danh sách, tìm kiếm, ghi chú, thời tiết, thống kê và cài đặt. Bản cá nhân giữ lựa chọn ngôn ngữ ở biểu tượng tiện ích, trích dẫn đổi khi tải lại và quyền riêng cho từng trang.
- Với [công việc](../../docs/images/1.3.1/task-order.png) và [liên kết](../../docs/images/1.3.1/link-order.png), kéo tên để đổi thứ tự hoặc dùng Alt và phím mũi tên. Chrome vẽ vạch chỉ vị trí thả. [Kết quả sau khi thả](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/tasks-reordered.png) giữ nguyên dấu tích. Esc hủy việc kéo mà không ghi dữ liệu. Đã chạy ba lượt cho từng danh sách. Khi theo dõi sự kiện kéo của tiện ích, dữ liệu chuyển đi chỉ chứa dấu hiệu nội bộ. Tên việc và URL nằm trong tiện ích.
- [Clip tiếng Việt 17 giây](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/dashboard.mp4) ghi cách mở Công cụ, tạo một việc, đặt làm mục tiêu, ghi lại bước đầu tiên và bắt đầu Focus. Kiểm tra sau khi quay cho thấy danh sách, mục tiêu và ghi chú đều còn, đồng hồ đang chạy.
- [Clip Focus 14 giây](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/focus.mp4) ghi tab mới trong hồ sơ thử. Đặt phiên một phút bằng thiết lập có sẵn, bắt đầu đếm thật rồi thu nhỏ. Mở lại, tạm dừng, tiếp tục, thu nhỏ và dừng phiên. Ảnh và video dùng dữ liệu minh hoạ. Thời lượng mặc định vẫn là 25 phút.

## Các lỗi tái hiện được

| Tình huống | Quan sát ban đầu | Cách kiểm tra sau sửa |
| --- | --- | --- |
| Facebook thay cột tạm | Ở bản 1.3.0, thẻ hiện lúc 22 ms, mất lúc 105 ms, hiện lại lúc 255 ms rồi đổi cả vị trí lẫn chiều rộng lúc 338 ms. | Đếm khung có thẻ trong lần tải nhiều giai đoạn và khi cột ban đầu báo bận lâu hơn 400 ms. Phải chỉ thấy một lần hiện và không xê dịch. |
| YouTube che mép trên | Thanh tìm kiếm cao 56 px, lớp kính cao 112 px, thẻ bắt đầu ở 56 px. Vị trí nhấp đầu tiên trúng lớp kính. | Chỉ thu lớp kính khi có thẻ. Đo lại ở 1.440, 768 và 375 px, sau đổi trang và tắt bộ lọc. Khi rời đi, lớp gốc phải được khôi phục. |
| Hai thanh cố định cách nhau | Khi có khoảng trống giữa hai thanh, phần bù bằng 0 thay vì 68 px. | Thử cả hai thứ tự xuất hiện, thay độ cao, cuộn trang rồi tháo cả hai thanh. Không đo lại chính khoảng đệm vừa thêm. |
| Bảng che tiêu đề dài | Mở Cài đặt ở 1.000 px làm tâm đồng hồ lệch từ 500 đến 665 px. | Kiểm tra lại tâm và chiều cao tên việc trước, trong và sau khi mở Cài đặt và Ghi chú. Làm dịu phần phía sau khi bảng chạm vùng đọc. |
| Chuyển nhanh sau khi dừng | 6 trong 14 lần thử không vào được Công cụ do nút Dừng còn nhận phím khi đang lưu. | Chặn lệnh Dừng trùng, giữ các mục đang mờ khỏi danh sách truy cập. Sau sửa, 25 lần liên tiếp đều mở được ô tìm kiếm. |
| Tiêu đề chuyển từ một sang hai dòng | Đoạn phim đầu cho thấy chữ xuống dòng ngay khung đầu, trước khi đồng hồ mới xuất hiện. | Giữ dòng cũ trong lúc chuyển. Kiểm tra hướng vào và ra, một tiêu đề có thể đọc bằng bàn phím và không còn lớp tạm sau chuyển động. |
| Substack và Threads tải chậm | Trên trang thật với tải tập lệnh chậm thêm 900 ms, thẻ xuất hiện, rời trang cùng cột cũ rồi hiện lại. Threads có thể thay cột 257 ms sau khi trang báo tải xong. | Ẩn bảng tin ngay, đo cột khi tài liệu đã tải. Đợi cột ổn định 400 ms trên Threads, 200 ms trên Substack. Thử lại tốc độ thường, tốc độ chậm và kiểm thử dựng lại trong Chrome. |
| Bảng rộng hơn cửa sổ trên Hacker News | Với cửa sổ rộng 768 px, cột thật bắt đầu ở 8 px và rộng 796 px. Phép thử trên bộ cài cũ thấy mép thẻ vượt cửa sổ từ 800 px. | Giới hạn riêng thẻ theo lề trang ở chế độ máy tính. Kiểm tra tâm, menu và hai mép ở bảy độ rộng từ 375 đến 1.440 px, giữ nguyên chiều rộng bảng gốc. |

Hai mục thanh công cụ cách nhau và đồng hồ lệch tâm do rà soát độc lập phát hiện. Đã tái hiện cả hai trong Chromium, thêm bài hồi quy và rà soát riêng phần sửa. Phần bàn phím và tên việc dài cũng được rà soát lại sau khi xem video.

## Vị trí thẻ sau khi sửa

Trong hồ sơ thử, hai kịch bản tải cột Facebook theo nhiều đợt ghi nhận khung có thẻ đầu tiên lần lượt sau 626 và 935 ms. Mỗi lần thẻ chỉ hiện một lần, giữ nguyên vị trí và chiều rộng. Đây là thời gian của hai tình huống dựng lại, không phải thời gian cam kết trên mạng thật.

[Kiểm thử vị trí ở 12 trang](../../tests/e2e/site-cards.spec.ts) lần lượt thay cột khi đang tải, tăng chiều cao thanh trên, thu cửa sổ từ 1.440 xuống 768 và 375 px, mở bài viết rồi quay lại. Cả 12 trường hợp đều có một lần xuất hiện lúc đầu. Ở hai cỡ nhỏ, kiểm tra điểm giữa của tên việc, menu và nút quay lại. Tất cả đều nhận đúng thẻ. [Kiểm thử từng vùng](../../tests/e2e/sites.spec.ts) xác nhận cả 46 vùng có thể ẩn và khôi phục độc lập.

## Chuyển động và độ ổn định

Giữ WXT, TypeScript, React và CSS. [FocusClock](../../src/dashboard/focus-clock.tsx) dùng một đường SVG và Web Animations theo thời gian còn lại. React chỉ cần cập nhật số giây. Chữ số thay đổi có hiệu ứng 155 ms. Khi quay lại tab sau một lúc, đồng hồ đi thẳng đến giá trị hiện tại. Tùy chọn giảm chuyển động của hệ điều hành tắt hiệu ứng và vẫn cập nhật thời gian.

Mỗi lần đo kéo dài khoảng 2,8 giây trên Chrome for Testing, cửa sổ 1.440 × 900 px trong màn hình ảo. Lúc đầu, làm mờ lại toàn bộ nền chỉ đạt 18 khung hình/giây. Sau khi tách lớp nền mờ, ba lần đo trên bản cài khi máy ít tải đạt 55, 53 và 55 khung hình/giây. Khoảng cách trung vị giữa hai khung hình là 16,7 ms. Khi có hai bộ đếm khác nằm chờ, kết quả là 56, 45 và 51. Trong lượt máy báo bận 96% CPU, ba mẫu cho kết quả 41, 39 và 34. Cung đứng yên suốt 830 ms tạm dừng và tiếp tục đúng vị trí. Trong bài kiểm thử trên thư mục cài, cung đi qua 34 giá trị liên tiếp trong 673 ms mà không lùi. Đây là số đo trên máy thử. Mức độ mượt phụ thuộc tải hệ thống và khả năng vẽ hình của máy.

Đã thử nâng cấp ngay trong thư mục cài trên hồ sơ Chrome tạm. Bản 1.3.0 có quyền Facebook và YouTube, một việc đang làm và phiên đã tạm dừng. Sau khi thay tệp và nạp lại, Chrome giữ mã tiện ích, cả hai đăng ký bộ lọc, bảy mẫu địa chỉ đã cấp và 12 trường dữ liệu được đối chiếu. Bản 1.3.1 mở lại đúng việc và vòng cung, lọc bảng tin Facebook với quyền cũ.

## Trích dẫn và khóa video

- Thử phím F5 gốc trên màn hình ảo, 30 lượt mỗi ngôn ngữ ở tab mới và 30 lượt mỗi ngôn ngữ ở Facebook dựng lại. Cả 120 lượt đều đổi câu so với lượt ngay trước đó. Mở lại tab đang tồn tại vẫn giữ câu của tab ấy. Mục tiêu và dữ liệu do người dùng nhập không bị thay đổi.
- Trình phát Facebook thử nghiệm chỉ hiện nút xác nhận sau 184,208 giây, trong đó có 3,6 giây ở tab khác. Video chỉ được mở bằng một lần bấm sau thời gian chờ. Ở phép thử thứ hai, Web Worker cấp nguồn mới qua `MediaSourceHandle` trên cùng một trình phát. Nguồn mới cần 180,475 giây để có nút xác nhận riêng. Các phép thử dùng Chrome và tệp video thật trên trang dựng lại.
- Thao tác nhấn giữ để tạm hiện bảng tin đã bỏ khỏi thẻ. Người dùng vẫn có thể tạm hiện từng bảng tin trong [cài đặt bộ lọc](../../docs/huong-dan.md). Thao tác này giữ nguyên khóa video.

## Rà soát giao diện

Mục tiêu là giao diện yên, rõ và quen. Ba chỗ ưu tiên sửa sau khi xem ảnh và video là khoảng bấm lời chào trên cửa sổ hẹp, việc xê dịch khi mở bảng và cách xuống dòng của tiêu đề trong lúc đổi đồng hồ. Lần kiểm tra bố cục đầu tiên có một cảnh báo ở lời chào. Vùng bấm đã tăng lên ít nhất 44 px. Lần kiểm tra lại màn hình đầu ngày ở 375 × 812, 768 × 1.024 và 1.440 × 900 px không còn lỗi hay cảnh báo. Đã xem cả ba ảnh. Các phép kiểm tra tương phản trên tám ảnh nền đều đạt. Tỷ lệ thấp nhất đo trên nhóm chữ của Focus là 5,10 trên 1.

Mỗi tiêu chí dưới đây do người triển khai tự đánh giá trên thang 0–2.

| Tiêu chí | Điểm | Bằng chứng |
| --- | ---: | --- |
| Theo mẫu | 1 | [Trang chính](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/ready.jpg) bám vị trí các nhóm điều khiển. Ảnh nền, biểu tượng và nhịp chuyển cảnh có khác biệt với Momentum. |
| Thứ bậc | 2 | [Việc hôm nay](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/vi-ready.jpg) là phần có thể thao tác chính ngay dưới đồng hồ và lời chào. |
| Khoảng cách | 2 | [Cài đặt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/settings.png) chia nhóm bằng khoảng cách và đường mảnh. |
| Căn chỉnh | 2 | [Rê chuột](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/hover.jpg) hiện ô tích và menu ở hai bên mà giữ tên việc đứng yên. |
| Kiểu chữ | 2 | [Focus tiếng Việt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/focus.jpg) có đủ dấu và độ rộng chữ số ổn định. |
| Màu sắc | 2 | Trên [thẻ sáng](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/quote-card.png) và [thẻ tối](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/quote-dark.png), nút trở về việc nổi bật trên nền núi. |
| Hình khối | 2 | [Công cụ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/tools.png), [ghi chú](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/notes.png) và [thống kê](../../docs/images/1.3.1/stats.png) dùng bảng đơn, hàng gọn. |
| Phản hồi | 2 | [Dừng và tiếp tục](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/focus.mp4) giữ đúng vị trí cung. [Mục đã làm](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/tasks.jpg) có ô tích và gạch ngang. |
| Cửa sổ hẹp | 2 | [Đồng hồ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/narrow-focus.jpg), [trích dẫn](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/vi-quote.jpg), [thẻ rộng 320 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/quote-narrow.png) và [YouTube](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/youtube-375.png) giữ phần chính trong vùng đọc. |
| Chi tiết thừa | 2 | [Đầu ngày](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/empty.jpg) chỉ cần nhập một dòng rồi nhấn Enter. [Thẻ nhắc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/facebook-vi.png) chỉ giữ một hành động chính. |
| Câu chữ | 2 | [Menu việc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/goal-menu.jpg) nêu hành động. [Phím tắt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/shortcuts.png) có bảng tra riêng. |
| Chi tiết nhỏ | 2 | [Nguồn ảnh](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/attribution.jpg) xuất hiện khi rê chuột hoặc dùng Tab. [Menu đồng hồ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/clock.jpg) ở cạnh giờ. |
| **Tổng** | **23/24** | Ảnh và video lấy từ giao diện hoạt động trên Chrome. |

## Trang thật và giới hạn kiểm chứng

Sau khi cấp quyền thời tiết trong hồ sơ thử, Chrome đã tìm được Hà Nội và hiển thị nhiệt độ do Open-Meteo cung cấp.

Hồ sơ cá nhân vẫn ở bản đang dùng. Lúc khảo sát trên bản 1.3.0, cột Facebook đã đăng nhập rộng 680 px, đầu cột ở vị trí 72 px, khung soạn bài cao 62 px. Thẻ bắt đầu ở 146 px. Trên YouTube đã đăng nhập, thử giới hạn lớp kính trong cùng một lượt đo giúp nhấp được vào thẻ, sau đó khôi phục ngay kiểu cũ. Bản 1.3.1 chỉ được nạp trong hồ sơ thử riêng.

Trình kiểm tra hồ sơ Chrome của AgentKit báo lỗi đường dẫn trong lần dò đầu. Đã dùng kết nối Chrome DevTools sẵn có để đọc bố cục. Báo cáo chỉ lưu số đo, không lưu nội dung tài khoản.

- Trên YouTube công khai, chín điểm gần đầu thẻ ở mỗi cỡ [1.440 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/youtube-1440.png), [768 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/youtube-768.png) và [375 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/youtube-375.png) đều nhận đúng thẻ. Giao diện này không có lớp kính cao 112 px như tài khoản đã đăng nhập. [Bài kiểm thử vị trí](../../tests/e2e/feed-placement.spec.ts) dựng lại đúng trường hợp có lớp kính.
- Trên Substack và ABC News Australia, điểm thử phía trên không bị che. Substack và Threads ban đầu có lúc hiện thẻ hai lần. Trong lần thử chậm trên Substack trước sửa, thẻ hiện ở 1.177 ms, biến mất ở 2.098 ms và hiện lại ở 2.375 ms. Lần thử tương ứng sau sửa chỉ hiện ở 2.372 ms. Hai trang đều chỉ hiện một lần trong cả lượt tải thường và lượt có độ trễ sau sửa. Thời điểm gắn thẻ phụ thuộc tốc độ tải trang.
- Trên Threads và Bluesky, lớp phủ của trang gốc có thể nằm phía trước thẻ. Với Threads, phép đo điểm bấm không nhận diện lớp phủ là hộp thoại. Kiểm tra riêng cho thấy có một hộp thoại và một lớp cố định cao ít nhất 95% cửa sổ ngay cả khi tắt bộ lọc. Giữ nguyên hộp thoại để người dùng thao tác. Threads báo lỗi React 418 trong cả hai lượt không bật lọc và hai lượt bật lọc ở hồ sơ trống.
- Facebook, Instagram, X và LinkedIn trả màn hình đăng nhập. GitHub hiện trang giới thiệu. Reddit từ chối kết nối. Bản giao diện cũ của Reddit không đưa ra danh sách bài tương ứng. Facebook Watch có màn chặn nhưng không có trình phát khi chưa đăng nhập.
- Hacker News trả lỗi 503 trong một số lần dò. Sau khi tải được, kiểm tra trang thật ở 11 độ rộng từ 375 đến 1.440 px. Thẻ luôn ở giữa, tên việc, menu và nút quay lại nằm trọn trong cửa sổ. [Tại 768 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.1/hacker-news-768.png), vùng đặt thẻ rộng 752 px dù bảng của trang vẫn rộng 796 px. Phần đầu và cuối trang có thể còn cuộn ngang theo thiết kế gốc. Thay đổi HTML bên phía dịch vụ vẫn có thể ảnh hưởng bộ lọc.

## Kết quả bàn giao

- Kiểm tra định dạng, TypeScript, 121 bài Vitest và đóng gói đều đạt. Thử lại 34 bài liên quan đến lịch, phiên làm việc, trạng thái và trích dẫn ở múi giờ New York. Đây là một phần của 121 bài.
- 65 trường hợp Playwright trong 19 tệp đều đạt trên Chrome, chia thành năm nhóm. Gồm điều hướng bằng bàn phím, đổi ngôn ngữ, nhập và sửa tại chỗ, kéo thả, giảm chuyển động, Pomodoro thật, khôi phục tiến trình, khóa video và bộ lọc. Để mô phỏng lần mở Chrome sau 04:00, [bài chuyển ngày](../../tests/e2e/lifecycle.spec.ts) nạp trạng thái của ngày hôm trước và kiểm tra cả lịch báo thức của Chrome. [Bản ghi](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-1147-tests-attention-1.3.1.txt) tách riêng hai phép kiểm tra có mạng và các phép đo bổ sung. Một số lần chạy trước bị dừng với mã 143. Chỉ tính các nhóm đã chạy xong.
- Người rà soát độc lập đã kiểm tra lại từng phần sửa, gồm thay đổi cuối cùng cho Threads và Substack. Không còn vấn đề cần chặn bàn giao.
- Bộ cài dùng mã tại `19bfecd`. So sánh từng tệp sau giải nén cho thấy `attention-1.3.1.zip` và [thư mục cài](../../release/attention) khớp cả 34 tệp. Cấu hình Chrome chỉ thay số phiên bản. Có `attention-1.3.1.sha256` và `attention-1.3.0.zip`.
- Dùng Git trong máy theo phạm vi đã chọn. Không tạo yêu cầu gộp mã, xuất bản tiện ích hoặc thay đổi hai tiện ích cũ. [Hướng dẫn cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ) ghi cách nạp bản mới tại chỗ.
