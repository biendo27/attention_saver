---
title: "Attention / Momentum dashboard and quote rotation"
status: completed
created: 2026-12-22
branch: main
---

# Attention 1.3.0

Bản đầu lấy bố cục, cỡ chữ và thao tác từ [tab mới Momentum](https://get.momentumdash.help/hc/en-us/articles/360003766113-Quick-Start-Guide), [Daily Goal](https://get.momentumdash.help/hc/en-us/articles/360012256274-Daily-Goal) và [ảnh dashboard](https://get.momentumdash.help/hc/en-us/articles/115007780748-How-Momentum-works). Lấy quy tắc chọn và quản lý câu từ [News Feed Eradicator](https://github.com/jordwest/news-feed-eradicator/blob/main/src/shared/quote-widget.tsx).

## Thiết kế

- **Sản phẩm** dành cho một người dùng Chrome máy tính, mở nhiều tab khi làm việc. Cảm giác mong muốn là sáng, yên và quen thuộc.
- **Bố cục** giữ đồng hồ, lời chào và mục tiêu trên cùng một trục giữa. Các công cụ mở từ góc tương ứng. Ảnh phong cảnh chiếm toàn cửa sổ. Giữ nội dung song ngữ, thói quen Enter và đường quay lại công việc.
- **Màu** tiết chế. Chữ trắng oklch(100% 0 0), lớp tối cục bộ oklch(17% 0.01 250), nền bảng oklch(23% 0.008 250) trong mờ, điểm nhấn sáng oklch(96% 0.005 250).
- **Chữ** dùng hệ sans gần Helvetica Neue theo ảnh mẫu, với Inter Variable cục bộ có dấu Việt. Mốc 1440 × 900 dùng đồng hồ khoảng 168 px, lời chào 50 px, câu hỏi 34 px, việc đã chọn 38 px, trích dẫn 16 px và nút ở góc 14 px. Hiệu chỉnh theo ảnh Chrome.
- **Dấu hiệu nhận biết** là đồng hồ luôn ở giữa, công cụ mờ dần ra mép ảnh, cửa sổ tối mờ chỉ hiện khi cần. Lề góc 16–22 px, đường nhập trắng 2 px, viền bảng 10–14 px, điều khiển 44 px. Độ biến đổi 2/10, chuyển động 2/10, mật độ 2/10. Giảm chuyển động theo cài đặt hệ thống.
- **Giữ nguyên** dữ liệu cá nhân và quyền, ảnh cục bộ, một lần bấm để làm ngay, mốc 04:00, khóa 180 giây từng video, giọng nhắc riêng trên Facebook và ngôn ngữ chỉ đổi từ biểu tượng tiện ích.

## Triển khai và kiểm chứng

- [x] Ghi nhận lỗi khi tải lại tab và bảng tin trên 1.2.0, thêm kiểm thử hồi quy.
- [x] Chọn câu ngẫu nhiên mỗi lần mở trang từ danh sách đang bật. Không lặp ngay khi có từ hai câu khác nhau. Đổi thủ công, bỏ qua câu không muốn thấy, cho phép bật lại và giữ nguồn riêng trên Facebook.
- [x] Dựng lại tab mới cùng các bảng góc theo ảnh của Momentum, đối chiếu sau khi gõ, chốt việc, mở việc, tập trung và chỉnh cấu hình ở nhiều kích thước.
- [x] Đối chiếu thẻ trên trang công khai, sửa việc gắn thẻ quá sớm khi ABC News Australia tải lại và kiểm tra lại với danh sách hai câu.
- [x] Chạy kiểm thử đơn vị và trình duyệt trong hồ sơ riêng, thử nâng cấp và xác nhận dữ liệu còn nguyên. Dựng và kiểm tra bộ cài trước khi cập nhật thư mục ổn định. Giữ nguyên ZIP 1.2.0 để quay lại.
- [x] Cập nhật hướng dẫn, ảnh và báo cáo. Xác minh bộ cài, đường dẫn và trạng thái Git cục bộ.

Xem [báo cáo và ảnh](../reports/261222-1028-design-quotes.md), [kết quả từng bài thử](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-1028-tests-attention-1.3.0.txt) và [cách cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ).
