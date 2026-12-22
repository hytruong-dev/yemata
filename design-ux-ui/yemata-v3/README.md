# YÊMATA · Thiết kế mobile

Mở [Bàn](mobile/03-kham-pha/01-ban.png) và [Cặp](mobile/03-kham-pha/02-cap.png) để so sánh hai cách tìm bạn. Mỗi PNG thể hiện một màn hình hoặc thời điểm trong một tương tác. Số ảnh không phải số bước bắt buộc.

## Vì sao thay đổi

Khi xem 48 ảnh V2, ba điểm gây rối dễ thấy là ảnh bàn ăn lặp ở OTP và lỗi camera, nhiều khung và nút cùng nổi bật, cùng một thông tin cuộc hẹn xuất hiện lại trên nhiều trang. Đây là nhận xét khi rà thiết kế. Chưa có số liệu hành vi từ người dùng YÊMATA.

| Quan sát từ nghiên cứu | Áp dụng vào bản mới |
| --- | --- |
| Người đọc thường quét nhanh để tìm từ khóa. [Nielsen Norman Group](https://www.nngroup.com/articles/how-users-read-on-the-web/) | Thẻ Bàn đặt tên món, giờ, khoảng cách và số chỗ sát nhau. Chỉ nút xin vào bàn có nền màu nổi. |
| Tùy chọn ít dùng có thể hiện khi người dùng cần. [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) | Đưa bộ lọc vào bảng mở từ dưới lên. Giữ bản đồ ở ngay đầu Khám phá. Khi quay lại giữ Bàn hoặc Cặp và vị trí thẻ. |
| Biểu mẫu ngắn, chỉ hỏi dữ liệu cần cho tác vụ, giảm gánh nặng nhập liệu. [W3C Forms](https://www.w3.org/WAI/tutorials/forms/) | Hỏi tên và ngày sinh cùng lúc. Để người dùng chọn món yêu thích sau. Chỉ xin quyền camera khi xác minh, quyền vị trí khi bật phiên. |
| Kích thước và khoảng cách giữa các vùng chạm giúp hạn chế bấm nhầm. [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | Đề xuất vùng chạm 44 × 44 CSS px trở lên cho thao tác chính, kể cả khi biểu tượng nhỏ. Đo lại trên giao diện thật. |

## Cách đọc từng luồng

1. [Đăng nhập](mobile/01-dang-nhap/) → OTP tự gửi khi đủ 6 số → tên và ngày sinh cho người mới. Chặn dưới 18 tuổi trước khi vào khu vực yêu cầu đủ tuổi. Không yêu cầu người đã có hồ sơ khai lại.
2. [Xác minh](mobile/02-kyc/) xuất hiện khi tính năng cần KYC. Sau khi xác minh thành công, quay lại việc đang làm. Nếu lỗi, cho thử lại tại bước đó. Chuyển từ máy tính sang điện thoại là nhánh riêng.
3. [Khám phá](mobile/03-kham-pha/) cho phép xin vào bàn hoặc gửi lời mời ngay trên thẻ. Khi chưa có phiên, mở Lên Đèn và giữ lựa chọn hiện tại. Khi hết kết quả, chỉ mở rộng bán kính nếu người dùng chọn.
4. [Lên Đèn](mobile/04-len-den/) hiển thị thời gian còn lại. Gia hạn thêm hai giờ bằng một lần chạm, cập nhật đồng hồ ngay khi máy chủ xác nhận. Ảnh sau gia hạn là phản hồi tại chỗ.
5. [Ghép bàn](mobile/05-ghep-ban/) cho phép xem chi tiết khi cần. Chờ duyệt, đủ chỗ và được duyệt là các kết quả khác nhau. Chủ bàn duyệt ngay trên danh sách yêu cầu.
6. [Tin nhắn](mobile/06-tin-nhan/) giữ đề xuất và xác nhận quán ngay trong chat. Chỉ tạo mã sau khi xem lại số tiền, số người và người nhận. QR trong ảnh chỉ để minh họa.
7. [An toàn và đánh giá](mobile/07-an-toan/) hiển thị nội dung và thời hạn trước khi tạo liên kết. Trang người nhận mở độc lập. Chặn hoặc báo cáo là lựa chọn khi cần.
8. [Cá nhân](mobile/08-ca-nhan/) tách chỉnh hồ sơ khỏi cài đặt. Giữ bước xác nhận riêng cho xóa tài khoản và nêu hậu quả ngay tại nút quyết định.

## Kiểm tra với người dùng trước khi triển khai

Cho người mới thử hai phiên bản theo thứ tự luân phiên trên điện thoại. Giao cùng tác vụ và tránh nhắc tên nút cần bấm. Ghi lại lần chạm đầu tiên, số lần quay lại, thời gian hoàn thành và chỗ phải hỏi người hướng dẫn.

- Tìm bàn còn hai chỗ lúc 19 giờ. Người xem có nhận ra cách chia tiền trước khi xin vào không?
- Tìm một bạn cùng ăn lẩu, mở bản đồ rồi quay về. Kiểm tra người dùng còn biết mình ở mục Cặp không.
- Xác minh và bật phiên. Hỏi người dùng hiểu ảnh và vị trí được dùng làm gì trước khi họ đồng ý.
- Tìm lại bàn đã được duyệt và nhắn cho nhóm. Kiểm tra họ có phải mở lại chi tiết bàn không.

Các ảnh là đề xuất tĩnh. Không suy ra thời gian hoàn thành, tỷ lệ bỏ cuộc hay khả năng hoạt động của nút từ ảnh. Khi triển khai, chỉ chuyển động phần nội dung thay đổi, giữ tiêu đề và thanh điều hướng ổn định, hỗ trợ giảm chuyển động.
