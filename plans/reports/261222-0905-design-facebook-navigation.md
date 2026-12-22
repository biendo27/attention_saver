# Attention 1.1.0 · Thanh điều hướng Facebook và giao diện · 22/12/2026

**Trang chủ và Nhóm nằm cạnh nhau, chính giữa thanh Facebook.** Ba ô Reels, Marketplace và Trò chơi thu về 0 px. Mục tiêu và nút **Làm ngay** là hai phần chính trên tab mới. [Cập nhật tại chỗ](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ) · `attention-1.1.0.zip` · [Kết quả từng bài](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-0905-tests-attention-1.1.0.txt)

## Đo trên Facebook sau đăng nhập

Hai ảnh chụp cùng một vùng thanh điều hướng trên `web.facebook.com`. Chỉ thử tạm thời CSS điều hướng rồi gỡ đi. Không đổi cấu hình hồ sơ Chrome cá nhân, không lưu nội dung tài khoản.

![Trước khi sửa, ô Reels trống vẫn chiếm chỗ](../../docs/images/1.1.0/facebook-navigation-before.png)

![Sau khi sửa, hai ô còn lại nằm giữa thanh](../../docs/images/1.1.0/facebook-navigation.png)

- Lúc đầu, liên kết Reels đã biến mất nhưng ô chứa vẫn rộng 129,59 px và cao 56 px. Marketplace dùng đường dẫn `/marketplace/`, Trò chơi dùng `/gaming/play/`.
- Sau khi áp dụng [quy tắc mới](../../src/feeds/facebook-navigation.ts), hai ô còn lại rộng 129,59 px mỗi ô, cách nhau 8 px. Tâm của cả cặp lệch 0 px so với tâm thanh rộng 2.195 px. Ở thanh bên, hàng Marketplace từ 56 px xuống 0 px và Nhóm giữ nguyên 56 px.
- Trong trình duyệt thử, [bài kiểm tra điều hướng](../../tests/e2e/navigation.spec.ts) đo lại ở các độ rộng 375, 768, 1.440 và 2.210 px. Bài kiểm tra đổi trang, tạo lại thanh, hiện lại từng mục, tạm dừng rồi tắt bộ lọc. Các liên kết trong bài, tìm kiếm, trò chuyện và hộp thoại vẫn dùng được.

## Bản cài và dữ liệu

Bản cài có 34 tệp. Nội dung thư mục đã giải nén khớp với ZIP và bản dựng. Ngoài số phiên bản, manifest trùng với 1.0.1. `attention-1.1.0.sha256` dùng để kiểm tra tệp tải về.

Trong một hồ sơ riêng, đã cài 1.0.1, nhập dữ liệu mẫu, cấp quyền Facebook và thay tệp bằng 1.1.0 tại cùng đường dẫn. Lúc mở Chrome lại, số phiên bản mới đã hiện nhưng phản hồi từ tiến trình nền còn thiếu hai lựa chọn mới. Bấm **Reload** trên thẻ Attention đã giải quyết việc này. Mục tiêu, URL, ghi chú, ngôn ngữ, quyền, màu thẻ và lựa chọn ẩn Tin được giữ nguyên. Cả hai mục mới được bật ở lần tải trang đầu tiên sau đó.

## Thiết kế và kiểm chứng

Thiết kế hướng tới một thao tác để quay lại việc hôm nay. Giữ tám ảnh nền cục bộ, đưa đồng hồ lên góc, dùng chữ Inter trên trang tiện ích và phông sẵn có trên trang web. Hai nét nghiêng và dãy núi dùng chung cho thẻ nhắc và màn chặn. Nền xanh đậm, chữ sáng và điểm nhấn ấm hỗ trợ cả buổi tối. Các lựa chọn của từng trang nằm riêng trong cài đặt.

Đã sửa chữ quá nhỏ trong cửa sổ tiện ích, tăng khoảng cách từ nút đến dãy núi và thu gọn thiết lập thời tiết. Đã sửa lỗi nhả chuột sau thao tác nhấn giữ có thể kích hoạt ngay nút hiện lại. Sau khi lưu mục tiêu, Enter bắt đầu phiên. Escape đóng bảng công cụ và trả tiêu điểm về nút mở. Escape trên màn chặn vẫn giữ khóa video.

