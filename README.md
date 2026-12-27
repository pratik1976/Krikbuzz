# Krikbuzz Live

A real-time cricket match centre for phones: live scoreboard, ball-by-ball feed with AI commentary, predictions, leaderboard, fan chat and "Ask the match".

**Live demo:** https://krikbuzz-live-obh0.onrender.com
The demo match (`demo`) is always live, bowls a ball every 2.5 s and loops forever. The free host may take about 30 s to wake up after a quiet period.

## Features

- **Auth and roles:** sign up and log in (bcrypt, JWT). Roles `fan` and `admin` are enforced on the server; signup always creates a fan.
- **Live feed:** every ball is stored with an increasing `seq`. The scorecard counts legal balls only (wides and no-balls don't count towards overs).
- **Realtime:** WebSocket fan-out. A reconnecting client sends its last `seq` and receives every missed ball in order, with no duplicates, before live ones.
- **Predictions:** runs bucket (`0-5`, `6-10`, `11+`) per over, locked when the over starts, one per fan per over. 10 points for the right bucket, 3 for a neighbouring one. Live leaderboard.
- **Fan chat:** realtime, 5 messages per 10 s, AI moderation (HTTP 422 when blocked).
- **AI:** one commentary line per ball, "Ask the match", and an innings summary with 3 highlights.
- **Extras:** scale to 2+ instances with Redis, wicket push notifications, offline PWA scorecard, voice "Ask the match".

## Architecture

```
React PWA  <--HTTP/WebSocket-->  Node + Express + ws  <-->  PostgreSQL (Neon)
                                        |
                                        +-- Redis: pub/sub between instances and leader lease
                                        +-- LLM (Groq or Gemini): commentary, moderation, Ask, summary
```

The leader instance (chosen with a Redis lease) runs the ball simulator, AI commentary, summaries and push. It saves each ball to Postgres, delivers it to its own fans and publishes it on Redis; the other instances forward it to theirs.

## How reconnect works

The client reconnects to `/ws?matchId=demo&since=<last seq>`. The server buffers live balls, reads every stored ball after `since` from Postgres, merges both, and sends them in `seq` order, skipping anything at or below the last `seq` already sent on that connection. Then it switches to live delivery.

## How the AI is kept honest

- **Commentary:** the model sees one ball's data only. A line is rejected if it contains any number that isn't in that ball, or words like "century", "record" or "5th". Rejected, slow or failed lines are replaced by a template line, and commentary never blocks the feed.
- **Ask the match:** the model only picks an intent (for example `top_scorer`). The answer is built by our code from the database. Anything the data can't answer gets a fixed refusal.
- **Summary:** facts are computed in code; the model only phrases them, and any number not in the facts is rejected.

## API

| Method and path | Auth |
|---|---|
| `GET /api/health` | none |
| `POST /api/auth/signup`, `POST /api/auth/login` | none |
| `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>` | none |
| `GET /api/matches/:id/leaderboard` | none |
| `POST /api/matches/:id/predictions` `{innings, over, bucket}` | fan |
| `POST /api/matches/:id/chat` `{text}` | fan |
| `POST /api/matches/:id/ask` `{question}` | none |
| `POST /api/matches/:id/simulate` | admin |

WebSocket: `/ws?matchId=<id>&since=<seq>`. Every ball is a JSON message with `"type": "ball"` and an increasing integer `seq`.

## Run locally

Needs Node 22+ and a Postgres database (a free Neon project works).

```bash
cd server && npm install
cp .env.example .env        # fill in the values
npm run dev                 # API on http://localhost:4000

cd ../client && npm install
npm run dev                 # app on http://localhost:5173
```

Key settings in `.env`: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AI_PROVIDER`, `AI_API_KEY`, `REDIS_URL` (optional), `VAPID_*` (push). Without an AI key, the app still works with template commentary and a local word filter for moderation.

## Tests

```bash
cd server
npm test                 # contract, unit and grounding tests
node scripts/load.js     # 50 WebSocket clients plus a reconnect replay check
```

## Known limitations

- Free AI plans have daily request caps, so some commentary uses template lines.
- Chat rate limits are kept in memory per instance.
- If Redis is down, no instance leads and new balls pause (chosen over risking duplicate balls).
- The free host sleeps after 15 idle minutes; an uptime monitor pings `/api/health`.
