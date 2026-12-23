# API

Errors look like `{"error":{"code":"over_locked","message":"..."}}`. Send the token as `Authorization: Bearer <token>`.

| Route | Access | Returns |
|---|---|---|
| `GET /api/health` | public | `{"status":"ok"}` |
| `POST /api/auth/signup` | public | 201 `{token,user}`; 409 if the email is taken |
| `POST /api/auth/login` | public | `{token,user}`; 401 if wrong |
| `GET /api/auth/me` | user | `{user}` |
| `GET /api/matches` | public | `{matches}` |
| `GET /api/matches/:id` | public | `{match}` with the full scorecard |
| `GET /api/matches/:id/balls?since=<seq>` | public | `{balls}`: every ball after `seq`, ascending, uncapped. `since=0`, or leaving it out, is the full history |
| `GET /api/matches/:id/feed?scope=recent\|loop` | public | `{balls}`, bounded, for the web app: the latest 120, or the current loop |
| `GET /api/matches/:id/summaries` | public | The last four innings summaries |
| `POST /api/matches/:id/predictions` | user | 201; 409 `over_locked` or `already_predicted`; 400 invalid |
| `GET /api/matches/:id/predictions/me` | user | Your last 30 |
| `GET /api/matches/:id/leaderboard` | public | `{leaderboard,total,me}`; `me` when a token is sent |
| `GET /api/matches/:id/chat` | public | The last 50 approved messages |
| `POST /api/matches/:id/chat` | user | 201; 422 blocked; 429 with `Retry-After` |
| `POST /api/matches/:id/ask` | user | `{answer,answered,query,asOfSeq}` |
| `POST /api/matches/:id/simulate` | admin | `{balls:1-30, outcome?}`, bowled through the normal pipeline. `outcome` can also be a dismissal, such as `lbw` or `run out` |
| `POST`, `DELETE /api/matches/:id/push` | user | Wicket alert subscription |
| `GET /api/admin/status` | admin | Simulator, AI, viewers, memory |

The matches are `demo` (a ball every 2.25 s) and `feature` (every 10 s, 18 s between overs).

`over` is 1-based: over 6 holds balls 5.1 to 5.6. The next over to predict is always in `match.nextPrediction` and on every ball.

## WebSocket: `/ws?matchId=demo&since=<seq>`

No token and no acknowledgements. `since=0` replays every ball ever bowled. Leave `since` out to start with the next ball.

| `type` | When |
|---|---|
| `welcome` | Once, first: `lastSeq`, `replayFrom` |
| `ball` | Every ball. `seq` goes up by exactly 1 |
| `commentary` | A few balls later: `ballSeq`, `text`, `source` (`ai` or `auto`) |
| `chat`, `leaderboard`, `innings_summary`, `presence` | As they happen |

```json
{"type":"ball","matchId":"demo","seq":412,"ts":1797961920739,"loop":2,"innings":1,"over":6,"ball":3,"label":"5.3",
 "kind":"legal","runs":4,"batRuns":4,"boundary":4,"wicket":null,
 "batter":{"id":"mum-1","name":"Arjun Salvi"},"bowler":{"id":"del-7","name":"Imran Siddiqui"},
 "score":{"runs":47,"wickets":1,"overs":"5.3","legalBalls":33,"runRate":8.55},"overRuns":9,"overComplete":false}
```

Two optional fields say how the ball was played. Older balls don't have them.

- `play: {contact, angle?, air?}`: `contact` is `hit`, `blocked`, `missed`, `left` or `pad`; `angle` is degrees from straight, positive to the off side.
- `freeHit: true` on a free hit.

Close codes: `4404` no such match, `1001` server restarting (reconnect with your last `seq`).
