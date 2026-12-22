# Krikbuzz Live — Evaluation & Viva Walkthrough Guide

Use this guide to confidently explain every major architectural decision in **Krikbuzz Live** during evaluations or technical interviews.

---

## 1. How WebSocket Reconnection Works

- **Client (`client/src/hooks/useMatchSocket.js`):**
  1. Tracks the latest confirmed sequence number in a mutable ref (`lastSeqRef.current`) so callbacks never read stale React state.
  2. Registers all Socket.IO event listeners **before** the connection handshake completes so fast initial replay bursts are never dropped.
  3. On every automatic `reconnect_attempt`, updates `socket.io.opts.query = { matchId, since: String(lastSeqRef.current) }`.
  4. On browser tab wake (`visibilitychange`), emits an on-demand `replay` event with `{ matchId, since: lastSeqRef.current }`.
- **Server (`server/src/sockets/socketServer.js`):**
  - Reads `matchId` and `since` from `socket.handshake.query` on connection.
  - Fast path: if `since >= match.lastSeq`, skips the MongoDB `Ball.find()` query entirely.
  - Otherwise, streams every ball with `seq > since` sorted ascending in batches of up to 500, followed by a `sync` snapshot event.

---

## 2. How Sequence Numbers Prevent Missing & Duplicate Deliveries

Every delivery saved in MongoDB has a strictly increasing integer `seq` enforced by a **compound unique index `{ matchId: 1, seq: 1 }`** (`server/src/models/Ball.js`).

### Two subtle bugs we intentionally eliminated:
1. **Concurrent writer collision:** A per-match promise mutex (`withMatchLock` in `simulationService.js`) serializes the 3-second auto simulator and manual admin `POST /simulate` calls so two requests never generate the same `seq`. Also, `demo` match resets increment `cycleCount` while **never resetting `lastSeq`**, keeping `seq` monotonic forever (`120 → 121 → 122...`).
2. **Join-during-replay race condition:** During our live Socket.IO test, joining a room while querying MongoDB caused ball `seq=1` to arrive both live *and* in the replay (`[1, 1, 2]`). Our fix:
   - Join `match:<id>` **first** so no live delivery slips through the gap.
   - Set `socket.data.syncing = true` and buffer any live balls in `socket.data.pendingLive` while the DB query runs.
   - Once replay finishes, drain `pendingLive` sorted ascending while `sendBallIfNew()` drops any `seq <= socket.data.highestSentSeq`.
   - On the client, `seenSeqsRef` (`Set`) provides a second line of duplicate defense.

---

## 3. How the App Scales to 100,000 Concurrent Fans

Right now, a single Node.js instance handles **60+ clients with 35ms fan-out latency**. To scale to **100,000 concurrent fans**, evolve the exact same clean architecture horizontally:

1. **Horizontal WebSocket Tier + Redis Adapter:** Run ~10–20 stateless Socket.IO pods behind a Layer-4/sticky load balancer (Nginx / AWS ALB / Cloudflare), connected via **`@socket.io/redis-adapter`** (Redis Pub/Sub). One emitted `ball` fans out across every pod simultaneously.
2. **Dedicated Single-Writer Match Engine:** Extract `simulationService.js` into a separate worker pod (or lock via Redis/Redlock) so only **one** writer generates `seq` numbers per match and publishes events to Redis Streams / Kafka.
3. **Hot Cache for Reconnect Replay:** Store the last 200 balls of each live match in a **Redis Sorted Set** (`ZADD match:demo:balls <seq> <json>`). 99% of reconnects (`since` within the last few overs) hit Redis in `<1ms` instead of MongoDB!
4. **Database Scaling:** Keep writes on the MongoDB Atlas primary and route read-heavy `GET /matches`, `GET /balls`, and `GET /leaderboard` queries to **secondary read replicas**, backed by our existing compound indexes.
5. **Distributed Rate Limiting:** Replace the in-memory `Map` in `chatRateLimiter.js` with a Redis Lua sliding-window counter so the `5 msgs / 10s` rule stays consistent across all backend pods.
6. **Edge / CDN Frontend & Backpressure:** Serve Vite static chunks (`react-vendor`, `socket`, `icons`) from Vercel/Cloudflare CDN, batch high-frequency fan chat updates every 200–300ms under mega-traffic spikes, and monitor `/api/health` + Prometheus metrics.

