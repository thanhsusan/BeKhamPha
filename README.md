# Bé Khám Phá v5.5.0 — Phòng Đồ Chơi Gỗ Montessori

Ứng dụng đồ chơi giáo dục tương tác cho bé 3–6 tuổi (cảm hứng từ **Pok Pok Playroom**): thiết kế tối giản, không chấm điểm/đếm giờ, không popup trắc nghiệm gò bó — ưu tiên thao tác vật lý tự nhiên, âm thanh ASMR mộc mạc và giọng thuyết minh miền Nam ấm áp (`vi-VN-HoaiMyNeural` + giọng thu âm thật của Ba/Má).

## 6 Món Đồ Chơi Trên Kệ Gỗ
1. **Máy Bi Gỗ Kỳ Diệu (`Matter.js`)** — lắp/xoay máng gỗ, bánh răng, chuông đồng ngũ cung, cầu bập bênh, đệm nảy cùng guồng nâng bi tuần hoàn.
2. **Bảng Bận Rộn Tinh Nghịch** — 8 cơ cấu cơ khí xúc giác: 3 công tắc pha màu đèn, 3 bánh răng ăn khớp, bàn tính hạt gỗ 1–10, túi nỉ khóa kéo bất ngờ, chốt đồng & cửa bí mật, núm xoay 12 khấc + chuông đồng, rãnh tàu vũ trụ và đàn xylophone 5 thanh.
3. **Đảo Khủng Long Mở (Montessori Open-World)** — quần đảo Kỷ Phấn Trắng màu nước 2.5D (`2800×1900`), kéo/phóng to đa điểm với cơ chế **vẽ đường dẫn chấm bi (`trace-a-path`)**: 6 loài khủng long + ấp trứng nở con, núi lửa hữu cơ, hố nhựa đường, hang xuyên núi, đá lăn tương tác chéo, hóa thạch, nấm domino, **5 vật thể đất liền mới** (geyser suối nước nóng, hoa khổng lồ & bướm, gỗ rỗng ú òa, cột đá chuông cổ, lửa trại), **8 sinh vật/vật thể biển** (san hô, sò ngọc trai, rùa biển, sứa phát quang, cua cát, sao biển, xoáy nước, gỗ trôi đánh thức Khủng Long Biển), **5 cụm thời tiết riêng từng khu vực** (tro ấm, gió thung lũng, tuyết rơi đỉnh đá, mưa rào & cầu vồng 7 sắc đầm lầy, giông biển) và chu kỳ Sáng / Hoàng hôn / Đêm đom đóm.
4. **Nhạc Sĩ Đốm Mềm** — dàn hợp xướng 8 bạn đốm mềm đủ quãng ngũ cung (Đô–Mi+) với mũ nhạc cụ theo 4 âm sắc (Đồng ca, Đàn gỗ, Kalimba, Chuông), kéo giãn dọc đổi cao độ đàn hồi, bật/tắt hòa âm tự động, bảng ghim nhịp 8×8 có thêm trống tay & lắc cát, 5 giai điệu mẫu (gồm *Kìa Bướm Vàng*) và nút *Sáng tác vui*.
5. **Tranh Ghép Hình Gỗ Montessori** — 2 chế độ học hình học & thẩm mỹ: *Ghép Tranh Gỗ* (8 bức tranh sống động: Cá Vàng Bơi, Thuyền Buồm, Tên Lửa Vũ Trụ, Ngôi Nhà Ấm, Bướm Mùa Xuân, Khủng Long Con, Mèo Con & Len, Vịt Vàng Bơi Hồ — ghép xong tranh cử động & phản hồi vui nhộn) và *Hoa Gỗ Đối Xứng* (bảng 11×9 đối xứng gương đôi / mandala 4 cánh, xoay hoa như hộp nhạc và mẫu hoa mới).
6. **Khối Gỗ, Chữ & Số Montessori** — xếp tháp vật lý (`Matter.js`), tô rãnh 29 chữ cái Việt & ghép 16 từ nam châm tự sửa sai, cùng cân đòn gỗ đếm số 1–10.

Ngoài ra trên nóc kệ có **Hộp Thư Trái Tim Gia Đình** (12 thẻ gắn kết Ba/Má) và **Cửa sổ đổi sáng** (Nắng sớm / Hoàng hôn / Đêm sao).

## Cập nhật trong app (v4 / v5.0 / v5.1 / v5.2 / v5.3 / v5.4 → v5.5)
- Giữ nguyên `applicationId = "com.bekhampha.app"`, toàn bộ tên bé, cài đặt và giọng thu âm của Ba Má.
- Mở biểu tượng **Bánh răng** góc trên phải (giữ 1.5s) → giải phép tính nhỏ → tab **Cập Nhật** → tải bản **v5.5.0** trực tiếp trên máy tính bảng.

## Build & Phát hành
- Test web: `cd web; npm test; npm run build`
- Build & publish: `.\publish_release.ps1 -Mode major -VersionName '5.5.0' -MinAppVersionCode 15 -Notes '...'`
