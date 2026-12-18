# Hướng dẫn triển khai Google Apps Script (`CSA_SPCK_Drive_API`)

Hệ thống chạy trực tiếp trên Google Drive của giáo viên qua **Google Apps Script**:
- **Học sinh (`index.html`)**: Chỉ cần nhập **Họ và tên** (tự động chuẩn hóa viết thường, không dấu). Nếu chưa có hồ sơ thì hệ thống tự tạo thư mục riêng trên Drive; nếu đã có thì tải lại toàn bộ tiến độ, chỉ số, nhật ký AI và kho tệp đã nộp theo từng tuần. Không lộ link Drive. Mọi lần lưu/nộp tạo phiên bản bất biến (`v001`, `v002`, ...), không ghi đè bản cũ.
- **Giáo viên (`gv.html`)**: Cổng riêng khóa bằng `TEACHER_KEY` để xem tiến độ cả lớp theo 4 tuần, xem điểm tự chấm Barem 5/5, nhật ký dùng AI, tải/mở tệp bài làm trên Drive, tùy chỉnh nhận xét và xuất báo cáo gửi phụ huynh vào tab `BaoCaoPhuHuynh` của `Tracking_Master` cũng như thư mục `CSA_SPCK_Submissions/BaoCao_PhuHuynh/`.

---

## Các bước cài đặt lần đầu

1. Truy cập [script.google.com](https://script.google.com) → chọn **Dự án mới (New project)** → đặt tên `CSA_SPCK_Drive_API`.
2. Xóa code mặc định trong `Code.gs`, dán toàn bộ nội dung file [Code.gs](./Code.gs) vào và bấm **Lưu (`Cmd/Ctrl + S`)**.
3. Chọn hàm **`setupProject`** trên thanh công cụ → bấm **Chạy (Run)** → cấp quyền truy cập Google Drive & Google Sheets.
4. Mở **Nhật ký thực thi (Execution log)** để ghi lại:
   - `TEACHER_KEY=...` (dùng để đăng nhập `gv.html`)
   - `ROOT_FOLDER_URL=...` (thư mục `CSA_SPCK_Submissions` trên Drive của bạn)
   - `SHEET_URL=...` (file `Tracking_Master`)
5. Bấm **Triển khai (Deploy)** → **Tùy chọn triển khai mới (New deployment)** → chọn loại **Ứng dụng web (Web app)**:
   - **Thực thi dưới danh nghĩa (Execute as):** `Tôi (Me)`
   - **Người có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)`
6. Copy **Web app URL** vừa tạo (dạng `https://script.google.com/macros/s/.../exec`), dán vào hằng số `DEFAULT_CLOUD_API` ở cả hai file:
   - `build/index.tpl.html`
   - `build/gv.tpl.html`
7. Chạy build & kiểm thử lại trước khi push lên GitHub Pages:
   ```bash
   python3 build/build.py
   npm test
   ```

---

## Khi cập nhật code `Code.gs` về sau

1. Dán code mới vào `Code.gs` → Lưu (`Cmd/Ctrl + S`).
2. Nếu thay đổi `TARGET_ROOT_FOLDER_ID` (thư mục gốc lưu bài), chọn hàm **`setupProject`** → **Chạy (Run)** để cập nhật `ROOT_FOLDER_ID` mới (và di chuyển `Tracking_Master` vào đúng thư mục lớp, giữ nguyên `TEACHER_KEY` cũ). Nếu không đổi thư mục gốc thì không cần chạy lại `setupProject()`.
3. Nếu quên mã giáo viên: chọn hàm **`xemHoacTaoMaGiaoVien`** → **Chạy (Run)** để xem lại `TEACHER_KEY`.
4. Bấm **Triển khai (Deploy)** → **Quản lý các mục triển khai (Manage deployments)** → bấm **Chỉnh sửa** → ở mục **Phiên bản (Version)** chọn **Phiên bản mới (New version)** → **Triển khai** để giữ nguyên Web App URL cũ.
