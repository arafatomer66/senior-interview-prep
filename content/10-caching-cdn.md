# Caching & CDN

"There are only two hard things in computer science: cache invalidation and naming things." Caching is the highest-leverage performance tool and the richest source of subtle bugs. Senior interviews probe **strategy, invalidation, consistency, and the failure modes** that bite at scale.

## Why cache (and what to cache)

**Why it matters:** The framing question. Caching trades freshness and complexity for speed and reduced load — seniors decide *what's worth caching* rather than caching reflexively.

**Detail:** Cache when reads vastly outnumber writes, computation/fetching is expensive, and slight staleness is acceptable. Good candidates: expensive query results, computed aggregates, rendered fragments, static assets, session data, and hot reference data. Bad candidates: rapidly-changing data where staleness causes correctness bugs, per-user data cached publicly, and rarely-read data (low hit rate isn't worth the complexity).

**Example:** A product catalog read 10k×/sec but updated hourly is a perfect cache target. A user's bank balance, or a public cache of personalized recommendations, is not.

**Interview angle:** "Should you cache this?" → weigh read/write ratio, cost of recompute, tolerance for staleness, and hit rate. The mature answer is "caching adds a consistency problem — only take it on where the win justifies it."

## Cache-aside (lazy loading)

**Why it matters:** The most common caching pattern. Seniors must know its flow and its race conditions.

**Detail:** The application manages the cache: on read, check cache → **hit** returns it; **miss** → read the DB, populate the cache, return. On write, update the DB and **invalidate** (or update) the cache entry. Pros: only requested data is cached, cache failure is survivable (falls back to DB). Cons: first read is always a miss (cold cache latency), and there's a consistency window between DB write and cache invalidation.

**Example:** `GET /product/42`: cache miss → query DB → `SET product:42` with TTL → return. On price update: `UPDATE` DB then `DEL product:42` so the next read re-populates fresh.

**Interview angle:** "Walk me through cache-aside and its race condition." → the classic stale-set race: reader misses, fetches old value; concurrent writer updates DB and invalidates; reader then writes the *old* value into the cache (now stale until TTL). Mitigations: TTL bound, versioning, or write-through. Knowing this race is a strong signal.

## Write-through, write-behind, write-around

**Why it matters:** The write-side strategies, each with different consistency and durability trade-offs. Distinguishing them shows depth.

**Detail:** **Write-through** — write to cache and DB synchronously; cache always fresh, writes are slower, and you cache data that may never be read. **Write-behind (write-back)** — write to cache, asynchronously flush to DB later; fast writes and absorbs bursts, but **risks data loss** if the cache dies before flushing, and complicates consistency. **Write-around** — write straight to the DB, bypassing the cache (cache populated only on read); good when written data isn't immediately re-read, avoids cache churn.

**Example:** A high-write metrics system uses write-behind to batch writes to the DB (throughput), accepting small loss risk. A system needing the cache always consistent with the DB uses write-through.

**Interview angle:** "Write-through vs write-behind trade-offs?" → write-through = consistent but slow writes; write-behind = fast but durability risk (loss on cache failure) + complexity. Naming the data-loss risk of write-behind is the key insight.

## Cache invalidation strategies

**Why it matters:** The famously hard problem. Stale data from bad invalidation causes real bugs; over-invalidation kills your hit rate.

**Detail:** Approaches: **TTL expiry** (simple, bounds staleness, but serves stale data within the window), **explicit invalidation on write** (fresh but you must find every cache entry affected — hard with derived/aggregated data), **versioned keys** (write under a new key/version, never mutate — readers naturally get the new version), and **event-driven invalidation** (publish change events that invalidate caches). Most systems combine TTL (safety net) with explicit/event invalidation (freshness).

**Example:** A user's profile is cached with a 5-min TTL *and* explicitly invalidated on profile update — explicit invalidation gives immediate freshness, the TTL is a backstop for missed invalidations.

**Interview angle:** "How do you invalidate a cache?" → TTL + explicit/event-based, and the hard part: invalidating *derived* data (which aggregates depend on this change?). Versioned keys to sidestep mutation races is a sophisticated answer. "Cache invalidation is hard" should be backed by *why*.

## TTL and eviction policies (LRU, LFU)

**Why it matters:** Caches have bounded memory, so what gets evicted matters for hit rate. Seniors tune eviction to access patterns.

**Detail:** **TTL** bounds how long an entry lives (freshness control). **Eviction** decides what to drop when memory is full: **LRU** (Least Recently Used — drop the longest-untouched; good general default, assumes recency predicts reuse), **LFU** (Least Frequently Used — drop the least-accessed; better when popularity is stable but slow to adapt), **FIFO**, or random. Redis offers `allkeys-lru`, `volatile-lru`, `allkeys-lfu`, etc.

**Example:** A cache of trending content uses LRU (recently hot items stay). A cache where a stable set of items is always popular benefits from LFU so a one-off scan doesn't evict the steadily-popular entries.

**Interview angle:** "LRU vs LFU — when each?" → LRU when recency predicts future access (most cases); LFU when frequency is more stable and you want to resist eviction-by-scan. Bonus: LRU's vulnerability to a large sequential scan flushing the working set (a real problem; LFU or scan-resistant policies help).

## CDN and edge caching

**Why it matters:** CDNs cache content geographically close to users, slashing latency and origin load. A baseline senior expectation for any global app.

**Detail:** A **CDN** caches content at **edge PoPs** worldwide; users hit the nearest edge instead of the origin. Excellent for static assets (JS/CSS/images/video) and cacheable dynamic responses (public API GETs, full pages). Benefits: low latency, massive origin offload, DDoS/spike absorption, TLS termination at the edge. Control via cache headers; purge on deploy/change. Modern CDNs also cache personalized/dynamic content with techniques like edge-side includes and key-based variation.

**Example:** A user in Tokyo fetches the app bundle from a Tokyo edge in 20ms instead of 250ms from a US origin; the origin sees ~1% of asset traffic because the edge serves the rest from cache.

**Interview angle:** "How do you serve a global audience fast?" → CDN for static + cacheable dynamic, cache headers, purge strategy, multi-region origin for the uncacheable rest. Bonus: cache-key variation (by device/locale) and edge compute.

## HTTP caching: Cache-Control, ETag, 304

**Why it matters:** The browser/CDN caching protocol. Misusing these headers causes either stale code in users' browsers or no caching at all.

**Detail:** **`Cache-Control`** directives: `max-age` (how long fresh), `public`/`private` (CDN-cacheable vs browser-only), `no-cache` (revalidate before use), `no-store` (never cache), `immutable` (never revalidate). **Validators:** `ETag` (content hash) and `Last-Modified` enable conditional requests — the client sends `If-None-Match`/`If-Modified-Since`, and the server returns **304 Not Modified** (no body) if unchanged, saving bandwidth. Pattern: long `max-age, immutable` on hashed assets, `no-cache` on HTML.

**Example:** `app.a1b2.js` → `Cache-Control: public, max-age=31536000, immutable` (cache forever; new build = new filename). `index.html` → `Cache-Control: no-cache` (always revalidate via ETag → 304 if unchanged).

**Interview angle:** "How do you cache assets aggressively but never serve stale code?" → content-hashed filenames + immutable long max-age on assets, no-cache + ETag on HTML. Know `no-cache` (revalidate) ≠ `no-store` (don't cache at all) — a frequently confused distinction.

## Redis and Memcached

**Why it matters:** The two dominant in-memory caches. Seniors should know when each fits and Redis's broader role.

**Detail:** **Memcached** — simple, multi-threaded, pure key-value cache; great for straightforward caching at scale, minimal features. **Redis** — single-threaded (per shard) but feature-rich: data structures (lists, sets, sorted sets, hashes, streams), persistence options, pub/sub, Lua scripting, atomic operations, clustering — so it doubles as a rate limiter, leaderboard, queue, session store, and lock manager, not just a cache. Redis is the default choice for most because of its versatility.

**Example:** A leaderboard uses a Redis sorted set (`ZADD`/`ZRANGE`); a simple object cache could use either, but Redis's data structures make it the more common pick.

**Interview angle:** "Redis or Memcached?" → Memcached for simple, multi-threaded, large pure caching; Redis for richer data structures, persistence, and multi-purpose use. Knowing Redis is single-threaded (so one slow command blocks others — avoid `KEYS *`) is a depth signal.

## Cache stampede / thundering herd

**Why it matters:** A classic failure mode where a popular key's expiry causes a flood of simultaneous DB queries — capable of taking down the database. A favorite senior probe.

**Detail:** When a hot cached entry expires, many concurrent requests miss simultaneously and all hit the DB to recompute the same value — a stampede that can overload the origin. Mitigations: **locking / request coalescing** (only one request recomputes; others wait for or get the in-flight result), **stale-while-revalidate** (serve stale data while one request refreshes in the background), **probabilistic early expiration** (refresh slightly before expiry, staggered), and **jittered TTLs** (so keys don't all expire at once).

**Example:** A homepage feed cached for exactly 60s expires for all servers at once during peak → thousands of identical DB queries fire → DB overload. A per-key lock so only one request rebuilds it (others serve stale) prevents the herd.

**Interview angle:** "A popular cache key expires and your DB falls over — why and how do you prevent it?" → cache stampede; fix with locking/coalescing, stale-while-revalidate, early-expiration, and TTL jitter. This is one of the highest-signal caching questions.

## Cache penetration and the cache of "nothing"

**Why it matters:** Attackers (or buggy clients) can bypass the cache entirely by querying nonexistent keys, hammering the DB. Seniors anticipate this.

**Detail:** **Cache penetration** = repeated requests for keys that don't exist anywhere, so every request misses the cache and hits the DB (which also returns nothing, so nothing gets cached). Defenses: **cache the negative result** (store "not found" with a short TTL), validate/reject obviously-invalid keys, and use a **Bloom filter** to quickly reject keys that definitely don't exist before touching the DB.

**Example:** An attacker requests random nonexistent product IDs; each misses the cache and queries the DB. Caching `product:999999 → NULL` for 30s, plus a Bloom filter of valid IDs, stops the DB from being hammered.

**Interview angle:** "How do you stop queries for nonexistent data from hammering your DB?" → cache negative results (with short TTL) + Bloom filter + input validation. Knowing the "cache the miss" technique and Bloom filters distinguishes deep cache knowledge.

## Multi-layer caching

**Why it matters:** Real systems cache at several layers; understanding the hierarchy and consistency challenges across them is senior-level.

**Detail:** Caching exists at many layers: **client/browser** → **CDN/edge** → **API gateway** → **application in-process (local) cache** → **distributed cache (Redis)** → **DB buffer cache**. Each layer adds speed but multiplies invalidation complexity (you may have to invalidate at several layers). **Local (in-process) caches** are fastest but per-instance, so they can be inconsistent across the fleet and need short TTLs or pub/sub invalidation. Layer deliberately; more layers = more places for staleness.

**Example:** A value is cached in each app instance's local memory (10s TTL) backed by Redis (5min) backed by the DB. A change publishes an invalidation event to clear local caches; otherwise different instances serve different values.

**Interview angle:** "What are the downsides of an in-process local cache vs Redis?" → local is faster but per-instance (inconsistency across instances, harder to invalidate, lost on restart); Redis is shared/consistent but adds a network hop. The multi-layer invalidation problem is the senior insight.

## Cache consistency and the staleness contract

**Why it matters:** Every cache introduces a window where the cache and source disagree. Seniors make staleness an explicit, bounded contract — not an accident.

**Detail:** Caching is fundamentally a consistency trade-off. Define the acceptable staleness per data type (a price might tolerate 60s; a permission change might need immediate invalidation). Choose strong vs eventual freshness accordingly: write-through/synchronous invalidation for near-strong, TTL/event-based for eventual. Document the contract and design features around it (e.g., don't make a security decision off a cached permission that could be 5 minutes stale).

**Example:** Cached authorization roles with a 5-min TTL means a revoked admin keeps access for up to 5 minutes — unacceptable for security, so permission checks bypass the cache or invalidate immediately on change.

**Interview angle:** "What's the risk of caching authorization data?" → stale permissions = security hole; either don't cache it, use very short TTL, or invalidate synchronously on change. The broader point — caching is a *consistency decision*, and some data can't tolerate the staleness — is exactly what they want to hear.

## Measuring cache effectiveness (hit rate)

**Why it matters:** A cache you don't measure might be hurting you (low hit rate = pure overhead). Seniors instrument and tune caches with data.

**Detail:** Track **hit rate** (hits / total), latency saved, eviction rate, and memory usage. A low hit rate means the cache isn't helping (working set too large for memory, TTL too short, or poor key design) — and you're paying lookup + memory cost for little benefit. High eviction rate signals undersized cache. Use these metrics to size the cache, tune TTLs, and decide whether caching is even worthwhile for a given dataset.

**Example:** A cache showing a 20% hit rate and high evictions reveals the working set far exceeds cache memory — either increase memory, cache a smaller hot subset, or drop the cache for that data (it's adding latency, not removing it).

**Interview angle:** "How do you know your cache is actually helping?" → measure hit rate, eviction rate, and latency impact; a low hit rate means it's overhead, not optimization. Treating caching as something to *measure and tune* (not fire-and-forget) is the senior mindset.

## Read-through / write-through library caches vs cache-aside

**Why it matters:** Cache-aside puts the cache logic in your application; read-through/write-through push it into the caching layer. Knowing the distinction clarifies who owns consistency.

**Detail:** With **cache-aside**, the *app* checks the cache, fetches from the DB on miss, and populates it — the cache is a dumb store. With **read-through**, the *cache library/provider* sits inline and loads from the backing store on a miss transparently (the app just asks the cache). **Write-through** similarly has the cache propagate writes to the DB. Read/write-through centralizes the logic (less duplicated code, consistent behavior) but couples you to a cache that understands your data source; cache-aside is simpler and more flexible but repeats the pattern everywhere.

**Example:** A read-through cache (e.g., a caching layer with a configured loader) means a service calls `cache.get(key)` and the cache itself queries the DB on a miss — versus cache-aside where every call site writes the check-miss-populate dance by hand.

**Interview angle:** "Difference between cache-aside and read-through?" → who owns the load-on-miss logic (app vs cache layer). Cache-aside is the common default (flexible, survivable); read/write-through reduces boilerplate but couples the cache to the backing store. Knowing both exist is the signal.

## Cache key design and normalization

**Why it matters:** Poorly designed keys cause cache misses (same logical data under many keys) or collisions (different data under one key). Key design quietly determines hit rate.

**Detail:** Keys must be **deterministic and normalized** — sort query params, lowercase where appropriate, and include every input that changes the result (user/locale/version) so identical requests map to one key and different ones don't collide. Namespace keys (`product:v2:42`) for clarity and bulk invalidation, and embed a **version** so a schema/format change cleanly invalidates old entries. Over-specific keys (including irrelevant params) fragment the cache and tank hit rate; under-specific keys serve wrong data.

**Example:** `GET /search?b=2&a=1` and `?a=1&b=2` should hit the same cache entry — normalize by sorting params into `search:a=1&b=2`. Bumping a `v2` prefix on a format change instantly orphans all `v1` entries without scanning.

**Interview angle:** "Your cache hit rate is low despite repeated requests — why?" → unnormalized keys fragmenting equivalent requests across many entries; normalize and include only result-affecting inputs. Versioned key prefixes for clean invalidation is a bonus.

## Cache avalanche and TTL jitter

**Why it matters:** Distinct from a single-key stampede — when *many* keys expire simultaneously (or the whole cache restarts), a flood hits the DB at once. A different failure mode seniors must separate.

**Detail:** **Cache avalanche** is mass simultaneous expiry: keys set together (e.g., warmed in a batch with identical TTLs) all expire at the same instant, or the cache cluster restarts cold, dumping all traffic onto the DB. Mitigations: **TTL jitter** (randomize each TTL ±N% so expirations spread out), staggered warming, a multi-tier cache so a local layer absorbs the gap, and circuit-breaking/throttling DB load during a cold start. Contrast with stampede (one hot key) — avalanche is many keys at once.

**Example:** 10,000 items cached during a deploy all get exactly 3600s TTL, so an hour later they expire in the same second → DB spike. Setting TTLs to `3600 ± random(300)` smears expirations across a 10-minute window, flattening the load.

**Interview angle:** "Caching worked fine, then exactly an hour after deploy the DB spiked — why?" → cache avalanche from synchronized TTLs; fix with TTL jitter and staggered expiry. Distinguishing avalanche (many keys) from stampede (one key) is a sharp senior distinction.

## Cache warming / preloading

**Why it matters:** A cold cache after deploy/restart means every early request misses and hammers the DB. Proactively warming avoids the cold-start penalty.

**Detail:** **Cache warming** pre-populates hot entries before they're requested — at startup, after a deploy, or ahead of a known traffic event (a sale, a launch). Approaches: a warmup job that loads the known-hot keys, replaying recent access logs, or keeping the cache external to app instances so deploys don't cold-start it. Trade-off: warming the *wrong* keys wastes effort and memory; warm only the genuinely hot working set. Especially important for caches whose miss path is expensive.

**Example:** Before a flash sale, a job preloads the featured products into Redis so the opening-second surge hits a warm cache instead of stampeding the DB. Using an external Redis (not in-process) means rolling deploys don't reset the cache at all.

**Interview angle:** "After every deploy your latency spikes for a few minutes — why and fix?" → cold in-process cache; warm it on startup or externalize the cache so deploys don't reset it. Connects to stampede/avalanche (a cold cache is avalanche-prone).

## Tag-based / surrogate-key invalidation

**Why it matters:** Invalidating *derived* data is the hard part of caching. Tagging cached entries lets you purge by relationship rather than enumerating keys — a real-world CDN and app-cache technique.

**Detail:** Attach **tags / surrogate keys** to cached entries (`product:42`, `category:books`); on a change, purge everything tagged with the affected entity in one operation, instead of tracking and deleting every individual key. CDNs (Fastly, Cloudflare) support **surrogate-key / cache-tag purging** for exactly this — purge all pages tagged `product:42` when that product changes. Solves the "which cache entries depend on this data?" problem that plagues explicit invalidation.

**Example:** A product appears on its detail page, three category pages, and the homepage — all tagged `product:42`. When it changes, one tag purge clears all of them, versus hunting down five separate cache keys (and missing one, serving stale data).

**Interview angle:** "How do you invalidate every cached page that shows a product when it changes?" → tag/surrogate-key invalidation (purge by tag), not per-key tracking. This directly answers the "invalidating derived data is hard" problem raised earlier and shows CDN-level operational knowledge.

## Content-negotiated caching and the Vary header

**Why it matters:** Caching responses that differ by request headers (language, encoding, device) requires varying the cache key — get it wrong and you serve the wrong variant to users.

**Detail:** The **`Vary`** response header tells caches which request headers affect the response, so the cache stores and serves separate variants per value (`Vary: Accept-Encoding` → separate gzip/brotli/identity copies; `Vary: Accept-Language` → per-language). Over-varying (e.g., `Vary: User-Agent`, which has near-infinite values) explodes the cache into countless variants and destroys hit rate. Prefer normalizing inputs (bucket User-Agent into device classes) over varying on high-cardinality headers.

**Example:** `Vary: Accept-Encoding` correctly serves a gzipped copy to clients that accept gzip and an uncompressed copy to those that don't. `Vary: User-Agent` would create a distinct cache entry per browser version string — millions of variants, ~0% hit rate.

**Interview angle:** "How does a CDN cache a response that differs by language or compression, and what's the trap?" → `Vary` header creates per-value variants; the trap is varying on high-cardinality headers (User-Agent) which fragments the cache. Connects to the cardinality concern in Observability.

## CDN cache hierarchy and origin shield

**Why it matters:** A CDN isn't one cache — it's tiers, and a thundering herd can still reach your origin if every edge misses at once. Seniors know the origin-protection layer.

**Detail:** CDNs have many edge PoPs; if a popular object expires, *every* edge could independently miss and stampede the origin. An **origin shield** (a designated mid-tier cache that all edges fetch through) collapses those misses into a single origin request, protecting the origin and improving the offload ratio. Combined with stale-while-revalidate at the edge, the origin sees minimal traffic even during mass expiry. This is CDN-layer stampede protection, analogous to request coalescing at the app cache.

**Example:** A viral video's manifest expires; without a shield, 200 edge PoPs each fetch from origin (200 simultaneous requests). With an origin shield, all 200 edges fetch through one mid-tier node that makes a single origin request and fans the result back out.

**Interview angle:** "Even with a CDN, a popular asset expiring spikes your origin — why and fix?" → independent edge misses stampede the origin; add an origin shield (mid-tier collapse) plus stale-while-revalidate. Knowing the CDN tier structure and origin shield is strong edge-caching depth.

---

**Related:** [Database & Storage](#/database-storage) · [Load Balancing & Scaling](#/load-balancing-scaling) · [System Design](#/system-design) · [Frontend](#/frontend)
