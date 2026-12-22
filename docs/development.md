# Phát triển Attention

Mục tiêu chính của Attention là đưa người dùng từ tab mới, bảng tin hoặc màn chặn về cùng một việc. Xem [cách cài và dùng](./huong-dan.md), [đánh giá thao tác 1.2.0](../plans/reports/261222-0947-ux-audit-attention.md), [giao diện và thanh Facebook 1.1.0](../plans/reports/261222-0905-design-facebook-navigation.md) và [kiểm thử trình phát 1.0.1](../plans/reports/facebook-1.0.1.md). Giao diện Facebook có thể thay đổi theo thời gian và theo tài khoản.

## Dựng từ mã nguồn

Bản này dùng WXT, Manifest V3, TypeScript, React và CSS. Phiên bản đã kiểm tra là Node.js 26.15.1 và pnpm 12.30.1 trên Linux. Chrome tối thiểu được khai báo trong [cấu hình WXT](../wxt.config.ts). Các lệnh sau chạy ở thư mục gốc.

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

Khi làm việc trong môi trường AgentKit của dự án, dùng `ak host gate --` trước lệnh cài đặt, dựng hoặc kiểm thử.

- `pnpm dev` mở môi trường phát triển của WXT. Để đánh giá hành vi thực tế, dùng bản dựng sản xuất.
- `pnpm zip` tạo gói ZIP cho Chrome trong `.output`.
- `pnpm release` chạy bước ZIP, giải nén, so sánh từng tệp với bản dựng, kiểm tra quyền và ghi bộ cài vào `release/attention`, kèm ZIP và SHA-256. Cần lệnh `unzip`. Thư mục này được giữ nguyên đường dẫn khi cập nhật. Lệnh dừng nếu bộ cài đã được sửa bên ngoài. Giữ bản chỉnh sửa đó ở nơi an toàn trước khi xử lý một thư mục có thay đổi.
- Nếu cài bằng `release/attention`, sau khi dựng lại hãy nhấn **Reload** trên thẻ tiện ích trong `chrome://extensions/`. Tải lại các trang được lọc. Giữ nguyên hồ sơ và đường dẫn đã dùng. Không cần gỡ bản đang cài.
- `pnpm format` định dạng mã trong dự án. Commit cả `pnpm-lock.yaml` khi thay đổi gói. Khi đổi thư viện, ảnh hoặc phông chữ, đối chiếu [nguồn ảnh](./credits.md) và hai tệp thông báo đi kèm bộ cài.

## Chạy kiểm thử trình duyệt

