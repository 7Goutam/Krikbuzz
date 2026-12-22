# Krikbuzz Live — Real-Time Cricket Match Centre with AI

A full-stack, real-time cricket match centre featuring live ball-by-ball streaming over Socket.IO, gap-free reconnect replay using monotonic sequence numbers, realistic cricket scoring rules, over-by-over fan predictions with live leaderboards, rate-limited AI-moderated fan chat, non-blocking AI commentary, and grounded **Ask the Match** Q&A.

---

## Architecture Overview

```mermaid
flowchart LR
  Client["React + Vite Client\n(Tailwind CSS, Socket.IO Client)"]
  API["Express 5 REST API\n(JWT, Zod, Rate Limit)"]
  WS["Socket.IO Server (/ws)\nRoom Fan-out + Replay Buffer"]
  Sim["Demo Match Simulator\n(3s Loop + Mutex Lock)"]
  Bus["In-Process Event Bus\n(matchEvents)"]
  DB["MongoDB Atlas\n(Mongoose 9)"]
  AI["Gemini / Groq LLM\n(+ Safe Local Fallback)"]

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

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router DOM v7, Axios, Socket.IO Client, Lucide React
- **Backend:** Node.js (`>=20`), Express 5, Socket.IO v4, JWT (`HS256`), `bcryptjs`, Zod v4, Helmet, CORS, Morgan, `express-rate-limit`
- **Database:** MongoDB Atlas & Mongoose 9
- **AI Providers:** Gemini (`gemini-2.0-flash`) or Groq (`llama-3.1-8b-instant`) with strict timeouts and safe deterministic fallbacks
- **Deployment:** Vercel (frontend), Render (backend via `render.yaml`), MongoDB Atlas (database)

---

## Core Features

1. **Authentication & RBAC:** Signup, login, `HS256` JWT verification, `bcryptjs` hashing, `select: false` password hashes, and server-enforced `fan`/`admin` roles (public signup always assigns `fan`).
2. **Realistic Cricket Scoring Engine:** Accurate overs formatting (`2.4`), CRR/RRR, wides, no-balls (with free-hit bat runs), byes, leg-byes, bowled vs. run-out wicket credit, strike rotation (including ball `.6` cancellation), innings transitions, ties, and chase wins.
3. **Continuous Demo Simulator:** Loops match `demo` every 3 seconds using non-overlapping `setTimeout` chaining and a per-match concurrency lock (`withMatchLock`). Sequence numbers (`seq`) keep increasing continuously across match cycles.
4. **Gap-Free Real-Time Streaming:** Socket.IO mounted at `/ws?matchId=demo&since=<seq>` with room-join-first + per-socket `pendingLive` buffering + `highestSentSeq` deduplication.
5. **Fan Predictions & Live Leaderboard:** Server-side over locking (`409` once started), cycle-aware unique index preventing duplicate picks, automatic scoring (`10 / 6 / 4 / 2 / 0` pts), and real-time `predictions:updated` broadcasts.
6. **Moderated Fan Chat:** Strict sliding-window limit of **5 messages per 10 seconds per user** (`429` + `Retry-After`) and two-stage moderation (rule-based + Gemini/Groq). Blocked messages (`422`) are never broadcast.
7. **Non-Blocking AI Commentary:** Generated asynchronously via `setImmediate()` after delivery broadcast, updating `Ball.aiCommentary` and pushing `ball:aiCommentary` in place.
8. **Grounded Ask the Match:** Answers strictly from a live MongoDB fact sheet (`temperature: 0.1`) with explicit out-of-scope refusals to prevent hallucinations.
9. **Responsive Dark Broadcast UI:** Mobile-first navy/emerald dashboard with live pulse indicator, `4`/`6`/`W` flashes, filterable commentary timeline, live scorecards, over bar charts, and admin simulation controls.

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
│   └── tests/                  # Built-in node:test unit tests
├── render.yaml                 # Render backend deployment blueprint
├── EVALUATION_GUIDE.md         # Viva & technical walkthrough answers
└── README.md
```

---

## API Contract

### REST Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server uptime, MongoDB state, connected Socket.IO count, AI status |
| `POST` | `/api/auth/signup` | Public | Create a `fan` account and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Bearer | Restore logged-in user profile |
| `GET` | `/api/matches` | Public | List matches with live scoreboard summaries |
| `GET` | `/api/matches/:id` | Public | Match details with batting, bowling & over cards |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Replay persisted deliveries with `seq > since` |
| `POST` | `/api/matches/:id/predictions` | Bearer | Submit next-over run prediction (server-locked) |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | View logged-in user's prediction history |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked prediction leaderboard |
| `GET` | `/api/matches/:id/chat?limit=50` | Public | Approved/flagged fan chat history |
| `POST` | `/api/matches/:id/chat` | Bearer | Send moderated fan chat (max 5 msgs / 10s) |
| `POST` | `/api/matches/:id/ask` | Optional | Grounded Q&A over stored match records |
| `POST` | `/api/matches/:id/simulate` | Admin | Trigger random delivery, explicit ball, or `{ "action": "reset" }` |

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

## Local Setup

### 1. Environment Configuration

Copy the templates and fill in real values:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Generate a strong `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Configure `MONGO_URI` in `server/.env`. Optionally add `GEMINI_API_KEY` or `GROQ_API_KEY` (with matching `AI_PROVIDER`) to enable live LLM commentary, moderation, and Ask the Match.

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

### 3. Promote an Admin User (Optional)

```powershell
cd server
node src/utils/promoteAdmin.js your-email@example.com
```

### 4. Tests & Production Build

```powershell
cd server
npm test

cd ..\client
npm run build
```

---

## Verified Metrics

- **Unit Tests:** `7/7` passing (`node:test` — scoring rules, prediction locking/scoring, chat rate limiter)
- **Live Fan-Out Benchmark:** **60/60** simultaneous Socket.IO clients received live `{ type: "ball", seq: 7 }` in **35ms** (well under the 1s target)
- **Reconnect Replay:** Verified zero missed and zero duplicate deliveries across disconnects and concurrent writes
- **Frontend Bundle:** Main app chunk `123.44 kB` (`35.88 kB` gzip) with split `react-vendor`, `socket`, and `icons` chunks

---

## Deployment

- **Database:** MongoDB Atlas (allow Render outbound traffic `0.0.0.0/0` in Network Access; include `/krikbuzz_live` DB name in URI)
- **Backend:** Render Blueprint (`render.yaml`) pointing to `server/` with `/api/health` health check
- **Frontend:** Vercel with Root Directory `client`, `client/vercel.json` SPA rewrites, `VITE_API_URL`, and `VITE_WS_URL`

See [EVALUATION_GUIDE.md](./EVALUATION_GUIDE.md) for architecture deep-dives and demo walkthrough prep.