---

## 4. How AI Hallucinations Are Prevented

1. **Grounding Fact Sheet (`askMatchService.js`):** Before any LLM call, we query MongoDB and build an exact JSON snapshot (`score`, `battingCard`, `bowlingCard`, `overSummaries`, `computedLeaders`, latest 15 `Ball` docs).
2. **Strict Prompt + Low Temperature:** Gemini/Groq is called with `temperature: 0.1` and explicit instructions to answer **only** from `MATCH_DATA` and refuse missing information.
3. **Verified Refusal Fallback:** When no LLM key is configured (or on timeout), our deterministic engine answers directly from DB records and immediately refuses out-of-scope historical/personal questions (e.g., *"Who won the 2011 Cricket World Cup?"* → *"not available in the match database"*).
4. **Transparent Verification:** Every `/ask` response returns `grounded: true`, `provider`, and `factsUsed` (`score`, `overs`, `runRate`, `latestSeq`, `ballsAnalyzed`).
5. **Non-Blocking Isolation (`aiCommentaryService.js`):** AI commentary executes inside `setImmediate()` with a `4.5s` timeout, so an AI outage or slow response **never** delays the live scoreboard feed.

---

## 5. How Predictions Are Locked and Scored

- **Server-Authoritative Window (`getOpenPredictionWindow`):** Clients cannot backdate or tamper with `targetOver`. Once ball 1 of Over `k` is bowled, only Over `k + 1` or later is accepted — late submissions receive `409 Conflict`.
- **Duplicate Prevention:** Enforced at the database level via unique index `{ matchId, cycleCount, userId, innings, targetOver }`. Including `cycleCount` keeps demo loops playable without collisions.
- **Automatic Lifecycle:** Subscribed to `matchEvents.on('ball')`:
  - First ball of Over `N` → `updateMany` flips `pending` → `locked`.
  - Final ball of Over `N` (or mid-over innings completion) → `bulkWrite` scores every prediction (`Exact: 10 pts`, `±1: 6`, `±2: 4`, `±3: 2`, `±4+: 0`).
  - Leaderboard aggregates scored rows sorted by `totalPoints DESC`, `exactHits DESC`, `avgError ASC`, and pushes `predictions:updated` live over Socket.IO.

---

## 6. Five-Minute Live Demo Script

1. Open `GET /api/health` → point out `database.connected: true`, `realtime.connectedClients`, and `ai` status.
2. Open the React dashboard (`http://localhost:5173`) → watch live 3-second deliveries, `LIVE FEED #seq`, scorecards, and over bar chart.
3. **Prove Reconnect Replay:** Open DevTools → Network → **Offline** for ~10s → back **Online** → show `"Synced X missed balls"` and zero missing `seq` numbers.
4. **Prove Auth & Predictions:** Sign up (role forced to `fan`), place a prediction for the next over, watch it lock when the over starts and auto-score into the live leaderboard.
5. **Prove Rate Limit & Moderation:** Send a spam message (`422 blocked`, never appears in another tab) and send 6 quick messages (`6th → 429` cooldown timer).
6. **Prove Grounded AI:** Click *"Top scorer?"* and then ask *"Who won the 2011 Cricket World Cup?"* → show exact DB stats vs. honest refusal.
7. **Prove Admin RBAC:** Log in as promoted `admin` → trigger `NB+4`, `W`, and `Reset Match` (showing `seq` keeps rising!).
