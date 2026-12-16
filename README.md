# ACMS Backend — Academy Course Management API

API for **ACMS**, the operations system an academy uses to run its course schedule: subjects, course offerings by program/language/group/semester, lecture calendars, instructor availability, conflict detection, and reschedule approvals.

Admins manage the catalogue and schedule; instructors see their assigned courses, their personal calendar, and submit reschedule requests for approval.

## At a glance

| | |
|---|---|
| **Routes** | 50 HTTP route handlers under `/api/v1` |
| **Modules** | 9 feature modules — auth, users, subjects, course offerings, lectures, scheduling, availability, instructor, reschedule requests |
| **Database** | PostgreSQL 17 with 8 tables managed by Drizzle ORM |
| **Roles** | `admin` and `instructor`, enforced by JWT guard + role guard |
| **Tokens** | Access token 15m, refresh token 7d; Argon2 password hashing |
| **Deploy config** | Dockerfile, Docker Compose for PostgreSQL, Fly.io `fly.toml` |

## Features

- **Authentication** — email/password login, JWT access and refresh tokens, `GET /auth/me`, role-aware guards, Argon2 hashing, seeded admin and instructor accounts.
- **Users** — admin-only user management with paginated listing, create, update, and delete.
- **Subjects** — CRUD plus archive/unarchive, so retired subjects can stay attached to historical offerings.
- **Course offerings** — create course instances keyed by subject, program, language, group, and semester; assign or unassign an instructor; update and delete; instructors can fetch their own offerings.
- **Lectures** — single create, update, delete, and list filters by course offering, month, and instructor. Bulk generation creates a term's lecture slots from a weekly schedule in one request. Lecture status supports scheduled, completed, and cancelled.
- **Scheduling** — propose dates/times and run conflict detection before committing a schedule; query an instructor's calendar for a date range.
- **Instructor availability** — weekly availability windows per instructor with create, list, update, delete, and an instructor-scoped lookup.
- **Reschedule workflow** — instructors submit a request with a proposed date and time linked to a scheduled lecture. Admins list pending/resolved requests, filter by status, and resolve with `approved` or `rejected`. Approving a request cancels the original lecture and creates the replacement in one transaction; only pending requests can be resolved.
- **Instructor views** — dedicated endpoints for the instructor's profile, availability, lectures, and offerings.
- **Consistent API behaviour** — global `api/v1` prefix, uniform `{ success, data, error, meta }` response envelope, strict validation (`whitelist` + `forbidNonWhitelisted`), pagination metadata, and pino request logging.

## API overview

Base path: `/api/v1`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| Users (admin) | `GET /users`, `GET /users/:id`, `POST /users`, `PATCH /users/:id`, `DELETE /users/:id` |
| Subjects | `GET /subjects`, `GET /subjects/:id`, `POST /subjects`, `PATCH /subjects/:id`, `PATCH /subjects/:id/archive`, `PATCH /subjects/:id/unarchive`, `DELETE /subjects/:id` |
| Course offerings | `GET /course-offerings`, `GET /course-offerings/my`, `GET /course-offerings/:id`, `POST /course-offerings`, `PATCH /course-offerings/:id`, `PATCH /course-offerings/:id/instructor`, `DELETE /course-offerings/:id` |
| Lectures | `GET /lectures`, `GET /lectures/:id`, `POST /lectures`, `POST /lectures/bulk-generate`, `PATCH /lectures/:id`, `DELETE /lectures/:id` |
| Scheduling | `POST /scheduling/propose`, `POST /scheduling/conflicts`, `GET /scheduling/instructor/:id` |
| Availability | `GET /availability`, `GET /availability/instructor/:instructorId`, `POST /availability`, `PATCH /availability/:id`, `DELETE /availability/:id` |
| Instructor | `GET /instructor/me`, `GET /instructor/availability`, `GET /instructor/lectures`, `GET /instructor/offerings` |
| Reschedule requests | `GET /reschedule-requests`, `GET /reschedule-requests/:id`, `POST /reschedule-requests`, `PATCH /reschedule-requests/:id/resolve` |
| Health | `GET /health` |

## Database

| Table | Purpose |
|---|---|
| `users` | Admin and instructor accounts with roles |
| `subjects` | Subject catalogue with archive state |
| `course_offerings` | Course instances — unique per subject, program, language, group, and semester |
| `lectures` | Scheduled lecture slots with instructor, time range, and status |
| `instructor_availability` | Weekly availability windows per instructor |
| `reschedule_requests` | Request, proposed slot, decision, admin notes, resolution timestamp |
| `notifications` | Notification records |
| `audit_logs` | Activity audit records |

Migrations are generated from the Drizzle schema (`npm run db:generate`) and applied with `npm run db:migrate`. For local development `make setup` installs dependencies, starts PostgreSQL, pushes the schema, and seeds demo data.

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 22+, TypeScript 5 |
| Framework | NestJS 11 |
| Database | PostgreSQL 17, Drizzle ORM |
| Auth | Passport JWT (access + refresh), Argon2 |
| Validation | class-validator, class-transformer |
| Logging | pino via nestjs-pino |
| Deployment | Docker, Docker Compose, Fly.io |

## Quick start

```bash
npm install
make setup     # start PostgreSQL, push schema, seed data
make dev       # http://localhost:3000/api/v1
```

Or step by step:

```bash
make db-up
npm run db:push
npm run db:seed
npm run start:dev
```

Seeded local accounts:

| Email | Password | Role |
|---|---|---|
| `admin@acms.com` | `admin123` | Admin |
| `instructor1@acms.com` | `instructor123` | Instructor |

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | API port |
| `DATABASE_URL` | `postgresql://acms:acms_secret@localhost:5432/acms` | PostgreSQL connection |
| `JWT_SECRET` | — | Access-token signing key |
| `JWT_EXPIRES_IN` | `15m` | Access-token lifetime |
| `JWT_REFRESH_SECRET` | — | Refresh-token signing key |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh-token lifetime |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed web origin |

## Related

- [acms-frontend](https://github.com/PandaX185/acms-frontend) — bilingual admin and instructor web portal; live at [acms-frontend-two.vercel.app](https://acms-frontend-two.vercel.app).
