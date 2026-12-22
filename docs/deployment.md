# Deployment: Render and MongoDB Atlas

These steps have not been run yet. `render.yaml` is untested until the first deploy.

1. **Atlas:** create a cluster near your Render region, a database user, and allow network access from Render. Copy the connection string and add a database name: `...mongodb.net/krikbuzz`. Transactions need a replica set; every Atlas tier is one.
2. **GitHub:** push this repository.
3. **Render:** choose New, then Blueprint, and pick the repository. `render.yaml` sets everything up and asks for `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `GEMINI_API_KEY`.
4. **Check it:** `npm run load -- https://<your-app>.onrender.com`

Use a paid instance. A free one sleeps when idle, which stops the match.

## Storage

A stored ball averages about 1.1 KB and the demo bowls about 34,600 a day, so expect roughly 39 MB a day before compression and indexes. By that estimate a 512 MB free cluster lasts around two weeks. Nothing is deleted automatically.

`since=0` returns all of it, so its cost grows with the match: about 40 MB per client after one day. A client replaying that much gets live balls only once it has caught up. **Start with an empty database shortly before an evaluation.**

## AI

The default model is `gemini-3.5-flash-lite`. On 22 December 2026 Google listed it as stable with no shutdown date. We call `generateContent`, which Google still fully supports but calls legacy in favour of its Interactions API. Set `GEMINI_MODEL` to change model.

With fans watching, commentary makes one call for every 5 balls (about 290 an hour). With nobody watching it is one per 24 balls (about 60 an hour). When the quota runs out the app switches to automatic lines and tries again later. Check your limits in Google AI Studio; a free tier may not cover a full day.

## More than one instance

Set `REDIS_URL` on every instance. Any number can run `ROLE=all`; the lease picks one simulator. To separate them, run `ROLE=web` and one `ROLE=worker`.
