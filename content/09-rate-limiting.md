# Rate Limiting

The discipline of controlling how much traffic a client can send. It protects systems from abuse, overload, and runaway costs. Senior interviews probe the **algorithms, where to enforce them, and how to make limits work across a distributed fleet**.

## Why rate limit at all

**Why it matters:** Before algorithms, you need the *reasons* — they determine what you limit and how strictly. A senior frames rate limiting as multi-purpose, not just "stop spam."

**Detail:** Rate limiting serves: **stability** (prevent one client or a traffic spike from overwhelming the system), **fairness** (stop a noisy neighbor from starving others), **security** (brute force, credential stuffing, scraping), **cost control** (cap usage of expensive operations / paid downstream APIs), and **monetization** (tiered API plans). Each goal implies different keys (per-IP, per-user, per-endpoint) and limits.

**Example:** A free API tier caps users at 100 req/min (monetization + fairness), the login endpoint caps attempts per account (security), and a global limiter sheds load if the whole system is near capacity (stability).

**Interview angle:** "Why would you rate-limit?" Strong answers cover multiple motivations and note that the *key* and *limit* depend on the goal. Treating it as only DoS protection is a shallow answer.

## Token bucket

**Why it matters:** The most widely used algorithm because it allows bursts while bounding the average rate. Seniors should be able to explain and implement it.

**Detail:** A bucket holds up to **N tokens**; tokens refill at a steady rate **R/sec**. Each request consumes a token; if the bucket is empty, the request is rejected (or queued). This permits short bursts (up to bucket capacity) while enforcing the long-run average rate R. Two parameters tune burstiness (capacity) and sustained rate (refill).

**Example:** Capacity 100, refill 10/sec: a client can burst 100 requests instantly, then is limited to 10/sec as tokens refill. Idle time lets tokens accumulate back to the cap for the next burst.

**Interview angle:** "Implement a rate limiter that allows bursts." → token bucket; explain capacity (burst size) vs refill rate (sustained), and the lazy-refill trick (compute tokens from elapsed time on each request rather than a background timer). The most common rate-limiting coding/design question.

## Leaky bucket

**Why it matters:** The complement to token bucket — it *smooths* output to a constant rate. Knowing the difference shows algorithmic depth.

**Detail:** Requests enter a queue (the bucket) and are processed (leak out) at a **fixed constant rate**; if the bucket overflows (queue full), excess requests are dropped. Unlike token bucket, it does **not** allow bursts in the output — it shapes traffic to a steady stream. Good when a downstream needs a smooth, predictable rate.

**Example:** A payment processor that must receive at most 50 req/sec gets a leaky bucket in front: incoming bursts queue up and are released at exactly 50/sec, protecting the downstream from spikes.

**Interview angle:** "Token bucket vs leaky bucket?" → token bucket allows bursts up to capacity then enforces average rate; leaky bucket enforces a smooth constant output rate (no bursts) and drops on overflow. The "do you need to allow bursts or smooth traffic?" distinction is the senior point.

## Fixed window counter

**Why it matters:** The simplest algorithm — and a trap, because of its boundary problem. Seniors must know why it's insufficient.

**Detail:** Count requests per fixed time window (e.g., per calendar minute); reset the counter at the boundary. Cheap and simple, but suffers the **boundary burst** problem: a client can send the full limit at the end of one window *and* the full limit at the start of the next, doubling the effective rate across the boundary.

**Example:** Limit 100/min. A client sends 100 requests at 12:00:59 and another 100 at 12:01:00 — 200 requests in two seconds, despite a "100/min" limit, because the window reset between them.

**Interview angle:** "What's wrong with a simple per-minute counter?" → the boundary-burst problem allows ~2× the limit around window edges. Naming this flaw and proposing sliding window as the fix is the expected progression.

## Sliding window (log and counter)

**Why it matters:** The accurate-but-pricier family that fixes the fixed-window boundary problem. Seniors weigh accuracy vs cost.

**Detail:** **Sliding window log** stores a timestamp per request and counts those within the trailing window — perfectly accurate but memory-heavy (stores every request). **Sliding window counter** approximates by weighting the previous window's count by the fraction of overlap — near-accurate, cheap, and the common production choice. It smooths the boundary effect without storing every timestamp.

