# Attention cho Chrome

**Chọn đúng một việc. Mở tab mới. Bấm Làm ngay.** Attention giữ mục tiêu ngay giữa màn hình. Các công cụ phụ chỉ mở khi bạn cần.

Xem [cách nhập việc](./images/1.2.0/goal-entry.jpg), [tab mới sau khi chọn việc](./images/1.2.0/goal.jpg), [chế độ tập trung](./images/1.2.0/focus.jpg), [popup tiện ích](./images/1.2.0/popup.png), [bộ lọc](./images/1.2.0/filters.png) và [kết quả kiểm thử 1.2.0](../plans/reports/261222-0947-ux-audit-attention.md).

## Cài trên máy này

1. Mở `chrome://extensions/` trong Chrome máy tính. Bật **Developer mode** hoặc **Chế độ dành cho nhà phát triển**.
2. Bấm **Load unpacked** hoặc **Tải tiện ích đã giải nén**, rồi chọn thư mục [release/attention](../release/attention). Đây là thư mục chứa trực tiếp `manifest.json`. Giữ nguyên thư mục này sau khi cài. [Hướng dẫn của Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
3. Mở biểu tượng mảnh ghép, ghim **Attention**, rồi bấm biểu tượng Attention. Mặc định là **English**. Chọn **Tiếng Việt** ngay tại đây nếu muốn. Nội dung bạn đã nhập giữ nguyên.
4. Bấm **Enable Facebook protection** hoặc **Bật bảo vệ Facebook** rồi cho phép Chrome truy cập Facebook. Cửa sổ nhỏ có thể tự đóng khi Chrome hỏi quyền. Mở lại biểu tượng để kiểm tra trạng thái **Đã bật bảo vệ Facebook**.
5. Mở một tab mới. Nếu Chrome hỏi có giữ trang mới của Attention, chọn giữ. Nếu Momentum đang chiếm tab mới, bạn có thể tắt Momentum ở trang tiện ích. Khi đã kiểm tra xong bộ lọc, bạn có thể tắt News Feed Eradicator để tránh hai bộ lọc tác động cùng lúc.

Nếu dùng [bản ZIP 1.2.0](../release/attention-1.2.0.zip), hãy giải nén một lần vào thư mục cố định rồi chọn thư mục chứa `manifest.json` ở bước 2. Bản ZIP và thư mục trên máy có cùng nội dung. Chỉ cài một bản.

### Cập nhật từ phiên bản cũ

1. Nếu cài từ [release/attention](../release/attention) trên máy này, thư mục đã được cập nhật. Nếu bạn từng giải nén ZIP ở nơi khác, hãy giải nén [ZIP 1.2.0](../release/attention-1.2.0.zip) vào đúng thư mục cũ. Giữ nguyên hồ sơ Chrome để giữ dữ liệu.
2. Mở `chrome://extensions/`, kiểm tra **Developer mode** đang bật rồi bấm **Reload** trên thẻ Attention, kể cả khi Chrome đã hiển thị phiên bản **1.2.0**. Bước này giúp Chrome nạp tiến trình nền mới.
3. Tải lại Facebook và các trang đang lọc, rồi mở tab mới. Bản 1.2.0 dùng lại quyền đã cấp cho từng trang.

## Bắt đầu công việc

1. Bấm [dòng dưới câu hỏi](./images/1.2.0/blank.jpg), gõ việc quan trọng nhất và nhấn **Enter**. Nhấn **Enter** lần nữa hoặc bấm **Làm ngay** để bắt đầu.
2. Nếu muốn mở tài liệu khi bắt đầu, rê chuột lên tên việc hoặc dùng **Tab**. Mở [menu ••• bên phải](./images/1.2.0/goal-menu.jpg), chọn **Thêm link công việc**, dán địa chỉ `https://` hoặc `http://` và nhấn **Enter**. Mũi tên chéo trên nút **Làm ngay** cho biết có link. Rê chuột lên nút để xem tên miền.
3. Bấm tên việc để sửa. **Enter** lưu, **Esc** bỏ phần đang sửa. Bấm vòng tròn bên trái để đánh dấu hoàn thành hoặc bỏ đánh dấu. Menu **•••** cho phép sửa, gỡ link và xoá mục tiêu.
4. **04:00 theo giờ máy** bắt đầu ngày mới. Mục tiêu cũ hết hạn dù đã xong hay chưa. Nếu Chrome đang đóng, tiện ích xử lý mốc này lần đầu chạy lại. Danh sách việc, liên kết nhanh, ghi chú và thống kê vẫn còn.

### Làm việc từ danh sách

Mở **Công cụ** rồi chọn **Việc cần làm**. Gõ một việc và nhấn **Enter** để thêm. Mở [menu ••• của dòng](./images/1.2.0/task-menu.jpg) và chọn **Đặt làm việc hôm nay**. Nếu đã có mục tiêu, xác nhận thay bằng việc vừa chọn. Việc gốc vẫn ở danh sách, với dấu tích riêng. Mục tiêu mới bắt đầu với ô link trống. Nếu việc dài hơn 200 ký tự, rút gọn bản sao rồi nhấn **Enter**.

### Phiên tập trung

- Mặc định mỗi phiên gồm **25 phút tập trung và 5 phút nghỉ**. Hết phiên, giờ nghỉ tự bắt đầu. Sau giờ nghỉ bạn chủ động bắt đầu lần tiếp theo.
- Mũi tên thu nhỏ ở góc trên phải đưa bạn về tab mới. Thao tác này giữ nguyên trạng thái đồng hồ. **Tạm dừng** ngừng đếm, **Dừng** kết thúc phiên. **Quay lại làm việc** tiếp tục phiên đang có và mở tài liệu nếu đã gắn link.
- [Thống kê bảy ngày](./images/1.2.0/stats.png) chỉ cộng thời gian tập trung thực chạy. Tiện ích không đo bằng lịch sử duyệt web.

## Công cụ và phím tắt

Mở [Công cụ](./images/1.2.0/tools.jpg) rồi chọn [Phím tắt](./images/1.2.0/shortcuts.png) để xem ngay trên tab mới. Để dùng phím đơn, bấm vào nền trang nếu con trỏ đang ở thanh địa chỉ. Khi đang nhập chữ, các phím đó dành cho ô nhập.

| Phím | Thao tác |
|---|---|
| **G** | Nhập hoặc sửa mục tiêu |
| **T** | Mở danh sách việc |
| **↑** hoặc **↓** | Chọn một việc khi ô thêm đang trống hoặc con trỏ đang ở ô đánh dấu |
| **Alt + Enter** | Đặt việc đang chọn làm mục tiêu |
| **N** | Mở ghi chú tự lưu |
| **L** | Mở liên kết nhanh. Nhập địa chỉ và nhấn **Enter** để dùng tên miền làm tên, hoặc nhập tên riêng trước khi lưu |
| **F** | Xem thời gian tập trung |
| **W** | Mở thời tiết |
| **/** | Nhập truy vấn rồi nhấn **Enter** để tìm bằng công cụ mặc định của Chrome |
| **,** | Mở cài đặt |
| **?** | Xem phím tắt |
| **Esc** | Đóng menu hoặc bảng đang mở. Khi sửa mục tiêu hay một dòng, bỏ phần đang sửa |

Trong [Cài đặt](./images/1.2.0/settings.png), tên và số phút hợp lệ tự lưu khi nhấn **Enter** hoặc rời ô. Các công tắc áp dụng ngay. Tám ảnh cục bộ luân phiên theo ngày.

## Bảng tin và video

Vào **Bảng tin và trích dẫn** từ biểu tượng tiện ích, hoặc **Cài đặt** rồi **Bộ lọc bảng tin và trích dẫn** trên tab mới. Bật từng trang và đồng ý với yêu cầu quyền tương ứng. Chọn tên trang để chỉnh màu thẻ và vùng cần ẩn. Dấu tích nghĩa là ẩn vùng đó khi bộ lọc hoạt động.

Có 46 vùng trên 12 trang gồm Facebook, Instagram, YouTube, Reddit, X, LinkedIn, Threads, Bluesky, Substack, GitHub, Hacker News và ABC News Australia. Các trang đều tắt khi mới cài.

- Giữ nút trên thẻ nhắc việc khoảng 1,2 giây để hiện bảng tin trong 5 phút. Trong phần cài đặt từng trang, có thể chọn 5, 15, 30 hoặc 60 phút và kết thúc sớm.
- Khi bật bảo vệ Facebook, mặc định Attention ẩn bảng tin, **Tin** (Stories) và ba nhóm lối tắt trên thanh trên cùng lẫn thanh bên. Trong **Ẩn trên Facebook**, bạn có thể bỏ tích riêng **Lối tắt Reels và Watch**, **Lối tắt Marketplace** hoặc **Lối tắt Trò chơi** để hiện lại. Các ô còn lại tự dồn vào giữa thanh trên cùng. Xem ảnh [trước](./images/1.1.0/facebook-navigation-before.png) và [sau](./images/1.1.0/facebook-navigation.png) trên Facebook.
- Các liên kết Marketplace và Trò chơi trong bài viết, tin nhắn và kết quả tìm kiếm vẫn mở được. Khung đăng bài, Messenger và Nhóm vẫn dùng được. Nếu thấy hai thẻ nhắc cùng lúc, hãy kiểm tra xem News Feed Eradicator có đang bật không.
- Bảng tin Facebook có tám câu hỏi thẳng và có chửi thề, luân phiên theo ngày. Danh sách tự nhập vẫn giữ nguyên. Tab mới và 11 trang còn lại dùng bộ câu cũ.
- **Tạm hiện bảng tin vẫn giữ khóa video Facebook.** Mở Reels, Watch hay đường dẫn video sẽ hiện lời nhắc thẳng. Nội dung thay theo việc hôm nay chưa chọn, đang làm hay đã xong. Video trong nhóm và trang cá nhân được che tại vị trí phát để bạn đọc nội dung xung quanh. Messenger, cuộc gọi và kết quả tìm kiếm được để riêng.
- Bấm **Quay lại làm việc** để rời trang gây xao nhãng và tiếp tục phiên. Nếu chưa có việc hoặc đã hoàn thành, tiện ích mở chỗ nhập mục tiêu.
- Mỗi video cần **180 giây** khi tab được chọn, cửa sổ có tiêu điểm và trình phát tương ứng nằm trong vùng nhìn thấy. Chuyển tab hoặc chọn thanh địa chỉ sẽ tạm dừng. Trang chỉ có ảnh bìa sẽ chờ đến khi xác định được nguồn. Mỗi lần chỉ tính cho một video.
- Khi đủ thời gian, bạn vẫn phải tự bấm **Vẫn muốn xem**. Đổi video, tải lại hoặc thay nguồn sẽ khóa lại. Nếu có nhiều video trong bài, bấm đồng hồ trên video muốn chọn để chuyển lượt chờ.
- Chọn **Trích dẫn** trong cùng cửa sổ để tạo [danh sách lời nhắc](./images/1.2.0/quotes.png). Có thể nhập CSV UTF-8 gồm hai cột `text,author`. Bấm **Lưu danh sách** sau khi kiểm tra cả nhóm câu. Menu **•••** của danh sách có sửa, xuất CSV và xoá. Tắt bộ có sẵn nếu bạn chỉ muốn lời nhắc tự nhập. Câu hỏi trên màn chặn video vẫn giữ nguyên.
- Nếu lỡ bấm ra ngoài khi sửa trích dẫn, mở lại **Trích dẫn** trong cùng tab để tiếp tục. Bản nháp chưa lưu sẽ mất khi tải lại hoặc đóng tab.

## Quyền và dữ liệu

Mục tiêu, URL công việc, tên, ghi chú, danh sách việc, cài đặt và số phút nằm trong bộ nhớ cục bộ của tiện ích. Không có tài khoản Attention hay đồng bộ. Khi bạn bật bộ lọc, mã chạy trên trang đó nhận nội dung mục tiêu để hiển thị, trạng thái hoàn thành, ngôn ngữ, một câu nhắc và tùy chọn của chính trang. Nó không nhận URL công việc, tên, ghi chú, danh sách liên kết hay công việc khác. Người đang nhìn màn hình vẫn đọc được lời nhắc.

- Thời tiết mặc định tắt. Bật **Thời tiết** để chọn °C hoặc °F và nhập thành phố. Chỉ khi nhấn **Enter** trong ô thành phố hoặc bấm kính lúp, Chrome mới hỏi quyền cho hai máy chủ [Open-Meteo](https://open-meteo.com/). Dịch vụ nhận tên thành phố cần tìm, sau đó nhận tọa độ của thành phố đã chọn để trả dự báo. Không cần vị trí GPS. Nhiệt độ được làm tròn. Bạn vẫn có thể xóa thành phố đã lưu khi tắt thời tiết. [Nguồn địa danh GeoNames](https://www.geonames.org/) và [giấy phép dữ liệu thời tiết](https://open-meteo.com/en/licence).
- Tìm kiếm chỉ gửi truy vấn khi bạn xác nhận. Mở liên kết điều hướng đến địa chỉ đã lưu. Ảnh nền, phông chữ và trích dẫn có sẵn trong bộ cài.
- Tắt công tắc của một trang để gỡ quyền của trang đó. Có thể quản lý quyền trong **Chi tiết** của Attention tại `chrome://extensions/`.
- **Gỡ tiện ích sẽ xóa dữ liệu cục bộ của nó.** Xem [cách cập nhật tại chỗ](./huong-dan.md#cập-nhật-từ-phiên-bản-cũ) và [tài liệu Chrome về lưu trữ](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas).

## Tự kiểm tra trên tài khoản đang dùng

1. Đặt một mục tiêu ngắn kèm đường dẫn tài liệu. Kiểm tra một lần bấm **Làm ngay** và một lần **Quay lại làm việc** đều mở đúng tài liệu, giữ cùng đồng hồ.
2. Trên Facebook, kiểm tra trang chủ ẩn bảng tin, Stories, Reels, Marketplace và Trò chơi. Với thanh năm ô, **Trang chủ** và **Nhóm** sẽ nằm cạnh nhau ở giữa. Mở một bài viết, Messenger, tìm kiếm và một nhóm để kiểm tra các phần cần giữ.
3. Mở đường dẫn Reel. Hình cần bị che và tiếng dừng. Nhìn số giây, chuyển tab 10 giây rồi quay lại. Thời gian đã chờ phải được giữ. Kiểm tra nút xem chỉ xuất hiện sau đủ ba phút, và Reel tiếp theo lại bắt đầu từ 03:00.
4. Thử video trong nhóm, trang cá nhân và khi đang tạm hiện bảng tin. Nếu bộ lọc bỏ sót, kiểm tra quyền, tải lại trang và xem [báo cáo kiểm thử Facebook 1.0.1](../plans/reports/facebook-1.0.1.md) cùng [bản ghi xác minh trước](../plans/reports/attention-verification.md). Khi báo lỗi, ghi đường dẫn dạng chung và vùng bị sót, bỏ thông tin tài khoản.

Ở [lần kiểm tra 1.1.0](../plans/reports/261222-0905-design-facebook-navigation.md), quy tắc bố cục được thử tạm thời trên Facebook sau đăng nhập. Bản cài đầy đủ được kiểm tra trong hồ sơ riêng. [Lần thử 1.0.1](../plans/reports/facebook-1.0.1.md) đã kiểm tra trình phát Reels trên trang thật. Facebook có thể đổi giao diện hoặc đổi nội dung mà không để lộ dấu hiệu nhận diện video mới.

Để bảo trì bộ lọc hoặc đóng gói lại, xem [hướng dẫn phát triển](./development.md) và [nguồn ảnh](./credits.md).
