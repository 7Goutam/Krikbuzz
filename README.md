# Krikbuzz Live — Real-Time Cricket Match Centre with AI

A full-stack, real-time cricket match centre featuring live ball-by-ball streaming over Socket.IO, gap-free reconnect replay using monotonic sequence numbers, realistic cricket scoring rules, over-by-over fan predictions with live leaderboards, rate-limited AI-moderated fan chat, non-blocking AI commentary, and grounded **Ask the Match** Q&A.

- **Live Frontend (Vercel):** https://krikbuzz-mt6y.vercel.app/
- **Live Backend (Render):** https://krikbuzz-71kw.onrender.com/api/health
- **Repository:** https://github.com/7Goutam/Krikbuzz
- **Architecture Deep-Dive:** [ARCHITECTURE.md](./ARCHITECTURE.md)
- **Viva / Evaluation Prep:** [EVALUATION_GUIDE.md](./EVALUATION_GUIDE.md)

> *Note: Render's free tier spins down after ~15 minutes of inactivity, so the first visit after idling may take 30–50 seconds to wake up.*

---

## Architecture Overview

```mermaid
flowchart LR
  Client["React + Vite Client\n(Vercel)"]
  API["Express 5 REST API\n(Render)"]
  WS["Socket.IO Server (/ws)\nRoom Fan-out + Replay"]
  Sim["Demo Match Simulator\n(3s Loop + Mutex)"]
  Bus["Event Bus\n(matchEvents)"]
  DB["MongoDB Atlas\n(Mongoose 9)"]
  AI["Gemini / Groq LLM\n(+ Safe Fallback)"]

  Client <-->|"HTTP /api/*"| API
  Client <-->|"WS /ws?matchId=demo&since=seq"| WS
  API --> DB
  Sim -->|"Persist Ball First"| DB
  Sim --> Bus
  Bus --> WS
  Bus -->|"Predictions Lock/Score"| DB
  Bus -->|"setImmediate (Non-blocking)"| AI
  AI -->|"Patch aiCommentary"| DB
  API <-->|"Moderation & Grounded Q&A"| AI
```

