# Review Attention 1.3.2

Tab mới giữ đồng hồ, lời chào và mục tiêu ở giữa. Hai góc trái chỉ còn nút bắt đầu và bánh răng. Popup cho biết có bao nhiêu trang đang lọc, cho phép bật từng trang và đổi ngôn ngữ ngay ở hàng đầu.

## Ba việc nên ưu tiên tiếp theo

Các tình huống dưới đây được tái hiện trên 1.3.1 trong hồ sơ Chrome thử nghiệm. Bản 1.3.2 giữ nguyên ba phần xử lý này. Các trang web dùng dữ liệu thử cục bộ, không dùng tài khoản cá nhân.

1. **Ưu tiên cao nhất · Chỉ tính thời gian khi video nằm trong vùng nhìn thấy.** Đặt video 640 × 360 trong khung cuộn cao 360 px, dưới khoảng trống 420 px. Trình duyệt báo tỷ lệ giao nhau bằng 0 nhưng sau khoảng 5,6 giây, bộ đếm đã đi từ 03:00 xuống 02:55. [Hàm tính diện tích](../../src/video/media.ts#L60) chỉ cắt theo cửa sổ. Nên tính cả các lớp cuộn cha. Kiểm thử cần giữ nguyên 03:00 khi video khuất, rồi đếm tiếp khi video xuất hiện đủ diện tích.
2. **Tránh ghi đè công việc giữa hai tab.** Cùng mở sửa một dòng ở hai tab. Lưu ở tab thứ hai, rồi lưu bản nháp cũ ở tab thứ nhất. Bản cũ ghi đè nội dung vừa lưu. [Thao tác lưu công việc](../../src/core/state.ts#L80) có thể kiểm tra nội dung trước lúc sửa tương tự ghi chú. Nếu có xung đột, giữ bản nháp và cho người dùng chọn.
3. **Quay lại đúng tài liệu đang làm.** Khi đã mở tài liệu từ mục tiêu, bấm Quay lại làm việc từ bảng tin có thể mở thêm bản thứ hai ở cùng địa chỉ. Nội dung chưa lưu chỉ hiện trong tab ban đầu. Nên [ưu tiên tab đã mở từ phiên](../../src/background/worker.ts#L12) khi vẫn xác định được đúng tài liệu bằng quyền hiện có. Giữ cách mở liên kết hiện tại khi tab đã đóng hoặc chuyển trang.

## Quyết định giao diện

Ảnh popup và bảng công cụ đã được cập nhật theo logo mới ở bản 1.4.0.

- Bánh răng mở [Công cụ](../../docs/images/1.4.0/tools.png) trước để truy cập tìm kiếm, công việc, ghi chú và liên kết trong một bảng. Phím dấu phẩy mở thẳng [Cài đặt](../../docs/images/1.4.0/settings.png).
- Khi chưa bật bộ lọc, popup mời [chọn trang](../../docs/images/1.4.0/popup-first.png). Khi đã bật, số đang lọc và số [tạm dừng](../../docs/images/1.4.0/popup-paused.png) được đếm riêng. Hai trang trong ảnh là Facebook và YouTube của hồ sơ thử.
- Ba ô cài đặt [co theo giá trị](../../docs/images/1.3.2/fields.png) và có cùng mép phải. Tên dài chỉ rút gọn khi xem. Có thể rê chuột để đọc đủ hoặc di chuyển con trỏ khi sửa. Giới hạn 60 ký tự và quy tắc lưu được giữ nguyên.
- Đã sửa lỗi khi nhấn Esc rồi nhấn lại Alt+Enter quá nhanh trong Công việc. Trước đây, phím thứ hai có thể thay mục tiêu ngay. [Kiểm thử thao tác liên tiếp](../../tests/e2e/tools.spec.ts#L68) xác nhận mục tiêu cũ được giữ đến khi người dùng đồng ý.

## Tự đánh giá hình ảnh

Điểm do người thực hiện tự đánh giá từ ảnh và thao tác trên Chrome, chưa có thử nghiệm với người dùng. Tổng cộng 22/24.

| Tiêu chí | Điểm | Quan sát |
|---|---:|---|
| Đúng yêu cầu | 2 | [Tab mới](../../docs/images/1.3.2/ready.jpg) thoáng, yên và quen thuộc. Góc dưới phải trống. |
| Thứ bậc | 1 | Lời chào còn nổi hơn mục tiêu. Có thể thử giảm cỡ lời chào khi đã chọn việc. |
| Khoảng cách | 2 | Bảng Công cụ tách phần tìm kiếm, danh sách và hàng chuyển thẻ. |
| Căn hàng | 2 | Ba ô cài đặt có mép phải trùng nhau khi nhập tên ngắn và dài. |
| Chữ | 2 | [Bản tiếng Việt](../../docs/images/1.3.2/vi-ready.jpg) hiển thị rõ dấu và phân biệt được giờ, lời chào, tên việc. |
| Màu | 2 | [Danh sách trang](../../docs/images/1.4.0/popup-sites.png) dùng cả màu và vị trí nút gạt để thể hiện trạng thái. |
| Bề mặt | 2 | Bảng nhỏ dùng chung góc bo và nền tối, không che toàn bộ ảnh. |
| Phản hồi | 2 | [Khi chưa có việc](../../docs/images/1.3.2/empty.jpg) có câu hỏi. [Khi rê chuột](../../docs/images/1.3.2/hover.jpg) có ô hoàn thành và menu sửa. |
| Cửa sổ hẹp | 2 | [Tên dài ở 320 px](../../docs/images/1.3.2/settings-narrow.png) vẫn chừa khoảng trống với nhãn. Cả hàng có thể bấm. |
| Tiết chế | 2 | Không còn lối tắt công việc và ghi chú lặp ở góc dưới phải. |
| Nội dung | 2 | [Popup](../../docs/images/1.4.0/popup-vi.png) thể hiện phạm vi lọc bằng số trang thực tế và tách hai lối vào trình chỉnh sửa. |
| Khả năng nhận biết | 1 | Khung ngắm có thể bị hiểu là mở toàn màn hình. Nên thử đo xem người mới có tìm được nút bắt đầu trước khi đổi biểu tượng. |

Kiểm tra bố cục ở 375 × 812, 768 × 1024 và 1440 × 900 không phát hiện lỗi hay cảnh báo. Đã thử popup ở 312 × 320, kiểm tra thao tác bàn phím, quyền từng trang và việc tự cập nhật khi hết tạm dừng. Xem [kiểm thử cài đặt](../../tests/e2e/panel-ux.spec.ts) và [kiểm thử popup](../../tests/e2e/toolbar.spec.ts).

Kiểm tra kiểu dữ liệu, định dạng và 121 kiểm thử đơn vị đều đạt. Các lượt chạy riêng trên Chrome bao phủ 68 kịch bản trong 19 tệp, gồm hai lượt chờ video 180 giây thực. Một lượt chạy tổng bị ngắt, các nhóm còn lại và các phần đã sửa được chạy riêng. Chưa kiểm tra trên tài khoản đăng nhập thực tế.
