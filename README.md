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
