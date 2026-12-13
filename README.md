# Student Training Point Management System

Monorepo containing all 4 modules of the Student Training Point Management System.

## Modules

- **`module1/`** — Authentication, User Profile, User Accounts & Dynamic RBAC (`NestJS 11 + Prisma 6 + PostgreSQL` backend & `Next.js 15 + React 19 + shadcn/ui` frontend)
- **`module2/`** — Event Management & Participation *(planned)*
- **`module3/`** — Point Rules, Training Points & Complaints *(planned)*
- **`module4/`** — Notifications, Excel Reporting & Data Backup *(planned)*

## Quick Start (Module 1)

```bash
cd module1
npm install
npm --prefix backend install
npm --prefix frontend install
npm run dev
```

See [module1/README.md](module1/README.md) for environment setup, database seeding, and demo credentials.
