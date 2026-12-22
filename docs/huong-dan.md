# Attention cho Chrome

**Chọn đúng một việc. Mở tab mới. Bấm Làm ngay.** Attention giữ mục tiêu ngay giữa màn hình. Các công cụ phụ chỉ mở khi bạn cần.

Xem ảnh bản 1.1.0 trong Chromium ở [tab mới](./images/1.1.0/new-tab-vi.jpg), [chế độ tập trung](./images/1.1.0/focus.jpg), [biểu tượng tiện ích](./images/1.1.0/popup-enabled.png), [bộ lọc](./images/1.1.0/filters-vi.png), [thẻ nhắc sáng](./images/1.1.0/feed-light.png), [thẻ nhắc tối](./images/1.1.0/feed-dark.png) và [màn nhắc Reels](./images/1.1.0/gate-vi.png).

## Cài trên máy này

1. Mở `chrome://extensions/` trong Chrome máy tính. Bật **Developer mode** hoặc **Chế độ dành cho nhà phát triển**.
2. Bấm **Load unpacked** hoặc **Tải tiện ích đã giải nén**, rồi chọn thư mục [release/attention](../release/attention). Đây là thư mục chứa trực tiếp `manifest.json`. Giữ nguyên thư mục này sau khi cài. [Hướng dẫn của Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
3. Mở biểu tượng mảnh ghép, ghim **Attention**, rồi bấm biểu tượng Attention. Mặc định là **English**. Chọn **Tiếng Việt** ngay tại đây nếu muốn. Nội dung bạn đã nhập giữ nguyên.
4. Bấm **Enable Facebook protection** hoặc **Bật bảo vệ Facebook** rồi cho phép Chrome truy cập Facebook. Cửa sổ nhỏ có thể tự đóng khi Chrome hỏi quyền. Mở lại biểu tượng để kiểm tra trạng thái **Đã bật bảo vệ Facebook**.
5. Mở một tab mới. Nếu Chrome hỏi có giữ trang mới của Attention, chọn giữ. Nếu Momentum đang chiếm tab mới, bạn có thể tắt Momentum ở trang tiện ích. Khi đã kiểm tra xong bộ lọc, bạn có thể tắt News Feed Eradicator để tránh hai bộ lọc tác động cùng lúc.

Nếu dùng [bản ZIP 1.1.0](../release/attention-1.1.0.zip), hãy giải nén một lần vào thư mục cố định rồi chọn thư mục chứa `manifest.json` ở bước 2. Bản ZIP và thư mục trên máy có cùng nội dung. Chỉ cài một bản.

### Cập nhật từ phiên bản cũ

1. Nếu cài từ [release/attention](../release/attention) trên máy này, thư mục đã được cập nhật. Nếu bạn từng giải nén ZIP ở nơi khác, hãy giải nén [ZIP 1.1.0](../release/attention-1.1.0.zip) vào đúng thư mục cũ. Giữ nguyên hồ sơ Chrome để giữ dữ liệu.
2. Mở `chrome://extensions/` và bấm **Reload** trên thẻ Attention, kể cả khi Chrome đã hiển thị phiên bản **1.1.0**. Bước này giúp Chrome nạp tiến trình nền mới.
3. Tải lại Facebook và các trang đang lọc, rồi mở tab mới. Hai bộ lọc lối tắt mới dùng quyền Facebook đã cấp.

## Bắt đầu công việc

- Bấm [câu hỏi giữa tab mới](./images/1.1.0/blank.jpg), nhập việc cần làm và nhấn **Enter** để lưu. Nhấn **Enter** lần nữa nếu muốn bắt đầu ngay. Có thể dán thêm địa chỉ công việc bắt đầu bằng `https://` hoặc `http://` trước khi lưu.
- **Làm ngay** bắt đầu phiên tập trung. Nếu đã tạm dừng, thời gian còn lại được tiếp tục. Nếu đang chạy, đồng hồ được giữ nguyên. Đường dẫn đã lưu sẽ mở nếu có.
- Bấm tên việc để sửa. Rê chuột vào vùng mục tiêu hoặc dùng **Tab** để hiện [nút hoàn thành, sửa và xóa](./images/1.1.0/goal-hover.jpg). Bạn có thể bỏ dấu hoàn thành hoặc đặt mục tiêu tiếp theo.
- **04:00 theo giờ máy** bắt đầu ngày mới. Mục tiêu cũ hết hạn dù đã xong hay chưa. Khi Chrome không chạy, tiện ích xử lý mốc này lần đầu được đánh thức. Ghi chú, việc nhỏ, liên kết và thống kê vẫn được giữ.
- Phiên mặc định gồm **25 phút tập trung, 5 phút nghỉ**. Hết phiên, giờ nghỉ tự bắt đầu. Sau giờ nghỉ, bạn chủ động bắt đầu lần tiếp theo. Nút **Về tab mới** thu nhỏ phiên đang chạy. Muốn ngừng tính giờ hãy dùng **Tạm dừng** hoặc **Dừng**.
- **Công cụ** mở tìm kiếm bằng công cụ mặc định của Chrome, liên kết nhanh, danh sách việc, ghi chú và [thống kê bảy ngày](./images/1.1.0/stats.png). Thống kê chỉ tính thời gian phiên tập trung chạy, bỏ thời gian tạm dừng và nghỉ. Tiện ích không theo dõi lịch sử duyệt web để đo mức độ làm việc.
- [Cài đặt](./images/1.1.0/settings.png) cho phép đổi tên, thời lượng, ảnh nền, đồng hồ, lời chào, trích dẫn và thời tiết. Nhấn **Lưu** sau khi sửa tên hoặc số phút. Bộ tám ảnh có sẵn trên máy luân phiên theo ngày.

## Bảng tin và video

Vào **Bảng tin và trích dẫn** từ biểu tượng tiện ích, hoặc **Cài đặt** rồi **Bộ lọc bảng tin và trích dẫn** trên tab mới. Bật từng trang và đồng ý với yêu cầu quyền tương ứng. Chọn tên trang để chỉnh màu thẻ và vùng cần ẩn. Dấu tích nghĩa là ẩn vùng đó khi bộ lọc hoạt động.

Có 46 vùng trên 12 trang gồm Facebook, Instagram, YouTube, Reddit, X, LinkedIn, Threads, Bluesky, Substack, GitHub, Hacker News và ABC News Australia. Các trang đều tắt khi mới cài.

- Giữ nút trên thẻ nhắc việc khoảng 1,2 giây để hiện bảng tin trong 5 phút. Trong phần cài đặt từng trang, có thể chọn 5, 15, 30 hoặc 60 phút và kết thúc sớm.
- Khi bật bảo vệ Facebook, mặc định Attention ẩn bảng tin, Stories và ba nhóm lối tắt trên thanh trên cùng lẫn thanh bên. Trong **Ẩn trên Facebook**, bạn có thể bỏ tích riêng **Lối tắt Reels và Watch**, **Lối tắt Marketplace** hoặc **Lối tắt Trò chơi** để hiện lại. Các ô còn lại tự dồn vào giữa thanh trên cùng. Xem ảnh [trước](./images/1.1.0/facebook-navigation-before.png) và [sau](./images/1.1.0/facebook-navigation.png) trên Facebook.
- Các liên kết Marketplace và Trò chơi trong bài viết, tin nhắn và kết quả tìm kiếm vẫn mở được. Khung đăng bài, Messenger và Nhóm vẫn dùng được. Nếu thấy hai thẻ nhắc cùng lúc, hãy kiểm tra xem News Feed Eradicator có đang bật không.
- Bảng tin Facebook có tám câu hỏi thẳng và có chửi thề, luân phiên theo ngày. Danh sách tự nhập vẫn giữ nguyên. Tab mới và 11 trang còn lại dùng bộ câu cũ.
- **Tạm hiện bảng tin vẫn giữ khóa video Facebook.** Mở Reels, Watch hay đường dẫn video sẽ hiện lời nhắc thẳng. Nội dung thay theo việc hôm nay chưa chọn, đang làm hay đã xong. Video trong nhóm và trang cá nhân được che tại vị trí phát để bạn đọc nội dung xung quanh. Messenger, cuộc gọi và kết quả tìm kiếm được để riêng.
- Bấm **Quay lại làm việc** để rời trang gây xao nhãng và tiếp tục phiên. Nếu chưa có việc hoặc đã hoàn thành, tiện ích mở chỗ nhập mục tiêu.
- Mỗi video cần **180 giây** khi tab được chọn, cửa sổ có tiêu điểm và trình phát tương ứng nằm trong vùng nhìn thấy. Chuyển tab hoặc chọn thanh địa chỉ sẽ tạm dừng. Trang chỉ có ảnh bìa sẽ chờ đến khi xác định được nguồn. Mỗi lần chỉ tính cho một video.
- Khi đủ thời gian, bạn vẫn phải tự bấm **Vẫn muốn xem**. Đổi video, tải lại hoặc thay nguồn sẽ khóa lại. Nếu có nhiều video trong bài, bấm đồng hồ trên video muốn chọn để chuyển lượt chờ.
- Muốn bảng tin chỉ dùng lời nhắc riêng, thêm một danh sách trích dẫn rồi tắt bộ có sẵn. Việc này không đổi câu hỏi trên màn chặn video. Có thể nhập hoặc xuất CSV UTF-8 có hai cột `text,author`. Hãy tạo bản sao bằng nút xuất trước khi xóa danh sách.

## Quyền và dữ liệu

Mục tiêu, URL công việc, tên, ghi chú, danh sách việc, cài đặt và số phút nằm trong bộ nhớ cục bộ của tiện ích. Không có tài khoản Attention hay đồng bộ. Khi bạn bật bộ lọc, mã chạy trên trang đó nhận nội dung mục tiêu để hiển thị, trạng thái hoàn thành, ngôn ngữ, một câu nhắc và tùy chọn của chính trang. Nó không nhận URL công việc, tên, ghi chú, danh sách liên kết hay công việc khác. Người đang nhìn màn hình vẫn đọc được lời nhắc.

- Thời tiết mặc định tắt. Bật **Thời tiết** để chọn °C hoặc °F và nhập thành phố. Chỉ khi bấm **Tìm**, Chrome mới hỏi quyền cho hai máy chủ [Open-Meteo](https://open-meteo.com/). Dịch vụ nhận tên thành phố cần tìm, sau đó nhận tọa độ của thành phố đã chọn để trả dự báo. Không cần vị trí GPS. Nhiệt độ được làm tròn. Bạn vẫn có thể xóa thành phố đã lưu khi tắt thời tiết. [Nguồn địa danh GeoNames](https://www.geonames.org/) và [giấy phép dữ liệu thời tiết](https://open-meteo.com/en/licence).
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
