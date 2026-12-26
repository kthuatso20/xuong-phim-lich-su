# Second Look • Kế hoạch 90 ngày

Mục tiêu thử nghiệm là người xem dùng tiếng Anh thích câu đố trực quan. Chưa chọn quốc gia cố định. Mỗi tập cho người xem đoán, tự kiểm chứng và hiểu một nguyên lý. Tránh giới thiệu dài. Dùng một bản gốc sạch cho cả hai nền tảng. Không gắn phụ đề trùng nếu chữ đã có trên hình.

## Lịch 4 tuần
Mỗi tuần đăng thứ hai, tư, sáu theo giờ địa phương bạn thuận tiện. Giữ lịch ổn định trong đợt thử. Ba tập đầu đã dựng. Các tập còn lại là ý tưởng cần viết và vẽ thêm.
- Tuần 1 • Chấm cam (Ebbinghaus), ô xám (tương phản đồng thời), đường ray (Ponzo).
- Tuần 2 • Hai mũi tên Müller-Lyer và thước đo. Đường ngang trong tường gạch Café Wall. Hai hình cong Jastrow xếp chồng để kiểm chứng.
- Tuần 3 • Bình hoa hay hai khuôn mặt Rubin. Khối lập phương Necker đảo chiều sâu. Tam giác Kanizsa biến mất khi xoay các đĩa.
- Tuần 4 • Đường bị che Poggendorff. Hai đường thẳng trên nền tia Hering. Bóng đổ bàn cờ với dải màu nối hai ô.
Mỗi lần chỉ thay một yếu tố như thời điểm bật lời giải. Đừng đăng lại cùng cảnh chỉ đổi màu. Tự vẽ và kiểm tra đáp án bằng kích thước hoặc mã màu thật.

## Ra quyết định
Điền tracking.csv sau 48 giờ và 7 ngày. Mỗi dòng ứng với một nền tảng và một mốc. Dùng số giây xem trung bình chia thời lượng để so các tập cùng độ dài. Có thể vượt 100% khi xem lại. Ghi tỷ lệ xem hết nếu có, tỷ lệ chọn xem trên Shorts và quốc gia hàng đầu. Không điền số 0 cho dữ liệu thiếu.
- Ngày 30 • So riêng từng nền tảng ở mốc 7 ngày. Ưu tiên tập có tỷ lệ xem trung bình và lượt chia sẻ trên 1.000 lượt xem cùng cao hơn trung vị kênh. Với tập chưa đủ 7 ngày, chờ đủ trước khi kết luận. Nếu rơi trước lời giải, thử đưa lời giải lên giây 5.
- Ngày 31–60 • Mỗi tuần hai tập mới theo dạng tốt nhất và một thử nghiệm. Thử một truyện bí ẩn bằng hình 20 giây, người xem tìm manh mối rồi xem phân tích. Chọn giờ theo dữ liệu người xem thực tế. Nếu hai nền tảng khác nhau, thay câu mở đầu theo từng nơi.
- Ngày 61–90 • Chỉ tăng lên 4–5 tập mỗi tuần nếu hai tuần liên tiếp giữ được tỷ lệ xem và chia sẻ, đồng thời còn đủ thời gian kiểm duyệt. Nếu chưa có tín hiệu, đổi chủ đề trước khi mua dịch vụ. Đánh giá bằng chi phí mỗi tập, tỷ lệ người xem mục tiêu và người theo dõi mới. Không dự toán doanh thu theo lượt xem.

## Vận hành
Giải nén, mở shorts-en/index.html qua máy chủ web để duyệt, tải từng tệp và sao chép mô tả. MP4 đã có chữ. SRT dùng khi biên tập. Xem thử trên điện thoại, kiểm tra âm thanh, nhãn AI theo yêu cầu nền tảng và quyền tác giả trước khi đăng. Không có kết nối tài khoản hay lịch đăng tự động.

Dựng lại trên Windows với Python 3.12, FFmpeg trong PATH. Mở PowerShell trong thư mục tools/shorts-en của kho GitHub.

    py -3.12 -m venv .venv
    .venv\Scripts\python.exe -m pip install piper-tts==1.9.2 pillow==13.0.0
    .venv\Scripts\python.exe -m piper.download_voices en_US-ljspeech-medium
    .venv\Scripts\python.exe shorts.py

Thêm dots, light hoặc rails sau shorts.py để chọn tập. Sửa shorts.json theo cấu trúc mã cảnh, tiêu đề, bảy câu tiếng Anh ngắn. Chạy lại sẽ thay tệp cùng tên. Cập nhật tiêu đề và mô tả trong dist/shorts-en/library.js nếu đổi nội dung. Ba mẫu có chuyển động riêng trong hàm draw của shorts.py. Muốn thêm hiệu ứng khác cần viết thêm mã. Giọng tổng hợp dùng Piper LJ Speech, xem voice.txt. Không cần card đồ họa rời để chạy ba tập này.
