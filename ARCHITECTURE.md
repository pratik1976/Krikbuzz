# Architecture

## Overview

```mermaid
flowchart LR
  subgraph Clients
    P["Fan phone (React PWA)"]
    W["Fan browser"]
  end
  subgraph A["Node instance A (leader)"]
    API1["Express API"]
    WS1["WebSocket hub"]
    SIM["Simulator, AI commentary, summaries, push"]
  end
  subgraph B["Node instance B"]
    API2["Express API"]
    WS2["WebSocket hub"]
  end
  DB[("PostgreSQL (Neon)")]
  R[("Redis: pub/sub and leader lease")]
  LLM["LLM provider (Groq or Gemini)"]
  PUSH["Browser push service"]

  P <--> API1
  P <--> WS1
  W <--> API2
  W <--> WS2
  SIM --> DB
  SIM --> LLM
  SIM --> PUSH
  API1 --> DB
  API2 --> DB
  WS1 <--> R
  WS2 <--> R
  SIM <--> R
```

| Part | Technology | Role |
|---|---|---|
| Web client | React 18, Vite, plain CSS, service worker | Mobile-first match centre, installable PWA, offline scorecard |
| API | Node 22, Express 5 | Auth, matches, predictions, chat, ask, summaries, push subscriptions |
| Realtime | `ws` WebSocket hub | Fan-out of balls, commentary, chat, leaderboard, summaries |
| Storage | PostgreSQL (Neon) | Source of truth for users, balls, predictions, chat, summaries |
| Coordination | Redis (ioredis) | Pub/sub between instances and the leader lease |
| AI | Groq or Gemini over HTTP | Commentary, moderation, question classification, summary wording |

## Data model

| Table | Key | Notes |
|---|---|---|
| `users` | `id` | email (unique), name, bcrypt hash, role `fan` or `admin` |
| `matches` | `id` | current loop number `cycle` |
| `balls` | `(match_id, seq)` | innings, over, ball, batter, bowler, runs, extras, extra type, wicket, commentary; `seq` always increases, across loops too |
| `predictions` | `(user_id, match_id, cycle, innings, over_no)` | bucket, points; the key gives one prediction per fan per over |
| `chat_messages` | `id` | match, user, body, time |
| `innings_summaries` | `(match_id, cycle, innings)` | headline and three highlights |
| `push_subscriptions` | `endpoint` | browser push address per device |

## Key flows

**A ball.** The leader inserts the ball into Postgres, delivers it to its own fans, and publishes it on Redis. Other instances forward it to theirs. Commentary is generated after the ball has been sent, then stored and broadcast as a separate `commentary` message, so the AI can never delay the feed.

**Reconnect.** The client connects with `since=<last seq>`. The server buffers live balls, loads missed balls from Postgres, merges and sorts them, and sends each through one function that skips anything at or below the last `seq` already sent on that connection. Then it switches to live delivery. Because balls are saved before they are published, any instance can serve any fan.

**Prediction.** Locked once any ball of the over exists; one per fan per over by primary key; scored when the over's sixth legal ball is bowled or the innings ends (10 points for the right bucket, 3 for a neighbouring one); the leaderboard is pushed to all fans.

**Chat.** Rate limit (5 per 10 s per user) is checked first, then moderation (local word filter, then an LLM check; if the LLM is unavailable the filter decides). Blocked messages return HTTP 422.

## AI guardrails

| Feature | What the model sees | What is trusted |
|---|---|---|
| Commentary | one ball's data only | the line is accepted only if every number is from that ball and it contains no statistic words; otherwise a template line from the ball data |
| Ask the match | the question and player names | only the chosen intent; the answer text is built from database queries; unknown intents get a fixed refusal; keyword fallback if the model is down |
| Innings summary | facts computed in code | any highlight with a number not in the facts is replaced by a template |
| Moderation | the message, as data | a block verdict; failure falls back to the local filter |

## Scaling and failure modes

- **Leader lease:** one instance holds a Redis key (set if absent, renewed every 3 s, expires after 10 s) and alone runs the simulator, AI commentary, summaries and push. If it stops, another takes over in about 10 seconds. The `(match_id, seq)` primary key plus a retry is the second safety net against duplicate balls.
- **Redis down:** no leader is elected and new balls pause. This is deliberate: pausing is safer than two simulators writing duplicate balls.
- **AI down or rate limited:** commentary and moderation fall back to templates and the local filter; the feed is unaffected.

## What breaks first at 100,000 fans

On one small instance: CPU for the fan-out (one send per fan per ball) and the open-connection limit; then the reconnect storm, because every client asks Postgres for missed balls at once after a restart.

Already in place: fans are spread across instances through Redis, balls are written once, and only the leader calls the AI. Next steps: serve replays from an in-memory or Redis cache of recent balls, add jitter to client back-off, encode each ball once per instance, queue chat writes, shard the hub by match, add a CDN for the static app and a pooled or replicated database. A single Redis channel would be the following ceiling.

## Trade-offs

- Postgres is the source of truth and Redis only carries events, so losing Redis never loses data.
- Chat and Ask rate limits are in memory per instance; moving them to Redis is the straightforward fix for multi-instance exactness.
- The free hosting plan sleeps when idle, so an uptime monitor pings `/api/health`.
- Free AI plans have daily caps, which is why every AI feature has a grounded fallback.