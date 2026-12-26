# Bé Khám Phá v5.2.0 — Phòng Đồ Chơi Gỗ Montessori

Ứng dụng đồ chơi giáo dục tương tác cho bé 3–6 tuổi (cảm hứng từ **Pok Pok Playroom**): thiết kế tối giản, không chấm điểm/đếm giờ, không popup trắc nghiệm gò bó — ưu tiên thao tác vật lý tự nhiên, âm thanh ASMR mộc mạc và giọng thuyết minh miền Nam ấm áp (`vi-VN-HoaiMyNeural` + giọng thu âm thật của Ba/Má).

## 6 Món Đồ Chơi Trên Kệ Gỗ
1. **Máy Bi Gỗ Kỳ Diệu (`Matter.js`)** — lắp/xoay máng gỗ, bánh răng, chuông đồng ngũ cung, cầu bập bênh, đệm nảy cùng guồng nâng bi tuần hoàn.
2. **Bảng Bận Rộn Tinh Nghịch** — 8 cơ cấu cơ khí xúc giác: 3 công tắc pha màu đèn, 3 bánh răng ăn khớp, bàn tính hạt gỗ 1–10, túi nỉ khóa kéo bất ngờ, chốt đồng & cửa bí mật, núm xoay 12 khấc + chuông đồng, rãnh tàu vũ trụ và đàn xylophone 5 thanh.
3. **Tàu Hỏa & Thị Trấn Gỗ** — đẩy trực tiếp đầu máy hoặc chọn tốc độ, kéo còi, nối toa, đón khách tại nhà ga, rửa xe bọt tuyết, rào chắn đường sắt, cối xay gió và vòi nước tưới hoa.
4. **Nhạc Sĩ Đốm Mềm** — 7 bạn đốm mềm ngũ cung liếc mắt theo tay bé + bảng ghim nhịp 8 bước với 3 âm sắc (Giọng hát, Đàn gỗ, Kalimba) và 4 giai điệu mẫu.
5. **Căn Bếp Ấm Áp** — 8 nguyên liệu tươi, thớt thái rau củ / đập trứng, nồi súp hoà màu theo nguyên liệu, đút cho Bibo / Chú Gấu / Cô Mèo ăn (há miệng, nhai, ợ vui) và vòi nước rửa bát.
6. **Khối Gỗ, Chữ & Số Montessori** — xếp tháp vật lý (`Matter.js`), tô rãnh 29 chữ cái Việt & ghép 16 từ nam châm tự sửa sai, cùng cân đòn gỗ đếm số 1–10.

Ngoài ra trên nóc kệ có **Hộp Thư Trái Tim Gia Đình** (12 thẻ gắn kết Ba/Má) và **Cửa sổ đổi sáng** (Nắng sớm / Hoàng hôn / Đêm sao).

## Cập nhật trong app (v4 / v5.0 / v5.1 → v5.2)
- Giữ nguyên `applicationId = "com.bekhampha.app"`, toàn bộ tên bé, cài đặt và giọng thu âm của Ba Má.
- Mở biểu tượng **Bánh răng** góc trên phải (giữ 1.5s) → giải phép tính nhỏ → tab **Cập Nhật** → tải bản **v5.2.0** trực tiếp trên máy tính bảng.

## Build & Phát hành
- Test web: `cd web; npm test; npm run build`
- Build & publish: `.\publish_release.ps1 -Mode major -VersionName '5.2.0' -MinAppVersionCode 15 -Notes '...'`
