---
title: Facebook Reels and MediaSourceHandle
date: 2026-12-22
summary: Bộ chặn nhận đúng video không có URL và giữ ba phút riêng cho từng nguồn.
---

# Facebook Reels and MediaSourceHandle

## Điều đã bỏ sót

Bài kiểm tra cũ tải video trực tiếp nên vẫn đạt khi Facebook dùng nguồn từ worker và đồng hồ đứng ở 03:00. Tab thật cho thấy video đã có hình, cả hai URL trống và `srcObject` là một `MediaSourceHandle`. Thử lại với video và worker do trình duyệt tạo đã tái hiện chính xác lỗi này.

## Thay đổi

Chờ siêu dữ liệu và gắn từng lượt đếm vào chính đối tượng nguồn. Không tuần tự hóa đối tượng để so sánh vì hai nguồn khác nhau có thể cho cùng một chuỗi. Khi đổi nguồn, giờ chờ phải tính lại. Cuộc gọi dùng `MediaStream` vẫn giữ ngoại lệ.

Giữ câu nhắc gắt ở Facebook và tách bộ mặc định khỏi danh sách tự nhập, tab mới và các trang khác. Không lưu nội dung tài khoản, ID bài viết hoặc ảnh chụp của phiên Facebook thật vào Git.

## Cách kiểm tra về sau

Khi đổi trình phát, thử cả nguồn có URL lẫn nguồn từ worker. Đo tiêu điểm thật trên tab thử vì công cụ điều khiển trình duyệt có thể tự bật giả lập tiêu điểm. Xem [báo cáo Facebook 1.0.1](../reports/facebook-1.0.1.md).

AgentWiki publish skipped

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
