# Vòng cung và thứ tự thao tác trong Focus

Khảo sát ngày 22/12/2026, 12 giờ 05, giờ Bangkok. Bản đích là Attention trên Chrome máy tính.

Đặt tên việc sát dưới số phút còn lại. Cho vòng cung chạy từ dưới trái lên đỉnh rồi xuống phải. Giữ một nút tạm dừng ở giữa. Đưa nút kết thúc lên trên và giữ lối thu nhỏ ở góc phải.

## Căn cứ thiết kế

- [Focus Mode](https://get.momentumdash.help/hc/en-us/articles/18836938337047-Focus-Mode) mô tả thao tác bắt đầu ở góc trên trái, hiển thị việc ưu tiên trong phiên và điều khiển kết thúc ở giữa mép trên. [Hướng dẫn tối giản](https://get.momentumdash.help/hc/en-us/articles/42025714988183-Keep-your-dashboard-minimal) giải thích cách Focus thu gọn giao diện mà vẫn giữ cấu hình cũ khi quay về.
- [Ảnh Focus với một việc cụ thể](https://momentumdash.com/img/home/demo/focus-mode.jpg) cho thấy ảnh nền mờ, nhãn giai đoạn nhỏ, đồng hồ ở giữa và tên việc dưới số phút. [Ảnh khi đang chạy](https://get.momentumdash.help/hc/article_attachments/20476375979671) có vòng cung nét tròn, cặp đầu mút dưới trái và dưới phải, nút tạm dừng viền sáng. Ước lượng theo ảnh này, đường kính khoảng 3/4 chiều cao vùng làm việc, nét rộng khoảng 1,6% đường kính. Hai đầu cách nhau gần 90 độ quanh đáy. Đây là số đo suy ra từ ảnh.
- [Pomodoro trên tab thông thường](https://get.momentumdash.help/hc/en-us/articles/360045590813-Pomodoro-Timer) có cách đổi chế độ và cài đặt bằng rê chuột. [Ảnh Pomodoro](https://get.momentumdash.help/hc/article_attachments/16600949277975) dùng thanh tiến độ thẳng. Yêu cầu vòng cung phù hợp với cách trình bày của Focus Mode.
- Hướng dẫn và ảnh lưu trữ có khác biệt về công cụ phụ. Ưu tiên tài liệu hiện hành cho vị trí dừng, dùng ảnh làm mốc hình học. Đã thử phát các video bắt đầu, kết thúc và tổng quan trong trang trợ giúp trên Chromium và Google Chrome. Trình duyệt chặn phản hồi từ máy chủ video. Không xác nhận được đường cong chuyển động hoặc thời lượng chính xác của Momentum.

## Áp dụng và đo lại

1. Giữ luồng một lần bấm, đồng hồ theo phiên đang chạy và tên việc do người dùng đặt. Thu gọn các nút ngoài vùng đọc. Nếu đã gắn tài liệu, tên việc mở lại tài liệu ấy.
2. Vẽ cung SVG riêng trên nền ảnh cục bộ của Attention. Tính tỷ lệ từ số mili giây của phiên, để Chrome vẽ liên tục giữa hai lần đổi số. Giữ bề rộng các chữ số cố định. Chỉ chuyển động khi có thay đổi, tránh dựng lại toàn trang theo từng khung hình.
3. Kiểm tra độ khớp với thời gian đã lưu, đa tab, tạm dừng, tiếp tục, nghỉ, tải lại, chuyển ngược và tùy chọn giảm chuyển động. Đo nhiều mẫu trong một giây và xem trực tiếp các bố cục ngắn, dài ở ba chiều rộng. Ghi kết quả vào [báo cáo 1.3.1](./261222-1147-review-card-focus.md).
