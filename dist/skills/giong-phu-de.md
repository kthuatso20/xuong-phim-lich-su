---
name: giong-phu-de
description: Giọng & phụ đề cho quy trình sản xuất video lịch sử.
---

# Giọng & phụ đề

## Đầu vào

Kịch bản đã duyệt và cấu hình giọng.

## Thực hiện

Tạo lời dẫn bằng Piper. Tạo SRT đồng bộ theo thời lượng thu thực tế. Dùng parseSrt của @remotion/captions để chuyển sang JSON và kiểm tra phụ đề rỗng, trùng thời gian hoặc vượt thời lượng.

## Đầu ra

WAV, SRT và JSON mốc thời gian.
