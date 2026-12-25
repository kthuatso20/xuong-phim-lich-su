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

## Lịch sử hoạt họa 2D

Mở /history.html trên localhost hoặc HTTPS trong Chrome có WebCodecs. Nhập lời kể hoặc SRT, chọn giọng đọc thu sẵn và ảnh từng cảnh. Dữ liệu nhập chỉ tồn tại trong phiên. Xuất MP4 dùng bộ nhớ trình duyệt. Thử đoạn ngắn trước khi xuất phim dài.

Chạy `cd animation && npm ci && npm run build` khi sửa nguồn React. Remotion Player dùng chung hàm vẽ với bộ xuất WebCodecs. Xem https://www.remotion.dev/license để kiểm tra điều kiện sử dụng. Skill remotion-best-practices lấy từ https://github.com/remotion-dev/skills tại 2d814248b8204fd4ee081ec67a8d334f020a3b88.
