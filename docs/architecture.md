# Architecture

```mermaid
flowchart LR
  subgraph service[One Node service, or split with ROLE]
    Sim[Simulator, one in charge] --> Bowl[bowl: engine + ordered writes]
    Admin[POST simulate] --> Bowl
    Bowl -->|after commit| Bus
    Bus --> Hub[WebSocket hub]
    Jobs[Scoring, commentary, summary, push] --> Bus
  end
  Bowl <--> DB[(MongoDB)]
  Jobs <--> DB
  Hub -->|gap or poll| DB
  Bus <-->|optional| Redis
  Hub --> Fans
  Jobs -->|checked before use| AI[Gemini]
```

## The ball pipeline

Everything that bowls calls `MatchService.bowl`, which writes in this order:

1. **Insert the ball.** The unique index on `(matchId, seq)` lets one writer win. This decides the ball.
2. Record the over result and freeze the innings card, if either ended.
3. **Move the match** from seq N to N+1, only if it is still at N. This makes the ball visible.
4. Publish it.

If a process dies after step 1, the next writer finds the ball, replays its stored delivery through the same pure engine, and finishes steps 2 to 4. Until then nobody sees it, so its over still takes predictions fairly.

We first used one MongoDB transaction. Killing the process inside it left the match locked for 81 seconds, because MongoDB keeps an abandoned transaction open for at least a minute. Ordered writes hold no locks.

The scorecard lives inside the match document, so score and scorecard can never disagree.

**The ball log is the outbox.** A separate outbox table would repeat it. If the process dies between steps 3 and 4, each hub polls the log every 250 ms and sends what was missed.

## Data model

```mermaid
erDiagram
  MATCH ||--o{ BALL : "matchId, seq unique"
  MATCH ||--o{ OVER_RESULT : "loop, innings, over unique"
  MATCH ||--o{ INNINGS_RECORD : "loop, innings unique"
  BALL ||--o| COMMENTARY : "matchId, seq unique"
  USER ||--o{ PREDICTION : "one per loop, innings, over"
  USER ||--o| LEADERBOARD_ENTRY : "one per match"
  USER ||--o{ CHAT_MESSAGE : sends
  OVER_RESULT ||--o{ PREDICTION : settles
```

## Predictions

- **One per over:** a unique index decides, not a check in code.
- **Locking:** the state is read, the prediction is inserted, then the state is read again. If the over started in between, the prediction is withdrawn.
- **Scoring:** the over result is written before its last ball becomes visible, so there is always a record to work from. Marking a prediction scored and adding its points happen in one transaction, so a retry can't pay twice.

## Walkthrough answers

**How does a reconnecting fan get missed balls?**
The client keeps one number, the last `seq`. It reconnects with `since=<seq>`. The hub sends everything after it, from memory for the last 600 balls, and before that from shared pages of 500 that are read from MongoDB once. The client joins the live set only in a synchronous check that it has reached the room's latest ball. Node runs one thing at a time, so nothing can slip in between. If a client ever sees a gap, it reconnects.

**Can a huge replay slow the live match?**
It did in our first version: 50 fans fetching a day of history delayed live balls by over 5 s. Now old pages are encoded once and shared, and only one replaying fan sends a chunk of 50 balls per event-loop turn. Results are in [verification.md](verification.md).

**How are duplicate sequence numbers prevented?**
The unique index on `(matchId, seq)` lets one insert win, whoever tries. The loser finishes the winner's ball if needed, then bowls the next one. We raced two real servers for 720 balls and none was bowled twice.

**Can a fan get the same ball twice?**
Not on one connection. A fan who moves to an instance that hasn't heard of the latest balls yet could once be rewound and sent them again. Now that instance checks the database before choosing where to start.

**How is the AI stopped from inventing stats?**
It never supplies one.
- *Ask the match:* the model may choose which stored query fits. Code runs the query and writes the sentence. The model may reword it, but a changed or missing number, or a new name, throws the rewording away. Anything that fits no query is refused.
- *Commentary:* the model sees only that ball's facts. A line is replaced if it has a number or name that isn't there, claims an event or a kind of dismissal that didn't happen, or describes something we never recorded, such as where the ball went.
- *Tested* with scripted wrong answers and with live Gemini. Results are in [verification.md](verification.md).
- *Limit:* the checks cover numbers, names, events and a list of cricket details. A vague, harmless flourish can still get through.

**Can predictions be manipulated?**
The server decides what is open, from committed state. The client sends only a bucket.

**What if MongoDB is unavailable?**
No ball can commit, so none is shown. Connected fans keep their screen, the simulator retries every beat, and play resumes at the next seq.

**What if the simulator restarts?**
State is in the match document, so it carries on from the next ball. With two instances there is no lease to wait for: each standby watches the time since the last ball, by MongoDB's clock, and bowls if it is 0.25 s overdue. The beat is 2.25 s, which leaves room for that inside the 3 seconds allowed. With one instance the gap is however long the process takes to come back. The server is bundled into one file, so start-up takes 1 to 2 s instead of 5 to 10.

**Why raw WebSockets?**
The contract asks for them, and replay by `seq` is all we need.

**What breaks first at 100,000 fans?**
We have tested 50 on one machine, so this is reasoning, not measurement.
1. *One process's sockets and CPU.* A ball is about 1 KB and arrives every 2.25 s, so 100,000 fans is roughly 45 MB/s and 45,000 sends a second from one event loop. The fix is more hub instances behind Redis, perhaps 10 to 20.
2. *Reconnect storms.* After a restart everyone returns at once. Random client delay and the in-memory replay soften it.
3. *Chat.* Every message goes to everyone, so it grows with fans squared. It needs rooms or sampling well before the score feed is in trouble.
4. *Predictions.* 100,000 writes in a 15-second window need a bigger database tier.

The ball pipeline doesn't change: it is still a few writes every 2.25 s.

## Animation

The stage only presents. The server never waits for it, and it can't change the match.

- `scene.js` turns a stored ball into a timeline: `frame(t)` says where everyone and the ball are at `t` seconds. The result comes from the scored fields, the direction of the shot from `play`.
- `controller.js` decides which ball plays and which ball the page may show. The page holds the score until the result is clear, then shows the call, the score and the feed entry.
- It never builds a backlog: at most one ball waits, and older ones go straight to the page. Skip, a hidden tab, motion off, a drawing error or a stalled browser all show the true score. Predictions always use the live match, so an over still locks on time.

More in [animation.md](animation.md).

## Community matches

Friendly matches are a second system beside the first. They have their own database, event channel, live address (`/ws/community`), rules engine and pages, all in folders called `community`. They share sign-in, the rate limiter and the animation stage. If their database is missing or down, only they are off.

A match is a set-up and a numbered list of events. One pure function turns that into the score, on the server and in the browser. A correction is one more event. More in [community-scoring.md](community-scoring.md).

The phone keeps its own queue, so scoring goes on without signal. The server checks permission, order and the rules, saves, then tells viewers.

AI lines use a provider object of their own: 2 requests a minute and 150 a day for all friendly matches, and none while the main matches' AI is paused. The AI is never given a typed word. It writes `[batter]`, and names go in when the line is shown.

## Security

Passwords use bcrypt. The token holds only the user id; role and status are read from the database on each request, so a demotion applies at once. All input is validated with zod. Push endpoints are limited to real browser push hosts. Chat and questions go to the AI as quoted data, and its output can only pick from fixed options.
