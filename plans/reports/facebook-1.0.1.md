# Attention 1.0.1 · Facebook, ngày 22/12/2026

**Đã sửa lỗi Reels đứng ở 03:00 trên máy tính.** Khi thử lại trên Facebook sau đăng nhập, đồng hồ đã đếm, dừng khi mất tiêu điểm và tiếp tục khi quay lại. Màn chặn hiện câu hỏi mới và việc đã chọn. [Thư mục cài](../../release/attention/) · `attention-1.0.1.zip` · [Hướng dẫn cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ).

## Trên Facebook thật

Đã chạy tạm thời tệp `attention.js` lấy từ ZIP trong vùng JavaScript riêng của tab, với mục tiêu mẫu và cấu hình thử cấp trong bộ nhớ. Đã đối chiếu SHA-256 trước khi thử. Bước này kiểm tra mã hiển thị, bộ lọc và bộ chặn trên trang thật. Quyền cài đặt, kho lưu trữ, tiến trình nền và thao tác mở liên kết công việc được thử riêng trên bản cài đầy đủ trong Chromium.

- **Trang chủ được chỉ định.** News Feed Eradicator đang hiện thẻ riêng, hai lối tắt Reels vẫn bấm được và chưa có dấu hiệu Attention đang hoạt động. Khi thử mã mới, số lối tắt hiển thị giảm từ hai xuống không. Vùng bài đăng có chiều cao bằng không. Thẻ Attention có câu nhắc, tên việc và nút quay lại. Khung tạo bài và Messenger vẫn hiện. Stories đã bị tiện ích cũ ẩn từ trước nên chỉ kiểm tra độc lập việc ẩn Stories trên trang mẫu.
- **Reels trong tab thử cùng tài khoản.** Để thử lối vào qua thanh điều hướng, chỉ trong cấu hình thử này, giữ lối tắt Reels. Trước khi sửa, video có khung hình, không có URL nguồn và vẫn đứng ở 03:00. Bản mới chuyển từ 03:00 xuống 02:57 khi trình phát tải xong. Cả ba phần tử video khi ấy đều tạm dừng, tắt tiếng và bị che. Lời nhắc tiếng Việt và tên việc mẫu hiện đúng.
- **Tiêu điểm.** Lần đầu công cụ tự giả lập tiêu điểm nên không dùng số đo đó. Khi tắt giả lập trong tab thử và kiểm tra sự kiện tiêu điểm thực, bộ đếm giữ nguyên 02:36 trong hơn 6 giây, xuống 02:35 khi nhận lại tiêu điểm và dừng tiếp khi trang bị ẩn.
- **Giới hạn.** Không mở khóa để xem nội dung cá nhân. Đã đóng các tab thử, gỡ mã tạm và kiểm tra lại tab gốc. Không cài, gỡ, tắt hay đổi quyền tiện ích trong hồ sơ của người dùng. Bố cục theo tài khoản có thể thay đổi. Nếu trang thay nội dung nhưng giữ nguyên URL, trình phát, nguồn và mọi dấu hiệu nhận diện, tiện ích có thể không nhận ra video mới.

## Nguyên nhân và bản sửa

Trình phát thực gắn `MediaSourceHandle` vào `video.srcObject`. Cả `src` và `currentSrc` đều rỗng. [Mã nhận diện](../../src/video/media.ts) trước đây chỉ xét URL, khiến một video đã tải bị coi là khung trống. Bản mới đợi có siêu dữ liệu và [so sánh trực tiếp đối tượng nguồn](../../src/video/index.ts) để mỗi video phải tự chờ đủ thời gian. Luồng gọi `MediaStream` vẫn được miễn. Xem [đặc tả Media Source Extensions của W3C](https://www.w3.org/TR/media-source-2/#mediasourcehandle).

[Câu hỏi trên video](../../src/video/cover.ts) phân biệt chưa đặt mục tiêu, đang làm và đã xong. [Tám câu trên bảng tin Facebook](../../src/feeds/quotes.ts) luân phiên theo ngày. Bộ trích dẫn trên tab mới, 11 trang khác và nội dung tự nhập đều được giữ nguyên. Ảnh bên dưới là ảnh thử có dữ liệu mẫu.

[Reels tiếng Việt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.0.1/gate-vi.png) · [Reels tiếng Anh](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.0.1/gate-en.png) · [Video trong bài](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.0.1/inline-video.png) · [Bảng tin Facebook](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.0.1/facebook-feed-vi.png)

## Kiểm thử trong Chromium

Mã nguồn `6da70c5` đạt **102/102 kiểm thử Vitest** và **16/16 trường hợp riêng biệt trong Chrome for Testing**. [Kết quả từng bài](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/facebook-1.0.1-results.txt) được tổng hợp từ hai lượt chạy trên màn hình ảo riêng và lượt chạy lại nhóm bảo vệ Facebook sau khi thêm thử nghiệm cuộc gọi. Các bài trùng được tính một lần. Không có quyền mới so với bản 1.0.0.

- Trước khi sửa, [bài thử với nguồn từ worker](../../tests/e2e/media-source.spec.ts) chờ 6 giây, mong đợi còn nhiều nhất 177 giây nhưng vẫn thấy 180. Tệp WebM ban đầu có vài gói dữ liệu sai thứ tự thời gian đối với MediaSource. Đã đóng gói lại theo thứ tự được hỗ trợ và xác minh mã băm riêng của luồng hình và tiếng không đổi.
- Với nguồn mới, nút xem xuất hiện sau 181,1 giây kể từ khi gắn nguồn, gồm thời gian nạp và khoảng lấy mẫu một giây. Phải bấm mới phát có tiếng. Thay nguồn trên cùng phần tử sau khi mở khóa lập tức yêu cầu chờ lại.
- [Video có URL](../../tests/e2e/video-time.spec.ts) vẫn yêu cầu đủ 180 giây có tiêu điểm. Đã đo 183,803 giây tính từ lúc mở trang, bao gồm 3,6 giây ở tab khác. Đây là phép kiểm tra thời gian chờ bắt buộc của từng trường hợp, mỗi trường hợp chạy trọn một lần trên bản giao.
- Đã thử [cuộc gọi cạnh video trong nhóm](../../tests/e2e/protection.spec.ts) với luồng do trình duyệt tạo, không truy cập camera hay micro. Luồng gọi phát được, không bị tắt tiếng hoặc bị che, trong khi video bên cạnh vẫn khóa.
- Đã chạy `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm zip` và kiểm tra 34 tệp bằng `node scripts/package-release.mjs`. `attention-1.0.1.sha256` xác minh ZIP 4.232.015 byte. Bản 1.0.0 vẫn có trong `attention-1.0.0.zip`.
