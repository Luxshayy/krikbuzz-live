# What is verified, and what is not

Last checked 24 December 2026, on one Windows laptop with a local MongoDB 7. All 247 tests pass there.
Before the animations were added, the 159 tests of that version also passed on GitHub's Linux runner.

## Tested against the real app and a real MongoDB

| What | How |
|---|---|
| Auth, roles, every contract route | `contract.test.js` |
| Scoring rules, plus 200 full random matches that must add up | `engine.test.js` |
| Replay order, joining mid-commit, missed publishes, rival writers, `since=0` across loops | `realtime.test.js` |
| Prediction locking, duplicates, scoring, voids | `game.test.js` |
| Dying halfway through a ball, takeover by a standby, a stalled leader stepping down | `recovery.test.js` |
| The whole contract from outside, 32 checks over HTTP and WebSocket | `npm run check:contract` against the production build |
| The simulator looping, commentary and summaries staying off the ball's path | `live.test.js`, with a stand-in AI |
| Every animation scene, and what the page may show while one plays | `stage.test.js`, 78 checks. Results in a real browser are in [animation.md](animation.md#status-24-december-2026) |
| Chat rate limit, the word filter, 422 for abuse | `contract.test.js`, `ai.test.js` |

## Measured on one machine

| Check | Result |
|---|---|
| 50 clients for 40 s, 10 dropped and reconnected | No balls missed, all 10 caught up, slowest delivery 24 ms, longest gap between balls 2.26 s |
| Two servers, no Redis: both bowling bursts at once (720 balls) while 100 fans join at random points | None bowled twice, none missed, repeated or out of order |
| Then force-killing whichever is bowling, 8 times | Longest gap between balls 2.5 s. Fans who stayed connected waited at most 2.4 s, fans whose server died 2.6 s. In earlier runs, while the laptop was stalling, a few in the second group waited 3 to 4.1 s |
| One server, force-killed and restarted at once, 6 times | Longest gap 2.9 s, none missed. A real host takes longer to restart it |
| 50 fans replaying 38,400 balls (2.3 GB) at once | All in order, slowest 40 s. Live balls meanwhile: 12 ms median, 34 ms worst |
| Database use, one instance | 10 to 12 operations a second, 5.6 GB out a week, 71 MB stored a day |

Clients and server shared the laptop, so there was no real network in between.

The load, crash and AI results on this page are from 23 December, before the second match was added. The tests and the contract check were run again with it.

## Tested against real Gemini (`gemini-3.5-flash-lite`)

| Check | Result |
|---|---|
| `npm run ai:eval`, final version | 20 of 20 checks: 24 of 24 commentary lines kept, 13 on Ask, 5 on moderation, 1 on the innings summary |
| Requests in that run | 27 of 30 succeeded. The rest were 503s and a timeout, all absorbed by a retry or a fallback. Median 2.3 s, slowest 9.5 s |
| Running app, 170 s of play | 89 of 89 commentary lines and one innings summary came from the AI. Longest gap between balls 2.33 s |
| Contract check with the AI on | 32 of 32 |

The first run passed 12 of 14. It led to a better routing prompt, two new bowler queries, and a check on how a wicket fell. This is a small sample of one model on one day, not a guarantee.

## Checked by hand in a browser

Sign-up, predictions and points, chat history, Ask, scorecard, insights, leaderboard and admin. The saved scorecard opened with the server stopped, and the page caught up without a gap when it returned.

## Simulated only

| What | What stood in |
|---|---|
| AI commentary, answers, moderation and summaries | Scripted replies, including wrong numbers, wrong names, junk and errors |
| Redis fan-out between two hubs | `ioredis-mock` |

## Written but never exercised

- **A real Redis**, including the shared rate limiter and `ROLE=web` / `ROLE=worker`.
- **Wicket notifications** reaching a device. Only the signed request was built.
- **Voice questions** with a real microphone.
- **Render and Atlas**, and `render.yaml`. Atlas free clusters run MongoDB 8.0; we have only used 7.0.
- **Animations on a real phone**, in Safari or in Firefox, and the sounds by ear.
- **Screen readers.** Labels, roles and live regions are in place, but no one has tried them with a reader.

## Known limits

- Commentary can add harmless colour we never recorded, such as a dot ball being "defended". Numbers, names, events and dismissals are checked.
- A free Gemini key has a per-minute limit, which we hit once in testing. The AI then pauses for 30 s or more and the fallbacks take over. How long the daily limit lasts is not known.
- Without a working AI, chat relies on a word filter, which misses subtle abuse.
- `since=0` grows with the match. See [deployment.md](deployment.md#storage).
- With one instance, a crash stops the match until the host restarts it. That time is unmeasured on Render.
- If a process dies while adding up prediction points, MongoDB can hold those fans' rows for about a minute. Points arrive late, never twice. Balls are not affected.
