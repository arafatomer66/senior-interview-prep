# System Design Playbook

Worked, end-to-end design walkthroughs — the practice that complements the [System Design](#/system-design) principles. Each follows the senior structure: **clarify → estimate → API → high-level design → deep-dive → bottlenecks & trade-offs**. The goal isn't to memorize these architectures (interviewers vary the twist) but to internalize the *reasoning pattern* you'd reuse on any prompt.

> Use these as templates. In a real interview you'd drive the conversation, check priorities with the interviewer, and go deep where they steer — but this is the skeleton.

## Design a URL shortener (TinyURL / bit.ly)

**Clarify:** Shorten a long URL to a short code; redirect short → long. Custom aliases? Expiry? Analytics (click counts)? Assume: public, custom aliases optional, links live ~years, basic click analytics. The defining trait: **read-heavy** (redirects ≫ creations, ~100:1+).

**Estimate:** Say 100M new URLs/month → ~40 writes/sec; at 100:1 read ratio → ~4k redirects/sec (×peak factor → ~10k+ QPS). Over 5 years ≈ 6B URLs. A 7-char base-62 code (62⁷ ≈ 3.5 trillion) is plenty. Storage: ~6B × ~500 bytes ≈ 3 TB.

**API:** `POST /shorten {long_url, custom_alias?, expiry?} → {short_url}`; `GET /{code} → 301/302 redirect`.

**High-level design:** Client → LB → stateless app servers → a **key-value store** (`code → long_url`) fronted by a **cache** (Redis) for hot codes → CDN/edge for redirects. The redirect path is the hot path: look up code (cache → DB), return a redirect.

**Deep-dive — code generation (the crux):** Options: (a) **hash the URL** (MD5/SHA, take first 7 chars base-62) — risks collisions, needs collision handling; (b) **counter + base-62 encode** — a global counter encoded to base-62 gives short unique codes, but a single counter is a bottleneck/SPOF → use a **range-allocation/ticket server** (each app server grabs a block of IDs, e.g. 1000 at a time) or a **Snowflake-style** distributed ID, then base-62 encode it. Range allocation avoids per-write coordination. Custom aliases are stored directly (check uniqueness).

**Bottlenecks & trade-offs:** Reads dominate → cache aggressively (cache-aside, high hit rate since some links go viral) and serve redirects from the edge; the DB is mostly writes + cache-miss reads. **301 (permanent) vs 302 (temporary)**: 301 is cached by browsers (fewer hits, but you lose click analytics and can't change the target); 302 keeps every redirect hitting you (analytics + control). For a KV store at this scale, a distributed store (DynamoDB/Cassandra) sharded by code is natural. Analytics writes go async (queue) so they never slow redirects. Discuss the celebrity/viral-link hot key (cache + replicate).

**Interview angle:** The crux is **code generation** (hash vs counter vs range-allocation/Snowflake — and why a single counter doesn't scale) plus recognizing the **read-heavy** nature → cache + CDN. The 301-vs-302 analytics trade-off is a classic follow-up. Connects to [unique ID generation](#/system-design) and [caching](#/caching-cdn).

## Design a news feed / Twitter timeline

**Clarify:** Users post; users follow others; each user sees a timeline of posts from those they follow, newest first. Real-time-ish? Ranking (chronological vs algorithmic)? Media? Assume: near-real-time, start chronological, support media, massive scale with **highly skewed follower counts** (celebrities). Read-heavy.

**Estimate:** 100M DAU, each reads their feed ~10×/day → ~1B feed reads/day → ~12k QPS avg, ~50k+ peak. Writes (posts) far fewer. The killer constraint is **fan-out** — average user has hundreds of followers, celebrities have tens of millions.

**API:** `POST /tweet {content, media?}`; `GET /feed?cursor=... → [posts]` (cursor pagination); `POST /follow {user_id}`.

**High-level design:** Post service (write), Timeline service (read), Graph service (follows), object storage + CDN for media, and the central decision: **fan-out-on-write vs fan-out-on-read**.

**Deep-dive — feed generation (the crux):** **Fan-out-on-write (push):** when you post, push the post ID into each follower's precomputed timeline (in a fast store like Redis). Reads are trivially fast (read your precomputed list), but a celebrity post triggers tens of millions of writes — infeasible. **Fan-out-on-read (pull):** store posts once; build the timeline at read time by querying everyone you follow and merging. Cheap writes, but expensive reads for users following many. **The answer is a hybrid:** push for normal users (fast feeds), but for **celebrities**, *don't* fan out — followers pull the celebrity's recent posts at read time and merge them into their pushed timeline. This bounds both write amplification and read cost.

**Bottlenecks & trade-offs:** The celebrity hot key (cache + replicate their posts heavily). Timeline storage (Redis lists per user, capped to N recent). Cursor pagination keyed on `(timestamp, id)` for stable infinite scroll. Eventual consistency is fine (a post appearing a second late is acceptable — choose AP). Ranking later: a scoring service reorders the merged candidate set. Media via direct-to-S3 upload + CDN delivery.

**Interview angle:** The entire question is **push vs pull fan-out and the celebrity hybrid** — explaining why pure push fails for celebrities and pure pull fails for active readers, then converging on the hybrid, is the senior answer. Connects to [push vs pull](#/system-design), [the celebrity/hotspot problem](#/system-design), and [read-heavy design](#/system-design).

## Design a chat system (WhatsApp / Slack)

**Clarify:** 1:1 and group messaging, real-time delivery, online presence, delivery/read receipts, message history, offline delivery. Assume: mobile-first, must work across reconnects, billions of messages/day. The defining traits: **real-time bidirectional** + **massive concurrent persistent connections** + **write-heavy** message storage.

**Estimate:** 1B users, 50B messages/day → ~600k messages/sec avg, millions of peak. Hundreds of millions of concurrent connections. Messages are small but enormous in aggregate.

**API / protocol:** Mostly over **WebSocket** (persistent, bidirectional) — `send_message`, `message_received`, `typing`, `presence`; plus REST for history (`GET /conversations/{id}/messages?cursor=`).

**High-level design:** Clients hold **WebSocket** connections to a fleet of **connection/gateway servers**; a message from A is received by A's gateway, routed to B's gateway (via a **pub/sub backplane** since A and B are likely on different servers), and pushed to B if online — else stored for offline delivery and a push notification is sent. Messages persisted in a **write-optimized store** (Cassandra — partition by conversation ID, sort by time).

**Deep-dive — the stateful connection problem (the crux):** With millions of persistent WebSocket connections spread across many servers, A and B are on different gateways. You need a **routing layer**: a presence/registry (which gateway holds which user's connection, in Redis) + a **pub/sub backplane** (Redis/Kafka) so A's gateway publishes the message to B's gateway, which pushes it down B's socket. This is the hard part — chat is **stateful** (connections pin to servers), unlike stateless HTTP. Scaling means sharding users across gateways and routing between them. Offline users: persist the message + send a push notification (APNs/FCM); deliver on reconnect.

**Bottlenecks & trade-offs:** Connection servers scale by sharding users; the pub/sub backplane and presence store are the coordination points. Group messages = fan-out to N members (small groups fine; huge channels need the celebrity-style consideration). Message ordering within a conversation (use a per-conversation sequence or rely on the partition's sort key; clocks across servers can't order — see [logical clocks](#/concurrency-distributed)). Delivery semantics: at-least-once + client-side dedup by message ID → exactly-once *display*. Read receipts and presence are high-volume, eventually-consistent side channels.

**Interview angle:** The crux is the **stateful WebSocket connection + cross-server routing (pub/sub backplane + presence registry)** — recognizing chat isn't stateless HTTP and that you must route between gateways. Bonus: offline delivery via push, ordering via per-conversation sequence, at-least-once + dedup. Connects to [WebSockets](#/networking), [scaling stateful systems](#/load-balancing-scaling), and [delivery semantics](#/concurrency-distributed).

## Design a distributed rate limiter

**Clarify:** Limit clients to N requests per time window across a fleet of servers; return 429 when exceeded. Per-user/API-key and/or per-IP? Hard or soft limit? Accuracy vs performance priority? Assume: per-API-key, ~accurate, low added latency, must work across many app instances. (Deep theory in the [Rate Limiting](#/rate-limiting) category — this is the *design* walkthrough.)

**Estimate:** If the API does 50k QPS, the limiter is on the hot path of every request — so its added latency and its own scalability matter enormously.

**API:** Internal: `allow(key) → {allowed: bool, remaining, retry_after}`, called by the gateway/middleware before processing each request.

**High-level design:** Limiter logic at the **API gateway** (reject early, before app compute), backed by a **shared store (Redis)** so the limit is global across instances. Algorithm: **token bucket** or **sliding window counter** implemented as an **atomic Redis operation** (Lua script: read/refill bucket by elapsed time, decrement if a token's available, return allow/deny) so concurrent requests across instances don't race.

**Deep-dive — distributed accuracy vs latency (the crux):** A naive per-instance counter lets N instances allow N× the limit → must centralize in Redis. But a Redis round trip per request adds latency and makes Redis a hot dependency/SPOF. Mitigations: **atomic Lua** for correctness, **Redis cluster** for scale/HA, and for extreme throughput, **local approximation** (each instance enforces a share of the budget locally, periodically reconciling with Redis) trading exactness for latency. Handle the **hot key** (a heavy API key concentrates load on one Redis shard → shard the counter into sub-counters). Decide **fail-open vs fail-closed** if Redis is down (usually fail-open with a local fallback for a user-facing API).

**Bottlenecks & trade-offs:** Redis as SPOF/bottleneck (cluster + local fallback). The exactness-vs-latency dial (central = exact + slow; local = fast + approximate). Algorithm choice (token bucket for bursts, sliding window for smoothness). Response: 429 + `Retry-After` + `RateLimit-*` headers so good clients self-pace. Layered limits (global + per-key + per-endpoint).

**Interview angle:** The crux is **centralized shared state (atomic Redis) for a global limit** plus the **accuracy-vs-latency** and **Redis-as-SPOF / fail-open** trade-offs, and handling the **hot key**. This walkthrough directly exercises the [Rate Limiting](#/rate-limiting) concepts — name the algorithm, the atomicity need, and the failure mode.

## Design a payment system

**Clarify:** Process payments (charge a card via a provider like Stripe), handle the money correctly under failures, support refunds, and never double-charge. Assume: integrate a third-party payment provider (don't build PCI card handling), strong correctness requirements, async confirmation. The defining traits: **correctness/consistency over availability** (it's money) and **failure-resilient** (networks drop mid-charge).

**Estimate:** Throughput is usually modest vs a social app, but **every transaction must be exactly-once and auditable** — correctness dominates over raw scale.

**API:** `POST /payments {order_id, amount, payment_method, idempotency_key} → {payment_id, status}`; webhook receiver `POST /webhooks/provider`; `POST /payments/{id}/refund`.

**High-level design:** Payment service writes a payment record (state machine: `pending → processing → succeeded/failed`) in a **strongly-consistent (ACID, relational)** store, calls the provider, and reconciles via the provider's **webhook**. Money amounts stored as **integer minor units** (cents/paisa), never floats. An **outbox** + reconciliation job catches anything dropped.

**Deep-dive — exactly-once under failure (the crux):** The network can drop the response *after* the provider charged the card → the client retries → risk of double charge. Solution: **idempotency keys** — the client sends a unique key; the payment service records it and, on a retry with the same key, returns the original result instead of charging again (the provider also supports idempotency keys end-to-end). Because charging is a **distributed transaction** across your DB and the provider, avoid 2PC; instead use a **state machine + idempotency + reconciliation**: write `pending`, call the provider (idempotent), update on response, and rely on the **webhook** (verified signature, deduped by event ID) as the source of truth for final status — with a periodic **reconciliation** job that queries the provider for any payments stuck in `processing` (covering dropped webhooks). This is effectively a saga with compensation (refund) for downstream failures.

**Bottlenecks & trade-offs:** Choose **consistency over availability** (CP) — better to reject/hold a payment than double-charge. Idempotency everywhere (the central correctness mechanism). Webhooks need signature verification + dedup + a fallback poll (webhooks can be missed). The **dual-write problem** (write DB *and* emit an event) is solved with the **outbox pattern** (write the event to an outbox table in the same transaction, relay it separately). Audit log every state transition (compliance + debugging). Use a saga (with refund compensation) rather than 2PC across services.

**Interview angle:** The crux is **idempotency keys + a state machine + webhook-with-reconciliation** to achieve exactly-once *effect* despite an unreliable network (you can't get exactly-once *delivery*) — and choosing **consistency over availability**. Mentioning integer money (no floats), the outbox pattern for the dual-write, and saga/compensation for refunds are strong signals. Connects to [idempotency](#/apis-backend), [delivery semantics](#/concurrency-distributed), and [distributed transactions/sagas](#/concurrency-distributed).

## Design typeahead / search autocomplete

**Clarify:** As a user types, suggest top completions ranked by popularity, with very low latency (sub-100ms, fires on every keystroke). Personalized? Real-time trends? Assume: globally popular completions, near-real-time popularity, extreme read volume, latency is paramount. Traits: **read-heavy**, **latency-critical**, **prefix-based**.

**Estimate:** Every keystroke is a query → if 10M searches/day and ~5 keystrokes each → ~50M+ prefix queries/day, very spiky, and each must return in tens of ms. This rules out hitting a database per keystroke.

**API:** `GET /suggest?prefix=pyth → ["python", "python tutorial", ...]` (top-k completions for the prefix).

**High-level design:** A **trie** of popular queries, where each node caches its **top-k completions** precomputed, served from an in-memory service behind a CDN/edge cache. Client-side debouncing reduces keystroke volume. Popularity is updated **offline/asynchronously** (a separate pipeline aggregates query logs and rebuilds/updates the trie), decoupling the hot read path from the write path.

**Deep-dive — sub-100ms top-k (the crux):** A plain trie walk to a prefix then a subtree scan to find top-k is too slow per query. **Precompute and cache the top-k completions at each trie node**, so a query is just "walk to the prefix node, return its cached list" — O(prefix length). Serve the trie from memory (sharded by prefix across servers), front it with aggressive **caching/CDN** (the same popular prefixes are queried constantly → huge hit rate), and **debounce** on the client (don't query every keystroke). Popularity counts are updated by an **async pipeline** (count-min sketch / log aggregation → periodic trie rebuild) so the read path never waits on writes. This is the read-heavy + precompute + cache pattern taken to its extreme.

**Bottlenecks & trade-offs:** Latency is everything → precompute (don't compute top-k per query), cache hard, serve from memory/edge. Freshness vs cost: trie rebuilds are periodic (completions can be minutes stale — acceptable). Sharding the trie by first characters. Memory size (millions of phrases → shard + only store popular ones). Personalization adds a per-user layer merged at read time (cost trade-off). Handle typos (fuzzy) as an enhancement.

**Interview angle:** The crux is **a trie with precomputed top-k at each node + heavy caching + async popularity updates** to hit sub-100ms — recognizing you must *precompute*, not compute per query, and decouple the read path from popularity writes. Connects to [tries](#/dsa), [read-heavy design and precomputation](#/system-design), and [caching](#/caching-cdn).

---

**Related:** [System Design](#/system-design) · [Database & Storage](#/database-storage) · [Caching & CDN](#/caching-cdn) · [Concurrency & Distributed Systems](#/concurrency-distributed) · [Rate Limiting](#/rate-limiting)
