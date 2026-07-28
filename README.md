# ACMS Backend

**Academy Course Management System** — A RESTful API for managing academic courses, lectures, instructor availability, and rescheduling workflows.

Built with [NestJS](https://nestjs.com/), [PostgreSQL](https://www.postgresql.org/), and [Drizzle ORM](https://orm.drizzle.team/).

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [API Overview](#api-overview)
- [Database](#database)
- [Authentication](#authentication)
- [Makefile Commands](#makefile-commands)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 22+ |
| Framework | NestJS 11 |
| Language | TypeScript 5 |
| Database | PostgreSQL 17 (via Docker) |
| ORM | Drizzle ORM |
| Auth | Passport + JWT (access/refresh tokens) |
| Validation | class-validator + class-transformer |
| Hashing | Argon2 |
| Logging | pino (via nestjs-pino) |
| Real-time | Socket.IO (optional) |

---

## Architecture

The API follows a modular architecture:

```
Client → NestJS (REST) → Drizzle ORM → PostgreSQL
```

- **Global prefix:** `/api/v1`
- **Standard response envelope:** `{ success, data, error, meta }`
- **Token refresh flow** — 401 triggers automatic refresh via `/auth/refresh`
- **Validation** — whitelist + forbid-non-whitelisted enabled globally

### Modules

| Module | Description |
|--------|-------------|
| **Auth** | Login, token issuance/refresh, password hashing |
| **Users** | CRUD + role-based access (admin/instructor) |
| **Subjects** | Subject management |
| **Course Offerings** | Course creation, instructor assignment |
| **Lectures** | CRUD, bulk generation, status management |
| **Scheduling** | Conflict detection, calendar queries |
| **Availability** | Instructor availability slots |
| **Reschedule Requests** | Request/review workflow for rescheduling |
| **Instructor** | Instructor-specific data endpoints |

---

## Getting Started

### Prerequisites

- Node.js 22+
- Docker & Docker Compose
- npm

### Quick Setup

```bash
# Clone & enter
cd acms-backend

# One-command setup: install deps, start DB, push schema, seed data
make setup

# Start development server
make dev
```

The API will be available at `http://localhost:3000/api/v1`.

### Manual Setup

```bash
# Install dependencies
npm install

# Start PostgreSQL
make db-up

# Push schema to database
npm run db:push

# Seed with sample data
npm run db:seed

# Start dev server
npm run start:dev
```

---

## API Overview

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/login` | Login with email/password |
| POST | `/api/v1/auth/refresh` | Refresh access token |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/users` | List users (paginated) |
| POST | `/api/v1/users` | Create user |
| PATCH | `/api/v1/users/:id` | Update user |
| DELETE | `/api/v1/users/:id` | Delete user |

### Subjects

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/subjects` | List subjects |
| POST | `/api/v1/subjects` | Create subject |
| PATCH | `/api/v1/subjects/:id` | Update subject |
| DELETE | `/api/v1/subjects/:id` | Delete subject |

### Course Offerings

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/course-offerings` | List offerings |
| GET | `/api/v1/course-offerings/:id` | Get offering details |
| POST | `/api/v1/course-offerings` | Create offering |
| PATCH | `/api/v1/course-offerings/:id` | Update offering |
| DELETE | `/api/v1/course-offerings/:id` | Delete offering |

### Lectures

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/lectures` | List lectures (query by `courseOfferingId` or `month` + `instructorId`) |
| POST | `/api/v1/lectures` | Create single lecture |
| POST | `/api/v1/lectures/bulk-generate` | Generate lectures in bulk from a schedule |
| PATCH | `/api/v1/lectures/:id` | Update lecture (date, time, status) |
| DELETE | `/api/v1/lectures/:id` | Delete lecture |

### Reschedule Requests

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/reschedule-requests` | List requests |
| POST | `/api/v1/reschedule-requests` | Submit request |
| PATCH | `/api/v1/reschedule-requests/:id` | Respond (approve/reject) |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/health` | Health check |

---

## Database

### Schema

The database uses PostgreSQL with the following tables:

| Table | Description |
|-------|-------------|
| `users` | Admin and instructor accounts |
| `subjects` | Academic subjects |
| `course_offerings` | Course instances (unique by subject + program + language + group + semester) |
| `lectures` | Individual lecture slots |
| `instructor_availability` | Instructor availability windows |
| `reschedule_requests` | Instructor-initiated reschedule requests |
| `notifications` | System notifications |
| `audit_logs` | Activity audit trail |

### Migrations

```bash
# Generate migration from schema changes
npm run db:generate

# Apply pending migrations
npm run db:migrate

# Push schema directly (dev only)
npm run db:push

# Open Drizzle Studio GUI
npm run db:studio
```

### Seed Data

```bash
npm run db:seed
```

Default accounts:

| Email | Password | Role |
|-------|----------|------|
| admin@acms.com | admin123 | Admin |
| instructor1@acms.com | instructor123 | Instructor |
| instructor2@acms.com | instructor123 | Instructor |
| instructor3@acms.com | instructor123 | Instructor |

---

## Authentication

The API uses **JWT access/refresh token pairs**:

1. **Login** → receives `accessToken` (15min) + `refreshToken` (7d)
2. All authenticated endpoints require `Authorization: Bearer <accessToken>`
3. On 401, the client calls `/auth/refresh` with the refresh token
4. Roles: `admin` (full access) and `instructor` (limited scope)

---

## Makefile Commands

```bash
make setup       # First-time setup (install + DB + seed)
make dev         # Start dev server (watch mode)
make build       # Build for production
make start       # Start production server
make db-up       # Start PostgreSQL container
make db-down     # Stop PostgreSQL container
make db-reset    # Destroy and recreate DB (destructive)
make db-push     # Push schema to DB
make db-generate # Generate migration files
make db-migrate  # Generate + apply migrations
make db-seed     # Seed sample data
make db-studio   # Open Drizzle Studio
make lint        # Lint and fix
make test        # Run unit tests
make test-cov    # Run tests with coverage
make clean       # Remove dist + node_modules
make psql        # Open psql shell in container
make logs        # Tail Docker logs
```

---

## Project Structure

```
src/
├── main.ts                          # App bootstrap
├── app.module.ts                    # Root module
├── app.controller.ts                # Health endpoint
├── config/
│   └── app.config.ts                # Environment configuration
├── common/
│   ├── response.interceptor.ts      # Standard response wrapper
│   └── types.ts                     # Shared types
├── database/
│   ├── database.module.ts           # DB connection module
│   ├── seed.ts                      # Seed script
│   └── schema/                      # Drizzle table definitions
│       ├── index.ts
│       ├── users.ts
│       ├── subjects.ts
│       ├── course-offerings.ts
│       ├── lectures.ts
│       ├── instructor-availability.ts
│       ├── reschedule-requests.ts
│       ├── notifications.ts
│       └── audit-logs.ts
├── auth/                            # Authentication module
├── users/                           # User management module
├── subjects/                        # Subject management module
├── course-offerings/                # Course offering module
├── lectures/                        # Lectures module
├── scheduling/                      # Scheduling & conflict detection
├── availability/                    # Instructor availability
├── instructor/                      # Instructor-scoped endpoints
├── reschedule-requests/             # Reschedule workflow
├── notifications/                   # Notifications (optional)
└── realtime/                        # Socket.IO gateway (optional)
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | API server port |
| `DATABASE_URL` | `postgresql://acms:acms_secret@localhost:5432/acms` | PostgreSQL connection string |
| `JWT_SECRET` | — | JWT signing secret for access tokens |
| `JWT_EXPIRES_IN` | `15m` | Access token lifetime |
| `JWT_REFRESH_SECRET` | — | JWT signing secret for refresh tokens |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token lifetime |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed CORS origin |

---

## License

MIT
