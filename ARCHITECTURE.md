# Architecture — Krikbuzz Live

This document explains the system architecture, data model, real-time streaming flow, and key engineering trade-offs behind **Krikbuzz Live**.

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
  subgraph ClientLayer["Frontend (Vercel)"]
    UI["React 19 + Vite 8\nTailwind CSS v4"]
    Hook["useMatchSocket Hook\n(lastSeqRef + Set dedupe)"]
  end

  subgraph ServerLayer["Backend (Render — Persistent Node.js)"]
    Express["Express 5 REST API\n(Helmet, CORS, Zod, JWT, Rate Limit)"]
    SocketIO["Socket.IO Server (/ws)\nRoom Fan-out + Replay Buffer"]
    Sim["Demo Match Simulator\n(3s setTimeout Loop + Mutex)"]
    Scoring["Pure Cricket Scoring Engine\n(scoringEngine.js)"]
    Bus["In-Process Event Bus\n(matchEvents)"]
    Pred["Prediction Lifecycle\n(Auto-Lock & bulkWrite Score)"]
    AIComm["Async AI Commentary\n(setImmediate Non-Blocking)"]
    Ask["Grounded Ask-the-Match\n(Fact Sheet + Refusal Fallback)"]
    Mod["Two-Stage Chat Moderation\n(Rules + LLM Classifier)"]
  end

  subgraph DataLayer["Persistence & External Services"]
    DB[("MongoDB Atlas\nMongoose 9")]
    LLM["Gemini / Groq API\n(Optional, Timeout-Guarded)"]
  end

  UI <-->|"HTTPS /api/*"| Express
  UI --- Hook
  Hook <-->|"WSS /ws?matchId=demo&since=seq"| SocketIO

  Express --> DB
  Express --> Mod
  Mod -.->|"4s timeout"| LLM
  Express --> Ask
  Ask --> DB
  Ask -.->|"6s timeout, temp 0.1"| LLM

  Sim --> Scoring
  Sim -->|"1. Persist Ball\n2. Update Match"| DB
  Sim --> Bus

  Bus --> SocketIO
  Bus --> Pred
  Bus -->|"setImmediate"| AIComm

  Pred --> DB
  AIComm -.->|"4.5s timeout"| LLM
  AIComm -->|"Patch Ball.aiCommentary"| DB
  AIComm --> Bus
```

---

## 2. Reconnect Replay Flow (Zero Gaps, Zero Duplicates)

```mermaid
sequenceDiagram
  autonumber
  participant C as Client (useMatchSocket)
  participant WS as Socket.IO Server (/ws)
  participant DB as MongoDB Atlas

  Note over C: Client had lastSeq = 5 before disconnect
  C->>WS: Connect /ws?matchId=demo&since=5
  WS->>WS: Join room "match:demo" FIRST
  WS->>WS: Set syncing=true, pendingLive=[]
  WS->>DB: Ball.find({ matchId: "demo", seq: { $gt: 5 } }).sort({ seq: 1 })
  Note over WS: If live ball seq=8 arrives during DB read,<br/>it is buffered into pendingLive[]
  DB-->>WS: Returns [seq 6, seq 7]
  WS-->>C: emit("ball", seq 6, replayed=true)
  WS-->>C: emit("ball", seq 7, replayed=true)
  WS->>WS: Drain pendingLive[] skipping seq <= highestSentSeq
  WS-->>C: emit("ball", seq 8, replayed=false)
  WS-->>C: emit("sync", { match, cards, latestSeq: 8 })
  Note over C: Client also deduplicates using seenSeqsRef (Set)
