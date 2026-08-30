# TaskMaster

A backend API for a task tracking and team collaboration application. Users can register, create and manage tasks, organize into teams/projects, assign work to teammates, and collaborate through comments and file attachments.

## Tech Stack

- **Runtime**: Node.js + Express.js
- **Database**: MongoDB (via Mongoose ODM)
- **Auth**: JWT (stateless) + bcrypt password hashing
- **Validation**: express-validator
- **File uploads**: multer
- **Testing**: Jest + Supertest + mongodb-memory-server

## Getting Started

### Prerequisites

- Node.js 18+
- A MongoDB instance (local or Atlas)

### Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` with your own values:

| Variable | Description |
|---|---|
| `PORT` | Port the server listens on (default `5000`) |
| `NODE_ENV` | `development` \| `production` \| `test` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs — use a long random string |
| `JWT_EXPIRES_IN` | JWT expiry (e.g. `7d`) |

### Run

```bash
npm run dev     # start with nodemon (auto-restart)
npm start       # start normally
```

The API is served under `http://localhost:5000/api`. A health check is available at `GET /health`.

### Test

```bash
npm test
```

Tests spin up an in-memory MongoDB instance (`mongodb-memory-server`), so no external database is required to run the suite.

## Project Structure

```
src/
  config/db.js         MongoDB connection
  models/               Mongoose schemas: User, Team, Task
  controllers/           Route handlers / business logic
  routes/                Express routers
  middleware/            auth (JWT), validation, upload (multer), error handling
  utils/                 ApiError, catchAsync, jwt helpers
  app.js                 Express app (middleware + routes)
  server.js              Entry point (connects DB, starts server)
tests/                   Jest + Supertest test suite
uploads/                 Uploaded task attachments (gitignored)
```

## Authentication

All endpoints except `/api/auth/register` and `/api/auth/login` require a JWT in the `Authorization` header:

```
Authorization: Bearer <token>
```

## API Reference

All responses follow the shape `{ success, data }` on success or `{ success: false, message, errors }` on failure.

### Auth — `/api/auth`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Create a new account. Body: `name`, `email`, `password` |
| POST | `/login` | Log in. Body: `email`, `password` → returns JWT |
| POST | `/logout` | Log out (stateless — client discards the token) |
| GET | `/me` | Get the current user's profile |
| PATCH | `/me` | Update `name`, `bio`, and/or `avatarUrl` |

### Teams — `/api/teams`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a team (creator becomes owner). Body: `name`, `description` |
| GET | `/` | List teams the current user belongs to |
| GET | `/:id` | Get a team's details (members only) |
| POST | `/join` | Join a team. Body: `inviteCode` |
| GET | `/:id/invite` | Get the team's invite code (owner/admin only) |
| DELETE | `/:id/members/:userId` | Remove a member (owner/admin only; owner cannot be removed) |

### Tasks — `/api/tasks`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a task. Body: `title`, `description`, `dueDate`, `priority`, `team`, `assignee` |
| GET | `/` | List tasks visible to the user, with filtering/sorting/search (see below) |
| GET | `/:id` | Get a single task, with comments and attachments |
| PATCH | `/:id` | Update a task's fields (title, description, dueDate, status, priority, assignee) |
| DELETE | `/:id` | Delete a task (creator only) |
| PATCH | `/:id/assign` | Assign a task to a user. Body: `assignee` |
| POST | `/:id/comments` | Add a comment. Body: `text` |
| POST | `/:id/attachments` | Upload a file attachment (multipart/form-data, field `file`) |
| GET | `/:id/attachments/:attachmentId` | Download an attachment |

**List query parameters** (`GET /api/tasks`):

- `status` — filter by `open` \| `in_progress` \| `completed`
- `priority` — filter by `low` \| `medium` \| `high`
- `team` — filter to a specific team's tasks (must be a member)
- `assignee` — filter by assignee user id
- `search` — full-text search over `title`/`description`
- `sortBy` — `title` \| `dueDate` \| `status` \| `priority` \| `createdAt` (default `createdAt`)
- `order` — `asc` \| `desc` (default `desc`)
- `page`, `limit` — pagination (default `page=1`, `limit=20`, max `100`)

By default, tasks are scoped to ones the current user created or is assigned to; passing `team` scopes to that team's tasks instead (any task the user can see through team membership).

## Access Control

- A task's creator can always edit/delete it and manage its assignee.
- Tasks attached to a team are visible/editable by any member of that team.
- Standalone (non-team) tasks are only visible to their creator and assignee.
- Only a team's owner/admin can fetch the invite code or remove members; the owner can never be removed.

## Data Model Overview

- **User**: `name`, `email` (unique), `password` (hashed, never serialized), `bio`, `avatarUrl`
- **Team**: `name`, `description`, `owner`, `members[]` (`user`, `role`, `joinedAt`), `inviteCode` (unique)
- **Task**: `title`, `description`, `dueDate`, `status`, `priority`, `team`, `createdBy`, `assignee`, `comments[]`, `attachments[]`

## Optional Extensions (Not Implemented)

The brief lists real-time notifications (WebSockets/SSE) and AI-generated task descriptions as optional stretch goals. Both are out of scope for this submission and can be layered on top of the existing REST API without changing the current data model.
