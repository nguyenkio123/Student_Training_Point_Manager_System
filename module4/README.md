# Module 4 - Notifications, Excel Reporting & Data Backup

Bản đầy đủ của hệ thống: gồm Module 1–3 và phần mới dưới đây. Dùng chung database.

## Chức năng

- **Thông báo**: chuông trên thanh đầu trang (cập nhật mỗi 30 giây) và trang `/notifications`. Được tạo bằng trigger trong database khi:
  - điểm rèn luyện được cộng, thay đổi hoặc bị hủy;
  - kết quả tham gia là không thành công;
  - sự kiện đang chờ tham gia đổi giờ hoặc địa điểm;
  - khiếu nại đổi trạng thái (gửi cho sinh viên) hoặc có khiếu nại mới (gửi cho người có quyền `complaints:manage`).
- **Báo cáo Excel** (`/reports`): điểm rèn luyện (tổng hợp + chi tiết) và tham gia sự kiện (danh sách + theo sự kiện); lọc theo học kỳ, khoa, lớp, sự kiện.
- **Sao lưu & khôi phục** (`/backups`): tải toàn bộ dữ liệu về file JSON, khôi phục từ file, xem lịch sử.

## Cài đặt

```bash
cd module4
npm install
npm --prefix backend install
npm --prefix frontend install
```

Tạo `backend/.env` và `frontend/.env.local` từ các file `.env.example` (`JWT_SECRET` hai bên giống nhau).

Database **mới**: chạy `backend/prisma/sql/000_full_schema.sql` trước.
Mọi database (mới hoặc đang dùng cho Module 1–3): chạy `backend/prisma/sql/002_module4.sql` (chạy lại nhiều lần vẫn an toàn).

```bash
psql "<connection-string-không-có-?schema=...>" -f backend/prisma/sql/002_module4.sql
npm --prefix backend run db:generate
npm run db:seed
npm run dev
```

Thông báo chỉ được tạo cho thay đổi xảy ra sau khi chạy file SQL.

## API

| Method | Đường dẫn | Quyền |
| --- | --- | --- |
| GET | /api/notifications, /api/notifications/unread-count | notifications:read |
| PATCH | /api/notifications/:id/read | notifications:read |
| POST | /api/notifications/read-all | notifications:read |
| DELETE | /api/notifications/:id | notifications:read |
| GET | /api/reports/meta, /training-points, /participation | reports:export (không phải sinh viên) |
| GET, POST | /api/backups | system:backup_restore (chỉ admin) |
| POST | /api/backups/restore (multipart: `file`, `confirm=RESTORE`) | system:backup_restore (chỉ admin) |

## Quy tắc

- Báo cáo tham gia: manager chỉ thấy sự kiện do mình tạo, admin thấy tất cả.
- Khôi phục **thay thế toàn bộ** dữ liệu trong một transaction; lỗi thì giữ nguyên dữ liệu cũ. Nên tạo bản sao lưu mới trước khi khôi phục, và làm lúc ít người dùng.
- File sao lưu chứa tài khoản và mật khẩu đã băm: không commit lên Git, không gửi qua kênh công khai. Checksum chỉ phát hiện file hỏng hoặc bị sửa vô ý, chỉ khôi phục file do chính bạn giữ.
- File tối đa 25 MB. Cấu trúc database không nằm trong file sao lưu.
- Tài khoản database phải là chủ sở hữu các bảng (để tạm tắt trigger khi khôi phục).

## Deploy

Đổi thư mục gốc: Render dùng `module4/backend`, Vercel dùng `module4/frontend`. Biến môi trường như Module 1.
