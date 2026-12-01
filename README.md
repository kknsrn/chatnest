# 💬 ChatNest

A real-time chat app built with MERN + Socket.io — direct messages, group chats, typing indicators, online presence and read receipts.

![CI](https://github.com/kknsrn/chatnest/actions/workflows/ci.yml/badge.svg)

**🔗 Live demo:** https://chatnest-c3y1.onrender.com  
**📦 Repo:** https://github.com/kknsrn/chatnest

> Hosted on a free tier — the first request after a while can take ~30–50 s while the server wakes up.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| User 1 | `arjun@chatnest.dev` | `demo1234` |
| User 2 | `meera@chatnest.dev` | `demo1234` |
| User 3 | `karthik@chatnest.dev` | `demo1234` |

Tip: open two different browsers (or one incognito window), log in as two users and chat with yourself in real time.

## Features

- **Real-time messaging** with Socket.io; sockets are authenticated with the same JWT as the REST API
- **1:1 and group conversations** (find-or-create for DMs, named groups with multiple members)
- **Typing indicators**, **online presence** (multi-tab aware) and **"Seen" read receipts**
- **Unread counts** per conversation computed with a MongoDB aggregation
- Cursor-based **message pagination** ("load older messages" keeps scroll position)
- Socket events patch the **RTK Query cache** directly (no refetch) — conversations reorder instantly
- User search, responsive layout (mobile shows list ↔ chat)
- JWT authentication, bcrypt password hashing, request validation with **Zod**, centralised error handling
- Security middleware: Helmet, rate limiting, CORS; production build served by Express as a single service

## Tech stack

- **Frontend:** React 18, TypeScript, Redux Toolkit + RTK Query, React Router, Vite
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT, Zod, Socket.io
- **Testing:** Jest + Supertest + mongodb-memory-server (API), Vitest (frontend logic)
- **DevOps:** GitHub Actions CI, Render (app) + MongoDB Atlas (database)

## Architecture

```
client/  React + TS (Vite)        server/  Express REST API
  src/app       store, RTK Query    src/models       Mongoose schemas
  src/features  feature slices/APIs  src/controllers  business logic
  src/pages     route components     src/routes       routers + auth/role guards
  src/components shared UI           src/middleware   auth, validation, errors
                                     tests/           Jest + Supertest
```

In production, `npm run build` builds the React app and Express serves `client/dist` alongside the `/api` routes, so the whole app deploys as one web service.

## API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns JWT |
| GET | `/api/auth/me` | Current user |
| GET | `/api/users?search=` | Search users |
| GET | `/api/conversations` | My conversations with unread counts |
| POST | `/api/conversations` | Create DM `{userId}` or group `{name, participants}` |
| GET | `/api/conversations/:id/messages?before=` | Paginated messages |
| POST | `/api/conversations/:id/messages` | Send message (also broadcast via socket) |
| POST | `/api/conversations/:id/read` | Mark conversation read |

### Socket.io events

| Event | Direction | Purpose |
|---|---|---|
| `message:new` | server → client | New message in a conversation |
| `message:read` | server → client | Someone read the conversation |
| `typing` | both | Typing started/stopped |
| `presence` | server → client | List of online user ids |
| `conversation:new` | server → client | You were added to a conversation |

## Run locally

Requires Node.js 20+ and a MongoDB connection string (local MongoDB or a free Atlas cluster).

```bash
git clone https://github.com/kknsrn/chatnest.git
cd chatnest
npm run install:all
cp server/.env.example server/.env   # set MONGO_URI and JWT_SECRET

npm run dev:server   # API on http://localhost:5000
npm run dev:client   # React on http://localhost:5173 (proxies /api)
```

Demo data is seeded automatically on first start.

## Tests

```bash
npm test            # server (Jest + Supertest, in-memory MongoDB) and client (Vitest)
```

## Deploy (Render + MongoDB Atlas)

1. Create a free MongoDB Atlas cluster, a database user, and allow access from `0.0.0.0/0`.
2. On Render create an Environment Group named `mern-db` with your `MONGO_URI`.
3. Choose **New → Blueprint** and pick this repo (`render.yaml` is included) (`JWT_SECRET` is generated automatically).

## Author

**Saran B** — Full Stack Developer (MERN) · [GitHub](https://github.com/kknsrn)
