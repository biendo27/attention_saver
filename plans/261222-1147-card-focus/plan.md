---
title: "Attention / Stable feed cards and Focus transitions"
status: completed
created: 2026-12-22
branch: main
---

# Attention 1.3.1

## Mục tiêu

Ổn định thẻ trên cả 12 trang, tránh phần đầu trang cố định và lớp phủ riêng trên YouTube, khôi phục giao diện thẻ cũ, bỏ thao tác nhấn giữ tạm dừng và làm mượt lúc chuyển sang hoặc rời Focus. Giữ dữ liệu, quyền, cách chọn trích dẫn, đường tắt làm việc và khóa video 180 giây.

## Thiết kế

- Giao diện sản phẩm cho Chrome máy tính. Người mở Facebook theo thói quen cần nhìn thấy ngay tên việc và một đường quay lại. Cảm giác yên, rõ và quen.
- Lấy [thẻ sáng](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/feed-light.png) và [thẻ tối](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.1.0/feed-dark.png) làm mẫu. Nền giấy, mặt trời và các lớp núi xanh có sẵn. Trên cùng là nhãn nhỏ, tên việc lớn, sau đó là câu hỏi. Giữ thao tác trích dẫn trong menu phụ. Chỉ còn một nút ở cuối.
- Màu tiết chế. Dùng lại màu giấy gần oklch(98.7% 0.004 130), mực oklch(25% 0.03 174) và xanh thông oklch(38% 0.065 177) của thẻ cũ. Giữ biến màu tối và vòng tiêu điểm trong CSS dùng chung.
- Hệ chữ sans của Attention, tiêu đề 26–40 px, trích dẫn 15–17 px, nhãn 12 px và nút cao ít nhất 44 px. Tab mới dùng Inter Variable cục bộ.
- Theo [Focus Mode](https://get.momentumdash.help/hc/en-us/articles/18836938337047-Focus-Mode), giữ việc dưới đồng hồ và thu gọn công cụ. Liên kết hai trạng thái bằng chuyển động của tên việc, đổi đồng hồ sang đếm ngược và làm dịu nền. Hỗ trợ giảm chuyển động, thao tác nhanh và chuyển ngược. Độ biến đổi 2/10, chuyển động 4/10, mật độ 2/10.

## Kiểm chứng

- [x] Đo trước khi sửa, tái hiện tải lại nhiều giai đoạn, lớp che cố định và chuyển đổi Focus tức thì.
- [x] Khôi phục thẻ, sửa thời điểm và vị trí hiển thị, bỏ nút giữ 5 phút lẫn lệnh tạm dừng từ trang. Giữ cấu hình tạm hiện bảng tin trong tiện ích.
- [x] Chuyển Focus hai chiều, không khởi động lại mỗi giây và không chặn thao tác.
- [x] Kiểm tra tải theo giai đoạn ở 12 trang, cả khi thanh trên đổi kích thước, đổi đường dẫn trong cùng tab và thu hẹp cửa sổ. Ghi riêng kết quả trên trang thật và trang dựng lại.
- [x] Theo [nghiên cứu Focus](../reports/261222-1200-research-momentum-focus.md), làm vòng cung tiến độ 270 độ, đếm số mượt, xử lý tạm dừng, tiếp tục và khôi phục khi mở lại.
- [x] Mở rộng [bố cục Momentum](../reports/261222-1207-research-momentum-dashboard.md) theo yêu cầu mới. Giữ các lối vào ở bốn góc, cùng ngôn ngữ hình ảnh cho cửa sổ tác vụ, liên kết, ghi chú, thời tiết, thống kê, tùy chỉnh và bộ lọc. Giữ vùng làm việc chính tĩnh và các phím tắt cũ. Giữ thẻ núi và thông điệp rút gọn.
- [x] Đối chiếu thao tác kéo thả danh sách trong hướng dẫn Momentum. Đổi thứ tự công việc và liên kết bằng chuột hoặc bàn phím, không thêm nút thường trực. Giữ nguyên nội dung và dữ liệu ở các tab khác.
- [x] Kiểm tra Substack và Threads khi tập lệnh trên trang thật tải chậm. Mở rộng kiểm thử cột tạm trên Chrome và kiểm tra hồi quy cả 12 trang.
- [x] Kiểm thử mã, trình duyệt, ảnh và cài đặt nâng cấp, rà soát độc lập.
- [x] Cập nhật hướng dẫn, bằng chứng và bộ cài cục bộ. Không sửa hồ sơ Chrome cá nhân hay phát hành ra ngoài.

[Báo cáo bàn giao](../reports/261222-1147-review-card-focus.md) · [Bản ghi kiểm thử](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-1147-tests-attention-1.3.1.txt)
