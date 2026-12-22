# Attention 1.3.0

Tab mới giữ đồng hồ, lời chào và mục tiêu ở giữa. Trích dẫn thay đổi khi mở hoặc tải lại trang nếu còn ít nhất hai câu khác nhau. Bản cài đã được cập nhật tại đường dẫn cũ. Đã thử nâng cấp trong hồ sơ riêng và xác nhận quyền cùng dữ liệu được giữ nguyên.

[Bộ cài](../../release/attention) · `attention-1.3.0.zip` · `attention-1.3.0.sha256` · [Hướng dẫn cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ) · [Kết quả kiểm thử](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/reports/261222-1028-tests-attention-1.3.0.txt)

## Đối chiếu thao tác

- Lấy [bố cục tab mới](https://get.momentumdash.help/hc/en-us/articles/115007780748-How-Momentum-works), [vị trí công cụ](https://get.momentumdash.help/hc/en-us/articles/360003766113-Quick-Start-Guide) và [Daily Goal](https://get.momentumdash.help/hc/en-us/articles/360012256274-Daily-Goal) của Momentum làm mốc. Gõ trên đường kẻ, nhấn Enter để chốt, rê chuột để đánh dấu hoặc mở menu. Khi hoàn thành, menu có lựa chọn đặt mục tiêu mới. **Làm ngay** ở góc trên trái giữ cách bắt đầu một phiên và mở tài liệu chỉ bằng một lần bấm. Nhấn Enter lần nữa cũng bắt đầu được.
- Chọn câu theo [danh sách bật trong News Feed Eradicator](https://github.com/jordwest/news-feed-eradicator/blob/main/src/entrypoints/service-worker/service-worker.ts#L115-L129) và dùng [các thao tác trên thẻ trích dẫn](https://github.com/jordwest/news-feed-eradicator/blob/main/src/shared/quote-widget.tsx#L21-L98). Ở bảng tin, bấm **⋮** để đổi câu, ẩn câu khỏi những lần sau, quản lý danh sách hoặc đổi sáng tối. Ở tab mới, bấm trực tiếp vào câu để đổi hoặc ẩn. Ẩn hết sẽ bỏ khu vực trích dẫn cho lần mở sau. Cửa sổ quản lý có nút khôi phục.
- [Momentum đổi câu theo ngày](https://get.momentumdash.help/hc/en-us/articles/360012256634-Quotes). Trong Attention, ảnh nền và mục tiêu vẫn dùng mốc 04:00. Thời điểm chọn câu phụ thuộc lần mở trang. Khi có lựa chọn khác, ưu tiên tránh câu vừa thấy và tránh câu trên chính tab đang tải lại. Việc chỉ chuyển tiêu điểm giữa các tab không đổi dòng của tab cũ.
- Attention giữ biểu tượng riêng, tám ảnh có sẵn, công cụ cá nhân, tiếng Anh mặc định và bộ tám lời nhắc Facebook. Có 18 câu ở tab mới và các trang còn lại, gồm [10 câu có nguồn](../../docs/credits.md#quotations). Nội dung tự nhập được giữ nguyên khi chuyển ngôn ngữ. Phần so sánh dựa trên các thao tác và ảnh mẫu công khai. Phông chữ, ảnh, công cụ và nội dung của hai sản phẩm khác nhau.

## Ảnh chụp và sửa giao diện

Các ảnh bên dưới dùng tên, mục tiêu và danh sách mẫu trong hồ sơ Chrome thử nghiệm. Ảnh hồ trong bản tiếng Việt là một trong tám ảnh đã đóng gói, được chọn để kiểm tra nền khác mà không đổi ngày của máy.

| Tình huống | Ảnh chụp |
|---|---|
| Đầu ngày, chốt mục tiêu, rê chuột | [Chưa nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/empty.jpg) · [Đã nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/ready.jpg) · [Ô đánh dấu](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/hover.jpg) |
| Thao tác ở các góc | [Tìm kiếm](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/search.jpg) · [Công việc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/tasks.jpg) · [Ghi chú](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/notes.png) · [Thống kê](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/stats.png) |
| Lời nhắc | [Trích dẫn tab mới](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote.jpg) · [Thẻ thường](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote-card.png) · [Thẻ mở](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote-toolbar.png) · [Thẻ tối](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote-dark.png) |
| Tiếng Việt | [Mục tiêu](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-ready.jpg) · [Bảng việc ở 768 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-tasks.jpg) · [Trích dẫn ở 375 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-quote.jpg) |
| Lỗi nhập sai địa chỉ | [Chỉ dẫn cạnh trường đang sửa](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/bad-url.jpg) |

Câu hỏi và mục tiêu một dòng có cùng chiều cao để đồng hồ đứng yên sau Enter. Thanh trích dẫn xếp thành một hàng trên máy tính và hai hàng trên cửa sổ hẹp để tránh che tên việc. Lớp phủ điều chỉnh theo độ sáng từng nhóm ảnh. Dòng nhập có chiều cao tối thiểu 44 px.


### Tự đánh giá bố cục

Mỗi tiêu chí được chấm từ 0 đến 2 khi xem ảnh chụp. Đây là đánh giá của người triển khai.

| Tiêu chí | Điểm | Bằng chứng |
|---|---:|---|
| Theo mẫu | 1 | [Màn đầu ngày](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/empty.jpg) giữ thứ tự đồng hồ, lời chào, câu hỏi và đường nhập. Ảnh nền, biểu tượng và các công cụ riêng khiến kết quả khác bản gốc. |
| Thứ bậc | 2 | [Sau khi chốt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/ready.jpg) chỉ còn nhãn ngày và tên việc dưới lời chào. |
| Khoảng cách | 2 | [Thanh trích dẫn](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote.jpg) tách khỏi việc và dòng trích dẫn. |
| Căn chỉnh | 2 | [Khi rê chuột](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/hover.jpg), ô tích và menu xuất hiện đối xứng quanh tên việc. |
| Kiểu chữ | 2 | [Bản tiếng Việt](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-ready.jpg) hiển thị đủ dấu, phần giờ và lời chào có cỡ chữ phân biệt rõ. |
| Màu sắc | 2 | [Chế độ tập trung](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/focus.jpg) dùng chữ trắng và thanh thời gian mảnh trên ảnh. |
| Hình khối | 2 | [Danh sách](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/tasks.jpg) có một bảng tối mờ và các hàng phẳng. |
| Phản hồi | 2 | [Lỗi link](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/bad-url.jpg) giữ nội dung đang gõ. [Tác vụ đã xong](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/tasks.jpg) có dấu tích và gạch ngang. |
| Cửa sổ hẹp | 2 | [Ở 375 px](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-quote.jpg), thanh điều khiển chuyển thành hai hàng, nội dung không tràn ngang. |
| Chi tiết thừa | 2 | [Dòng nhập](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/empty.jpg) không kèm mô tả mốc giờ hay nút lưu và hủy. |
| Câu chữ | 2 | [Thẻ bảng tin](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/quote-card.png) hiện đúng câu, tên tác giả và tên việc mẫu. |
| Chi tiết nhỏ | 1 | [Nút trên góc](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/vi-tasks.jpg) thu còn biểu tượng ở một số kích thước. Tên đầy đủ cần rê chuột hoặc trình đọc màn hình. |
| **Tổng** | **22/24** | Mẫu đối chiếu hướng đến bố cục và thao tác. |


## Nguyên nhân và cách kiểm tra lại

Bản 1.2.0 chọn câu theo ngày. Cả hai bài thử tải lại [tab mới và bảng tin Facebook](../../tests/e2e/quotes.spec.ts) đều tái hiện việc thấy lại cùng câu. Trên 1.3.0, tiến trình nền chọn câu cho từng lần mở tài liệu Chrome. Nguồn câu lấy từ danh sách bật, loại các dòng đã ẩn và các dòng trùng nhau. Nếu chỉ còn một câu, nút đổi câu bị vô hiệu hóa.

Khi rà soát độc lập, có thêm trường hợp việc mở Messenger hoặc trang chưa có bảng tin làm mất lượt chọn. Bài thử mới tái hiện được lỗi này. Nay chỉ yêu cầu câu khi [thẻ thay bảng tin](../../src/feeds/index.ts) có chỗ hiển thị. Bài thử cũng kiểm tra bảng tin xuất hiện muộn. Một bài riêng kiểm tra chuyển tab khi con trỏ vẫn ở thanh địa chỉ.

[Lịch sử theo trang](../../src/background/page-quotes.ts) nằm trong bộ nhớ phiên của Chrome, dùng được qua những lần tiến trình nền khởi động lại. Mỗi nguồn dọn các mục của tab đã đóng sau khi đạt 128 mục. Dữ liệu để ẩn câu nằm riêng trong bộ nhớ cục bộ có phiên bản. Ẩn một câu không xóa nội dung danh sách hay sửa dữ liệu xuất CSV. Trang web không nhận danh sách riêng, ghi chú hoặc link công việc.

**120 lần nhấn F5 trên Chrome, không lặp ngay câu trước.** Trong từng ngôn ngữ, thử 30 lần ở tab mới và 30 lần trên [bảng tin Facebook mô phỏng](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/facebook-vi.png) tại địa chỉ web.facebook.com. Mục tiêu của người dùng, số phiên bản dữ liệu và câu đang hiển thị ở tab khác không đổi. Một câu có thể quay lại sau khi đã có câu xen giữa.

## Kiểm thử bộ cài

- Định dạng, TypeScript, bản dựng và ZIP đều đạt. Vitest qua 113/113 bài trong 13 bộ. Chạy lại 32 bài trong 5 bộ với múi giờ America/New_York cũng đạt.
- Chrome for Testing 161.0.8219.4 trên Linux dùng hồ sơ tạm và màn hình riêng. Bộ thử chính có 39 bài, gồm 7 bài về câu nhắc, Pomodoro một phút, mốc 04:00, ngôn ngữ, phím tắt, cấp và thu quyền, căn giữa thanh Facebook và 46 vùng trên 12 cấu trúc trang mẫu.
- Kiểm tra bố cục ở 375 × 812, 768 × 1024 và 1440 × 900 cho kết quả 0 lỗi, 0 cảnh báo. Bài đo tương phản dùng cả 8 ảnh, 5 chiều rộng và 2 trạng thái của mục tiêu, tổng cộng 80 trường hợp. Bảng dưới ghi tỉ lệ thấp nhất của từng nhóm.

| Chiều rộng | 375 px | 768 px | 1366 px | 1440 px | 1920 px |
|---|---:|---:|---:|---:|---:|
| Câu hỏi | 4,89 | 6,24 | 5,34 | 5,94 | 5,48 |
| Nhãn TODAY | 5,21 | 9,33 | 5,69 | 6,47 | 5,48 |

Quá trình thử nâng cấp từ 1.2.0 dùng cùng một thư mục trong hồ sơ Chrome tạm. Sau khi bật chế độ nhà phát triển, bấm **Reload** trên thẻ Attention. Chrome giữ nguyên mã tiện ích, quyền Facebook và đăng ký bộ lọc. Toàn bộ trường do người dùng thiết lập vẫn khớp, gồm tiếng Việt, tên, mục tiêu đã hoàn thành, link, bộ câu, ghi chú, công việc, liên kết và giao diện. Phím **G** rồi **Enter** sửa tên việc và giữ dấu hoàn thành cùng link. Tệp manifest chỉ thay đổi số phiên bản.

Hai [bài chờ video](../../tests/e2e/video-time.spec.ts) chạy riêng, dùng trang Facebook mẫu và trình phát thật trong Chrome. Khi đổi [nguồn MediaSourceHandle](../../tests/e2e/media-source.spec.ts), phải đợi 180,37 giây. Trình phát dùng URL đợi 184,104 giây, gồm 3,6 giây ở tab khác. Cả hai lần đều phải bấm để phát. Khi đổi nguồn, hình và tiếng bị khóa trở lại. Một lượt chạy trước bị dừng bởi tín hiệu SIGTERM sau khoảng hai phút. Đã chạy lại cả hai bài từ đầu, giữ nguyên thời gian thật và mọi điều kiện kiểm tra.

Chrome đã chạy thành công 41/41 bài kiểm thử trên bản giải nén. Sau khi thay thư mục cài đặt, chạy lại 13 bài về mục tiêu, trích dẫn và cửa sổ tiện ích. Tất cả đều qua. Các lượt chạy lại và thử trên trang công khai được tính riêng.

## Thử trên trang thật

Ở lần thử đầu trong hồ sơ chưa đăng nhập, thẻ trích dẫn hiện trên YouTube, Threads, Bluesky, Substack, Hacker News và ABC News Australia. Facebook, Instagram, X và LinkedIn trả về giao diện đăng nhập. Trang chủ công khai của GitHub không hiện bảng tin cá nhân. Reddit từ chối kết nối. Hacker News giới hạn tần suất khi thử riêng và trả HTTP 503 ở lần đối chiếu cuối. Năm trang còn lại trong nhóm sáu trang đầu vẫn hiện thẻ. Đã chuyển phép thử tương tác sang ABC. Dịch vụ Open-Meteo trả kết quả cho Hà Nội và hiển thị nhiệt độ cùng tên thành phố.

**ABC News Australia.** Trong lần kiểm tra đầu, trang có lúc gỡ thẻ và báo lỗi React 418 khi tải lại. Quan sát cho thấy thẻ được chèn lúc 205 ms, gỡ lúc 375 ms và gắn lại lúc 527 ms. Lỗi không xuất hiện khi chưa cấp quyền. Thêm [bài thử riêng](../../tests/feeds/regions.test.ts) rồi lùi thời điểm chèn thẻ trên trang này đến khi tài liệu tải xong. CSS vẫn áp dụng ngay lúc đầu. Khi thử lại, thẻ chỉ xuất hiện một lần cho mỗi lần tải. Mở trang, chuyển tab, tải lại, rồi bấm **Next quote** trên [thẻ thật với hai câu mẫu](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/docs/images/1.3.0/abc-live.png) đều cho đúng câu dự kiến. Không ghi nhận lỗi JavaScript trong lần thử lại.

**Facebook.** Trang Watch công khai có màn che, nhưng không có trình phát khả dụng. Bản 1.3.0 chưa được kiểm tra trên tài khoản cá nhân đã đăng nhập. Các kết quả [Reels 1.0.1](./facebook-1.0.1.md) và [thanh điều hướng 1.1.0](./261222-0905-design-facebook-navigation.md) chỉ phản ánh lần thử trước. Bố cục, ngôn ngữ và quyền truy cập có thể thay đổi tùy tài khoản. Phép thử trên các trang công khai ghi nhận trạng thái tại thời điểm chạy. Kết quả không chứng minh mọi vùng hoạt động khi đã đăng nhập.

## Cập nhật và giới hạn

`attention-1.3.0.zip` gồm 34 tệp, dung lượng 4.251.318 byte. Mọi tệp giải nén đều trùng với bản dựng và thư mục [release/attention](../../release/attention). Đã so sánh mã SHA-256 của hai ZIP 1.3.0 và `attention-1.2.0.zip` với bản ghi tương ứng. Bộ cài chỉ lưu cục bộ. Các lần dựng và kiểm thử qua `ak host gate` đều được phép chạy. Lượt rà soát mã độc lập sau khi sửa không còn phát hiện nào chặn phát hành.

Trong Chrome đang dùng, bật **Developer mode** tại `chrome://extensions/`, bấm **Reload** trên thẻ Attention, tải lại Facebook rồi mở tab mới. Khi cài từ đường dẫn khác, xem [hướng dẫn cập nhật](../../docs/huong-dan.md#cập-nhật-từ-phiên-bản-cũ). Không đổi hồ sơ cá nhân, quyền hay tiện ích cũ của người dùng. Không gửi mã lên GitHub, cửa hàng hay dịch vụ đồng bộ.

### Skipped sensitive files

Bộ lọc quyền riêng tư đã chặn yêu cầu liệt kê tệp ẩn trong thư mục tạm của lượt thử video bị ngắt. Không đọc các tệp đó. Lần chạy lại có nhật ký độc lập và đã hoàn tất.
