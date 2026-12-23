# Krikbuzz Live

A live cricket match centre: ball-by-ball scores, over predictions, fan chat and answers from the match data. A built-in simulator keeps the `demo` match running forever, one ball every 2.25 seconds.

## Run it

Needs Node 22 or newer. Nothing else: without `MONGODB_URI`, a real MongoDB is downloaded once (about 600 MB) and kept in `.data/`.

```bash
npm install
cp .env.example .env    # optional: set an admin account and an AI key
npm run build
npm start               # http://localhost:4000
```

For front-end work, run `npm run dev` and `npm run dev:client` side by side.

## Test it

```bash
npm test                                        # unit, contract, realtime, game and simulator tests
npm run load                                    # 50 fans, with a fifth dropped and reconnected
npm run load -- https://your-app.onrender.com   # the same against a deployment
npm run load:replay                             # 50 fans replay a day of history (2 to 3 minutes)
npm run load:failover                           # two servers, the one bowling is killed 8 times
npm run check:contract -- https://...           # every contract route and rule, from outside
npm run ai:eval                                 # real AI requests; needs GEMINI_API_KEY in .env
```

## What is where

| Path | What it does |
|---|---|
| `server/src/modules/cricket` | Pure scoring engine, delivery generator, teams |
| `server/src/modules/matches` | The one path every ball goes through, and the ball log |
| `server/src/realtime` | WebSocket hub, replay, Redis bridge |
| `server/src/simulator` | Match runner and takeover after a crash |
| `server/src/modules/ai` | Provider, commentary, ask, moderation, summaries, grounding checks |
| `client/src/hooks/useMatch.js` | Snapshot, live feed, reconnect, offline copy |

## Docs

- [Specification and decisions](docs/spec.md)
- [Architecture](docs/architecture.md): data model, ball pipeline, scaling, AI safety, walkthrough answers
- [API and WebSocket protocol](docs/api.md)
- [Deployment checklist](docs/deployment.md)
- [What is verified, and what is not](docs/verification.md)

**Status:** complete and tested on one machine. AI features checked against live Gemini. Not yet deployed.