**Example:** Sliding window counter at 12:00:30 with limit 100: it weights the prior minute's count by 50% plus the current minute's count, giving a rolling estimate that prevents the fixed-window doubling.

**Interview angle:** "How do you fix the fixed-window boundary issue without huge memory cost?" → sliding window counter (weighted approximation). Knowing the log version is accurate-but-memory-heavy and the counter is the practical approximation shows the full trade-off space.

## Where to enforce: gateway vs app vs DB

**Why it matters:** Enforcement location affects accuracy, cost, and how early you shed load. Seniors place limiters deliberately, often in layers.

**Detail:** **Edge/CDN** — absorb volumetric attacks before they reach you. **API gateway / load balancer** — the common spot: centralized, rejects early (before wasting app compute), shared across services. **Application** — finer-grained, business-aware limits (per-feature, per-user-tier) that the gateway can't express. **Database/downstream** — last-resort protection of the scarcest resource. Reject as **early** as possible to save downstream work, but enforce business logic where the context lives.

**Example:** The CDN blocks an obvious flood; the gateway enforces per-API-key limits; the app enforces "max 5 exports per user per day" (business logic); the DB connection pool caps concurrency as a final backstop.

**Interview angle:** "Where do you put rate limiting?" → layer it; reject early at the edge/gateway for cheap protection, enforce business-aware limits in the app. Trap: only limiting at the app after requests already consumed resources.

## Distributed rate limiting with Redis

**Why it matters:** With many app instances, a per-instance counter doesn't enforce a global limit. Coordinating across the fleet is the central distributed challenge.

**Detail:** A limit of "100/min per user" across 10 instances requires **shared state** — typically Redis holding the counter/bucket, updated atomically (e.g., a Lua script doing check-and-decrement, or `INCR` + `EXPIRE`) so concurrent requests across instances don't race. Trade-offs: Redis becomes a dependency and potential bottleneck/SPOF (mitigate with clustering), and each check adds a network round trip (sometimes mitigated with local approximations synced periodically).

**Example:** Each request runs an atomic Redis Lua script: refill the user's token bucket based on elapsed time, decrement if a token's available, return allow/deny — giving a consistent global limit no matter which instance handled the request.

**Interview angle:** "You scaled to 10 instances and your per-instance limit now allows 10× the traffic — fix it." → centralize state in Redis with atomic operations. Then they probe: the Redis round-trip latency, atomicity (why Lua/`INCR`), and Redis as a SPOF. A core distributed-systems rate-limiting question.

## Throttling vs rate limiting vs load shedding

**Why it matters:** Related but distinct responses to overload. Precise vocabulary signals depth.

**Detail:** **Rate limiting** rejects requests over a defined per-client quota (`429`). **Throttling** *slows* rather than rejects — delaying/queuing requests to a sustainable rate. **Load shedding** drops requests when the *system* (not a specific client) is overloaded, often prioritizing (drop low-priority/health-check-failing work) to keep the system alive. Rate limiting is per-client policy; load shedding is system self-preservation.

**Example:** Under a global overload, the system sheds load by rejecting non-critical requests (analytics, recommendations) with `503` while preserving checkout — even for clients within their personal rate limits.

**Interview angle:** "Difference between rate limiting and load shedding?" → rate limiting enforces per-client quotas; load shedding protects the system as a whole during overload by dropping/prioritizing. Bonus: graceful degradation and prioritization tie-in.

## The 429 response and Retry-After

**Why it matters:** How you *communicate* a limit determines whether clients behave well. A good limiter is also a good API citizen.

**Detail:** Return **HTTP 429 Too Many Requests** when a limit is exceeded, with a **`Retry-After`** header (seconds or date) telling the client when to retry, and ideally `RateLimit-Limit`/`RateLimit-Remaining`/`RateLimit-Reset` headers so well-behaved clients can self-pace. Clients should honor `Retry-After` with backoff + jitter rather than hammering. Distinguish 429 (rate limit) from 503 (overload/unavailable).

**Example:** `429 { } ` with `Retry-After: 30` and `RateLimit-Remaining: 0` tells the client to wait 30s; a good SDK backs off automatically instead of retrying immediately.