Bộ kiểm thử dùng Chromium của Playwright, hồ sơ tạm, Xvfb và xdotool. Cần cài Xvfb, xauth, xdotool và các thư viện hệ thống của trình duyệt trên Linux. Lệnh đầu giữ lại các phiên bản Chromium khác đang có trong bộ nhớ đệm.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --no-shell
pnpm build
pnpm e2e
TZ=America/New_York pnpm exec vitest run tests/core tests/dashboard/helpers.test.ts tests/feeds/quotes.test.ts
```

Để kiểm tra bản cài, chạy `ATTENTION_BUNDLE=release/attention pnpm e2e` sau khi đóng gói. Có thể đặt `CHROMIUM_PATH` trỏ đến Chrome for Testing tương thích. Đặt `ATTENTION_SCREENSHOTS` trỏ đến một thư mục ảnh nếu cần đối chiếu giao diện.

Lệnh `pnpm e2e` khởi động trình duyệt trên màn hình ảo riêng. Trình duyệt mở hộp thoại quyền thật. Playwright cung cấp các trang thử tại địa chỉ đã khai báo, biểu mẫu, video WebM có âm thanh và thao tác chuột. Hai bài chờ ba phút và phiên Pomodoro một phút chạy theo thời gian thực. Không rút ngắn thời gian trong mã sản phẩm để kiểm thử.

Lệnh `pnpm test:live` là bước riêng có truy cập mạng. Nó mở lần lượt các trang công khai bằng hồ sơ trống và thử tìm một thành phố mẫu. Đọc từng dòng `Public` để biết mã HTTP, số vùng khớp và số thẻ hiển thị. Một lần chạy quan sát hoàn tất vẫn có thể gặp trang đăng nhập, lỗi kết nối hoặc giao diện mới chưa khớp bộ lọc. Kiểm tra thủ công sau đăng nhập theo [hướng dẫn](./huong-dan.md).

## Thay đổi có thể bảo trì

| Cần thay đổi | Nơi thực hiện | Cách kiểm tra |
|---|---|---|
| Nhập mục tiêu, chọn việc và phím tắt | [Dòng nhập](../src/dashboard/goal-editor.tsx), [danh sách](../src/dashboard/collection.tsx), [phím tắt](../src/dashboard/shortcuts.tsx) | [Nhập và lưu ở nhiều tab](../tests/e2e/daily-goal.spec.ts) và [thao tác trong bảng](../tests/e2e/tools.spec.ts) |
| Bảng và menu | [Hộp thoại](../src/dashboard/panel-window.tsx), [bố trí bảng](../src/dashboard/panel-placement.ts), [menu dùng chung](../src/ui/action-menu.tsx) | [Bàn phím và cửa sổ hẹp](../tests/e2e/interface.spec.ts) |
| Mục tiêu, lưu trữ, thời gian | [Kiểu dữ liệu](../src/core/contracts.ts), [kiểm tra dữ liệu](../src/core/state-validation.ts), [khôi phục](../src/core/state-restore.ts), [đồng hồ](../src/core/state-clock.ts) | [Kiểm thử trạng thái](../tests/core/state.test.ts) và [vòng đời](../tests/e2e/lifecycle.spec.ts) |
| Quyền và giới hạn dữ liệu | [Xác thực nơi gửi](../src/background/messages.ts), [xử lý tuần tự](../src/background/worker.ts), [đăng ký](../src/background/scripts.ts) | [Kiểm thử nền](../tests/background/worker.test.ts), [thanh công cụ](../tests/e2e/toolbar.spec.ts) và [quyền thực tế](../tests/e2e/protection.spec.ts) |
| Bố cục một trang thay đổi | [Danh mục vùng](../src/feeds/catalog.ts) và [mẫu HTML](../tests/feeds/fixtures.ts) | [Từng vùng](../tests/feeds/regions.test.ts), [tích hợp 12 trang](../tests/e2e/sites.spec.ts) và quan sát công khai |
| Điều hướng Facebook | [Nhận diện lối tắt và căn giữa](../src/feeds/facebook-navigation.ts), [gắn và gỡ CSS](../src/feeds/index.ts) | [Đo kích thước, đổi đường dẫn, tạm hiện và khôi phục](../tests/e2e/navigation.spec.ts) |
| Khóa video | [Nhận diện](../src/video/media.ts), [điều khiển](../src/video/index.ts), [màn che](../src/video/cover.ts) | [Bộ chặn](../tests/video/guard.test.ts), [nguồn URL](../tests/e2e/video-time.spec.ts) và [nguồn từ worker](../tests/e2e/media-source.spec.ts). |
| Ngôn ngữ và giao diện | [Tab mới](../src/dashboard/labels.ts), [bộ lọc](../src/feeds/labels.ts), [popup](../src/entrypoints/popup/main.tsx), [màu và kích thước](../src/ui/surfaces.css), [kiểu thẻ nhắc](../src/ui/prompt.css) và [hình nền SVG](../src/ui/landscape.ts) | [Tab mới và công cụ](../tests/e2e/dashboard.spec.ts), [bàn phím, cửa sổ hẹp và tiếng Việt](../tests/e2e/interface.spec.ts) |

Dữ liệu hiện ở phiên bản 1. Mỗi thay đổi gửi một lệnh nhỏ đến tiến trình nền. Chỉ tiến trình này ghi trạng thái ứng dụng vào `chrome.storage.local`. Ghi chú mang theo nội dung trước khi sửa để phát hiện xung đột. Mỗi lần sửa vùng chỉ gửi khóa vừa đổi. Không trả nội dung đầy đủ cho mã chạy trên trang web.

Lệnh `goal` tạo hoặc thay việc và kiểm tra ngày cùng mã mục tiêu dự kiến. Lệnh `goal-edit` kiểm tra mã mục tiêu, giữ dấu hoàn thành và cấp mã mới để loại bỏ bản sửa cũ. Chọn một việc làm mục tiêu tạo bản sao tên việc. Mỗi thao tác giữ nguyên danh sách việc. Dữ liệu lưu trữ không đổi cấu trúc trong 1.2.0.

Khi đổi cấu trúc dữ liệu, tăng phiên bản và viết phép chuyển đổi cùng mẫu dữ liệu cũ trước khi nâng cấp. Giữ nguyên khóa định danh trang và vùng nếu chỉ cập nhật bộ chọn. Nếu thay khóa, bổ sung bước chuyển đổi. Dữ liệu đến từ phiên bản chưa được hỗ trợ phải được giữ nguyên. Dùng hồ sơ tạm để thử trước khi cập nhật hồ sơ sử dụng hằng ngày.

Mỗi vùng mới cần một phần tử phải ẩn và một phần tử phải giữ trong bộ mẫu. Kiểm tra cả khi đổi đường dẫn mà trang không tải lại. Nếu số trang hoặc vùng thay đổi có chủ đích, cập nhật kiểm thử tổng số, quyền tùy chọn và tài liệu cùng lần sửa. Chỉ thêm tên miền HTTPS thực sự cần thiết.

Khi thay ảnh hoặc sửa lớp nền, chạy [bài kiểm tra độ tương phản](../tests/e2e/readability.spec.ts) trên bản dựng. Bài này lần lượt nạp tám ảnh ở bốn kích thước, trước và sau khi chọn mục tiêu. Bài kiểm tra giữ bố cục và ẩn chữ để đo điểm sáng nhất trong vùng văn bản. Ảnh được đo ngay trong Chrome, không ghi ra đĩa.

Với Facebook, kiểm tra kích thước của ô chứa liên kết. Khi chỉ liên kết biến mất, ô vẫn có thể chiếm chỗ. Giới hạn quy tắc căn giữa ở danh sách điều hướng đầu trang và giữ nguyên các liên kết trong bài viết, tìm kiếm, hộp thoại và trò chuyện. So sánh bố cục khi tạm hiện với bố cục trước khi bật. Thử cả đường dẫn tương đối lẫn tuyệt đối.

Thẻ nhắc và màn chặn video dùng chung kiểu chữ và đường núi trong Shadow DOM. Màn chặn toàn trang dùng `dialog.showModal()` để giữ bàn phím trong màn chặn. Với video trong bài, chỉ che vùng phát để người dùng vẫn thao tác được với phần còn lại của trang.

Màn chặn dùng thời gian đơn điệu và một trình phát được chọn. Khi ảnh bìa xuất hiện trước nguồn, hoặc trình duyệt còn nhớ địa chỉ nguồn đã bị bỏ, thời gian chờ phải đứng yên. Trên Reels, `video.srcObject` có thể là `MediaSourceHandle` và cả hai trường URL đều trống. Chỉ bắt đầu đếm khi có siêu dữ liệu, so sánh trực tiếp đối tượng nguồn qua từng lần kiểm tra và đặt lại khi đổi đối tượng. Giữ ngoại lệ `MediaStream` cho cuộc gọi. [Đặc tả Media Source Extensions](https://www.w3.org/TR/media-source-2/#mediasourcehandle). Luôn thử thay nguồn trên cùng một phần tử video, chuyển tab, thu hồi quyền và thao tác trong Messenger sau khi sửa phần này.
