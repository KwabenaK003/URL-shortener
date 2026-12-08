# Shortly

A URL shortener with Redis-backed redirect caching, asynchronous click analytics, and distributed creation rate limiting.

## Setup

1. Copy `.env.example` to `.env.local` and set the Supabase, Upstash Redis, and cron values.
2. Run `supabase/migrations/001_initial.sql` in the Supabase SQL editor or with the Supabase CLI.
3. Run `npm run dev`.
4. Schedule `GET /api/internal/flush-clicks` with `Authorization: Bearer $CRON_SECRET`. The included Vercel Hobby schedule runs daily; use a per-minute schedule only on a plan that supports it.

Redis is intentionally mandatory for public link creation in production: it provides both the cache and the atomic distributed rate limit. Development permits creation without it, but analytics will not be queued.

## Redirect architecture

`GET /:code` checks Redis (`link:<code>`) first. Cache misses query Supabase then populate Redis for up to 24 hours, or until the link's expiry. Cache failure falls back to Supabase. The route sends the redirect before an `after()` callback queues an analytics event in Redis. The protected flush route pops up to 100 queued events and inserts them into Supabase as one batch.

`after()` is best-effort, so this is intentionally analytics rather than billing/audit storage. For durable delivery at larger scale, replace the Redis list with a managed durable queue.

## Code uniqueness and abuse controls

Generated links use seven characters from 62 symbols (~3.5 trillion possibilities). The database's `unique(code)` constraint is the final concurrency-safe guarantee: on a collision, the server retries up to five generated values; custom aliases return `409 Conflict` when already held. The unique constraint—not a pre-check—prevents races.

Creation is limited to 10 links/IP/minute using an atomic Redis Lua sliding window. Destinations must be absolute HTTP(S) URLs, cannot contain credentials, cannot refer back to this service, and reject localhost, private IPv4 ranges, IPv6 loopback, and a common metadata hostname. Add a reputation/phishing API and account-level controls before opening the service broadly.

## Load testing

Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), create a non-expiring link, warm its cache, then run:

```bash
BASE_URL=https://your-domain.example CODE=abc1234 RPS=1000 DURATION=60s k6 run load-tests/redirects.js
```

The script reports actual request rate, errors, and latency; its pass criteria are fewer than 1% failures and p95 under 50ms. Run it against a staging deployment with production-like Redis/Supabase and network placement. Do not claim the 1,000 RPS / 50ms target until the command passes there.
