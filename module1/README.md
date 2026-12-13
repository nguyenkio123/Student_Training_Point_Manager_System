# Student Training Point Management System — Module 1

Full-stack monorepo implementing **Module 1 (Authentication, User Profile, User Account Management & Dynamic RBAC)** for the 4-module Student Training Point Management System.

## Architecture

- **`backend/`**: NestJS 11 + TypeScript + Prisma 6 + PostgreSQL (`student_point_db`) + Swagger (`/api/docs`)
  - Dynamic DB-backed RBAC (`JwtAuthGuard`, `PermissionsGuard`) — account locks and role permission edits take effect immediately.
  - Additive RBAC tables (`system_roles`, `permissions`, `role_permissions`, `users.custom_role_id`) keeping existing `users.role` (`student | manager | admin`) compatible with Modules 2–4.
- **`frontend/`**: Next.js 15 (App Router) + React 19 + Tailwind CSS v4 + `shadcn/ui` + `next-intl` (Vietnamese / English) + Light/Dark theme
  - Same-origin `/api/:path*` proxy (`afterFiles` rewrite to NestJS) + SSR data fetching + Edge JWT middleware.

## Quick Setup

1. **Install dependencies**:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment files**:
   - Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and a 32+ char `JWT_SECRET`.
   - Copy `frontend/.env.example` to `frontend/.env.local` and set the **same** `JWT_SECRET` and `BACKEND_API_URL="http://localhost:4000"`.

3. **Apply RBAC SQL & Seed PostgreSQL**:
   ```bash
   # Execute backend/prisma/sql/001_module1_rbac.sql on student_point_db, then:
   npm --prefix backend run db:generate
   npm run db:seed
   ```

4. **Run both servers**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:4000/api`
   - Swagger Docs: `http://localhost:4000/api/docs`

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@system.edu.vn` | `Admin@123` |
| Manager | `manager@system.edu.vn` | `Manager@123` |
| Student (`SV2024001`) | `student@system.edu.vn` | `Student@123` |

## Tests & Build

```bash
npm test
npm run build
```
