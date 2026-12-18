# CSA_SPCK · Lộ trình 4 tuần Sản phẩm cuối khóa (CSA)

Web App hỗ trợ học sinh khóa **Computer Scientist Advanced (CSA)** hoàn thành Sản phẩm cuối khóa (Data Science + Linear Regression + Streamlit) trong **4 tuần** (Buổi 10–14), kết nối **Google Apps Script** để lưu trữ tiến độ theo phiên bản bất biến và lưu tệp bài làm về **Google Drive** của giáo viên (không ghi đè, không lộ link Drive cho học sinh).

| Tuần | Buổi học | Nội dung chính | Mục nộp |
|---|---|---|---|
| Tuần 1 | Buổi 10 | Chốt Problem Statement, 3–4 câu hỏi thống kê, tìm `.csv` mở & dựng khung `app.py` | `Lab10` |
| Tuần 2 | Buổi 11 | Làm sạch dữ liệu, tạo cột mới, `groupby`/`sort_values`, vẽ biểu đồ & nhúng Dashboard | `Lab11` |
| Tuần 3 | Buổi 12 | Chia Train/Test, huấn luyện Linear Regression ($R^2$, MSE), công nghệ ngoài, form dự đoán | `Lab12` |
| Tuần 4 | Buổi 13–14 | Slide Data Story, đóng gói thư mục chuẩn, ôn 3 câu phản biện BGK & tự chấm Barem 5/5 | `SPCK_Final` |

## Cấu trúc thư mục

```
CSA_SPCK/
├─ site/                       # File tĩnh build ra để deploy GitHub Pages
│  ├─ index.html               # Cổng học sinh (Lộ trình 4 tuần, Prompt AI, Barem 5/5, Drive Sync)
│  └─ gv.html                  # Cổng giáo viên (khóa bằng TEACHER_KEY)
├─ build/                      # Mã nguồn giao diện
│  ├─ index.tpl.html           # Template cổng học sinh
│  ├─ gv.tpl.html              # Template cổng giáo viên
│  ├─ base.css                 # Stylesheet dùng chung
│  └─ build.py                 # Ghép base.css vào site/index.html & site/gv.html
├─ apps-script/                # Backend Google Drive + Google Sheets
│  ├─ Code.gs                  # Google Apps Script API cho CSA_SPCK_Submissions
│  └─ DEPLOY_GUIDE.md          # Hướng dẫn cài đặt & lấy Web App URL
└─ tests/
   └─ hub.test.js              # Kiểm thử tự động (Code.gs, pure functions, jsdom UI, bảo mật)
```

## Làm việc & Triển khai

1. **Chỉnh sửa giao diện**: Sửa `build/index.tpl.html`, `build/gv.tpl.html` hoặc `build/base.css`, sau đó chạy:
   ```bash
   python3 build/build.py
   ```
   *(Không sửa trực tiếp `site/index.html` hay `site/gv.html`.)*
2. **Kiểm thử tự động**:
   ```bash
   npm install
   npm test
   ```
3. **Kết nối Google Drive của giáo viên**: Xem chi tiết tại [apps-script/DEPLOY_GUIDE.md](./apps-script/DEPLOY_GUIDE.md).
