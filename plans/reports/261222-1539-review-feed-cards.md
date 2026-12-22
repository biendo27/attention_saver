# Thẻ bảng tin và thanh bên YouTube trong Attention 1.6.1

Thẻ đặt việc hôm nay và nút **Back to work** ở trung tâm vùng đọc. **Alt + Q** mở các thao tác phụ. Bộ lọc Explore trên YouTube chỉ ẩn nhóm Khám phá, giữ nguyên Kênh đăng ký khi người dùng chưa chọn ẩn.

## Kiểm tra bố cục

Trong [mô hình YouTube](../../docs/images/1.6.1/youtube.png) rộng 2159 px, cao 1419 px, phần dành cho thanh bên rộng 240 px. Tâm thẻ đo được ở (1079,5 px, 737,5 px), chính giữa vùng bên dưới thanh tìm kiếm cao 56 px. Ở 1440, 1024, 768 và 375 px, sai số hai trục đều dưới 1 px. Cột hẹp được ưu tiên giữ đủ chỗ cho nội dung.

[Bài kiểm thử thanh bên](../../tests/e2e/sites.spec.ts) tái hiện việc ẩn nhầm cả khối điều hướng trên bản cũ. Bản sửa kiểm tra riêng từng nhóm con, kể cả khi chuyển sang trang Kênh đăng ký và khi tắt lọc YouTube. Các phép đo vị trí và thao tác dùng trang mô phỏng trong Chromium. Việc đối chiếu với trang thật chỉ kiểm tra phần tử mà từng bộ lọc khớp.

## Tự đánh giá

Tổng điểm 22/24 dựa trên ảnh và kiểm thử thao tác. Chưa có thử nghiệm với người dùng.

| Tiêu chí | Điểm | Quan sát |
|---|---:|---|
| Đúng yêu cầu | 2 | [Thẻ mặc định](../../docs/images/1.6.1/goal.png) đã bỏ nút ba chấm. |
| Thứ bậc | 2 | Tên việc là dòng lớn nhất. Chỉ nút quay về làm việc dùng nền đặc. |
| Khoảng cách | 2 | [Bảng tuỳ chọn](../../docs/images/1.6.1/toolbar.png) gom bốn lệnh trên cùng nền nhạt và tách khỏi nút chính. |
| Căn hàng | 2 | Logo, tên việc, câu nhắc, tiêu đề bảng và nút chính cùng mép trái. |
| Chữ | 2 | Câu nhắc giới hạn ở 56ch và xuống dòng trong cột hẹp. |
| Màu | 2 | [Bản tối](../../docs/images/1.6.1/tools-dark.png) dùng chữ sáng và công tắc đổi cả vị trí lẫn màu. |
| Chiều sâu | 2 | Viền mảnh và nền đổi sắc phân tách các nhóm lệnh. |
| Phản hồi | 1 | Viền chỉ rõ lệnh đang chọn. Phải rê chuột lên câu hoặc xem [cài đặt](../../docs/images/1.6.1/quotes.png) mới biết phím tắt. |
| Co giãn | 1 | [Khung 375 px](../../docs/images/1.6.1/narrow.png) xếp lệnh thành một cột. Khi cửa sổ thấp và câu dài, người dùng có thể phải cuộn. |
| Tiết chế | 2 | Bảng đóng để lại tên việc, câu nhắc và một hành động chính. |
| Nội dung | 2 | [Lời nhắc theo phiên](../../docs/images/1.6.1/focus.png) dùng thời gian tập trung thực của phiên kiểm thử. |
| Chi tiết | 2 | Các biểu tượng nằm bên phải nhãn. Phím Esc được ghi cạnh Done. |
