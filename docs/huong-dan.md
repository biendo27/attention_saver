# Attention cho Chrome

**Chọn đúng một việc. Mở tab mới. Bấm Làm ngay.** Attention giữ mục tiêu ngay giữa màn hình. Các công cụ phụ chỉ mở khi bạn cần.

Xem ảnh chụp bản cài trong Chromium ở [tab mới](./images/new-tab-en.png), [chế độ tập trung](./images/focus.png), [biểu tượng tiện ích](./images/popup.png), [bộ lọc](./images/filters.png), [bảng tin Facebook](./images/1.0.1/facebook-feed-vi.png) và [màn nhắc Reels](./images/1.0.1/gate-vi.png).

## Cài trên máy này

1. Mở `chrome://extensions/` trong Chrome máy tính. Bật **Developer mode** hoặc **Chế độ dành cho nhà phát triển**.
2. Bấm **Load unpacked** hoặc **Tải tiện ích đã giải nén**, rồi chọn thư mục [release/attention](../release/attention). Đây là thư mục chứa trực tiếp `manifest.json`. Giữ nguyên thư mục này sau khi cài. [Hướng dẫn của Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
3. Mở biểu tượng mảnh ghép, ghim **Attention**, rồi bấm biểu tượng Attention. Mặc định là **English**. Chọn **Tiếng Việt** ngay tại đây nếu muốn. Nội dung bạn đã nhập giữ nguyên.
4. Bấm **Enable Facebook protection** hoặc **Bật bảo vệ Facebook** rồi cho phép Chrome truy cập Facebook. Cửa sổ nhỏ có thể tự đóng khi Chrome hỏi quyền. Mở lại biểu tượng để kiểm tra trạng thái **Đã bật bảo vệ Facebook**.
5. Mở một tab mới. Nếu Chrome hỏi có giữ trang mới của Attention, chọn giữ. Nếu Momentum đang chiếm tab mới, bạn có thể tắt Momentum ở trang tiện ích. Khi đã kiểm tra xong bộ lọc, bạn có thể tắt News Feed Eradicator để tránh hai bộ lọc tác động cùng lúc.

Nếu dùng [bản ZIP 1.0.1](../release/attention-1.0.1.zip), hãy giải nén một lần vào thư mục cố định rồi chọn thư mục chứa `manifest.json` ở bước 2. Bản ZIP và thư mục trên máy có cùng nội dung. Chỉ cài một bản.

### Cập nhật từ 1.0.0

Nếu bạn đã cài từ thư mục `release/attention` của dự án này, chỉ cần bấm **Reload** trên thẻ Attention trong `chrome://extensions/` rồi tải lại tab Facebook. Nếu bạn từng giải nén ZIP ở nơi khác, hãy giải nén bản mới vào đúng thư mục đó trước khi bấm **Reload**. Giữ nguyên hồ sơ Chrome và thư mục đã dùng để giữ dữ liệu.

## Bắt đầu công việc

- Bấm câu hỏi giữa tab mới, nhập việc cần làm và nhấn **Enter**. Có thể dán thêm địa chỉ công việc bắt đầu bằng `https://` hoặc `http://`.
- **Làm ngay** bắt đầu phiên tập trung. Nếu đã tạm dừng, thời gian còn lại được tiếp tục. Nếu đang chạy, đồng hồ được giữ nguyên. Đường dẫn đã lưu sẽ mở nếu có.
- Bấm tên việc hoặc hình bút để sửa. Dấu tròn đánh dấu hoàn thành. Bạn có thể bỏ dấu, đặt mục tiêu tiếp theo hoặc xóa mục tiêu.
- **04:00 theo giờ máy** bắt đầu ngày mới. Mục tiêu cũ hết hạn dù đã xong hay chưa. Khi Chrome không chạy, tiện ích xử lý mốc này lần đầu được đánh thức. Ghi chú, việc nhỏ, liên kết và thống kê vẫn được giữ.
- Phiên mặc định gồm **25 phút tập trung, 5 phút nghỉ**. Hết phiên, giờ nghỉ tự bắt đầu. Sau giờ nghỉ, bạn chủ động bắt đầu lần tiếp theo. Nút **Về tab mới** thu nhỏ phiên đang chạy. Muốn ngừng tính giờ hãy dùng **Tạm dừng** hoặc **Dừng**.
- **Công cụ** mở tìm kiếm bằng công cụ mặc định của Chrome, liên kết nhanh, danh sách việc, ghi chú và thống kê bảy ngày. Thống kê chỉ tính thời gian phiên tập trung chạy, bỏ thời gian tạm dừng và nghỉ. Tiện ích không theo dõi lịch sử duyệt web để đo mức độ làm việc.
- **Cài đặt** cho phép đổi tên, thời lượng, ảnh nền, đồng hồ, lời chào, trích dẫn và thời tiết. Nhấn **Lưu** sau khi sửa tên hoặc số phút. Bộ tám ảnh có sẵn trên máy luân phiên theo ngày.

## Bảng tin và video

Vào **Bảng tin và trích dẫn** từ biểu tượng tiện ích, hoặc **Cài đặt** rồi **Bộ lọc bảng tin và trích dẫn** trên tab mới. Bật từng trang và đồng ý với yêu cầu quyền tương ứng. Mở tên trang để chọn từng vùng cần ẩn và màu thẻ nhắc việc.

Có 44 vùng trên 12 trang gồm Facebook, Instagram, YouTube, Reddit, X, LinkedIn, Threads, Bluesky, Substack, GitHub, Hacker News và ABC News Australia. Các trang đều tắt khi mới cài.

- Giữ nút trên thẻ nhắc việc khoảng 1,2 giây để hiện bảng tin trong 5 phút. Trong phần cài đặt từng trang, có thể chọn 5, 15, 30 hoặc 60 phút và kết thúc sớm.
- Trên Facebook, Attention ẩn bảng tin, Stories và lối vào Reels trên thanh điều hướng lẫn thanh bên. Khung đăng bài và Messenger vẫn dùng được. Nếu thấy hai thẻ nhắc cùng lúc, hãy kiểm tra xem News Feed Eradicator có đang bật không.
- Bảng tin Facebook có tám câu hỏi thẳng và có chửi thề, luân phiên theo ngày. Danh sách tự nhập vẫn giữ nguyên. Tab mới và 11 trang còn lại dùng bộ câu cũ.
- **Tạm hiện bảng tin vẫn giữ khóa video Facebook.** Mở Reels, Watch hay đường dẫn video sẽ hiện lời nhắc thẳng. Nội dung thay theo việc hôm nay chưa chọn, đang làm hay đã xong. Video trong nhóm và trang cá nhân được che tại vị trí phát để bạn đọc nội dung xung quanh. Messenger, cuộc gọi và kết quả tìm kiếm được để riêng.
- Bấm **Quay lại làm việc** để rời trang gây xao nhãng và tiếp tục phiên. Nếu chưa có việc hoặc đã hoàn thành, tiện ích mở chỗ nhập mục tiêu.
- Mỗi video cần **180 giây** khi tab được chọn, cửa sổ có tiêu điểm và trình phát tương ứng nằm trong vùng nhìn thấy. Chuyển tab hoặc chọn thanh địa chỉ sẽ tạm dừng. Trang chỉ có ảnh bìa sẽ chờ đến khi xác định được nguồn. Mỗi lần chỉ tính cho một video.
- Khi đủ thời gian, bạn vẫn phải tự bấm **Vẫn muốn xem**. Đổi video, tải lại hoặc thay nguồn sẽ khóa lại. Nếu có nhiều video trong bài, bấm đồng hồ trên video muốn chọn để chuyển lượt chờ.
- Muốn bảng tin chỉ dùng lời nhắc riêng, thêm một danh sách trích dẫn rồi tắt bộ có sẵn. Việc này không đổi câu hỏi trên màn chặn video. Có thể nhập hoặc xuất CSV UTF-8 có hai cột `text,author`. Hãy tạo bản sao bằng nút xuất trước khi xóa danh sách.

## Quyền và dữ liệu

Mục tiêu, URL công việc, tên, ghi chú, danh sách việc, cài đặt và số phút nằm trong bộ nhớ cục bộ của tiện ích. Không có tài khoản Attention hay đồng bộ. Khi bạn bật bộ lọc, mã chạy trên trang đó nhận nội dung mục tiêu để hiển thị, trạng thái hoàn thành, ngôn ngữ, một câu nhắc và tùy chọn của chính trang. Nó không nhận URL công việc, tên, ghi chú, danh sách liên kết hay công việc khác. Người đang nhìn màn hình vẫn đọc được lời nhắc.

- Thời tiết mặc định tắt. **Tìm** thành phố yêu cầu quyền cho hai máy chủ [Open-Meteo](https://open-meteo.com/). Dịch vụ nhận tên thành phố cần tìm, sau đó nhận tọa độ của thành phố đã chọn để trả dự báo. Không cần vị trí GPS. Nhiệt độ được làm tròn, đổi đơn vị khi chọn °F. [Nguồn địa danh GeoNames](https://www.geonames.org/) và [giấy phép dữ liệu thời tiết](https://open-meteo.com/en/licence).
- Tìm kiếm chỉ gửi truy vấn khi bạn xác nhận. Mở liên kết điều hướng đến địa chỉ đã lưu. Ảnh nền, phông chữ và trích dẫn có sẵn trong bộ cài.
- Tắt công tắc của một trang để gỡ quyền của trang đó. Có thể quản lý quyền trong **Chi tiết** của Attention tại `chrome://extensions/`.
- Để cập nhật, giữ nguyên thư mục cài, cập nhật tệp và bấm **Reload** tại thẻ Attention. Tải lại những tab mạng xã hội đang mở. **Gỡ tiện ích sẽ xóa dữ liệu cục bộ của nó.** [Tài liệu Chrome về lưu trữ](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas).

## Tự kiểm tra trên tài khoản đang dùng

1. Đặt một mục tiêu ngắn kèm đường dẫn tài liệu. Kiểm tra một lần bấm **Làm ngay** và một lần **Quay lại làm việc** đều mở đúng tài liệu, giữ cùng đồng hồ.
2. Trên Facebook, kiểm tra trang chủ không hiện bảng tin, Stories và lối tắt Reels. Mở một bài viết, Messenger, tìm kiếm và một nhóm để kiểm tra các phần cần giữ.
3. Mở đường dẫn Reel. Hình cần bị che và tiếng dừng. Nhìn số giây, chuyển tab 10 giây rồi quay lại. Thời gian đã chờ phải được giữ. Kiểm tra nút xem chỉ xuất hiện sau đủ ba phút, và Reel tiếp theo lại bắt đầu từ 03:00.
4. Thử video trong nhóm, trang cá nhân và khi đang tạm hiện bảng tin. Nếu bộ lọc bỏ sót, kiểm tra quyền, tải lại trang và xem [báo cáo kiểm thử Facebook 1.0.1](../plans/reports/facebook-1.0.1.md) cùng [bản ghi xác minh trước](../plans/reports/attention-verification.md). Khi báo lỗi, ghi đường dẫn dạng chung và vùng bị sót, bỏ thông tin tài khoản.

Đã thử tạm thời mã của bản 1.0.1 trên Facebook sau đăng nhập bằng mục tiêu mẫu. Trình phát Reels bị che, dừng phát và tắt tiếng. Đồng hồ đếm khi trang có tiêu điểm. Cấu hình Chrome và các tiện ích đã cài được giữ nguyên. Facebook có thể đổi giao diện hoặc đổi nội dung mà không để lộ dấu hiệu nhận diện video mới. Xem [kết quả và giới hạn của lần thử](../plans/reports/facebook-1.0.1.md).

Để bảo trì bộ lọc hoặc đóng gói lại, xem [hướng dẫn phát triển](./development.md) và [nguồn ảnh](./credits.md).