```

---

## 3. Data Model

### Entity-Relationship Diagram

```mermaid
erDiagram
  USER ||--o{ PREDICTION : submits
  USER ||--o{ CHAT_MESSAGE : posts
  MATCH ||--o{ BALL : records
  MATCH ||--o{ PREDICTION : scores
  MATCH ||--o{ CHAT_MESSAGE : hosts

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash "select: false"
    string role "fan | admin"
    date createdAt
  }

  MATCH {
    ObjectId _id PK
    string matchId UK "e.g. demo"
    string title
    string format "T10 | T20 | ODI"
    number totalOvers
    string status "upcoming | live | innings_break | completed"
    number innings "1 | 2"
    string battingTeam
    string bowlingTeam
    number target
    object score "runs, wickets, legalBalls, overs, runRate, extras"
    array battingCard
    array bowlingCard
    array overSummaries
    number lastSeq "monotonic forever"
    number cycleCount
    date lastBallAt
  }

  BALL {
    ObjectId _id PK
    string matchId "FK -> Match.matchId"
    number seq "unique per matchId"
    number innings "1 | 2"
    number overNumber "1-indexed"
    string label "e.g. 0.4"
    string batter
    string bowler
    number runsOffBat
    string extraType "none | wide | noball | bye | legbye"
    number extraRuns
    number totalRuns
    boolean isLegalDelivery
    boolean isWicket
    string wicketType
    string displayToken
    string commentary
    string aiCommentary "nullable"
    string aiCommentaryStatus "pending | generated | skipped | failed"
    object scoreSnapshot
    date timestamp
  }

  PREDICTION {
    ObjectId _id PK
    string matchId "FK -> Match.matchId"
    number cycleCount
    ObjectId userId "FK -> User._id"
    string userName
    number innings "1 | 2"
    number targetOver "1-indexed"
    number predictedRuns
    number actualRuns
    string status "pending | locked | scored"
    number pointsAwarded
    date lockedAt
    date scoredAt
  }

  CHAT_MESSAGE {
    ObjectId _id PK
    string matchId "FK -> Match.matchId"
    ObjectId userId "FK -> User._id"
    string userName
    string userRole "fan | admin"
    string message "1-300 chars"
    object moderation "status, reason, provider, checkedAt"
    date createdAt
  }
```

### Key Indexes

| Collection | Index | Purpose |
|---|---|---|
| `users` | `{ email: 1 }` (unique) | Fast login & duplicate prevention |
| `matches` | `{ matchId: 1 }` (unique) | Fast lookup by slug (`demo`) |
| `balls` | `{ matchId: 1, seq: 1 }` (unique) | Enforces strictly ordered, duplicate-free sequence numbers & fast replay queries |
| `balls` | `{ matchId: 1, innings: 1, overNumber: 1 }` | Fast per-over lookups & match Q&A |
| `predictions` | `{ matchId: 1, cycleCount: 1, userId: 1, innings: 1, targetOver: 1 }` (unique) | Prevents duplicate predictions while allowing new picks after `demo` loops |
| `predictions` | `{ matchId: 1, status: 1, pointsAwarded: -1 }` | Fast leaderboard aggregation |
| `chatmessages` | `{ matchId: 1, "moderation.status": 1, createdAt: -1 }` | Serves approved/flagged history quickly without exposing blocked messages |

---

## 4. Key Engineering Trade-Offs

| Decision | Chosen Approach | Alternative Considered | Why Chosen / Trade-Off |
|---|---|---|---|
| **Backend Hosting** | Render (persistent Node.js server) | Vercel Serverless Functions | Serverless cannot hold persistent `/ws` Socket.IO connections or run a 3s background simulator loop. Trade-off: Render free tier sleeps after ~15 min idle (30–50s wake-up). |
| **Frontend Hosting** | Vercel (single Vite project) | Same origin as Render | CDN-cached split bundles (`react-vendor`, `socket`, `icons`) keep main chunk at `35.9 kB` gzip. Trade-off: requires explicit CORS `CLIENT_URL` config. |
| **Real-Time Transport** | Socket.IO mounted at `/ws` | Raw `ws` library | Matches stack & provides automatic reconnect, rooms, fallbacks, and acknowledgements while honoring the `/ws?matchId=demo&since=<seq>` contract. Trade-off: slight Engine.IO framing overhead. |
| **Sequence Continuity** | Preserve `lastSeq` across `demo` match loops | Reset `seq` to `1` per cycle | Ensures monotonic sequence numbers forever so reconnecting clients holding old `seq` never miss or collide on deliveries. Trade-off: `balls` collection grows continuously (~28.8k docs/day if active 24/7; mitigatable with a TTL index). |
| **Simulator Scheduling** | Chained `setTimeout` + per-match promise mutex (`withMatchLock`) | `setInterval` | Prevents overlapping ticks during slow DB writes and serializes auto ticks against manual admin `POST /simulate` calls. Trade-off: single-process lock (needs Redlock / Redis Streams when horizontally scaled). |
| **Write Ordering** | Insert `Ball` **before** updating `Match` | Update `Match` first | If `Ball.create()` fails, `Match.lastSeq` does not advance — preventing permanent sequence gaps. |
| **Reconnect Race Fix** | Join room first + `pendingLive` buffer + `highestSentSeq` watermark | Query DB then join room | Eliminates both missed live balls and duplicate replay deliveries (`[1, 1, 2]`). Trade-off: tiny per-socket memory buffer only while syncing. |
| **AI Commentary** | Async `setImmediate()` fire-and-forget | `await` LLM before broadcasting | Live scoreboard stays `<50ms` fan-out even if Gemini/Groq is slow or down. Trade-off: AI line patches in slightly after instant rule-based commentary. |
| **AI Hallucination Control** | MongoDB JSON fact sheet + `temperature: 0.1` + refusal fallback | Open-ended LLM chat | Every answer cites exact stored records (`factsUsed`) and honestly refuses out-of-scope questions. Trade-off: fallback handles common match questions rather than arbitrary conversational phrasing. |
| **Chat Rate Limiting** | In-memory sliding window (`5 msgs / 10s` per `userId`) | IP-only or MongoDB query limiter | Zero DB latency and avoids blocking multiple users behind shared Wi-Fi. Trade-off: single-instance state (upgrade to Redis Lua script for multi-pod scale). |
| **Prediction Uniqueness** | Compound unique index including `cycleCount` | Index without `cycleCount` | Prevents duplicate picks server-side while keeping looping `demo` matches playable across cycles. |
| **Signup Security** | Force `role: 'fan'` server-side; promote admins via CLI script | Accept `role` from request body | Eliminates privilege escalation attacks on public signup while keeping admin demos simple. |
| **Decoupling** | In-process `EventEmitter` (`matchEvents`) | Tightly imported cross-service calls | Keeps simulator independent from Socket.IO, predictions, and AI commentary. Trade-off: single-process only (swap for Redis Pub/Sub / Kafka at scale). |

---

## 5. Scaling Path to 100,000 Concurrent Fans

1. **Socket.IO Cluster + Redis Adapter:** Run 10–20 stateless Node.js pods behind a load balancer using `@socket.io/redis-adapter` so one emitted delivery fans out across every pod.
2. **Single-Writer Match Worker:** Isolate `simulationService.js` into a dedicated writer pod publishing balls to Redis Streams / Kafka.
3. **Hot Ball Cache:** Store the latest ~200 balls per match in a Redis Sorted Set (`ZADD match:demo:balls <seq> <json>`) so nearly all reconnect replays finish in `<1ms` without touching MongoDB.
4. **Read Replicas & Indexes:** Route heavy read routes (`GET /matches`, `GET /balls`, `GET /leaderboard`) to MongoDB Atlas secondary replicas.
5. **Distributed Rate Limiter:** Back `chatRateLimiter` with a Redis Lua sliding window shared across pods.
6. **Chat Backpressure:** Coalesce/batch high-frequency fan chat bursts every 200–300ms during peak wicket/six spikes.
