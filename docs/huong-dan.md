# Attention cho Chrome

Gõ việc quan trọng nhất ở giữa tab mới. Nhấn **Enter** để lưu, rồi **Enter** lần nữa để làm ngay.

Xem tab mới bằng [tiếng Việt](./images/1.3.2/vi-ready.jpg) hoặc [tiếng Anh](./images/1.3.2/ready.jpg).

## Cài trên máy này

1. Mở `chrome://extensions/` trong Chrome máy tính. Bật **Developer mode** hoặc **Chế độ dành cho nhà phát triển**.
2. Bấm **Load unpacked** hoặc **Tải tiện ích đã giải nén**, rồi chọn thư mục [release/attention](../release/attention). Đây là thư mục chứa trực tiếp `manifest.json`. Giữ nguyên thư mục này sau khi cài. [Hướng dẫn của Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
3. Bấm biểu tượng mảnh ghép, ghim **Attention** rồi mở tiện ích. Dùng menu thả xuống cạnh tên Attention để đổi từ [English](./images/1.4.0/popup.png) sang [Tiếng Việt](./images/1.4.0/popup-vi.png). Nội dung bạn đã nhập giữ nguyên.
4. Bấm [Chọn trang cần lọc](./images/1.4.0/popup-first.png) (**Choose sites to filter**) để mở [danh sách 12 trang](./images/1.4.0/popup-sites.png). Ví dụ, bật công tắc **YouTube** rồi cấp quyền khi Chrome hỏi. Nếu cửa sổ tự đóng, mở lại Attention để kiểm tra dòng **Đang lọc 1 trang** (**Filtering 1 site**).
5. Mở một tab mới. Nếu Chrome hỏi có giữ trang mới của Attention, chọn giữ. Nếu Momentum đang chiếm tab mới, bạn có thể tắt Momentum ở trang tiện ích. Khi đã kiểm tra xong bộ lọc, bạn có thể tắt News Feed Eradicator để tránh hai bộ lọc tác động cùng lúc.

Nếu dùng [bản ZIP 1.6.2](../release/attention-1.6.2.zip), hãy giải nén một lần vào thư mục cố định rồi chọn thư mục chứa `manifest.json` ở bước 2. Bản ZIP và thư mục trên máy có cùng nội dung. Chỉ cài một bản.

### Cập nhật từ phiên bản cũ

1. Nếu cài từ [release/attention](../release/attention) trên máy này, thư mục đã được cập nhật. Nếu bạn từng giải nén ZIP ở nơi khác, hãy giải nén [ZIP 1.6.2](../release/attention-1.6.2.zip) vào đúng thư mục cũ. Giữ nguyên hồ sơ Chrome để giữ dữ liệu.
2. Mở `chrome://extensions/`, kiểm tra **Developer mode** đang bật rồi bấm **Reload** trên thẻ Attention, kể cả khi Chrome đã hiển thị phiên bản **1.6.2**. Bước này giúp Chrome nạp tiến trình nền mới.
3. Tải lại Facebook và các trang đang lọc, rồi mở tab mới. Bản 1.6.2 dùng lại quyền đã cấp cho từng trang. Không cần gỡ bản đang dùng.

Dấu cam cạnh logo trên [thẻ Attention trong Chrome](./images/1.6.2/extension.png) cho biết tiện ích được cài từ thư mục đã giải nén. Bản 1.6.0 thay đổi cách đo thanh điều hướng và video trên Facebook để tránh cảnh báo `cross-world-for-csp` khi trang vừa tải ảnh nền. Nếu muốn kiểm tra lại, sau khi bấm **Reload**, vào **Errors** của Attention và bấm **Clear all** để xóa các bản ghi cũ. Nhấn **F5** trên Facebook, vào Tin nhắn rồi quay về Trang chủ và kiểm tra xem có cảnh báo mới hay không.

## Bắt đầu công việc

Góc trên trái chỉ có một nút hình khung ngắm. Khi [chưa có mục tiêu](./images/1.3.2/empty.jpg), nút này có tên **Tập trung**.

1. Bấm dòng dưới câu hỏi, gõ việc rồi nhấn **Enter**. Đồng hồ và lời chào vẫn ở giữa. Nhấn **Enter** lần nữa hoặc bấm nút **Làm ngay** ở góc trên trái để bắt đầu.
2. Nếu muốn mở tài liệu khi bắt đầu, rê chuột lên tên việc hoặc dùng **Tab**. Mở [menu ••• bên phải](./images/1.6.0/goal-menu.jpg), chọn **Thêm link công việc**, dán địa chỉ `https://` hoặc `http://` và nhấn **Enter**. Rê chuột lên nút **Làm ngay** để kiểm tra tên miền trước khi mở.
3. Bấm tên việc để sửa. **Enter** lưu, **Esc** bỏ phần đang sửa. [Rê chuột lên tên việc](./images/1.3.2/hover.jpg) để thấy ô đánh dấu bên trái và menu **•••** bên phải. Sau khi tích xong, mở menu và chọn **Đặt mục tiêu khác** nếu muốn làm tiếp. Bạn có thể bỏ dấu tích để quay lại việc vừa xong.
4. **04:00 theo giờ máy** bắt đầu ngày mới. Mục tiêu cũ hết hạn dù đã xong hay chưa. Nếu Chrome đang đóng, tiện ích xử lý mốc này lần đầu chạy lại. Danh sách việc, liên kết nhanh, ghi chú và thống kê vẫn còn.

Bạn cũng có thể mở **•••** ở tên việc và chọn **Bắt đầu tập trung**. Nếu đang có phiên, chọn **Quay lại làm việc** để tiếp tục phiên đó.

### Làm việc từ danh sách

Nhấn **T** hoặc bấm bánh răng ở góc dưới trái, rồi chọn **Công việc** trong [Công cụ](./images/1.4.0/tools.png). Gõ một việc và nhấn **Enter** để thêm. Nhấp đúp tên việc để sửa tại chỗ. Nhấn **Enter** để lưu hoặc **Esc** để bỏ sửa. Bấm ô vuông bên trái để đánh dấu xong.

Muốn đổi thứ tự, kéo tên [công việc](./images/1.3.1/task-order.png) hoặc [liên kết](./images/1.3.1/link-order.png) đến vạch chỉ vị trí mới rồi thả. Nhấn **Esc** trong lúc kéo để hủy. Bạn cũng có thể nhấn **Tab** tới ô đánh dấu hoặc liên kết rồi dùng **Alt + ↑/↓**.

Mở [menu ••• của dòng](./images/1.6.0/task-menu.jpg) và chọn **Đặt làm việc hôm nay**. Nếu đã có mục tiêu, xác nhận thay bằng việc vừa chọn. Việc gốc vẫn ở danh sách, với dấu tích riêng. Mục tiêu mới bắt đầu với ô link trống. Nếu việc dài hơn 200 ký tự, rút gọn bản sao rồi nhấn **Enter**.

### Phiên tập trung

- Mặc định mỗi phiên gồm **25 phút tập trung và 5 phút nghỉ**. Hết phiên, giờ nghỉ tự bắt đầu. Sau giờ nghỉ bạn chủ động bắt đầu lần tiếp theo.
- [Vòng cung](./images/1.6.0/focus.jpg) cho biết phần thời gian đã qua. Số ở giữa là thời gian còn lại. Bấm [Tạm dừng](./images/1.6.0/paused.jpg) bên dưới tên việc để giữ nguyên cả hai, rồi **Tiếp tục** khi sẵn sàng. Nếu đã gắn link, bấm tên việc trong Focus để mở lại tài liệu.
- Nút vuông ở giữa mép trên kết thúc phiên. Mũi tên thu nhỏ ở góc trên phải đưa bạn về tab mới. Bấm đồng hồ nhỏ dưới tên việc để phóng to lại mà vẫn giữ trạng thái tạm dừng. Khi thu nhỏ phiên, nút ở góc trên trái đổi thành **Quay lại làm việc**. Bấm nút này để tiếp tục phiên và mở tài liệu nếu đã gắn link.
- Số phút góc trên phải tính cho hôm nay. Bấm vào đó để xem [thống kê bảy ngày](./images/1.3.1/stats.png). Chỉ thời gian thực sự tập trung được cộng vào thống kê. Tiện ích không đo bằng lịch sử duyệt web.

## Giao diện sáng và tối

Trên tab mới, nhấn **,** để vào [Cài đặt](./images/1.4.0/settings.png), rồi chọn **Giao diện**.

- **Theo hệ thống** là mặc định. Khi bạn đổi chế độ trên máy, Attention đổi theo ngay cả khi tab đang mở.
- **Theo mặt trời** dùng [giao diện sáng](./images/1.4.0/dashboard-light.jpg) từ bình minh và [giao diện tối](./images/1.4.0/dashboard-dark.jpg) từ hoàng hôn. Nếu chưa có thành phố, [nhập tên và chọn một kết quả](./images/1.4.0/sun-select.png). Trong lúc chờ, Attention theo hệ thống. Giờ chuyển tiếp theo hiển thị dưới tên thành phố theo đồng hồ trên máy. Bấm vào tên để thay đổi hoặc xóa thành phố.
- **Sáng** và **Tối** giữ nguyên lựa chọn cho đến khi bạn đổi.

Thành phố dùng chung với mục **Thời tiết**. Bạn có thể tắt thời tiết và vẫn xem [giờ chuyển sang tối](./images/1.4.0/sun-light.png) hoặc [giờ chuyển sang sáng](./images/1.4.0/sun-dark.png). Sau khi chọn thành phố, Attention tự tính giờ trên máy mỗi ngày, kể cả khi ngoại tuyến.

Lựa chọn áp dụng cho tab mới, các bảng, [popup](./images/1.4.0/popup-dark.png), thẻ nhắc và màn chặn video. Ảnh nền dịu hơn khi trời tối. Để đặt màu riêng cho một trang, vào **Bộ lọc bảng tin → Giao diện thẻ**. Chọn **Theo Attention** để dùng lại giao diện chung.

## Công cụ và phím tắt

Bấm bánh răng ở góc dưới trái để mở bảng ngay phía trên nút. Bảng có hai thẻ. Bấm ra ngoài hoặc nhấn **Esc** để đóng. Tên và số phút hợp lệ bạn vừa sửa sẽ được lưu.

- [Công cụ](./images/1.4.0/tools.png) mở trước, với con trỏ ở ô tìm kiếm web. Bên dưới là **Công việc**, **Ghi chú**, **Liên kết nhanh**, **Thời gian tập trung** và **Phím tắt**. Chọn một mục để mở ở góc dưới trái. Bấm **Quay lại** để chọn công cụ khác.
- [Cài đặt](./images/1.4.0/settings.png) có **Bộ lọc bảng tin và trích dẫn** cùng các tùy chọn cho tab mới và phiên tập trung. Khi bật **Ảnh mỗi ngày**, bạn có thể bấm vào thông tin tác giả trong thẻ này để mở nguồn ảnh trên Unsplash.

Thống kê và thời tiết (nếu bật) vẫn ở góc trên phải. Trích dẫn nằm giữa mép dưới. Góc dưới phải để trống.

Khi con trỏ đang ở thanh địa chỉ, hãy bấm vào nền tab trước. Khi không gõ chữ, bấm lại phím của bảng đang mở để đóng. Khi con trỏ đang ở ô nhập, dùng **Esc**.

| Phím | Thao tác |
|---|---|
| **G** | Nhập hoặc sửa mục tiêu |
| **T** | Mở danh sách việc |
| **↑** hoặc **↓** | Chọn một việc khi ô thêm đang trống hoặc con trỏ đang ở ô đánh dấu |
| **Alt + ↑** hoặc **Alt + ↓** | Đưa việc hoặc liên kết đang chọn lên hay xuống một vị trí |
| **Alt + Enter** | Đặt việc đang chọn làm mục tiêu |
| **N** | Mở ghi chú tự lưu |
| **L** | Mở liên kết nhanh. Nhập địa chỉ và nhấn **Enter** để dùng tên miền làm tên, hoặc nhập tên riêng trước khi lưu |
| **F** | Xem thời gian tập trung |
| **W** | Mở thời tiết |
| **/** | Mở ô tìm kiếm trong **Công cụ**. Gõ truy vấn rồi nhấn **Enter** để mở kết quả ở tab khác bằng công cụ mặc định của Chrome |
| **,** | Mở thẳng thẻ **Cài đặt** |
| **?** | Xem phím tắt |
| **Esc** | Đóng menu hoặc bảng đang mở. Khi sửa mục tiêu hay một dòng, bỏ phần đang sửa |

Nhấp đúp lời chào để sửa tên. Nhấn **Enter** để lưu hoặc **Esc** để huỷ. Rê chuột lên đồng hồ hoặc nhấn **Tab** để mở [menu ••• đổi định dạng giờ](./images/1.6.0/clock.jpg).

Trong **Cài đặt**, các ô tên và số phút [co giãn theo nội dung](./images/1.3.2/fields.png). Nếu [tên dài](./images/1.3.2/fields-long.png), rê chuột lên ô để xem đủ tên hoặc bấm vào ô để sửa. **Home** và **End** đưa con trỏ về đầu và cuối tên. Dấu **…** chỉ xuất hiện khi thiếu chỗ, kể cả trên [cửa sổ hẹp](./images/1.4.0/sun-narrow.png). Tên tối đa 60 ký tự.

Tên và số phút hợp lệ tự lưu khi nhấn **Enter** hoặc rời ô. Các công tắc áp dụng ngay. Tám ảnh cục bộ luân phiên theo ngày.

## Đổi trích dẫn

Tab mới giữ 18 câu nhẹ nhàng, gồm [10 câu có tác giả](./credits.md#quotations). Trên 12 trang đang hỗ trợ, bộ câu tích hợp dùng ngôn ngữ mạnh và có chửi thề. Trong popup, chọn **English** để dùng bản tiếng Anh. Câu của bạn vẫn giữ nguyên ngôn ngữ đã nhập.

Attention ưu tiên tình huống phù hợp đầu tiên trong bảng sau.

| Khi mở bảng tin | Nội dung lời nhắc |
|---|---|
| Mở cùng một trang từ 5 lần trong 10 phút | [Số lần mở bảng tin](./images/1.6.1/returns.png) được ưu tiên kể cả khi đang tập trung. |
| Đồng hồ tập trung đang chạy | [Thời gian đã chạy](./images/1.6.1/focus.png) tại lúc chọn câu, trừ các khoảng tạm dừng. |
| Có mục tiêu chưa đánh dấu hoàn thành | [Tên việc hôm nay](./images/1.6.1/goal.png). Tên dài được rút gọn trong lời nhắc, tiêu đề phía trên vẫn giữ nguyên. |
| Mở lại lần 2 đến 4 trong 10 phút | Số lượt mở nếu không có phiên tập trung đang chạy hay mục tiêu chưa hoàn thành. |
| Các trường hợp còn lại | Câu dành cho trang đó. |

Một lượt được tính khi bảng tin đã lọc xuất hiện trong tab đang xem. **F5**, mở bảng tin ở một tab khác hoặc quay từ Tin nhắn về Trang chủ đều tính thêm một lượt. Chỉ chuyển tab, bấm **Câu tiếp theo**, mở Tin nhắn hay đổi giao diện không tăng số lượt. Các ví dụ như xem Reels, đọc bình luận hay xem kho mã là tình huống viết sẵn. Attention không theo dõi nội dung bạn xem.

- Mỗi trang có bốn bộ 200 câu cho bốn tình huống. Bộ thông thường có 8 câu riêng và 192 mẫu theo hoạt động. Mỗi bộ còn lại có 50 mẫu, mỗi mẫu kết hợp với 4 hoạt động. Mỗi bộ có vòng chọn riêng. Khi danh sách giữ nguyên, Attention dùng hết vòng trước khi lặp. Nạp lại tiện ích hoặc khởi động lại Chrome sẽ bắt đầu phiên mới.
- **Trên tab mới**, rê chuột lên trích dẫn ở giữa cạnh dưới để xem tác giả nếu có. Bấm vào câu để mở [thanh điều khiển](./images/1.6.0/quote.jpg). Trích dẫn quá dài được thu lại còn hai dòng. Bấm để đọc đầy đủ. Công tắc **Trích dẫn** trong **Cài đặt** chỉ điều khiển phần này.
- **Trên bảng tin**, nhấn **Alt + Q** khi [thẻ nhắc](./images/1.6.1/goal.png) đang hiện câu để mở [Tuỳ chọn trích dẫn](./images/1.6.1/toolbar.png). Nếu đang gõ trong ô tìm kiếm hoặc vùng soạn thảo, bấm ra ngoài ô trước. Đóng bảng bằng **Alt + Q**, **Esc**, **Xong** hoặc bấm ra ngoài thẻ.
- **Câu tiếp theo** đổi câu ngay. **Ẩn câu này** ngăn câu xuất hiện lần sau. Bạn vẫn đọc được câu hiện tại và có thể bấm **Hiện lại câu này** để hoàn tác. [Chế độ tối](./images/1.6.1/tools-dark.png) chỉ áp dụng cho thẻ trên trang đó. **Quản lý trích dẫn** mở [danh sách](./images/1.6.1/quotes.png). Trên tab mới, bỏ tích **Hiện lại câu này về sau** để ẩn và chọn **Tuỳ chọn khác** để quản lý danh sách.
- Nếu đã ẩn hết, bấm biểu tượng Attention rồi chọn **Trích dẫn** (**Quotes**). Bật lại một bộ câu, khôi phục các câu đã ẩn hoặc thêm danh sách. Tắt **Bộ có sẵn** nếu chỉ muốn dùng câu của bạn.
- Có thể nhập CSV UTF-8 gồm hai cột `text,author`. Kiểm tra nội dung rồi bấm **Lưu danh sách**. Menu **•••** của danh sách có sửa, xuất CSV và xoá. Nếu bấm ra ngoài khi sửa, mở lại **Trích dẫn** trong cùng tab để tiếp tục. Bản nháp chưa lưu sẽ mất khi tải lại hoặc đóng tab.
- Danh sách tự nhập giữ nguyên ngôn ngữ bạn đã viết. Việc đổi câu không tác động đến lời nhắc hay đồng hồ chặn video.

## Bảng tin và video

Bấm dòng trạng thái trong tiện ích để bật hoặc tắt từng trang. Chrome hỏi quyền truy cập khi bạn bật một trang mới. [Trang tạm dừng](./images/1.4.0/popup-paused.png) được đếm riêng và có giờ lọc lại bên dưới tên trang. Tạm hiện bảng tin Facebook vẫn giữ khóa video.

Để chỉnh màu thẻ và vùng cần ẩn, chọn [Bộ lọc bảng tin](./images/1.6.0/filters.png) (**Feed filters**) rồi chọn tên trang. Bạn cũng có thể nhấn **,** trên tab mới rồi chọn **Bộ lọc bảng tin và trích dẫn**. Dấu tích nghĩa là ẩn vùng đó khi bộ lọc hoạt động.

Có 46 vùng trên 12 trang gồm Facebook, Instagram, YouTube, Reddit, X, LinkedIn, Threads, Bluesky, Substack, GitHub, Hacker News và ABC News Australia. Các trang đều tắt khi mới cài.

- Thẻ nền núi hiện tên việc, câu nhắc và một nút quay về làm việc. Bộ lọc ẩn bảng tin ngay. Khi bố cục ổn định, thẻ hiện ở đầu bảng tin, cách mép trên vùng nội dung 16 px và căn giữa theo chiều ngang. Nếu cột hẹp, thẻ nằm gọn trong cột để không che các thanh bên.
- Để tạm hiện bảng tin, vào **Bộ lọc**, chọn trang và dùng **Tạm dừng bộ lọc**. Có thể chọn 5, 15, 30 hoặc 60 phút và kết thúc sớm. Thẻ trên trang không còn nút nhấn giữ.
- Trên YouTube, **Trình đơn Khám phá** và **Trình đơn Kênh đăng ký** hoạt động độc lập. Mặc định khi bật lọc YouTube, Attention ẩn Khám phá và giữ Kênh đăng ký. Chỉ đánh dấu **Subscriptions menu** nếu bạn muốn ẩn cả lối tắt và danh sách kênh đã đăng ký.
- Khi bật bảo vệ Facebook, mặc định Attention ẩn bảng tin, **Tin** (Stories) và ba nhóm lối tắt trên thanh trên cùng lẫn thanh bên. Trong **Ẩn trên Facebook**, bạn có thể bỏ tích riêng **Lối tắt Reels và Watch**, **Lối tắt Marketplace** hoặc **Lối tắt Trò chơi** để hiện lại. Các ô còn lại tự dồn vào giữa thanh trên cùng. Xem ảnh [trước](./images/1.1.0/facebook-navigation-before.png) và [sau](./images/1.1.0/facebook-navigation.png) trên Facebook.
- Các liên kết Marketplace và Trò chơi trong bài viết, tin nhắn và kết quả tìm kiếm vẫn mở được. Khung đăng bài, Messenger và Nhóm vẫn dùng được. Nếu thấy hai thẻ nhắc cùng lúc, hãy kiểm tra xem News Feed Eradicator có đang bật không.
- **Tạm hiện bảng tin vẫn giữ khóa video Facebook.** Mở Reels, Watch hay đường dẫn video sẽ hiện lời nhắc thẳng. Nội dung thay theo việc hôm nay chưa chọn, đang làm hay đã xong. Video trong nhóm và trang cá nhân được che tại vị trí phát để bạn đọc nội dung xung quanh. Messenger, cuộc gọi và kết quả tìm kiếm được để riêng.
- Bấm **Quay lại làm việc** để rời trang gây xao nhãng và tiếp tục phiên. Nếu chưa có việc hoặc đã hoàn thành, tiện ích mở chỗ nhập mục tiêu.
- Mỗi video cần **180 giây** khi tab được chọn, cửa sổ có tiêu điểm và trình phát tương ứng nằm trong vùng nhìn thấy. Chuyển tab hoặc chọn thanh địa chỉ sẽ tạm dừng. Trang chỉ có ảnh bìa sẽ chờ đến khi xác định được nguồn. Mỗi lần chỉ tính cho một video.
- Khi đủ thời gian, bạn vẫn phải tự bấm **Vẫn muốn xem**. Đổi video, tải lại hoặc thay nguồn sẽ khóa lại. Nếu có nhiều video trong bài, bấm đồng hồ trên video muốn chọn để chuyển lượt chờ.

## Quyền và dữ liệu

Mục tiêu, URL công việc, tên, ghi chú, danh sách việc, cài đặt và số phút nằm trong bộ nhớ cục bộ của tiện ích. Không có tài khoản Attention hay đồng bộ. Khi bạn bật bộ lọc, mã chạy trên trang đó nhận nội dung mục tiêu để hiển thị, trạng thái hoàn thành, ngôn ngữ, một câu nhắc và tùy chọn của chính trang. Nó không nhận URL công việc, tên, ghi chú, danh sách liên kết hay công việc khác. Người đang nhìn màn hình vẫn đọc được lời nhắc. Các câu đã ẩn được ghi nhớ trên máy. Lịch sử chọn câu, thời điểm mở bảng tin của từng trang và số giây tập trung dùng trong lời nhắc nằm trong bộ nhớ phiên Chrome. Khi có lượt mở mới, chỉ các lượt trong 10 phút gần nhất được giữ để tính số lần. Không cần quyền đọc lịch sử trình duyệt.

- Thời tiết mặc định tắt. Bật **Thời tiết** để chọn °C hoặc °F và nhập thành phố. Chỉ khi nhấn **Enter** trong ô thành phố hoặc bấm kính lúp, Chrome mới hỏi quyền cho hai máy chủ [Open-Meteo](https://open-meteo.com/). Dịch vụ nhận tên thành phố cần tìm. Chỉ khi bật **Thời tiết**, Attention mới gửi tọa độ của thành phố đã chọn để lấy dự báo. Chế độ **Theo mặt trời** không cần GPS và không gửi thành phố cho các trang được lọc. Nhiệt độ được làm tròn. Bạn vẫn có thể xóa thành phố đã lưu khi tắt thời tiết. [Nguồn địa danh GeoNames](https://www.geonames.org/) và [giấy phép dữ liệu thời tiết](https://open-meteo.com/en/licence).
- Tìm kiếm chỉ gửi truy vấn khi bạn xác nhận. Mở liên kết điều hướng đến địa chỉ đã lưu. Ảnh nền, phông chữ và trích dẫn có sẵn trong bộ cài. Liên kết nguồn ảnh trong **Cài đặt** mở Unsplash ở tab khác.
- Tắt công tắc của một trang để gỡ quyền của trang đó. Có thể quản lý quyền trong **Chi tiết** của Attention tại `chrome://extensions/`.
- **Gỡ tiện ích sẽ xóa dữ liệu cục bộ của nó.** Xem [cách cập nhật tại chỗ](./huong-dan.md#cập-nhật-từ-phiên-bản-cũ) và [tài liệu Chrome về lưu trữ](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas).

## Tự kiểm tra trên tài khoản đang dùng

1. Mở tab mới và tải lại vài lần. Nếu có nhiều câu đang bật, câu ở cuối trang phải thay đổi. Đặt một mục tiêu ngắn kèm đường dẫn tài liệu. Kiểm tra một lần bấm **Làm ngay** và một lần **Quay lại làm việc** đều mở đúng tài liệu, giữ cùng đồng hồ.
2. Trên Facebook, kiểm tra trang chủ ẩn bảng tin, Stories, Reels, Marketplace và Trò chơi. Với thanh năm ô, **Trang chủ** và **Nhóm** sẽ nằm cạnh nhau ở giữa. Mở một bài viết, Messenger, tìm kiếm và một nhóm để kiểm tra các phần cần giữ.
3. Mở đường dẫn Reel. Hình cần bị che và tiếng dừng. Nhìn số giây, chuyển tab 10 giây rồi quay lại. Thời gian đã chờ phải được giữ. Kiểm tra nút xem chỉ xuất hiện sau đủ ba phút, và Reel tiếp theo lại bắt đầu từ 03:00.
4. Trên [trang chủ YouTube mô phỏng](./images/1.6.2/youtube.png), mép trên thẻ cách thanh tìm kiếm 16 px. Mở bảng tuỳ chọn sẽ làm thẻ dài xuống phía dưới. Khi dùng YouTube, thử mở và thu gọn thanh bên rồi nhấn **Alt + Q** và **Esc**. Mở một video để kiểm tra thanh điều hướng trở lại như cũ.
5. Thử video trong nhóm, trang cá nhân và khi đang tạm hiện bảng tin. Nếu bộ lọc bỏ sót, kiểm tra quyền, tải lại trang và xem [báo cáo kiểm thử Facebook 1.0.1](../plans/reports/facebook-1.0.1.md) cùng [bản ghi xác minh trước](../plans/reports/attention-verification.md). Khi báo lỗi, ghi đường dẫn dạng chung và vùng bị sót, bỏ thông tin tài khoản.

Xem [kết quả của 1.3.1](../plans/reports/261222-1147-review-card-focus.md) để phân biệt trang dựng lại, trang công khai và bố cục sau khi đăng nhập. Nếu hộp thoại đăng nhập của trang đang phủ lên nội dung, thẻ vẫn ở phía sau hộp thoại.

Ở [lần kiểm tra 1.1.0](../plans/reports/261222-0905-design-facebook-navigation.md), quy tắc bố cục được thử tạm thời trên Facebook sau đăng nhập. Bản cài đầy đủ được kiểm tra trong hồ sơ riêng. [Lần thử 1.0.1](../plans/reports/facebook-1.0.1.md) đã kiểm tra trình phát Reels trên trang thật. Facebook có thể đổi giao diện hoặc đổi nội dung mà không để lộ dấu hiệu nhận diện video mới.

Để bảo trì bộ lọc hoặc đóng gói lại, xem [hướng dẫn phát triển](./development.md) và [nguồn ảnh và trích dẫn](./credits.md).