| Tiêu chí tự đánh giá | Điểm | Điều quan sát được |
|---|---|---|
| Đúng mục tiêu | 2 | [Tab mới](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/new-tab-vi.jpg) đặt một việc ngay trước mắt. |
| Thứ tự chú ý | 2 | [Màn chặn](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/gate-vi.png) dành dòng lớn nhất cho việc đã chọn và chỉ làm nổi nút quay lại. |
| Khoảng cách | 2 | [Thẻ sáng](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/feed-light.png) tách nội dung, thao tác và hình nền. |
| Căn chỉnh | 2 | [Thống kê](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/stats.png) căn phải số phút, dùng chung thang đo cho bảy ngày. |
| Chữ | 2 | [Cửa sổ tiện ích](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/popup-enabled.png) có nút 14 px và hiển thị đủ dấu tiếng Việt. |
| Màu và độ tương phản | 2 | [Thẻ tối](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/feed-dark.png) phân biệt hai nút bằng cả màu nền lẫn hình dáng. |
| Chiều sâu và hình khối | 2 | [Bộ lọc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/filters-vi.png) dùng một bảng nổi và làm mờ ảnh phía sau. |
| Trạng thái | 2 | [Khi chưa đặt việc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/blank.jpg) có chỗ nhập rõ ràng. [Khi rê chuột](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/goal-hover.jpg) hiện các nút phụ. |
| Co giãn | 1 | [Bảng hẹp](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/filters-narrow.png) đưa tùy chọn xuống dưới tên trang. [Khung 320 × 180](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/reel-320.png) có thể phải cuộn với mục tiêu dài. |
| Chi tiết thừa | 2 | [Cài đặt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/settings.png) giấu ô tìm thành phố khi chưa dùng thời tiết. |
| Nội dung | 2 | [Màn nhắc hẹp](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/reel-375.png) giữ câu hỏi thẳng, việc đã nhập và nút hành động. |
| Độ hoàn thiện | 2 | [Phiên tập trung](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/focus.jpg) có số đều chiều rộng và vạch tiến độ. |

Tự đánh giá 23/24. [Bài đo ảnh nền](../../tests/e2e/readability.spec.ts) chạy trên 32 tổ hợp ảnh và kích thước với mục tiêu mẫu bằng tiếng Anh. Độ tương phản thấp nhất của nhãn phía trên mục tiêu là 5,31 trên 1. Thử riêng [bản tiếng Anh](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/new-tab-en.jpg) và [bộ lọc sáng](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/filters-open.png). Kiểm tra bố cục ở 375 × 812, 768 × 1.024 và 1.440 × 900 không có cảnh báo.

## Phạm vi kiểm thử

Mã nguồn `44f2484` đạt **106/106 bài Vitest**, **22/22 bài Playwright** và một lượt lấy thời tiết trực tiếp. Đã kiểm tra định dạng, kiểu TypeScript và bản dựng sản xuất. Lượt đầu phát hiện bài thống kê còn tìm dấu phân cách cũ. Bài thay thế kiểm tra tiêu đề hiển thị, đủ bảy ngày và giá trị sau một phút chạy thật.

Video dùng `MediaSourceHandle` cần 180,183 giây trước khi có thể bấm xem. Video có URL cần 184,114 giây, gồm 3,6 giây ở tab khác. Cả hai đều đòi hỏi bấm xác nhận và khóa lại khi đổi nguồn. Mỗi trường hợp được tính một lần.

Bản đầy đủ chạy trong Chrome for Testing với hồ sơ riêng. Bài kiểm tra 46 vùng trên 12 trang dùng cấu trúc HTML mẫu, quyền Chrome thật và thử gỡ từng quyền. Phép thử thời tiết dùng dịch vụ Open-Meteo thật với truy vấn mẫu Hà Nội. Ảnh giao diện ngoài hai ảnh thanh điều hướng đều dùng dữ liệu mẫu.

Facebook có thể thay đổi đường dẫn hoặc bố cục theo tài khoản. Không xác nhận mọi biến thể giao diện. Phép thử video lần này dùng trình phát có nguồn URL và nguồn từ worker trong hồ sơ thử. Xem [lần kiểm tra Reels thật trước đây](./facebook-1.0.1.md) để biết giới hạn nhận diện video.
