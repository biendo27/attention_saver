# Attention 1.0.0 · Kết quả kiểm thử ngày 21/12/2026

**Bộ cài dành cho Chrome máy tính đã được đối chiếu với mã nguồn tại `bb5d4e6`.** Xem [cách cài](../../docs/huong-dan.md), [thư mục cài trực tiếp](../../release/attention/), `attention-1.0.0.zip` và `attention-1.0.0.sha256`. Bộ cài nằm trên máy này, ngoài Git. Để tạo lại, xem [hướng dẫn phát triển](../../docs/development.md).

Điểm cần kiểm tra trên tài khoản của bạn là bố cục Facebook sau đăng nhập. Video có hình và âm thanh đã được thử trong Chromium với trang kiểm soát được. Trang Watch công khai chỉ trả biểu mẫu đăng nhập. Reddit từ chối kết nối.

## Đối chiếu với yêu cầu

| Phần đã chốt | Kết quả quan sát được |
|---|---|
| Một lần bấm để quay lại việc chính | [Tab mới](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/new-tab-en.png) đặt một việc ở giữa. Thử thêm, sửa, hoàn thành, thay việc và mở URL đã lưu. Nút trên [màn nhắc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/gate-vi.png) đưa về đúng tài liệu, tiếp tục cùng mã phiên và số giây còn lại. |
| Mục tiêu theo ngày và Pomodoro | Báo thức tiếp theo ở 04:00 theo đồng hồ máy. Khi mở lại với dữ liệu hôm trước, mục tiêu hết hạn, ghi chú và danh sách việc được giữ. [Thử nghiệm vòng đời](../../tests/e2e/lifecycle.spec.ts) chạy đủ một phút, khởi động lại tiến trình nền, kiểm tra chuyển sang giờ nghỉ và ghi đúng một phút. |
| Tiện ích tab mới | Có ảnh theo ngày, đồng hồ, lời chào theo tên, trích dẫn, thời tiết tự chọn, liên kết, tìm kiếm qua Chrome, việc nhỏ, ghi chú, tuỳ chỉnh, [chế độ tập trung](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/focus.png) và thống kê. Đã thử lưu và tải lại, mục tiêu dài, bàn phím, màn hình hẹp và dữ liệu riêng. |
| Song ngữ | Mặc định English. [Cửa sổ trên thanh công cụ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/popup.png) là nơi đổi ngôn ngữ. Đã mở cửa sổ thật trong Chrome, chuyển sang tiếng Việt và cấp quyền Facebook. Dữ liệu đã nhập không bị dịch hoặc xóa. |
| Lọc bảng tin | [44 vùng trên 12 trang](../../src/feeds/catalog.ts) đều đã được ẩn và hiện lại riêng trên trang thử. [Kiểm thử tích hợp](../../tests/e2e/sites.spec.ts) cấp quyền theo trang. Có giao diện sáng và tối, chọn vùng, bộ câu nhắc riêng, nhập và xuất CSV, tạm hiện bảng tin và kết thúc sớm. |
| Bảo vệ Facebook | [Thử nghiệm](../../tests/e2e/protection.spec.ts) bao gồm Stories, lối vào Reels, Watch, đường dẫn trực tiếp, lịch sử, đổi nguồn, video thêm muộn, [video trong bài](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/inline-video.png), nhóm, trang cá nhân và phần trò chuyện cần giữ. Tạm hiện bảng tin vẫn giữ khóa video. |
| Lưu tại máy | Bản kê khai không có quyền trang web bắt buộc. Tiến trình nền kiểm tra lệnh và ghi dữ liệu phiên bản 1. Thử đọc từ mã trên trang bị từ chối cả quyền đọc toàn bộ kho lẫn lệnh đọc trạng thái. Dữ liệu dùng cho lời nhắc không có URL công việc, ghi chú hay tên riêng trong cài đặt. |

## Các phép kiểm tra có thể chạy lại

Máy thử chạy Linux, Node.js 26.15.1, pnpm 12.30.1 và Chrome for Testing 161.0.8219.4. Các lệnh dựng và kiểm thử chạy qua `ak host gate --`. Playwright dùng màn hình ảo và hồ sơ tạm riêng. Dữ liệu minh họa trong ảnh thuộc các bài thử.

- `pnpm format:check`, `pnpm typecheck`, `pnpm build` và `pnpm zip` thành công.
- `pnpm test` đạt **99/99** trong 12 tệp. Chạy lại 29 phép thử liên quan đến ngày, thống kê và nội dung theo ngày ở múi giờ America/New_York đạt **29/29**. Đây là một tập con của 99 phép thử.
- `pnpm e2e` đạt **13/13** trong 5,2 phút trên bộ cài giải nén từ chính ZIP giao kèm. Xem [kết quả từng bài và các trang công khai](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/attention-test-results.txt).
- `node scripts/package-release.mjs` so sánh 34 tệp của bản dựng và ZIP sau giải nén, kiểm tra quyền, tám ảnh và dấu vết môi trường phát triển. So sánh độc lập hai thư mục bằng `diff -qr` và hai ZIP bằng `cmp` đều trùng khớp. `unzip -tq` và `sha256sum --check` đều đạt.
- Trong bản sao tạm, đóng gói hai lần thành công. Thử thêm tệp tự sửa hoặc thay tệp kiểm tra bằng liên kết tượng trưng đều khiến lệnh dừng và giữ nguyên dữ liệu.
- SHA-256 của bản giao là `1869c6d8408de55160310b047fe12bb13123aea3d8a8423c1acc70aca1a21114`.

