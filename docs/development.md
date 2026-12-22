# Phát triển Attention

Mục tiêu chính của Attention là đưa người dùng từ tab mới, bảng tin hoặc màn chặn về cùng một việc. Xem [cách cài và dùng](./huong-dan.md), [thẻ bảng tin và thanh bên YouTube 1.6.1](../plans/reports/261222-1539-review-feed-cards.md), [Focus và thẻ bảng tin 1.3.1](../plans/reports/261222-1147-review-card-focus.md), [tab mới và trích dẫn 1.3.0](../plans/reports/261222-1028-design-quotes.md), [đánh giá thao tác 1.2.0](../plans/reports/261222-0947-ux-audit-attention.md), [giao diện và thanh Facebook 1.1.0](../plans/reports/261222-0905-design-facebook-navigation.md) và [kiểm thử trình phát 1.0.1](../plans/reports/facebook-1.0.1.md). Giao diện Facebook có thể thay đổi theo thời gian và theo tài khoản.

## Dựng từ mã nguồn

Mã nguồn nằm trên nhánh `main` của [biendo27/attention_saver](https://github.com/biendo27/attention_saver). Sau khi tải mã nguồn và cài các gói phụ thuộc, chạy `pnpm release` để tạo lại bộ cài trong `release/`. Git bỏ qua thư mục này theo [cấu hình của dự án](../.gitignore).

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
- `pnpm format` định dạng mã trong dự án. Commit cả `pnpm-lock.yaml` khi thay đổi gói. Khi đổi thư viện, ảnh hoặc phông chữ, đối chiếu [nguồn ảnh và trích dẫn](./credits.md) và hai tệp thông báo đi kèm bộ cài.

### Xuất biểu tượng

Nguồn chính là [logo SVG](../public/icon/mark.svg). Khi sửa logo, dùng `rsvg-convert` để xuất lại năm tệp PNG trước khi đóng gói. Popup, thẻ bảng tin và màn chặn video dùng chung SVG. [Mã gắn logo](../src/ui/brand.ts) nhúng SVG vào thẻ và màn chặn để không phải tải ảnh từ trang đang xem. Kiểm tra cả favicon của tab mới, popup và năm kích thước PNG trong bản dựng.

```sh
for size in 16 32 48 96 128; do
  rsvg-convert -w "$size" -h "$size" public/icon/mark.svg -o "public/icon/$size.png"
done
```

## Chạy kiểm thử trình duyệt

Bộ kiểm thử dùng Chromium của Playwright, hồ sơ tạm, Xvfb và xdotool. Cần cài Xvfb, xauth, xdotool và các thư viện hệ thống của trình duyệt trên Linux. Lệnh đầu giữ lại các phiên bản Chromium khác đang có trong bộ nhớ đệm.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --no-shell
pnpm build
pnpm e2e
TZ=America/New_York pnpm exec vitest run tests/core tests/dashboard/helpers.test.ts tests/feeds/quotes.test.ts
```

Để kiểm tra bản cài, chạy `ATTENTION_BUNDLE=release/attention pnpm e2e` sau khi đóng gói. Có thể đặt `CHROMIUM_PATH` trỏ đến Chrome for Testing tương thích. Đặt `ATTENTION_SCREENSHOTS` trỏ đến một thư mục ảnh nếu cần đối chiếu giao diện.

Lệnh `pnpm e2e` khởi động trình duyệt trên màn hình ảo riêng. Trình duyệt mở hộp thoại quyền thật. Hồ sơ kiểm thử chặn phân giải tên miền để lần mở tab mới từ `chrome.search` không phụ thuộc trang kết quả thật. Playwright cung cấp các trang thử tại địa chỉ đã khai báo, biểu mẫu, video WebM có âm thanh và thao tác chuột. Hai bài chờ ba phút và phiên Pomodoro một phút chạy theo thời gian thực. Không rút ngắn thời gian trong mã sản phẩm để kiểm thử.

Lệnh `pnpm test:live` là bước riêng có truy cập mạng. Nó mở lần lượt các trang công khai bằng hồ sơ trống và thử tìm một thành phố mẫu. Đọc từng dòng `Public` để biết mã HTTP, số vùng khớp, số lần thẻ xuất hiện, số lần đổi vị trí và trạng thái phần đầu thẻ. Kiểm tra cả hộp thoại toàn trang khi thẻ không nhận được cú bấm. Một lần chạy quan sát hoàn tất vẫn có thể gặp trang đăng nhập, lỗi kết nối hoặc giao diện mới chưa khớp bộ lọc. Kiểm tra thủ công sau đăng nhập theo [hướng dẫn](./huong-dan.md).

## Thay đổi có thể bảo trì

| Cần thay đổi | Nơi thực hiện | Cách kiểm tra |
|---|---|---|
| Đồng hồ, lời chào và ảnh nền | [Thao tác tại chỗ](../src/dashboard/welcome.tsx), [nguồn và nhãn ảnh](../src/browser/photos.ts) | [Menu và nhập tên](../tests/e2e/welcome.spec.ts), [đối chiếu tám ảnh](../tests/dashboard/photos.test.ts) |
| Vòng cung và chuyển cảnh | [Vòng cung](../src/dashboard/focus-clock.tsx), [chuyển cảnh](../src/dashboard/focus-stage.tsx) | [Thời gian và chuyển tab](../tests/e2e/focus-arc.spec.ts), [đổi chiều và xuống dòng](../tests/e2e/focus-motion.spec.ts) |
| Nhập mục tiêu, chọn việc và phím tắt | [Dòng nhập](../src/dashboard/goal-editor.tsx), [danh sách](../src/dashboard/collection.tsx), [kéo thả](../src/dashboard/row-order.ts), [phím tắt](../src/dashboard/shortcuts.tsx) | [Nhập và lưu ở nhiều tab](../tests/e2e/daily-goal.spec.ts) và [thao tác trong bảng](../tests/e2e/tools.spec.ts) |
| Bảng và menu | [Hai thẻ Công cụ và Cài đặt](../src/dashboard/index.tsx), [tùy chọn](../src/dashboard/settings.tsx), [hộp thoại](../src/dashboard/panel-window.tsx), [bố trí bảng](../src/dashboard/panel-placement.ts), [menu dùng chung](../src/ui/action-menu.tsx) | [Bàn phím và cửa sổ hẹp](../tests/e2e/interface.spec.ts), [vị trí đồng hồ và bảng](../tests/e2e/panel-ux.spec.ts) |
| Mục tiêu, lưu trữ, thời gian | [Kiểu dữ liệu](../src/core/contracts.ts), [kiểm tra dữ liệu](../src/core/state-validation.ts), [khôi phục](../src/core/state-restore.ts), [đồng hồ](../src/core/state-clock.ts) | [Kiểm thử trạng thái](../tests/core/state.test.ts) và [vòng đời](../tests/e2e/lifecycle.spec.ts) |
| Trích dẫn và thẻ thay bảng tin | [Nội dung](../src/feeds/quote-library.ts), [chọn câu và CSV](../src/feeds/quotes.ts), [lịch sử từng tab](../src/background/page-quotes.ts), [thanh trên tab mới](../src/dashboard/quote-line.tsx), [thanh trên bảng tin](../src/feeds/quote-widget.ts) | [Bộ câu](../tests/feeds/quotes.test.ts), [đổi tab, ẩn, khôi phục và tải lại](../tests/e2e/quotes.spec.ts) |
| Chọn ngôn ngữ và bật bộ lọc từng trang | [Cửa sổ tiện ích](../src/entrypoints/popup/main.tsx), [đích đến của `newtab.html#feeds` và `newtab.html#quotes`](../src/entrypoints/newtab/main.tsx) | [Thanh công cụ](../tests/e2e/toolbar.spec.ts) |
| Quyền và giới hạn dữ liệu | [Xác thực nơi gửi](../src/background/messages.ts), [xử lý tuần tự](../src/background/worker.ts), [đăng ký](../src/background/scripts.ts) | [Kiểm thử nền](../tests/background/worker.test.ts) và [quyền thực tế](../tests/e2e/protection.spec.ts) |
| Bố cục một trang thay đổi | [Danh mục vùng](../src/feeds/catalog.ts) và [mẫu HTML](../tests/feeds/fixtures.ts) | [Từng vùng](../tests/feeds/regions.test.ts), [tích hợp 12 trang](../tests/e2e/sites.spec.ts) và quan sát công khai |
| Vị trí thẻ khi tải trang | [Chờ cột và tránh thanh cố định](../src/feeds/placement.ts), [gắn thẻ](../src/feeds/index.ts) | [Tải theo đợt và lớp phủ YouTube](../tests/e2e/feed-placement.spec.ts), [12 trang ở ba cỡ cửa sổ](../tests/e2e/site-cards.spec.ts) |
| Điều hướng Facebook | [Nhận diện lối tắt và căn giữa](../src/feeds/facebook-navigation.ts), [gắn và gỡ CSS](../src/feeds/index.ts) | [Đo kích thước, đổi đường dẫn, tạm hiện và khôi phục](../tests/e2e/navigation.spec.ts) |
| Khóa video | [Nhận diện](../src/video/media.ts), [điều khiển](../src/video/index.ts), [màn che](../src/video/cover.ts) | [Bộ chặn](../tests/video/guard.test.ts), [nguồn URL](../tests/e2e/video-time.spec.ts) và [nguồn từ worker](../tests/e2e/media-source.spec.ts). |
| Chế độ sáng và tối | [Tính giờ theo thành phố](../src/core/theme.ts), [áp dụng trên các trang tiện ích](../src/browser/theme.ts), [tùy chọn](../src/dashboard/theme-settings.tsx) | [Mốc chuyển ngày và đêm](../tests/core/theme.test.ts), [đổi màu trong Chrome](../tests/e2e/theme.spec.ts), [đánh thức tiến trình nền](../tests/background/worker.test.ts) |
| Ngôn ngữ và giao diện | [Tab mới](../src/dashboard/labels.ts), [bộ lọc](../src/feeds/labels.ts), [màu và kích thước](../src/ui/surfaces.css), [kiểu thẻ nhắc](../src/ui/prompt.css) và [hình nền SVG](../src/ui/landscape.ts) | [Tab mới và công cụ](../tests/e2e/dashboard.spec.ts), [bàn phím, cửa sổ hẹp và tiếng Việt](../tests/e2e/interface.spec.ts) |

Dữ liệu hiện ở phiên bản 1. Mỗi thay đổi gửi một lệnh nhỏ đến tiến trình nền. Chỉ tiến trình này ghi trạng thái ứng dụng vào `chrome.storage.local`. Ghi chú mang theo nội dung trước khi sửa để phát hiện xung đột. Mỗi lần sửa vùng chỉ gửi khóa vừa đổi. Không trả nội dung đầy đủ cho mã chạy trên trang web.

Từ 1.4.0, hồ sơ cũ thiếu `prefs.theme` được khôi phục với giá trị `system`. Chế độ `sun` dùng thành phố đã lưu, kể cả khi tắt thời tiết. Tính theo ngày mặt trời ở thành phố đó để tránh bỏ sót hai lần hoàng hôn cùng rơi vào một ngày UTC. Khi không có lần chuyển kế tiếp trong ngày cực hoặc đêm cực, tính lại vào nửa đêm UTC. Tab mới và popup tự hẹn giờ rồi kiểm tra lại khi được kích hoạt. Tiến trình nền dùng chung chuông `attention` cho lần chuyển sớm nhất, bộ đếm và mốc đổi ngày. Với lựa chọn mặc định của từng trang, chỉ gửi giá trị giao diện đã tính cho mã chạy trong trang. Giữ nguyên lựa chọn sáng hoặc tối riêng của trang.

Lệnh `move-item` xác định danh sách, mã dòng cần chuyển, mã dòng mốc và vị trí trước hoặc sau mốc. Tiến trình nền tìm hai mã trong dữ liệu mới nhất. Cách này giữ nguyên nội dung được sửa ở tab khác, thứ tự giữa các dòng còn lại và cấu trúc lưu trữ hiện tại. Khi kéo chỉ chuyển một dấu hiệu nội bộ, không chuyển tên việc hoặc URL qua vùng thả của trang khác.

Lệnh `goal` tạo hoặc thay việc và kiểm tra ngày cùng mã mục tiêu dự kiến. Lệnh `goal-edit` kiểm tra mã mục tiêu, giữ dấu hoàn thành và cấp mã mới để loại bỏ bản sửa cũ. Chọn một việc làm mục tiêu tạo bản sao tên việc. Mỗi thao tác giữ nguyên danh sách việc. Bản 1.3.2 giữ nguyên cấu trúc của khóa `attention`.

Tiến trình nền chọn câu theo tài liệu Chrome và nguồn. [Mã trên trang](../src/entrypoints/attention.ts) chỉ yêu cầu câu sau khi tìm thấy vùng thay bảng tin và tài liệu đang hiển thị. Đếm một lượt theo mã tài liệu và số thứ tự vào bảng tin trong tài liệu đó. Chuyển thẻ, đổi giao diện, dựng lại cùng cột hay bấm đổi câu đều dùng lại số này. Mở Tin nhắn không tính lượt. Quay lại bảng tin từ Tin nhắn hoặc chuyển sang bảng tin khác trên cùng trang sẽ tăng số thứ tự. [Mã đặt thẻ](../src/feeds/index.ts) so sánh đường dẫn đã chuẩn hóa, bỏ qua phần truy vấn và dấu gạch chéo cuối.

[Chọn tình huống](../src/background/quote-context.ts) chỉ áp dụng cho bộ có sẵn trên các trang được lọc. Từ lần mở thứ năm của cùng trang trong 10 phút, ưu tiên số lượt. Trước mốc đó, ưu tiên phiên tập trung đang chạy, rồi đến mục tiêu chưa hoàn thành, số lượt quay lại và cuối cùng là câu thường. [Các mẫu song ngữ](../src/feeds/context-quotes.ts) nhận một trong ba giá trị tại chỗ, gồm thời gian đã chạy, tên mục tiêu hoặc số lượt. Mã ẩn chỉ chứa tên trang, loại câu và vị trí. Không lưu tên mục tiêu trong lịch sử. Khi tiêu đề dài hơn 36 cụm ký tự, lời nhắc chỉ lấy 35 cụm đầu và dấu ba chấm. Giữ nguyên các ký tự đặc biệt do người dùng nhập.

Mỗi loại lời nhắc theo tình huống có 4 nhóm, mỗi nhóm 50 mẫu khác nhau kết hợp với [hoạt động theo trang](../src/feeds/site-actions.ts). Đổi nhóm thì đổi hoạt động cho từng mẫu. Khi dùng hết một bộ, chỉ đặt lại mã của các câu đang tham gia vòng đó. Nếu có thể, tránh lặp hoạt động hoặc mẫu của sáu lượt gần nhất. Nếu tab cũ đang hiển thị câu duy nhất còn lại, coi câu đó là đã xem để nút đổi câu vẫn hoạt động. Xem [kiểm thử nội dung](../tests/feeds/context-quotes.test.ts) và [kiểm thử Chrome](../tests/e2e/quotes.spec.ts).

Từ 1.5.0, `chrome.storage.session` giữ `quoteSlots:…` phiên bản 2 gồm các lựa chọn theo tài liệu và mã câu đã chọn trong vòng. Bản 1.6.0 bổ sung mảng thời điểm `visits` tùy chọn, lọc theo cửa sổ 10 phút tại mỗi lần mở. Với mảng của bản cũ, khởi tạo lịch sử từ các câu đang hiển thị. Trong vòng chọn, dùng SHA-256 cho mã câu tự nhập để tránh lặp toàn bộ nội dung ở từng nguồn. [Kiểm thử tiến trình nền](../tests/background/worker.test.ts) kiểm tra cả vòng 200 câu qua các lần tải lại, bấm đổi câu và khởi động lại tiến trình. Nạp lại tiện ích hoặc khởi động lại Chrome sẽ bắt đầu phiên mới.

Khi đạt 128 mục trong một nguồn, lần thêm tiếp theo dọn các tab đã đóng trước. Nếu bộ nhớ phiên tạm lỗi, tiến trình đang chạy vẫn giữ bản trong RAM. Đổi câu không ghi lại toàn bộ trạng thái ứng dụng. Trạng thái ẩn nằm trong `chrome.storage.local.quoteVisibility` phiên bản 1. Các câu do người dùng nhập được so theo nội dung đã chuẩn hóa khoảng trắng và Unicode. Nội dung hiển thị và tệp CSV vẫn theo dữ liệu tự nhập. Khi xóa một câu khỏi tất cả các danh sách, khóa ẩn tương ứng cũng được dọn.

[Thư viện tab mới](../src/feeds/quote-library.ts) giữ 18 câu nhẹ nhàng và tám mã gốc của Facebook. Mỗi trang dùng [tám câu đầu](../src/feeds/site-lines.ts) và [192 mẫu song ngữ](../src/feeds/roast-lines.ts). Thay `@` bằng một trong [20 hoạt động của trang](../src/feeds/site-actions.ts) theo chỉ số mẫu lấy dư cho 20. Tiếng Việt đứng trước tiếng Anh. Giữ nguyên thứ tự và số lượng câu đầu, mẫu và hoạt động đã phát hành để mã ẩn không trỏ sang nội dung khác. [Kiểm thử thư viện](../tests/feeds/quotes.test.ts) kiểm tra mã, độ dài và số câu phân biệt trong cả hai ngôn ngữ. Khi sửa thẻ, giữ bộ đếm video độc lập với việc có tìm thấy bảng tin hay không.

Khi đổi cấu trúc dữ liệu, tăng phiên bản và viết phép chuyển đổi cùng mẫu dữ liệu cũ trước khi nâng cấp. Giữ nguyên khóa định danh trang và vùng nếu chỉ cập nhật bộ chọn. Nếu thay khóa, bổ sung bước chuyển đổi. Dữ liệu đến từ phiên bản chưa được hỗ trợ phải được giữ nguyên. Dùng hồ sơ tạm để thử trước khi cập nhật hồ sơ sử dụng hằng ngày.

Mỗi vùng mới cần một phần tử phải ẩn và một phần tử phải giữ trong bộ mẫu. Kiểm tra cả khi đổi đường dẫn mà trang không tải lại. Nếu số trang hoặc vùng thay đổi có chủ đích, cập nhật kiểm thử tổng số, quyền tùy chọn và tài liệu cùng lần sửa. Chỉ thêm tên miền HTTPS thực sự cần thiết.

CSS ẩn vùng bảng tin ngay. ABC News, Substack và Threads thay cột do máy chủ gửi trong quá trình tải trang, nên chờ tài liệu tải xong mới đo cột. Thẻ đợi cột ổn định 200 ms (400 ms trên Threads), tài liệu đã phân tích và vùng hết trạng thái `aria-busy`. Sau tối đa một giây kể từ khi bắt đầu đo cột, thẻ tiếp tục dù trang chưa bỏ cờ bận. Chỉ gắn thẻ khi nhận xong câu nhắc. Khi đổi đường dẫn, tháo thẻ và gỡ các theo dõi kích thước cũ. Đo khoảng trống thực dưới các thanh cố định kể cả khi chúng cách nhau. Tránh theo dõi chính phần đệm do thẻ tạo ra.

Từ 1.5.0, [mã đặt thẻ](../src/feeds/index.ts) nhận kích thước cột từ `IntersectionObserverEntry.boundingClientRect`. Tránh đọc `getBoundingClientRect()` hoặc `scrollY` trong `settled`. Facebook có thể vừa đặt ảnh nền trong hàm xử lý `ResizeObserver` của trang. Ép trình duyệt tính lại bố cục lúc đó có thể khiến Chrome bỏ qua ảnh tải trước và báo `cross-world-for-csp`. [Kiểm thử Facebook](../tests/e2e/feed-placement.spec.ts) dùng WebP cục bộ, kiểm tra nhật ký Chrome, ảnh nền, bảng tin và thẻ khi tải lần đầu, quay về Trang chủ từ Tin nhắn và thêm thanh điều hướng. Trên Facebook, [phần bù chiều cao thanh điều hướng](../src/feeds/placement.ts) lấy tọa độ từ cùng một khung hình của trình duyệt. [Kiểm thử video](../tests/e2e/video-preload.spec.ts) kiểm tra lúc trang thêm trình phát và dùng ảnh nền trong cùng lượt xử lý. Attention khóa video ngay và chờ trình duyệt cập nhật bố cục trước khi đo vị trí lớp phủ.

[Vị trí thẻ](../src/feeds/placement.ts) bám theo đầu bảng tin và bù phần bị thanh điều hướng che. Từ 1.6.2, căn giữa theo chiều ngang, chừa lề trên và dưới 16 px. Giữ nguyên mép trên khi mở tuỳ chọn và để nội dung dài ra phía dưới. [CSS của thẻ](../src/feeds/card.css) giới hạn chiều rộng và lề theo cột chứa. Khi cột hẹp hoặc nội dung cao hơn vùng hiển thị, giữ thẻ trong cột và để trang cuộn tự nhiên. Theo dõi thay đổi lớp, kiểu và hướng trên các phần tử cha để đo lại khi thanh bên dịch chuyển mà chiều rộng cột vẫn giữ nguyên. [Kiểm thử trên 12 trang](../tests/e2e/site-cards.spec.ts) đo phần tử `section` bên trong Shadow DOM bằng `DOM.getBoxModel`. Đo riêng phần tử bao ngoài sẽ bỏ sót trường hợp thẻ lệch tâm.

Trên Hacker News, bảng trên máy tính rộng tối thiểu 796 px và chừa lề 8 px. Chỉ giới hạn chiều rộng thẻ theo cửa sổ. Kiểm tra cả 750 và 751 px khi trang chuyển bố cục. Không sửa chiều rộng bảng gốc.

Trên YouTube, chỉ giới hạn chiều cao của `#frosted-glass` khi có thẻ bên trong `ytd-page-manager`. Thử bố cục còn chừa 240 px cho thanh bên ở 2159 × 1419 và thay đổi chiều rộng đến 375 px. Kiểm tra cả lúc mở video, tìm kiếm và lúc tắt lọc. So sánh kết quả của `elementFromPoint` với vị trí bên trên thẻ. Chỉ nhìn kích thước hộp sẽ bỏ sót lớp trong suốt chặn thao tác.

[Thanh bên YouTube](../src/feeds/youtube-navigation.ts) có thể dùng chung một `ytd-guide-section-renderer` cho nhiều nhóm. Giới hạn bộ lọc vào nhóm con tương ứng hoặc từng dòng trong nhóm hỗn hợp. [Kiểm thử điều hướng](../tests/e2e/sites.spec.ts) phải kiểm tra các liên kết thực sự nhìn thấy ở cả bốn tổ hợp Khám phá và Kênh đăng ký. Chỉ đọc `display` của liên kết sẽ bỏ sót trường hợp phần tử cha bị ẩn.

Trên ABC News Australia, quy tắc ẩn vùng áp dụng ngay. Thẻ trích dẫn đợi tài liệu ở trạng thái `complete` để tránh can thiệp khi React đang gắn kết nội dung do máy chủ gửi. Khi sửa vị trí thẻ, chạy [kiểm thử vùng](../tests/feeds/regions.test.ts) và thử cả tải lại với bộ nhớ đệm trên trang thật. Kiểm tra mỗi lần tải chỉ có một thẻ và trang không gỡ rồi dựng lại thẻ.

Khi thay ảnh hoặc sửa lớp nền, chạy [bài kiểm tra độ tương phản](../tests/e2e/readability.spec.ts) trên bản dựng. Bài này lần lượt nạp tám ảnh ở năm kích thước, trước và sau khi chọn mục tiêu. Bài kiểm tra giữ bố cục và ẩn chữ để đo điểm sáng nhất trong vùng văn bản. Ảnh được đo ngay trong Chrome, không ghi ra đĩa. Với Focus, đo thêm ba kích thước trên nền đã làm mờ. Cập nhật cả `public/photo-credits.txt`, `docs/credits.md` và `src/browser/photos.ts` khi thay ảnh.

Vòng cung SVG dùng thời điểm kết thúc do tiến trình nền lưu. Đồng bộ lại khi trở về tab và sau khi tạm dừng. Tránh làm mờ lại toàn màn hình trên mỗi khung hình. Để đo chuyển cảnh bằng Playwright, giữ hiệu ứng `focus-progress` chạy theo thời gian thực. Tuỳ chọn chụp ảnh `animations: 'disabled'` sẽ tua tới cuối vòng cung. Dùng `capture()` của [bộ kiểm thử](../tests/e2e/browser.ts) để chụp đúng trạng thái.

Với Facebook, kiểm tra kích thước của ô chứa liên kết. Khi chỉ liên kết biến mất, ô vẫn có thể chiếm chỗ. Giới hạn quy tắc căn giữa ở danh sách điều hướng đầu trang và giữ nguyên các liên kết trong bài viết, tìm kiếm, hộp thoại và trò chuyện. So sánh bố cục khi tạm hiện với bố cục trước khi bật. Thử cả đường dẫn tương đối lẫn tuyệt đối.

Thẻ nhắc và màn chặn video dùng hai Shadow DOM đóng. [Thẻ bảng tin](../src/feeds/card.ts) có tên việc, câu nhắc và một nút hành động trên nền núi. **Alt + Q** mở và đóng [tuỳ chọn trích dẫn](../src/feeds/quote-widget.ts) khi có câu. Bỏ qua lúc nhập liệu, ghép ký tự hoặc mở hộp thoại modal. Đóng bằng phím tắt hoặc **Xong** sẽ trả tiêu điểm về vị trí trước đó. Khi bấm ra ngoài, giữ tiêu điểm ở nơi người dùng vừa chọn. Thao tác tạm hiện chỉ ở [cài đặt bộ lọc](../src/feeds/settings.tsx). Mã trên trang web không gửi được lệnh tạm dừng. Màn chặn toàn trang dùng `dialog.showModal()` để giữ bàn phím trong màn chặn. Với video trong bài, chỉ che vùng phát để người dùng vẫn thao tác được với phần còn lại của trang.

Màn chặn dùng thời gian đơn điệu và một trình phát được chọn. Khi ảnh bìa xuất hiện trước nguồn, hoặc trình duyệt còn nhớ địa chỉ nguồn đã bị bỏ, thời gian chờ phải đứng yên. Trên Reels, `video.srcObject` có thể là `MediaSourceHandle` và cả hai trường URL đều trống. Chỉ bắt đầu đếm khi có siêu dữ liệu, so sánh trực tiếp đối tượng nguồn qua từng lần kiểm tra và đặt lại khi đổi đối tượng. Giữ ngoại lệ `MediaStream` cho cuộc gọi. [Đặc tả Media Source Extensions](https://www.w3.org/TR/media-source-2/#mediasourcehandle). Luôn thử thay nguồn trên cùng một phần tử video, chuyển tab, thu hồi quyền và thao tác trong Messenger sau khi sửa phần này.