**Interview angle:** "What do you return when a client exceeds the limit, and how should the client react?" → 429 + Retry-After + rate-limit headers; client honors it with backoff + jitter. Connects to the retry-storm discussion from APIs (naive retries on 429 make it worse).

## Choosing the rate-limit key (identity)

**Why it matters:** What you key on determines fairness and abuse-resistance. A poorly chosen key is trivially bypassed or harms legitimate users.

**Detail:** Common keys: **API key/user ID** (best for authenticated APIs — stable, fair, tied to plans), **IP address** (only option for anonymous traffic, but flawed: shared NAT/corporate IPs punish many users, and attackers rotate IPs / use IPv6 ranges), or composite keys (user + endpoint). For anonymous abuse, combine signals (IP + fingerprint + behavior). Choose based on whether the goal is fairness (per-user) or abuse prevention (per-source).

**Example:** Limiting login attempts by IP alone lets an attacker rotate IPs to brute force, while punishing an office behind one NAT IP. Limiting per *account* (plus a looser per-IP limit) targets the actual attack.

**Interview angle:** "What do you key your rate limiter on?" → per-user/API-key for authenticated fairness; per-IP only for anonymous (with its NAT/rotation caveats); often composite. Naming the IP-based pitfalls (shared IPs, rotation, IPv6) is the senior signal.

## Abuse, scraping, and DDoS protection

**Why it matters:** Rate limiting is a key defense against malicious traffic, but volumetric attacks need layers beyond app-level limits. Seniors know where rate limiting ends and other defenses begin.

**Detail:** App/gateway rate limiting handles application-layer abuse (scraping, credential stuffing, expensive-query floods). **Volumetric DDoS** (L3/L4 floods) must be absorbed upstream by the CDN/DDoS-protection layer (Cloudflare, AWS Shield, scrubbing centers) — your origin can't rate-limit a 1Tbps flood it never survives to see. Combine: edge DDoS protection + WAF + gateway rate limits + app-level behavioral limits + CAPTCHA/bot detection.

**Example:** A volumetric SYN flood is absorbed by the cloud DDoS service at the edge; a slower application-layer scraping bot is caught by per-key rate limits and behavioral detection at the gateway.

