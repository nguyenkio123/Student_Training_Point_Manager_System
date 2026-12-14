# Hướng dẫn Deploy Module 1 lên Production (Miễn phí 0đ: Neon + Render + Vercel)

Tổng thời gian thực hiện: **~10 phút**.

## Kiến trúc Production

```
Browser (HTTPS)
  └── Vercel (Next.js 15 — Root: module1/frontend)
        ├── /api/locale (chạy trên Vercel)
        └── /api/* (Vercel rewrite server-side → giữ HttpOnly cookie cùng domain, không lỗi CORS)
              └── Render (NestJS 11 — Root: module1/backend, Health: /api/health)
                    └── Neon (PostgreSQL Cloud)
```

---

## Bước 1 — Tạo PostgreSQL trên Neon (~2 phút)

1. Đăng nhập https://console.neon.tech (bằng GitHub) → **Create Project** (Region: **Singapore**).
2. Sao chép chuỗi kết nối **Connection string** (dạng `postgresql://neondb_owner:...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).
3. Mở **SQL Editor** trên Neon → dán toàn bộ nội dung file `module1/backend/prisma/sql/000_full_schema.sql` → bấm **Run** (tạo đủ 11 bảng, 3 enum, 2 view, 12 trigger).
4. Seed dữ liệu mẫu từ máy local (chạy 1 lần):
   ```powershell
   $env:DATABASE_URL="CHUOI_KET_NOI_NEON_CUA_BAN"
   npm --prefix d:\Project\module1\backend run db:seed
   ```

---

## Bước 2 — Deploy Backend NestJS lên Render (~3 phút)

1. Đăng nhập https://dashboard.render.com (bằng GitHub) → **New +** → **Blueprint** (chọn repo `Student_Training_Point_Manager_System`, Render tự đọc file `render.yaml`) **HOẶC** tạo **Web Service** thủ công với thông số:
   - **Root Directory**: `module1/backend`
   - **Build Command**: `npm ci --include=dev && npm run db:generate && npm run build`
   - **Start Command**: `npm run start:prod`
   - **Health Check Path**: `/api/health`
2. Tạo 1 chuỗi `JWT_SECRET` ngẫu nhiên ≥ 32 ký tự (lưu lại để điền giống hệt cho Vercel ở Bước 3):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Điền **Environment Variables** trên Render:

| Biến | Giá trị |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Chuỗi kết nối Neon ở Bước 1 |
| `JWT_SECRET` | Chuỗi 64 ký tự vừa tạo |
| `JWT_EXPIRES_IN` | `8h` |
| `ENABLE_SWAGGER` | `true` (đổi `false` nếu muốn ẩn `/api/docs`) |
| `FRONTEND_URL` | Tạm điền `http://localhost:3000`, sẽ cập nhật link Vercel sau Bước 3 |

4. Chờ deploy xong → kiểm tra `https://<ten-render>.onrender.com/api/health` trả `{"data":{"status":"ok","database":"connected",...}}`.

---

## Bước 3 — Deploy Frontend Next.js lên Vercel (~2 phút)

1. Đăng nhập https://vercel.com/new (bằng GitHub) → Import repo `Student_Training_Point_Manager_System`.
2. Ở mục **Root Directory**, bấm **Edit** → chọn **`module1/frontend`**.
3. Điền **Environment Variables** trên Vercel:

| Biến | Giá trị |
|---|---|
| `BACKEND_API_URL` | `https://<ten-render>.onrender.com` *(không có dấu `/` ở cuối)* |
| `JWT_SECRET` | **GIỐNG HỆT** `JWT_SECRET` đã điền trên Render |
| `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS` | `true` (đổi `false` nếu muốn ẩn khung tài khoản mẫu trên trang Login) |

4. Bấm **Deploy** → nhận link chính thức `https://<ten-app>.vercel.app`.

---

## Bước 4 — Hoàn tất & Kiểm tra (~2 phút)

1. Quay lại Render → Environment → sửa `FRONTEND_URL` thành `https://<ten-app>.vercel.app` → Save (Render tự restart ~30s).
2. Mở `https://<ten-app>.vercel.app/login`:
   - Đăng nhập bằng `admin@system.edu.vn` / `Admin@123`.
   - Kiểm tra `/dashboard`, `/profile`, `/admin/users`, `/admin/roles`, chuyển `VI/EN` và `Sáng/Tối`.
3. **Lưu ý Render Free Tier**: Sau 15 phút không có request, backend tự ngủ nên lần mở đầu tiên sau khi ngủ mất khoảng 20–30 giây để đánh thức; các request tiếp theo phản hồi nhanh bình thường.
