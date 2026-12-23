# Module 2 - Event Management & Registration

Quản lý sự kiện rèn luyện và đăng ký tham gia. Module dùng chung database và hệ thống đăng nhập/phân quyền của Module 1.

Stack: React (Next.js), NestJS, PostgreSQL, Prisma.

## Chức năng

- Event Management: tạo, sửa, xóa, tìm kiếm và lọc sự kiện theo danh mục, thời gian.
- Event Registration & Participation: sinh viên đăng ký theo loại tham gia (người tham gia, cổ vũ, ban tổ chức), hủy đăng ký trước giờ bắt đầu; ban tổ chức xác nhận kết quả thành công / không thành công.
- Điểm rèn luyện được cấp tự động bởi trigger trong database khi kết quả là thành công (cần cấu hình `point_weights`).

## Chạy local

```bash
cd module2
npm install
npm --prefix backend install
npm --prefix frontend install
```

Tạo `backend/.env` và `frontend/.env.local` từ các file `.env.example`. `JWT_SECRET` hai bên phải giống nhau.

Với database mới, chạy `backend/prisma/sql/000_full_schema.sql` trước, sau đó:

```bash
npm --prefix backend run db:generate
npm run db:seed
npm --prefix backend run db:seed:module2
npm run dev
```

- Web: http://localhost:3000
- API: http://localhost:4000/api (Swagger: /api/docs)

`db:seed:module2` tạo danh mục sự kiện, loại tham gia và điểm mẫu. Đặt `SEED_SAMPLE_EVENTS=true` để thêm 3 sự kiện mẫu.

## API

| Method | Đường dẫn | Quyền |
| --- | --- | --- |
| GET | /api/events/meta | events:read |
| GET | /api/events | events:read |
| GET | /api/events/:id | events:read |
| POST | /api/events | events:manage |
| PATCH | /api/events/:id | events:manage |
| DELETE | /api/events/:id | events:manage |
| POST | /api/registrations | registrations:create |
| DELETE | /api/registrations/:id | registrations:create |
| GET | /api/registrations/me | events:read |
| GET | /api/registrations?eventId= | registrations:manage |
| PATCH | /api/registrations/:id/result | registrations:manage |

## Quy tắc

- Đăng ký đóng khi sự kiện bắt đầu và khi đủ số chỗ.
- Manager chỉ quản lý sự kiện do mình tạo, admin quản lý tất cả.
- Chỉ xác nhận kết quả sau khi sự kiện bắt đầu.
- Không xóa được sự kiện đã có người đăng ký.

## Deploy

Giống Module 1, đổi thư mục gốc: Render dùng `module2/backend`, Vercel dùng `module2/frontend`. Biến môi trường: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL` (backend); `BACKEND_API_URL`, `JWT_SECRET` (frontend).