**Interview angle:** "How do you protect against DDoS?" → distinguish volumetric (absorb at the edge/CDN/Shield — you can't handle it at the app) from application-layer abuse (gateway/app rate limits, WAF, bot detection). The key insight: app-level rate limiting alone can't stop a volumetric flood.

## Rate limiting for fairness and cost (quotas, tiers, concurrency)

**Why it matters:** Beyond protecting stability, limits enforce business policy and protect budgets — a dimension juniors overlook.

**Detail:** **Quotas** cap usage over long windows (per day/month) for billing/fairness, distinct from short-window rate limits. **Tiered limits** map to plans (free vs paid). **Concurrency limits** cap simultaneous in-flight requests (protecting a limited resource like DB connections or a paid downstream API with its own limit). Limit *outbound* calls to third-party APIs too, to stay within their limits and your budget.

**Example:** A free tier gets 1k requests/day and 5 concurrent requests; a paid tier gets 1M/day and 100 concurrent. The system also caps its own calls to a paid geocoding API at that vendor's 50/sec limit to avoid overage charges.

**Interview angle:** "How do limits enforce business rules, not just stability?" → quotas (billing/fairness over long windows), tiered plans, concurrency caps, and limiting your *own* outbound calls to paid/limited downstreams. Mentioning outbound rate limiting (respecting downstream limits) shows real production experience.

## Fail-open vs fail-closed when the limiter is down

**Why it matters:** The rate limiter has its own dependency (Redis). What happens when *it* fails decides whether a Redis blip becomes an outage or an open door. A subtle, high-signal design choice.

**Detail:** **Fail-open** — if the limiter backend is unavailable, allow the request (prioritize availability; risk: no protection during the outage, so a flood gets through). **Fail-closed** — reject when the limiter can't decide (prioritize protection; risk: a Redis hiccup takes down all traffic). Most user-facing systems **fail open** (a brief loss of rate limiting beats a full outage), with a local fallback limit as a safety net; security-critical limits (login) may fail closed. The decision should be explicit, not accidental (a thrown exception that happens to block everything).

**Example:** Redis becomes unreachable; a fail-open limiter logs the degradation and lets requests through (optionally applying a coarse local per-instance cap) rather than 500-ing every request. The team is alerted to the limiter outage separately.

**Interview angle:** "Your rate limiter's Redis goes down — what should happen?" → a deliberate fail-open (with local fallback) vs fail-closed decision based on whether protection or availability matters more for that endpoint. Recognizing the limiter is itself a SPOF you must design around is the senior insight.

## Weighted / cost-based rate limiting

**Why it matters:** Not all requests cost the same. A flat "100 requests/min" treats a cheap health check and an expensive report-generation call identically, which under-protects the system.

**Detail:** Assign each operation a **cost** (in tokens) proportional to the resources it consumes; a request deducts its cost from the bucket rather than a flat 1. Expensive endpoints (complex queries, exports, fan-out) cost more, so a client can make many cheap calls or few expensive ones within the same budget. This protects the actual bottleneck (CPU/DB) rather than raw request count. GraphQL APIs commonly use **query-cost analysis** (compute a query's cost from its shape/depth) to limit on cost, not request count.

**Example:** A simple `GET` costs 1 token; a heavy aggregation export costs 50. A 1000-token/min budget allows 1000 cheap reads or 20 exports — bounding real load instead of letting 1000 exports through.

**Interview angle:** "A client stays under your request limit but still overloads the DB — why, and how do you fix it?" → flat request limits ignore per-request cost; switch to weighted/cost-based limiting (or GraphQL query-cost analysis). Shows you limit the resource, not the request count.

## GCRA (Generic Cell Rate Algorithm)

**Why it matters:** A precise, memory-efficient alternative to token/leaky bucket used in production limiters (e.g., the throttled/redis-cell module). Knowing it signals depth beyond the textbook four.

**Detail:** **GCRA** tracks a single value — the **theoretical arrival time (TAT)** of the next allowed request — instead of counters or timestamp logs. Each request checks the current time against the TAT (plus a tolerance for burst); if within budget, it's allowed and the TAT advances by the inter-request interval. It enforces a smooth rate with a configurable burst allowance, using O(1) memory per key and one comparison — efficient and exact, with no window-boundary problem.

**Example:** Redis's `redis-cell` (`CL.THROTTLE`) implements GCRA: one atomic command returns allow/deny plus remaining quota and retry-after, with a single stored value per key — no timestamp log to grow.

**Interview angle:** "Are there rate-limiting algorithms beyond bucket and window?" → GCRA (TAT-based, O(1) memory, exact, burst-tolerant). You won't usually implement it, but naming it and its single-value efficiency is a strong differentiator.

## Local vs centralized limiting (the latency trade-off)

**Why it matters:** Every centralized (Redis) check adds a network round trip to *every* request. At high throughput that latency and load matters, so seniors weigh accuracy against speed.

**Detail:** **Centralized** (Redis) gives an accurate global limit but adds a round trip and makes Redis a hot dependency. **Local (in-process)** limiting is zero-latency but per-instance (N instances → N× the intended global limit). The pragmatic middle ground: **local token buckets that periodically sync/reconcile with a central store**, or allocate each instance a share of the global budget (global_limit / N, adjusted as instances scale). Accept slight inaccuracy for big latency/throughput wins.

**Example:** Instead of a Redis call per request, each of 10 instances enforces a local bucket of 1/10th the global limit and periodically rebalances via Redis — near-correct global enforcement with almost no per-request latency.

**Interview angle:** "Your Redis-backed limiter adds 2ms to every request at 100k RPS — reduce the cost." → local approximation (per-instance budget share) with periodic central reconciliation, trading exactness for latency. Knowing the accuracy-vs-latency trade-off (and that exact global limits are expensive) is the senior point.

## Hot keys and sharding the limiter

**Why it matters:** A single popular key (a celebrity user, a global limit) concentrates all its traffic on one Redis shard/counter — a hotspot that can bottleneck the limiter itself.

**Detail:** When one rate-limit key receives enormous traffic, every request contends on the same counter (and the same shard), creating a hot key. Mitigations: **shard the counter** into N sub-counters (`key:0..N-1`, sum or check a random shard, dividing the limit by N), use **local pre-aggregation** before hitting the central store, or apply consistent-hash distribution. The classic celebrity problem: one account's limit key can't ride on a single counter at scale.

**Example:** A global "1M req/min" limit on one Redis key serializes all increments on one shard. Splitting it into 100 sub-counters of 10k each spreads the load; a request increments a random sub-counter and is allowed if that sub-counter is under its share.

**Interview angle:** "Your global rate-limit counter is a Redis hotspot — fix it." → shard the counter into sub-counters (limit/N each) and/or pre-aggregate locally. Recognizing that even the limiter has hot-key scaling problems is an advanced signal that connects to the hot-partition discussion in Database.

## Client-side rate limiting and honoring limits

**Why it matters:** Well-behaved clients reduce server load and avoid getting throttled. Seniors design SDKs/clients that respect limits, not just servers that enforce them.

**Detail:** Clients should **self-throttle** (a local token bucket pacing outbound calls below the known limit), **honor `Retry-After`** on 429s with exponential backoff + jitter (never retry immediately into the limit), and read `RateLimit-Remaining`/`Reset` headers to slow down preemptively. This prevents retry storms and keeps the client within budget. Critical when *you* are the client of a third-party API with strict limits — exceeding them gets you blocked or billed.

**Example:** An SDK calling a payment provider limited to 50/sec runs a local leaky bucket at 45/sec and, on a 429, waits the `Retry-After` duration with jitter — staying well within the provider's limit and never triggering a block.

**Interview angle:** "How should a client behave against a rate-limited API?" → self-throttle below the limit, honor Retry-After with backoff+jitter, read rate-limit headers. Connects to retry storms (APIs) — naive clients retrying 429s immediately make everything worse.

## Layering limits across granularities

**Why it matters:** A single limit can't serve all goals at once. Real systems stack multiple limits at different scopes, and seniors design the layers coherently.

**Detail:** Combine limits at several granularities, all enforced together: **global** (protect total system capacity / load shed), **per-user / per-API-key** (fairness + plan quotas), **per-IP** (anonymous abuse), **per-endpoint** (protect expensive routes), and **per-resource** (e.g., per-tenant). A request must pass all applicable limits. Order them cheap-to-expensive and reject at the first failure. This layering covers stability, fairness, security, and cost simultaneously — which no single limit does.

**Example:** A request must satisfy: global capacity limit (stability), the user's plan quota (fairness/billing), a per-IP anonymous cap (abuse), and a per-endpoint cap on the expensive `/export` route — passing all four to proceed.

**Interview angle:** "How do you cover abuse, fairness, and capacity with rate limiting at once?" → layered limits at multiple granularities (global / per-key / per-IP / per-endpoint), all checked per request. Showing that one limit can't do everything — and how the layers map to the different goals — ties the whole category together.

## Adaptive (load-based) rate limiting

**Why it matters:** Static limits are set for worst-case and waste capacity (or are too loose) the rest of the time. Adaptive limiting reacts to real system health — a more sophisticated, modern approach.

**Detail:** Instead of a fixed threshold, **adapt the limit to current system load**: tighten when latency/error rate/CPU climb, loosen when there's headroom. Techniques include **AIMD** (additive-increase/multiplicative-decrease, like TCP congestion control), concurrency limits that auto-tune to the point of maximum throughput (e.g., Netflix's concurrency-limits / Little's Law-based), and shedding based on queue latency. This maximizes utilization while still protecting the system at the edge of capacity — closer to load shedding than fixed quotas.

**Example:** A concurrency limiter starts at 50 in-flight requests; as observed latency rises (a sign of saturation) it multiplicatively backs off, and as latency stays low it additively probes higher — continuously finding the safe maximum throughput instead of a hardcoded guess.

**Interview angle:** "Static limits are either too strict or too loose — what's better?" → adaptive limiting (AIMD / auto-tuned concurrency based on latency) that tracks real load, blurring into load shedding. Mentioning AIMD/congestion-control analogy or Little's Law is a strong senior signal and connects to backpressure (Scaling).

---

**Related:** [APIs & Backend Logic](#/apis-backend) · [Caching & CDN](#/caching-cdn) · [Load Balancing & Scaling](#/load-balancing-scaling) · [Security & RLS](#/security-rls)
