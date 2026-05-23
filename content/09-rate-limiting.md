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
