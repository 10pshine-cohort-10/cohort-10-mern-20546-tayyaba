# Inkwell Notes ✍️

A full-stack notes app built for the **10Pearls internship (MERN-style track: Node.js + React + MySQL)**.
Users sign up, log in and keep private, rich-text notes with tags, pins, colours, instant search,
real-time sync across tabs and JSON import/export, all wrapped in a dark, SEO-friendly UI.

It grew out of my earlier *Paste App* sketch (React + Redux + localStorage). The dark palette,
the macOS-style editor window and Redux Toolkit carried over; everything else was rebuilt around
a real API, a MySQL database and authentication.

![Dashboard](docs/screenshots/dashboard.png)

| Landing (SEO) | Rich-text editor | Profile | Mobile |
|---|---|---|---|
| ![](docs/screenshots/landing.png) | ![](docs/screenshots/editor.png) | ![](docs/screenshots/profile.png) | ![](docs/screenshots/mobile.png) |

---

## Requirements checklist

| Requirement | Where it lives |
|---|---|
| Sign up, log in, log out | `server/src/services/authService.js`, `client/src/pages/Login.jsx`, `Signup.jsx` |
| Notes tied to the signed-in user | Every query in `server/src/repositories/noteRepository.js` is scoped by `user_id` |
| Create / edit / delete notes | REST API `server/src/routes/index.js` + `client/src/pages/NoteEditor.jsx` |
| Rich-text editing | TipTap editor `client/src/components/RichEditor.jsx` (headings, bold/italic/underline, highlight, lists, checklists, quotes, code, links, undo/redo) |
| Pino logging (HTTP req/res, errors, user activity) | `server/src/config/logger.js`, `pino-http` in `server/src/app.js`, `logger.info(...)` in services |
| MySQL schema | `server/src/db/schema.sql` (users, notes, tags, note_tags) |
| Global exception handling | `server/src/middleware/errorHandler.js` + `asyncHandler` + process-level handlers in `server.js` |
| Mocha/Chai backend tests (controllers, services, data access) | `server/test/**` – 75 tests, ~97% coverage |
| Jest frontend tests | `client/src/__tests__/**` – 52 tests (React Testing Library) |
| SonarQube | `sonar-project.properties`, `docker-compose.yml` (SonarQube service), CI job |
| Dashboard with notes + profile | `client/src/pages/Dashboard.jsx`, `Profile.jsx` |
| Git branching & merging | See [Git workflow](#git-workflow) |
| ⭐ Real-time updates (Socket.IO) | `server/src/sockets/index.js`, `client/src/hooks/useRealtime.js` |
| ⭐ Export / import | `GET /api/notes/export`, `POST /api/notes/import`, Import/Export buttons on the dashboard |
| ⭐ Search & filter | Search box, tag chips, pinned filter and sort on the dashboard (server-side SQL filtering) |

## Tech stack

**Backend:** Node.js 20+, Express 5, MySQL (`mysql2`), Pino + pino-http, JWT in httpOnly cookies, bcrypt,
Zod validation, Helmet, rate limiting, sanitize-html (XSS protection for rich text), Multer, Socket.IO.
**Frontend:** React 19, Vite, React Router 7, Redux Toolkit, TipTap, socket.io-client, react-toastify.
**Quality:** Mocha, Chai, Sinon, Supertest, c8 · Jest, React Testing Library · ESLint · SonarQube · GitHub Actions.

## Project structure

```
notes-app/
├── server/                  Express API
│   ├── src/
│   │   ├── config/          env, Pino logger, MySQL pool
│   │   ├── db/              schema.sql + migrate script
│   │   ├── repositories/    data-access layer (SQL)
│   │   ├── services/        business logic (auth, notes, profile)
│   │   ├── controllers/     HTTP handlers
│   │   ├── middleware/      auth, validation, global error handler
│   │   ├── routes/          route table
│   │   ├── sockets/         Socket.IO real-time updates
│   │   ├── validators/      Zod schemas
│   │   ├── app.js           Express app factory (dependency-injected)
│   │   ├── container.js     wires repositories → services
│   │   └── server.js        entry point
│   └── test/                Mocha/Chai unit + HTTP integration tests
├── client/                  React app
│   ├── public/              favicon, robots.txt, sitemap.xml, manifest, og-image
│   └── src/
│       ├── api/             fetch client
│       ├── store/           Redux Toolkit slices
│       ├── components/      UI components (editor, cards, guards, layout)
│       ├── pages/           Landing, Login, Signup, Dashboard, NoteEditor, Profile, 404
│       ├── hooks/           debounce, hotkeys, realtime
│       └── __tests__/       Jest tests
├── docs/screenshots/
├── docker-compose.yml       MySQL + SonarQube
└── sonar-project.properties
```

The backend uses a **layered architecture** (routes → controllers → services → repositories) with
**dependency injection**: each layer is created by a factory that receives its dependencies. That
is what makes the controllers, services and repositories easy to unit test with stubs.

## Getting started

### 1. Prerequisites
- Node.js 20 or newer
- MySQL 8 (local install, MySQL Workbench/XAMPP, or Docker: `docker compose up -d mysql`)

### 2. Backend
```bash
cd server
cp .env.example .env        # then set DB_PASSWORD and JWT_SECRET
npm install
npm run db:migrate          # creates the database and tables
npm run dev                 # http://localhost:5000
```
If you use the Docker MySQL, set `DB_USER=inkwell` and `DB_PASSWORD=inkwell` in `.env`.

### 3. Frontend
```bash
cd client
npm install
npm run dev                 # http://localhost:5173 (proxies /api and /socket.io to :5000)
```

### 4. Tests
```bash
cd server && npm test               # Mocha/Chai
cd server && npm run test:coverage  # + lcov report for SonarQube
cd client && npm test               # Jest
cd client && npm run test:coverage
```

## API reference

All responses use one envelope: `{ "success": true, "data": … }` or
`{ "success": false, "error": { "code", "message", "details?" } }`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | – | Create account (`name`, `email`, `password`) and set session cookie |
| POST | `/api/auth/login` | – | Log in (`email`, `password`) |
| POST | `/api/auth/logout` | – | Clear session cookie |
| GET | `/api/auth/me` | ✔ | Current user |
| GET | `/api/notes?search=&tag=&pinned=&sort=` | ✔ | List my notes (sort: `updated`, `created`, `title`) |
| POST | `/api/notes` | ✔ | Create (`title`, `content` HTML, `color`, `isPinned`, `tags[]`) |
| GET | `/api/notes/:id` | ✔ | Read one note |
| PUT | `/api/notes/:id` | ✔ | Update any subset of fields |
| PATCH | `/api/notes/:id/pin` | ✔ | Toggle pin |
| DELETE | `/api/notes/:id` | ✔ | Delete (204) |
| GET | `/api/notes/tags` | ✔ | My tags with counts |
| GET | `/api/notes/export` | ✔ | Download all notes as JSON |
| POST | `/api/notes/import` | ✔ | Upload a JSON export (`multipart/form-data`, field `file`) |
| GET | `/api/users/me` | ✔ | Profile + stats + top tags |
| PATCH | `/api/users/me` | ✔ | Update `name` / `bio` |
| GET | `/api/health` | – | Health check |

Socket.IO events (sent to the user's private room): `note:created`, `note:updated`, `note:deleted`, `note:imported`.

## Database schema

```
users (id PK, name, email UNIQUE, password_hash, bio, last_login_at, created_at, updated_at)
notes (id PK, user_id FK→users ON DELETE CASCADE, title, content, plain_text, color, is_pinned, created_at, updated_at)
tags  (id PK, user_id FK→users, name, UNIQUE(user_id, name))
note_tags (note_id FK→notes, tag_id FK→tags, PK(note_id, tag_id))
```
`content` holds sanitised editor HTML; `plain_text` is a text-only copy used for search, previews and word counts.

## Logging & error handling

- **Pino** writes structured JSON in production and pretty output in development.
  Passwords, tokens and cookies are redacted.
- **pino-http** logs every request and response with a request id (also returned as the
  `x-request-id` header), status code and response time. 4xx are logged as `warn`, 5xx as `error`.
- Services log user activity: registrations, logins (and failed logins), note created/updated/deleted, imports/exports.
- The **global error middleware** turns validation errors (422), auth errors (401), missing records (404),
  duplicates (409), bad JSON (400) and database outages (503) into clear messages, and hides stack traces in production.
  `unhandledRejection` and `uncaughtException` are logged before the process exits.

## SonarQube

```bash
docker compose --profile quality up -d sonarqube      # http://localhost:9000 (admin / admin on first login)
cd server && npm run test:coverage && cd ../client && npm run test:coverage && cd ..
npx sonarqube-scanner -Dsonar.host.url=http://localhost:9000 -Dsonar.token=<your-token>
```
`sonar-project.properties` points Sonar at both source trees and both `lcov.info` coverage reports.
Use the built-in *Sonar way* JavaScript quality profile (create a copy to customise rules).
The CI workflow runs the same scan when `SONAR_TOKEN` and `SONAR_HOST_URL` secrets are set.

## SEO & accessibility

- Public landing page with semantic landmarks, a single `<h1>`, FAQ and feature sections
- Per-route `<title>`, meta description, canonical link and robots rules (React 19 metadata in `components/Seo.jsx`);
  private pages are `noindex`
- Open Graph / Twitter cards with a 1200×630 preview image, JSON-LD `WebApplication` data,
  `robots.txt`, `sitemap.xml` and a web app manifest
- Route-level code splitting (the editor bundle loads only when a note is opened)
- Keyboard shortcuts (`/` search, `N` new note, `Ctrl+S` save, `Esc` close), skip link, focus rings,
  ARIA labels, reduced-motion support, responsive layout down to phones

Replace `https://inkwell-notes.app` in `client/index.html`, `Seo.jsx`, `robots.txt` and `sitemap.xml` with your real domain when deploying.

## Git workflow

The repository follows a simplified **Git Flow**:

- `main`: stable, demo-ready code only
- `develop`: integration branch
- `feature/<name>`: one branch per feature, branched from `develop` and merged back with `--no-ff`
  so each feature stays visible in the history
- Releases are merged from `develop` into `main` and tagged (`v1.0.0`)

```bash
git checkout develop
git checkout -b feature/note-search
# ...commit work...
git checkout develop && git merge --no-ff feature/note-search
git checkout main && git merge --no-ff develop && git tag v1.0.1
```
Commit messages follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
Run `git log --oneline --graph --all` to see the branch history.
