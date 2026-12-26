# Xưởng phim Lịch Sử

Mã nguồn tĩnh của website, phiên bản 15 (commit 157f820).

## Chạy trên máy

Mở Terminal ở thư mục đã giải nén, rồi chạy:

```sh
python -m http.server 8000 --directory dist
```

Mở http://localhost:8000/ để kiểm tra kịch bản, cảnh và trình dựng. Kết nối OAuth YouTube phụ thuộc cấu hình nguồn truy cập trong dự án Google của bạn.

## Cùng sửa trên GitHub

Đưa thư mục này vào kho Private. Mỗi thay đổi đi qua một nhánh và pull request. Sau khi hợp nhất, tài khoản chủ xuất bản mã đã duyệt lên Site hiện tại.

Bản này bao gồm mã và tài nguyên tĩnh. Kịch bản, tệp dựng, danh sách video và cấu hình cá nhân lưu trong trình duyệt, nên dữ liệu đó cần được sao lưu riêng khi chuyển máy.

## Shorts EN

Mở /shorts-en/index.html qua máy chủ ở trên. Mỗi tập có MP4, JPG và SRT. Trạng thái và mô tả lưu tại trình duyệt theo mã tập. Không có tự động đăng.

Để dựng lại, dùng Python 3.12 và FFmpeg trong tools/shorts-en theo dist/shorts-en/ke-hoach.md. Sao chép các tệp MP4, JPG và SRT từ out/shorts vào dist/shorts-en/out/shorts sau khi duyệt. Cập nhật library.js nếu thay đổi danh sách video.

## Hàng đợi Shorts trên máy người dùng

Mở shorts-en/create.html qua HTTPS hoặc localhost, dựng xong rồi vào shorts-en/queue.html trong cùng trình duyệt. Nếu mở sẵn hàng đợi ở tab khác, nhấn Làm mới. Video mới, phụ đề và mô tả được lưu trong IndexedDB. Không có đồng bộ giữa thiết bị. Hãy tải bản sao trước khi xóa dữ liệu trang.

Chọn nền tảng, giờ máy và khoảng cách trước khi duyệt. Các video cùng tên kênh và chung nền tảng được phân giờ theo thứ tự duyệt. Xuất ZIP lấy tất cả video đã xếp lịch của kênh đang lọc. Mục Đã xuất gói cho tải lại. Đối chiếu slug thư mục với tài khoản AutoSocial trước khi sử dụng. Lịch CSV là kế hoạch, không thiết lập scheduler hay đăng bài. Dữ liệu hiệu quả nhập tay theo nền tảng, chi phí chung cần phân bổ một lần.

### Chuyển trực tiếp sang AutoSocial

Trong Hàng đợi trên Chrome hoặc Edge máy tính, chọn thư mục queue/default hoặc queue/<hồ sơ> của AutoSocial. Không chọn thư mục dự án, .profiles hay thư mục tài khoản Windows. Giữ Scheduler ở Stopped. Duyệt video, lọc một kênh và xác nhận Chuyển video đã duyệt. Tác vụ áp dụng cho tất cả video đã xếp lịch của kênh được lọc, ghi .description và MP4 vào pending. Lịch và SRT không chuyển. Hãy kiểm tra Pending trong dashboard trước khi bật lịch riêng. Nút Quên thư mục xóa liên kết trong IndexedDB. Có thể thu hồi quyền trong trình duyệt. Nếu không hỗ trợ, dùng ZIP.
