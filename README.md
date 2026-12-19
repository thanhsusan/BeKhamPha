# Bé Khám Phá — Thế Giới Tuổi Thơ

Ứng dụng game giáo dục **offline-first** tiếng Việt dành cho bé **3–6 tuổi** (tối ưu cho máy tính bảng Android xoay ngang `sensorLandscape`).

## Điểm nổi bật
- **6 thế giới tương tác có vật lý thật (`matter-js`) & cấp độ `Lv.1 / Lv.2 / Lv.3` tự động lên cấp**:
  1. Thành Phố Xe Cộ (xe tải, cứu hỏa, tên lửa, chế độ đêm ở `Lv.3`)
  2. Thung Lũng Khủng Long (ấp trứng, cho ăn theo sở thích, Giai Điệu Đá Nhạc, đố vui)
  3. Vườn Chữ Cái Việt (29 chữ cái, tập tô, ghép từ, thanh chọn nhanh 29 chữ)
  4. Xưởng Toán Vui (đếm, cân thăng bằng, cộng/trừ bóp bóng, so sánh cá sấu)
  5. Xưởng Tư Duy (xếp hình, tháp gỗ mục tiêu, quy luật, phân loại)
  6. Ngôi Nhà Gia Đình (nấu ăn theo công thức, tưới hoa, dọn đồ chơi, mời nước, gắn kết)
- **Giọng nói gần gũi cho bé**:
  - Giọng bot nữ miền Nam (`vi-VN-HoaiMyNeural`, 137 câu ngắn gọn được đóng gói offline trong app).
  - **8 ô ghi âm giọng thật của Ba Má** (thu trực tiếp hoặc tải file `MP3/M4A/WAV/OGG`) + chế độ `Chỉ ghi âm` / `Ưu tiên ghi âm` / `Bot ít nói`.
- **Cập nhật ngay trong app qua GitHub**:
  - **Cập nhật nhỏ** (nội dung game, âm thanh, giao diện): hiện nút **"Update ngay"** — tải gói vá `BeKhamPha-Web.html` (~1.6 MB), kiểm tra SHA-256 rồi áp dụng ngay trong app, không mất sao hay giọng ghi âm.
  - **Cập nhật lớn** (nâng cấp lõi Android/APK): hiện nút **"Tải bản cập nhật mới ngay"** — tải APK từ GitHub Releases, kiểm tra SHA-256 và mở trình cài đặt Android.
  - Vào **Góc Phụ Huynh** (giữ nút Bánh răng ở góc trên bên phải 1.6 giây → giải phép tính nhỏ) → tab **Cập Nhật**.

## Cài đặt trên máy tính bảng Android
1. Mở trang [Releases mới nhất](https://github.com/thanhsusan/BeKhamPha/releases/latest) trên máy tính bảng.
2. Tải file `BeKhamPha-vX.Y.Z.apk` về máy.
3. Mở file `.apk` → cho phép **"Cài đặt ứng dụng không xác định"** nếu Android hỏi → bấm **Cài đặt**.
4. Chơi 100% offline; chỉ cần bật Wi-Fi khi muốn kiểm tra cập nhật mới.

## Lệnh build & phát hành (Windows PowerShell)
```powershell
# Build kiểm thử Web HTML + APK
.\build_all.ps1

# Xuất bản cập nhật nhỏ (OTA trong app, nút "Update ngay")
.\publish_release.ps1 -Mode patch -Notes "Mô tả ngắn"

# Xuất bản cập nhật lớn (APK mới trên GitHub Releases, nút "Tải bản cập nhật mới ngay")
.\publish_release.ps1 -Mode major -VersionName "1.1.0" -Notes "Mô tả nâng cấp"
```
