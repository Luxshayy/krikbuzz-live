# What is verified, and what is not

Last checked 22 December 2026, on one Windows laptop with a local MongoDB 7.
A clean copy of the committed files installs, builds and passes all 148 tests.

## Tested against the real app and a real MongoDB

| What | How |
|---|---|
| Auth, roles, every contract route | `contract.test.js` |
| Scoring rules, plus 200 full random matches that must add up | `engine.test.js` |
| Replay order, joining mid-commit, missed publishes, rival writers, `since=0` across loops | `realtime.test.js` |
| Prediction locking, duplicates, scoring, voids, the lease | `game.test.js` |
| The simulator looping, commentary and summaries staying off the ball's path | `live.test.js`, with a stand-in AI |
| Chat rate limit, the word filter, 422 for abuse | `contract.test.js`, `ai.test.js` |

## Measured on one machine

| Check | Result |
|---|---|
| 50 clients for 40 s, 10 dropped and reconnected | No balls missed, all 10 caught up, slowest delivery 56 ms |
| Two instances on one database without Redis (before the final replay change) | Same, slowest delivery 461 ms |
| 50 fans replaying 34,560 balls (2 GB) at once | All in order, slowest 88 s. Live balls meanwhile: 22 ms median, 152 ms worst |

Clients and server shared the laptop, so there was no real network in between.

## Checked by hand in a browser

Sign-up, predictions and points, chat history, Ask, scorecard, insights, leaderboard and admin. The saved scorecard opened with the server stopped, and the page caught up without a gap when it returned.

## Simulated only

| What | What stood in |
|---|---|
| AI commentary, answers, moderation and summaries | Scripted replies, including wrong numbers, wrong names, junk and errors |
| Redis fan-out between two hubs | `ioredis-mock` |

## Written but never exercised

- **A live AI model.** Google accepts the request format, but no real answer has been received. With a key in `.env`, run `npm run ai:eval -w server`.
- **A real Redis**, including the shared rate limiter and `ROLE=web` / `ROLE=worker`.
- **Wicket notifications** reaching a device. Only the signed request was built.
- **Voice questions** with a real microphone.
- **Render and Atlas**, `render.yaml` and the GitHub workflow.
- **Screen readers.** Labels, roles and live regions are in place, but no one has tried them with a reader.

## Known limits

- Without a working AI, chat relies on a word filter, which misses subtle abuse.
- `since=0` grows with the match. See [deployment.md](deployment.md#storage).
- After a crash, not a clean restart, the next ball can take up to 9 seconds: the time the simulator's lease needs to expire.
