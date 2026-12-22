# Attention · Đánh giá thao tác và cửa sổ nổi · 22/12/2026

**Attention 1.2.0 đã sẵn sàng.** Nhập việc ngay dưới câu hỏi, nhấn Enter để chốt và nhấn Enter lần nữa để bắt đầu. Nếu đã có việc trong danh sách, chọn qua menu hoặc nhấn T, dùng phím mũi tên rồi nhấn Alt + Enter. Xem [hướng dẫn cập nhật](../../docs/huong-dan.md), [thư mục cài](../../release/attention) và `attention-1.2.0.zip`.

## Kết quả đo trên Chrome

| Luồng | 1.1.0 | 1.2.0 |
|---|---|---|
| Nhập mục tiêu ở 1440 × 900 | [Vùng nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/prior-editor.jpg) tăng từ 186 lên 323 px. | Vùng nhập cao 108 px cả [khi trống](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/blank.jpg) lẫn [lúc gõ](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal-entry.jpg). |
| Mở Công cụ | [Hộp thoại giữa màn hình](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/prior-tools.jpg) rộng 474 và cao 431 px. | [Bảng 302 × 299 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/tools.jpg) nằm trên nút vừa bấm. |
| Bấm biểu tượng tiện ích | Popup cao 279 px. | [Popup cao 230 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/popup.png) giữ lựa chọn ngôn ngữ, bảo vệ Facebook và đường vào bộ lọc. |
| Sửa một câu trích dẫn ở 375 × 812 | Nội dung dài hơn vùng hiển thị 867 px. | [Bảng trích dẫn 347 × 400 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/quotes.png) vừa cửa sổ với một câu. |

**Ba điểm đã sửa sau khi xem ảnh** gồm bỏ phần đầu trang rỗng khi đồng hồ ở giữa, đổi hướng mở menu khi sát đáy và phân biệt nút mở tài liệu bằng mũi tên chéo kèm tên miền khi rê chuột. Bản đầu của phép đo bố cục có sáu cảnh báo về ô lưới rỗng. Bản cuối có 0 lỗi, 0 cảnh báo ở 375 × 812, 768 × 1024 và 1440 × 900.

## Kiểm chứng

Xem [kết quả từng bài trên mã nguồn 59c4f5e](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-0947-tests-attention-1.2.0.txt). Mỗi trường hợp chỉ tính một lần.

- Định dạng, TypeScript, bản dựng và ZIP đều đạt. Vitest qua 107/107 bài trong 13 tệp. Chạy lại riêng 31 bài với múi giờ New York cũng đạt.
- Playwright qua 33/33 bài trong ba lượt độc lập trên Chrome for Testing 161, Linux. Có kiểm tra phiên Pomodoro một phút, đổi ngày, quyền của 12 trang, 46 vùng ẩn, căn giữa điều hướng Facebook, đổi ngôn ngữ khi đang gõ và sửa mục tiêu từ hai tab. Tra cứu Hà Nội qua Open-Meteo thật cũng thành công.
- [Đo độ tương phản](../../tests/e2e/readability.spec.ts) qua 64 tổ hợp gồm tám ảnh, bốn kích thước và hai trạng thái. Tỷ lệ thấp nhất của câu hỏi là 6,34∶1 và của nhãn trên mục tiêu là 5,74∶1.
- Một lượt thử bản trung gian bị hệ thống dừng. Ở bản bàn giao, [video có URL](../../tests/e2e/video-time.spec.ts) đợi 184,124 giây, gồm 3,6 giây rời tab. [Video đổi nguồn trên cùng trình phát](../../tests/e2e/media-source.spec.ts) đợi 180,236 giây. Cả hai đều cần người dùng bấm mới phát và đều khóa lại khi đổi video.
- Đã đối chiếu 34 tệp giữa bản thử và bản giao. `attention-1.2.0.sha256` khớp với ZIP. Ngoài số phiên bản, manifest trùng với 1.1.0. Cả 11 bài chạy lại từ thư mục bàn giao đều qua.

Trong hồ sơ thử, Chrome tắt tiện ích khi nạp lại bản giải nén lúc chế độ nhà phát triển đang tắt. Sau khi bật chế độ này và bấm **Reload**, bản 1.2.0 giữ mã tiện ích, quyền Facebook, các vùng đã chọn và toàn bộ dữ liệu người dùng mẫu của bản 1.1.0. Nhấn **G** để sửa tên việc rồi **Enter** vẫn giữ dấu hoàn thành cùng link công việc.

## Tự đánh giá qua ảnh

Tổng 23/24 điểm. Mỗi tiêu chí được chấm từ 0 đến 2 dựa trên ảnh và thao tác, chưa có khảo sát người dùng.