## Ba phút cho một video

**Nút xem xuất hiện sau 183,995 giây tính từ khi bắt đầu mở trang**, trong đó có 3,6 giây ở tab khác. Đồng hồ không thay đổi trong khoảng rời tab và tiếp tục khi quay lại. Phép đo gồm cả thời gian mở trang và đợi trình duyệt cập nhật nút.

[Bài kiểm tra trọn ba phút](../../tests/e2e/video-time.spec.ts) dùng video WebM có tiếng và hình, đồng hồ thật và [màn khóa tiếng Anh](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/gate-en.png). Trình duyệt tắt chế độ giả lập tiêu điểm khi thử đổi tab. Trước khi bấm xem, trình phát phải dừng, bị tắt tiếng và bị che. Sau khi bấm, video chạy có âm thanh. Thay nguồn ngay trên cùng phần tử hoặc chuyển đến Reel khác phải khóa lại từ đầu.

Bài thử khác mở đồng thời hai video và đưa tiêu điểm lên thanh địa chỉ. Số giây của tab nền đứng yên, mất tiêu điểm thì cả hai dừng. Trang mới có ảnh bìa phải đợi nhận diện được nguồn. Trạng thái hiển thị và tiêu điểm là tín hiệu trình duyệt cung cấp. Tiện ích không đo ánh mắt.

## Kiểm tra trang công khai

Đã chạy `ATTENTION_BUNDLE=release/attention pnpm test:live` trên [bản cài thực tế](../../release/attention/manifest.json). Hai tác vụ quan sát và thử thời tiết hoàn tất. Kết quả dưới đây phân biệt từng trang, vì [mã quan sát](../../tests/public/live.spec.ts) vẫn ghi nhận các trang yêu cầu đăng nhập hoặc từ chối kết nối.

| Trang | Quan sát trong hồ sơ trống |
|---|---|
| YouTube | Đã ẩn các vùng khớp bảng tin, Shorts, khám phá và hai nhóm gợi ý. Thẻ nhắc hiện lên. |
| Threads, Bluesky, Substack, Hacker News | Mỗi trang có một vùng chính được ẩn và một thẻ nhắc hiển thị. |
| ABC News Australia | Đã ẩn hai khối chính, năm khối phụ và hai vùng bên. Không còn bài dạng `article` hiện trên trang chủ thử nghiệm. |
| Facebook Watch | Màn khóa hiện, năm lối tắt khớp bộ lọc bị ẩn. Có biểu mẫu đăng nhập và không có trình phát. |
| Facebook trang chủ, Instagram, X, LinkedIn | Có biểu mẫu đăng nhập hoặc chuyển đến trang đăng nhập. Chưa thấy bảng tin cá nhân. |
| GitHub | Chỉ có trang giới thiệu công khai. Chưa thử được bảng tin riêng. |
| Reddit | Trình duyệt báo `ERR_CONNECTION_REFUSED` khi mở www.reddit.com. Đã thử lại và kiểm tra bộ lọc bằng trang mẫu. |
| Open-Meteo | Đã cấp quyền, tìm Hanoi, lấy nhiệt độ và kiểm tra liên kết nguồn cùng giấy phép. |

## Quyết định và giới hạn

- Mặc định các trang và thời tiết đều tắt để bạn cấp quyền theo nhu cầu. Thời tiết chỉ dùng thành phố được chọn. Ảnh và phông chữ đi kèm để tab mới hoạt động ngoại tuyến. Xem [nguồn ảnh](../../docs/credits.md) và [thông báo thư viện](../../public/third-party-notices.txt).
- Chọn chu kỳ 25 phút làm việc và 5 phút nghỉ có thể chỉnh. Thống kê bảy ngày chỉ cộng thời gian phiên tập trung chạy. Tùy chọn tạm hiện bảng tin là 5, 15, 30 hoặc 60 phút.
- Rà soát độc lập đã dẫn đến các bản sửa nhận diện nguồn cũ, cập nhật vùng đồng thời, mục tiêu vừa đổi, làm mới lúc 04:00 khi tiến trình nền gián đoạn và bảo toàn bộ cài cũ. Vòng kiểm tra lại không còn lỗi chặn bàn giao. Việc cấp quyền được xử lý ở tiến trình nền vì Chrome có thể đóng cửa sổ tiện ích khi mở hộp thoại quyền.
- Trang thật có thể thay đổi theo tài khoản. Trình phát ngoài video HTML thông thường hoặc thay nội dung mà không đổi bất kỳ dấu hiệu nhận diện nào có thể không được phát hiện. Có [bốn bước thử trên tài khoản của bạn](../../docs/huong-dan.md#tự-kiểm-tra-trên-tài-khoản-đang-dùng). Có thể tắt riêng một bộ lọc hoặc tắt Attention ở `chrome://extensions/` để quay lại cấu hình trước.
- Phạm vi là các tính năng cá nhân đã chọn của hai tiện ích. Không tự nhập dữ liệu cũ, gỡ tiện ích cũ, đăng nhập tài khoản, đồng bộ, triển khai di động, triển khai toàn bộ Momentum Plus hoặc phát hành. Git chỉ dùng tại máy theo thỏa thuận.
- Khi cài trình duyệt thử, Playwright tự dọn hai bộ Chromium 1255 cũ. Cả hai đã được cài trả lại và xác nhận chạy phiên bản 159.0.8154.6. Hướng dẫn phát triển có cờ giữ các phiên bản sẵn có.
