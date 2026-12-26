# Krikbuzz Live

**Live site: https://krikbuzzzlive.onrender.com**

It runs on a free server that sleeps when nobody visits, so the first visit can take about a minute.

A live cricket match centre: ball-by-ball scores, over predictions, fan chat and answers from the match data. Every ball is also played out as an animation, and the score changes when you see the result. It works in light and dark, from small phones to wide screens.

A built-in simulator keeps two matches running forever: `feature`, on the home page, at a ball every 10 seconds so there is time to watch, and `demo`, a ball every 2.25 seconds.

People can also set up their own friendly matches, public or private, and score them ball by ball on a phone. They get full scorecards, wagon wheels and the same animations.

## Run it

Needs Node 22 or newer. Nothing else: without `MONGODB_URI`, a real MongoDB is downloaded once (about 600 MB) and kept in `.data/`.

```bash
npm install
cp .env.example .env    # optional: set an admin account and an AI key
npm run build
npm start               # http://localhost:4000
```

For front-end work, run `npm run dev` and `npm run dev:client` side by side. To look at one animation frame by frame, open `http://localhost:5173/lab.html?type=bowled`.

## Test it

```bash
npm test                                        # unit, contract, realtime, game, simulator, animation and interface tests
npm run load                                    # 50 fans, with a fifth dropped and reconnected
npm run load -- https://your-app.onrender.com   # the same against a deployment
npm run load:replay                             # 50 fans replay a day of history (2 to 3 minutes)
npm run load:storage                            # 5 days of both matches: does the database stay small? (1 minute)
npm run load:failover                           # two servers, the one bowling is killed 8 times
npm run load:realtime                           # delays, reconnects, slow viewers, crowds, mass sign-ups (7 minutes)
npm run load:cluster                            # two servers sharing Redis, and Redis going away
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
| `shared/community` | Friendly matches: the scoring engine, wagon wheel and wording, used by server and browser |
| `server/src/community`, `client/src/community` | Friendly matches: people, permissions and live updates; pages, scoring pad and offline queue |
| `client/src/hooks/useMatch.js` | Snapshot, live feed, reconnect, offline copy |
| `client/src/stage` | The match animations: scenes, painting, playback, sound |
| `client/src/styles` | The design system. Every colour is in `tokens.css` |

## Docs

- [Specification and decisions](docs/spec.md)
- [Architecture](docs/architecture.md): data model, ball pipeline, scaling, AI safety, walkthrough answers
- [Interface](docs/design.md): the audit, the design system and its rules
- [Match animations](docs/animation.md): how a stored ball becomes a scene
- [Community matches: how scoring works](docs/community-scoring.md), and [the plan](docs/community-plan.md)
- [API and WebSocket protocol](docs/api.md)
- [Deployment checklist](docs/deployment.md)
- [What is verified, and what is not](docs/verification.md)
- [Evaluation report](docs/evaluation/report.md), with [load tests](docs/evaluation/load-tests.md), [AI results](docs/evaluation/ai.md) and [walkthrough answers](docs/evaluation/walkthrough.md)

**Status:** complete and tested on one machine. AI features checked against live Gemini. Deployed on Render on 26 December 2026, where 31 of 31 contract checks passed; bowling a ball as an admin was not checked there.