| Tiêu chí | Điểm | Bằng chứng |
|---|---|---|
| Đúng yêu cầu | 2 | [Màn nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/entry-en.jpg) yên tĩnh, gọn và trực tiếp. |
| Thứ bậc | 2 | [Khi chốt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal.jpg), tên việc chiếm vị trí của đồng hồ và chỉ một hành động nổi bật. |
| Khoảng cách | 2 | [Cài đặt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/settings.png) tách tên, thời lượng và công tắc thành ba nhóm. |
| Căn chỉnh | 2 | [Phím tắt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/shortcuts.png) đặt tên lệnh và phím ở hai mép cố định. |
| Kiểu chữ | 2 | [Tiếng Anh](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal-en.jpg) và [tiếng Việt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal.jpg) cùng phân cấp chữ, có đủ khoảng cho dấu. |
| Màu | 2 | [Menu mục tiêu](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal-menu.jpg) phân biệt thao tác xoá bằng cả chữ, biểu tượng và màu. |
| Độ nổi và hình khối | 2 | [Menu từng việc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/task-menu.jpg) tách khỏi danh sách nhờ viền mảnh và lớp nền riêng. |
| Trạng thái | 2 | [Đường nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/goal-entry.jpg) đổi màu khi gõ. [Phiên đang chạy](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/focus.jpg) thay lời chào bằng thời gian và điều khiển phiên. |
| Cửa sổ hẹp | 2 | [Ở 375 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/narrow.jpg), mục tiêu xuống dòng và dịch lên, giữ nút bắt đầu phía trên bảng. |
| Tiết chế | 2 | [Màn đầu](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/blank.jpg) bỏ ô link, giờ đặt lại và cặp nút lưu, hủy. |
| Câu chữ | 1 | [Bảng lọc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/filters.png) dùng tên riêng cho từng vùng. Tên “Tin” khá ngắn và vẫn có thể được hiểu là bản tin hoặc tin nhắn. |
| Chi tiết | 2 | [Thống kê](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.2.0/stats.png) xếp các số thẳng cột và thể hiện thời gian dưới một phút. |

## Giới hạn

Chrome tối thiểu theo manifest là 120. Bản 1.2.0 được kiểm tra trong hồ sơ riêng. Kiểm thử Facebook và các vùng lọc dùng trang mẫu có cấu trúc kiểm soát được, chưa xác nhận lại trong tài khoản Facebook cá nhân với bản này. Phím tắt cần tab nhận bàn phím. Bản nháp danh sách trích dẫn tồn tại trong tab đến khi tải lại, nên vẫn có nút lưu danh sách cho thao tác thay hàng loạt.

## Định hướng trước khi sửa

| Quyết định | Lựa chọn |
|---|---|
| Sản phẩm | Giữ phong cách của Attention cho Chrome máy tính và đối chiếu thao tác với [Daily Goal](https://get.momentumdash.help/hc/en-us/articles/360012256274-Daily-Goal), [Tasks](https://get.momentumdash.help/hc/en-us/articles/360012371413-Tasks) và [phím tắt](https://get.momentumdash.help/hc/en-us/articles/360012256874-Keyboard-shortcuts) của Momentum. |
| Ngữ cảnh | Khi đang cố bắt tay vào một việc, mỗi lựa chọn không liên quan đều khiến người dùng phải dừng lại. |
| Bố cục | Một câu hỏi và dòng nhập cố định. Đưa công cụ nhỏ về góc vừa bấm. Giữ bảng rộng cho cấu hình nhiều trang. |
| Màu | Tiết chế. Nền tối oklch(25% 0.025 175), chữ oklch(98% 0.007 150), điểm nhấn oklch(90% 0.08 165). Dùng lại bảng màu sáng của tiện ích. |
| Chữ và hình | Inter Variable, khác biệt theo cỡ và độ đậm. Đường nhập mảnh, nút chính có mũi tên, bộ biểu tượng cùng nét. |
| Mức độ | Biến đổi 3/10, chuyển động 2/10, mật độ 2/10 tại mục tiêu và 5/10 tại bảng phụ. |
| Giữ nguyên | Reset lúc 04:00, khóa 180 giây có tiêu điểm, quyền theo trang, dữ liệu cục bộ và lựa chọn ngôn ngữ tại biểu tượng tiện ích. |

## Hiện trạng 1.1.0

Đã mở tab mới, nhập và kiểm tra mục tiêu, bắt đầu và dừng phiên, sửa tên, mở bộ lọc, trình sửa trích dẫn, tìm kiếm, việc nhỏ, liên kết, ghi chú, thống kê và popup trên hồ sơ riêng. Kích thước cửa sổ gồm 1440 × 900, 768 × 1024, 375 × 812. Popup dùng khung riêng 320 × 380.

| Ưu tiên | Phát hiện có thể lặp lại | Thay đổi dự kiến |
|---|---|---|
| Cao · thao tác | Ở 1440 px, bấm vào câu hỏi làm vùng mục tiêu tăng từ 186 lên 323 px. Ô URL, giờ xóa và hai nút hiện đồng loạt. | Giữ câu hỏi và đường nhập đứng yên. Enter xác nhận và Escape hủy phần đang sửa. |
| Cao · dữ liệu | Ở cả ba kích thước, đổi tên rồi bấm ra ngoài làm mất thay đổi. Các hộp chọn cùng bảng lại lưu ngay. | Lưu từng trường hợp lệ và chỉ nêu lỗi ở trường cần sửa. |
| Cao · thao tác | Sửa một việc cho thấy hai bản của cùng một dòng, thêm cặp nút lưu và hủy. | Sửa ngay tại hàng, gõ liên tiếp bằng Enter. Chỉ hiện hành động khác trong menu. |
| Vừa · điều hướng | Một bảng tìm kiếm và bốn công cụ chiếm hộp thoại 474 × 431 px chính giữa màn hình. | Dùng bảng gọn trên nút mở, có phím tắt, giữ vị trí khi chuyển công cụ. |
| Vừa · bố cục | Ở cửa sổ 375 px, mở trình nhập trích dẫn trong bộ lọc cần cuộn thêm 867 px. | Tách danh sách câu khỏi lựa chọn theo trang, vẫn dùng chung một cửa sổ. |
