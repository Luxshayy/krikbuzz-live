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

### Settings

Everything is optional on your own computer. [`.env.example`](.env.example) lists every setting with a comment. These matter most:

| Setting | What it does |
|---|---|
| `MONGODB_URI` | The database. Required in production |
| `JWT_SECRET` | Signs logins. Required in production, 32 characters or more |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin account, made or updated at every start |
| `COMMUNITY_MONGODB_URI` | The database for friendly matches. Without it they are off in production |
| `GEMINI_API_KEY` | Turns on the AI. Without it, our own code writes the commentary and answers |

## Test logins

For the [live site](https://krikbuzzzlive.onrender.com):

| Role | Email | Password | Can |
|---|---|---|---|
| Fan | `lakshayfan@test.com` | `lakshay123` | Predict, chat, ask, and set up friendly matches |
| Admin | Available on request | Available on request | Also bowl extra balls, from Match control in the account menu |

Watching needs no login. Anyone can make a fan account in a few seconds: the email isn't checked.

## Feature status

| Feature | Status |
|---|---|
| Accounts and roles | Done |
| Live score, scorecard and history from any ball | Done |
| Live updates, and catching up after a lost connection | Done |
| Over predictions, points and leaderboard | Done |
| Fan chat, with a limit and abuse blocked | Done. Without the AI, the word filter misses some kinds of abuse |
| AI commentary, innings summary and Ask the match | Done. Our own code fills in when the AI is away or its daily share is used |
| Admin: bowl balls on request | Done |
| Match animations, light and dark theme | Done |
| Friendly matches: set-up, toss, scoring pad, wagon wheel, invitations, reports | Done |
| Offline scorecard and installing as an app | Offline works. Installing is not tested |
| Wicket alerts | Built. Never received on a real device |
| Asking by voice | Built. Never tried with a real microphone |
| Several servers through Redis | Built. Tested with a stand-in, not a real Redis |
| Resetting a forgotten password | Not built |

Tested in Edge only, not in Safari, Firefox or on a real phone. The evidence and known limits are in the [evaluation report](docs/evaluation/report.md).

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

## AI usage log

I built this with [Claude Code](https://claude.com/claude-code), which wrote most of the code, tests and documents from my instructions. I chose the features and direction, supplied the briefs, set up the hosting and database, and approved each release.

Inside the app, Google Gemini words the commentary and answers, and helps check chat. It never decides a score. [How it was measured](docs/evaluation/ai.md).

## Docs

- [Specification and decisions](docs/spec.md)
- [Architecture](ARCHITECTURE.md): diagram, data model, trade-offs, ball pipeline, security
- [Interface](docs/design.md): the audit, the design system and its rules
- [Match animations](docs/animation.md): how a stored ball becomes a scene
- [Community matches: how scoring works](docs/community-scoring.md), and [the plan](docs/community-plan.md)
- [API and WebSocket protocol](docs/api.md)
- [Deployment checklist](docs/deployment.md)
- [What is verified, and what is not](docs/verification.md)
- [Evaluation report](docs/evaluation/report.md), with [load tests](docs/evaluation/load-tests.md), [AI results](docs/evaluation/ai.md) and [walkthrough answers](docs/evaluation/walkthrough.md)

**Status:** deployed on Render on 26 December 2026. There, 31 of 31 contract checks passed before that evening's last update, and bowling a ball as an admin was not checked. The updated version passed all 32 on a laptop.
