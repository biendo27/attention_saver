---
title: Attention for Chrome 1.0.0
date: 2026-12-21
summary: "Kiểm tra thao tác quay về mục tiêu, quyền từ thanh công cụ và ba phút chờ video bằng Chromium."
---

# Attention for Chrome 1.0.0

## Sự cố đáng nhớ

Trong trang thử thông thường, cấp quyền Facebook chạy đúng. Khi mở cửa sổ thật từ thanh công cụ, hộp thoại quyền của Chrome có thể đóng cửa sổ tiện ích trước lúc lưu công tắc. Chuyển yêu cầu sang tiến trình nền, xác thực nơi gọi và thử lại với hộp thoại Chrome thật đã giải quyết tình huống này.

Một phần tử video có thể giữ địa chỉ nguồn cũ khi chỉ còn ảnh bìa. Đồng hồ phải chờ dấu hiệu của video mới. Bài thử thay nguồn, đổi tab và bấm xem dùng thời gian thực để bắt lỗi mà đồng hồ giả khó thể hiện.

## Quyết định

Một nơi duy nhất ghi dữ liệu có phiên bản, mỗi lần chỉ cập nhật một vùng. Các trang web chỉ nhận dữ liệu cần cho lời nhắc. Khi tiến trình nền bị gián đoạn lúc đổi ngày, lần làm mới cũ bị thay thế không được tính là đã thành công.

## Khi cần sửa một trang

Đối chiếu bố cục sau đăng nhập với danh mục vùng và thêm trường hợp giữ nguyên nội dung lân cận trước khi đổi bộ chọn. Xem [báo cáo bản cài](../reports/attention-verification.md) để biết kết quả theo từng trang và các giới hạn còn lại.

AgentWiki publish skipped

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