Full data model, sequence diagrams, and trade-offs are documented in [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## Feature Status

| Feature | Status | Notes |
|---|---|---|
| Auth (`signup`, `login`, `JWT`, `fan`/`admin` RBAC) | Complete | Public signup always enforces `role: "fan"`; admin promoted via CLI |
| Live scoreboard (`runs`, `wickets`, `overs`, `runRate`, `target`, `RRR`) | Complete | Realistic wides, no-balls, byes, leg-byes, wickets, strike rotation |
| Auto `demo` simulator (1 ball / 3s, continuous loop) | Complete | Non-overlapping `setTimeout` + mutex lock; `lastSeq` never resets |
| Admin simulation endpoint (`POST /api/matches/:id/simulate`) | Complete | Supports random, deterministic delivery, or `{ "action": "reset" }` |
| Real-time `/ws?matchId=demo&since=<seq>` streaming | Complete | Verified **60/60 clients at 35ms fan-out** |
| Gap-free & duplicate-free reconnect replay | Complete | Room-first join + `pendingLive` buffer + `highestSentSeq` watermark |
| Fan predictions, server locking & auto-scoring | Complete | Cycle-aware unique index; `10 / 6 / 4 / 2 / 0` pts rubric |
| Live prediction leaderboard | Complete | MongoDB aggregation + real-time `predictions:updated` broadcast |
| Fan chat (max 5 msgs / 10s per user) | Complete | Sliding-window limiter returning `429` + `Retry-After` |
| Two-stage AI chat moderation | Complete (Fallback Active) | Rule-based stage active in prod; auto-upgrades to Gemini/Groq when API key is set |
| Non-blocking AI ball commentary | Complete (Fallback Active) | Runs via `setImmediate()`; honestly marks `skipped` when no LLM key is set |
| Grounded Ask the Match (`POST /api/matches/:id/ask`) | Complete (Fallback Active) | Uses MongoDB fact sheet + explicit refusal for out-of-scope questions |
| Responsive mobile-first dark UI | Complete | Navy/emerald broadcast theme, `4`/`6`/`W` flashes, scorecards, over bars |
| Automated unit tests (`node:test`) | Complete | `7/7` passing (`server/tests/`) |
| Production deployment (Vercel + Render + Atlas) | Complete | Live and CORS-verified |

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router DOM v7, Axios, Socket.IO Client, Lucide React
- **Backend:** Node.js (`>=20`), Express 5, Socket.IO v4, JWT (`HS256`), `bcryptjs`, Zod v4, Helmet, CORS, Morgan, `express-rate-limit`
- **Database:** MongoDB Atlas & Mongoose 9
- **AI Providers:** Gemini (`gemini-2.0-flash`) or Groq (`llama-3.1-8b-instant`) with timeouts and safe deterministic fallbacks
- **Deployment:** Vercel (frontend), Render (backend via `render.yaml`), MongoDB Atlas (database)

---

## Folder Structure

```text
krikbuzz-live/
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── api/                # Axios client & domain API modules
│   │   ├── components/         # Scoreboard, Timeline, Scorecard, Chat, Predictions, Ask
│   │   ├── context/            # AuthContext
│   │   ├── hooks/              # useMatchSocket (/ws auto-reconnect & replay)
│   │   ├── pages/              # MatchCentre, MatchesList, Login, Signup
│   │   └── utils/              # Cricket formatting helpers
│   ├── .env.example            # Frontend environment template
│   ├── vercel.json             # SPA rewrite rules
│   └── vite.config.js          # Dev proxy + vendor chunk splitting
├── server/                     # Express + Socket.IO backend
│   ├── src/
│   │   ├── config/             # env.js (Zod validated) & db.js (Mongoose)
│   │   ├── controllers/        # HTTP route controllers
│   │   ├── middleware/         # auth, validate, chatRateLimiter, errorHandler, notFound
│   │   ├── models/             # User, Match, Ball, Prediction, ChatMessage
│   │   ├── routes/             # healthRoutes, authRoutes, matchRoutes, index
│   │   ├── services/           # scoringEngine, simulation, prediction, chat, moderation, ai, ask
│   │   ├── sockets/            # socketServer.js (/ws)
│   │   └── utils/              # ApiError, jwt, eventBus, schemas, demoMatchData, promoteAdmin
│   ├── .env.example            # Backend environment template
│   └── tests/                  # Built-in node:test unit tests
├── render.yaml                 # Render backend deployment blueprint
├── ARCHITECTURE.md             # System diagram, data model & trade-offs
├── EVALUATION_GUIDE.md         # Viva & technical walkthrough answers
└── README.md
```

---

## API Contract

### Required REST Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server uptime, MongoDB state, connected Socket.IO count, AI status |
| `POST` | `/api/auth/signup` | Public | Create a `fan` account and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/matches` | Public | List matches with live scoreboard summaries |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Replay persisted deliveries with `seq > since` |
| `POST` | `/api/matches/:id/predictions` | Bearer | Submit next-over run prediction (server-locked) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked prediction leaderboard |
| `POST` | `/api/matches/:id/chat` | Bearer | Send moderated fan chat (max 5 msgs / 10s) |
| `POST` | `/api/matches/:id/ask` | Optional | Grounded Q&A over stored match records |
| `POST` | `/api/matches/:id/simulate` | Admin | Trigger random delivery, explicit ball, or `{ "action": "reset" }` |

### Additional Helper Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/auth/me` | Bearer | Restore logged-in user profile on refresh |
| `GET` | `/api/matches/:id` | Public | Full match summary with batting, bowling & over cards |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | Logged-in user's prediction history & open window |
| `GET` | `/api/matches/:id/chat?limit=50` | Public | Approved/flagged fan chat history (blocked excluded) |

### WebSocket Endpoint

- **Path:** `/ws?matchId=demo&since=<seq>` (Socket.IO `path: '/ws'`)
- **Ball Event Payload:**
  ```json
  {
    "type": "ball",
    "seq": 1,
    "matchId": "demo",
    "ball": { "...": "..." },
    "match": { "...": "..." },
    "replayed": false
  }
  ```
- **Additional Server Events:** `sync`, `match:reset`, `predictions:updated`, `chat:message`, `ball:aiCommentary`, `error:match`
- **Client Events:** `replay`, `match:switch`

---

## Test Logins & Role Testing

No hardcoded credentials or backdoors exist in the repository for security. To test both roles in under 1 minute:

- **Fan account:** Sign up directly in the app (`/signup`) or via `POST /api/auth/signup`. Public signup **always** assigns `role: "fan"`.
- **Admin account:** Sign up normally, then promote that user from the `server/` directory (pointing `MONGO_URI` at the target database):
  ```powershell
  cd server
  node src/utils/promoteAdmin.js your-email@example.com
  ```
  Refresh the browser — the **Admin Match Controls** panel appears automatically.

*(For private evaluator submissions, share any temporary seeded demo account credentials separately outside Git.)*

---

## Local Setup

### 1. Environment Templates

Templates are included at [`server/.env.example`](./server/.env.example) and [`client/.env.example`](./client/.env.example).

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Generate a strong `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Fill in `MONGO_URI` and `JWT_SECRET` in `server/.env`. Optionally add `GEMINI_API_KEY` or `GROQ_API_KEY` (with matching `AI_PROVIDER`) to enable live LLM commentary, moderation, and Ask the Match.

### 2. Install & Run

**Terminal 1 — Backend (`http://localhost:5000`):**
```powershell
cd server
npm install
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```powershell
cd client
npm install
npm run dev
```

### 3. Tests & Production Build

```powershell
cd server
npm test

cd ..\client
npm run build
```

---

## Verified Metrics

- **Unit Tests:** `7/7` passing (`node:test` — scoring engine, prediction locking/scoring, chat rate limiter)
- **Live Fan-Out Benchmark:** **60/60** simultaneous Socket.IO clients received live `{ type: "ball", seq: 7 }` in **35ms** (target: `< 1000ms`)
- **Reconnect Replay:** Verified zero missed and zero duplicate deliveries across disconnects and concurrent writes
- **Frontend Bundle:** Main app chunk `123.44 kB` (`35.88 kB` gzip) with split `react-vendor`, `socket`, and `icons` chunks

---

## AI Usage Log

### Development Assistance
AI coding assistance (Antigravity / Gemini) was used interactively across Phases 1–12 to:
- Design the phased architecture, folder structure, and REST/Socket.IO contracts.
- Scaffold Express 5 routes, Mongoose 9 schemas, pure cricket scoring logic, Socket.IO reconnect replay handling, and React + Tailwind UI components.
- Write and run automated verification scripts (unit tests, concurrency mutex check, 60-client broadcast benchmark, hallucination refusal test, and live CORS/WebSocket checks).
- Diagnose real issues caught during verification:
  - Express 5 read-only `req.query` handling and wildcard 404 middleware compatibility.
  - Mongoose 9 deprecation update (`new: true` → `returnDocument: 'after'`).
  - Reconnect replay duplicate race (`[1, 1, 2]`) solved via room-first join + `pendingLive` buffer + `highestSentSeq` watermark.
  - Out-of-scope keyword collision in Ask the Match fallback (fixed so `"Who won the 2011 Cricket World Cup?"` refuses cleanly).
  - Production MongoDB Atlas `SSL alert number 80` (IP whitelist) and Render/Vercel CORS configuration.
- Draft `README.md`, `ARCHITECTURE.md`, and `EVALUATION_GUIDE.md`.

### Runtime AI Integration
- Unified `server/src/services/aiService.js` supporting **Gemini (`gemini-2.0-flash`)** and **Groq (`llama-3.1-8b-instant`)** using native `fetch` with strict timeouts.
- Applied strictly to: (1) two-stage fan chat moderation (`moderationService.js`), (2) non-blocking `setImmediate()` ball commentary (`aiCommentaryService.js`), and (3) DB-grounded Ask the Match Q&A (`askMatchService.js`).
- Currently deployed with safe deterministic fallbacks active (`ai.configured: false` on `/api/health`) so the app operates reliably without exposing or requiring paid API keys; adding `GEMINI_API_KEY` or `GROQ_API_KEY` on Render enables live LLM output immediately.
