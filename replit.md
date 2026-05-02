# TaskFlow — Project & Task Manager

## Overview

Full-stack project and task management app ("TaskFlow") built as a pnpm workspace monorepo.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifact: `artifacts/project-manager`, path `/`)
- **Backend**: Express 5 (artifact: `artifacts/api-server`, path `/api`)
- **Database**: PostgreSQL + Drizzle ORM (`lib/db`)
- **Auth**: JWT (jsonwebtoken + bcryptjs), stored in localStorage as `token`
- **RBAC**: admin / manager / user roles
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in `lib/api-spec`)
- **Build**: esbuild (ESM bundle for API server)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Architecture

```
artifacts/
  api-server/        — Express API (port 8080, served at /api)
  project-manager/   — React+Vite frontend (served at /)
lib/
  db/                — Drizzle schema + DB client (users, projects, project_members, tasks)
  api-spec/          — OpenAPI spec + orval codegen config
  api-client-react/  — Generated React Query hooks (from orval)
  api-zod/           — Generated Zod schemas (from orval)
  auth/              — (not used; JWT auth lives in api-server/src/lib/auth.ts)
```

## Auth Flow

- `POST /api/auth/register` — creates user, returns JWT
- `POST /api/auth/login` — validates credentials, returns JWT
- JWT stored in `localStorage['token']`; `custom-fetch.ts` sends it as `Authorization: Bearer`
- 401 responses dispatch `auth:unauthorized` event → `auth-context.tsx` logs user out

## API Routes

| Method | Path | Description |
|---|---|---|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login |
| GET | /api/users | List users (admin/manager) |
| POST | /api/users/:id | Update user (admin) |
| GET | /api/projects | List projects |
| POST | /api/projects | Create project |
| GET | /api/projects/:id | Get project |
| PUT | /api/projects/:id | Update project |
| DELETE | /api/projects/:id | Delete project |
| GET | /api/projects/:id/members | List members |
| POST | /api/projects/:id/members | Add member |
| DELETE | /api/projects/:id/members/:userId | Remove member |
| GET | /api/tasks | List tasks (filterable by projectId, status) |
| POST | /api/tasks | Create task |
| GET | /api/tasks/:id | Get task |
| PUT | /api/tasks/:id | Update task |
| DELETE | /api/tasks/:id | Delete task |
| GET | /api/dashboard/stats | Aggregate stats |
| GET | /api/dashboard/recent-activity | Recent tasks + projects |
| GET | /api/dashboard/overdue-tasks | Overdue tasks |

## Seed Accounts

| Email | Password | Role |
|---|---|---|
| admin@taskflow.com | password123 | admin |
| sarah@taskflow.com | password123 | manager |
| marcus@taskflow.com | password123 | user |
| priya@taskflow.com | password123 | user |

## See Also

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
