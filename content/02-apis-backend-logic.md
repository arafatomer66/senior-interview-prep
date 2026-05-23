# APIs & Backend Logic

Where business rules live and where contracts between systems are defined. Senior interviews here are about **designing interfaces that survive change, scale, and partial failure** — not just wiring up a controller.

## REST vs GraphQL vs gRPC

**Why it matters:** The API-style choice shapes coupling, performance, tooling, and team velocity for years. Picking by hype instead of fit is a classic mistake.

**Detail:** **REST** — resource-oriented over HTTP verbs, cacheable, ubiquitous, but prone to over/under-fetching and endpoint sprawl. **GraphQL** — clients request exactly the fields they need from one endpoint; great for varied clients and aggregation, but caching is harder and naive resolvers cause N+1. **gRPC** — binary Protobuf over HTTP/2, strongly typed, fast, streaming-capable; ideal for internal service-to-service, weak for browsers without a proxy.

**Example:** Public third-party API → REST (cacheable, familiar). A mobile app with many screens needing different field sets → GraphQL. High-throughput internal microservice calls → gRPC.

**Interview angle:** "Why not GraphQL everywhere?" Strong answers cite caching complexity, the N+1 resolver trap, query-cost/abuse control, and that REST's HTTP caching is free. Know all three trade-offs, not just the one you've used.

## Idempotency and safe retries

**Why it matters:** Networks fail mid-request. Without idempotency, a retried "charge card" becomes a double charge. This is *the* distributed-correctness question for APIs.

**Detail:** An idempotent operation produces the same result whether called once or many times. GET/PUT/DELETE are idempotent by HTTP semantics; POST is not. For non-idempotent operations, accept an **idempotency key** — the client sends a unique key, the server records the result for that key and returns the stored result on retries.

**Example:** Stripe requires an `Idempotency-Key` header on charges. If the network drops the response and the client retries with the same key, Stripe returns the original charge instead of creating a second one.

**Interview angle:** "Client times out on a payment request and retries — how do you prevent a double charge?" The expected answer is idempotency keys with a dedup store and a TTL. Bonus: discuss the race when two requests with the same key arrive concurrently (need a lock or unique constraint).

## Pagination: offset vs cursor

**Why it matters:** The default `LIMIT/OFFSET` silently breaks at scale and on live data. Knowing cursor pagination signals real production experience.

**Detail:** **Offset** (`LIMIT 20 OFFSET 10000`) is simple but slow at high offsets (the DB scans and discards skipped rows) and unstable when rows are inserted/deleted between pages (items shift, duplicates/skips appear). **Cursor (keyset)** pagination uses a stable sort key (`WHERE id > :last_id ORDER BY id LIMIT 20`) — constant time and stable under writes, but no random page jumps.

**Example:** An infinite-scroll feed uses cursor pagination keyed on `(created_at, id)` so new posts at the top don't shift the user's position or duplicate items.

**Interview angle:** "Page 5000 of your API is slow and sometimes shows duplicates — why?" → high-offset scan cost + insert-shift instability; fix with keyset pagination. Be ready to write the cursor WHERE clause.

## API versioning

**Why it matters:** You can't break existing clients (especially mobile apps you can't force-update). Versioning strategy determines how you evolve safely.

**Detail:** Options: **URI versioning** (`/v1/users` — explicit, cache-friendly, most common), **header versioning** (`Accept: application/vnd.api+json;version=2` — clean URLs, less visible), **query param** (`?version=2`). Prefer **additive, backward-compatible changes** (new optional fields) and reserve version bumps for breaking changes. Communicate deprecation timelines.

**Example:** Adding a field is non-breaking → no version bump. Removing a field or changing its type is breaking → `/v2` with a sunset date for `/v1`.

**Interview angle:** "How do you change an API used by a mobile app you can't update?" → backward-compatible additive changes, tolerant readers, and versioning only for true breaks. Trap: bumping the version for every change creates maintenance hell.

## Synchronous vs asynchronous / event-driven

**Why it matters:** Choosing sync request/response vs async messaging determines coupling, latency, and resilience. Seniors must know when to decouple.

**Detail:** **Synchronous** calls are simple and immediate but couple availability — if a downstream service is slow/down, the caller blocks or fails. **Asynchronous/event-driven** (queues, pub/sub, events) decouples producers from consumers: the caller returns immediately, work happens later, and a down consumer just causes a backlog, not a failure. Trade-off: eventual consistency and harder debugging/tracing.

**Example:** On checkout, write the order synchronously (user needs confirmation) but emit an `OrderPlaced` event for email, analytics, and inventory — async, so a slow email service never blocks checkout.

**Interview angle:** "Sending the welcome email is slowing down signup — fix it." → move it to a queue/event; return signup success immediately. Follow-up: how do you guarantee the email eventually sends? (durable queue + retries + DLQ).

## Webhooks vs polling

**Why it matters:** How systems learn about events from each other. The wrong choice wastes resources or adds latency.

**Detail:** **Polling** — the client repeatedly asks "anything new?"; simple but wasteful and laggy (you poll too often or too late). **Webhooks** — the server POSTs to your URL when an event occurs; efficient and timely but you must handle delivery failures, retries, ordering, duplicates, and **signature verification** to prevent spoofing.

**Example:** Instead of polling Stripe every 10s for payment status, register a webhook; Stripe POSTs `payment_intent.succeeded`. You verify the signature, dedup by event ID, and ack with 2xx.

**Interview angle:** "Design how your system gets notified of payment completion." → webhooks; then they probe reliability: idempotent handling (events can arrive twice), signature verification, and a fallback poll/reconciliation job for missed webhooks.

## Backpressure and timeouts

**Why it matters:** Without limits, a slow dependency cascades into a full outage. Timeouts and backpressure are how systems fail gracefully instead of falling over.

**Detail:** Every network call needs a **timeout** — an unbounded wait holds threads/connections until the whole system exhausts them. **Backpressure** is the downstream signaling "slow down" (bounded queues, rejecting work, 429s) so producers don't overwhelm consumers. Combine with circuit breakers and bulkheads.

**Example:** A service with no timeout calling a hung dependency exhausts its thread pool; every request now hangs → total outage. A 2s timeout + retry budget contains the blast radius.

**Interview angle:** "One slow downstream service took down the whole app — why?" → no timeouts → thread/connection exhaustion → cascading failure. The fix is timeouts + circuit breakers + bounded concurrency. This is a top reliability question.

## Concurrency models: threads vs event loop vs goroutines

**Why it matters:** Determines how a backend handles thousands of simultaneous connections and where it bottlenecks (CPU vs I/O).

**Detail:** **Thread-per-request** (classic Java/Spring) is simple but threads are heavy (~1MB stack), so connection counts are limited; great for CPU-bound work. **Event loop** (Node.js) is single-threaded non-blocking I/O — excellent for many concurrent I/O-bound connections, but a CPU-heavy task blocks everything. **Goroutines** (Go) / virtual threads (Java 21) are lightweight, scheduled onto OS threads — millions of cheap concurrent tasks.

**Example:** A chat server with 100k idle connections suits an event loop or goroutines. A CPU-bound image processor suits a thread pool sized to cores.

**Interview angle:** "Why does one expensive function freeze your whole Node server?" → single-threaded event loop blocked by CPU work; offload to a worker thread or separate service. Know that "async" ≠ "parallel."

## Serialization and contract design

**Why it matters:** The wire format and schema are a contract; bad design causes breakage, bloat, and ambiguity across language boundaries.

**Detail:** **JSON** — human-readable, ubiquitous, verbose, weakly typed. **Protobuf/Avro** — compact binary, schema-enforced, fast, with explicit forward/backward compatibility rules (don't reuse field numbers, add fields as optional). Schema evolution discipline (tolerant reader, never repurpose fields) is what keeps services compatible over time.

**Example:** A Protobuf message reserves field number 3 forever after removing it, so an old client never misreads a new field as the old one.

**Interview angle:** "How do you evolve a message schema without breaking old consumers?" → additive optional fields, never reuse/renumber, default values, tolerant readers. Trap: changing a field's type or meaning in place.

## The N+1 query problem

**Why it matters:** The most common backend performance bug, and a favorite interview probe because it reveals whether you understand the ORM/DB boundary.

**Detail:** N+1 happens when you fetch a list (1 query) then loop and fetch related data per item (N queries). Total = N+1 round trips, each with latency. Fixes: **eager loading / joins** (fetch related data in one query), **batching** (DataLoader pattern coalesces per-item lookups into one `IN (...)` query), or a single denormalized query.

**Example:** Fetch 100 posts, then call `getAuthor(post)` in a loop → 101 queries. With a join or `WHERE author_id IN (...)`, it's 2 queries.

**Interview angle:** Extremely common in GraphQL ("resolvers cause N+1 — how do you fix it?" → DataLoader batching) and ORM contexts ("includes"/"eager loading"). Be able to spot it in code and name the fix.

## Backend-for-Frontend (BFF)

**Why it matters:** A standard pattern for serving different clients (web, mobile, IoT) without bloating a shared API. Shows architectural maturity.

**Detail:** A **BFF** is a thin API layer dedicated to one frontend, aggregating and reshaping downstream services into exactly what that client needs. It avoids a one-size-fits-all API that over-fetches for mobile and under-serves web, and keeps client-specific logic out of core services.

**Example:** The mobile BFF returns a compact, battery-friendly payload combining user + feed + notifications in one call; the web BFF returns richer data. Both sit in front of the same microservices.

**Interview angle:** "Mobile needs less data and fewer round trips than web — how do you serve both cleanly?" → BFF per client (or GraphQL). Trade-off: more services to maintain vs cleaner client contracts.

## API gateway

**Why it matters:** The single entry point that centralizes cross-cutting concerns. Seniors should know what belongs at the edge vs in services.

**Detail:** An **API gateway** sits in front of services and handles routing, authentication, rate limiting, request/response transformation, TLS termination, and observability — so individual services don't each reimplement them. Risk: it can become a bottleneck or a "smart pipe" with too much business logic.

**Example:** The gateway validates the JWT, enforces a per-key rate limit, and routes `/orders/*` to the order service — none of which the order service has to implement.

**Interview angle:** "Where do you put authentication and rate limiting in a microservice architecture?" → gateway for cross-cutting concerns; keep business logic in services. Know the gateway-as-single-point-of-failure concern (run it HA).

## Retries, exponential backoff, and circuit breakers

**Why it matters:** Naive retries amplify outages into "retry storms." Knowing the disciplined version is a senior reliability signal.

**Detail:** Retry only **idempotent**/transient failures. Use **exponential backoff** (1s, 2s, 4s…) plus **jitter** (randomization) so clients don't synchronize and hammer a recovering service. Cap total retries (a retry budget). A **circuit breaker** trips open after repeated failures, failing fast for a cooldown, then half-opens to test recovery.

**Example:** A failing dependency with naive immediate retries from 10k clients gets 30k requests/sec and can never recover. Backoff + jitter + a breaker let it heal.

**Interview angle:** "Your retries made the outage worse — why?" → retry storm without backoff/jitter/breaker. Be ready to explain why jitter matters (thundering herd of synchronized retries).

## Stateless services and externalized state

**Why it matters:** Statelessness is the precondition for horizontal scaling and zero-downtime deploys. A core senior architecture principle.

**Detail:** A **stateless** service keeps no per-request state in local memory between requests — session/state lives in a shared store (Redis, DB, JWT). This lets any instance serve any request, so you can add/remove/replace instances freely behind a load balancer.

**Example:** Storing session in server memory means a user pinned to instance A breaks if A restarts. Storing it in Redis (or a signed JWT) lets any instance handle the request.

**Interview angle:** "Why can't you just scale up by adding instances?" → because the service holds local state (in-memory sessions, local file uploads). Fix: externalize state. Connects directly to load balancing and sticky sessions.

## Input validation and the trust boundary

**Why it matters:** "Never trust the client" is foundational. Validation at the boundary prevents injection, corruption, and security holes.

**Detail:** Validate and sanitize all input at the API boundary — types, ranges, formats, sizes — using schema validators (Zod, Joi, JSON Schema, Bean Validation). Validate on the server even if the client validates (client checks are UX, not security). Reject early with clear 4xx errors. Beware mass-assignment (binding request fields directly to DB models).

**Example:** A signup endpoint validates email format, password length, and rejects unexpected fields — preventing a client from setting `isAdmin: true` via mass assignment.

**Interview angle:** "The client already validates — why validate again on the server?" → the client is untrusted and bypassable (curl, tampered app). Server validation is the security boundary. Bonus: mention mass-assignment and allow-listing fields.

## Error handling and consistent error contracts

**Why it matters:** Inconsistent errors make clients brittle and debugging painful. A clean error contract is a sign of a well-designed API.

**Detail:** Use correct HTTP status codes (4xx client error, 5xx server error), a consistent error body (code, message, details, trace ID), and never leak stack traces or internals to clients. Distinguish expected domain errors (validation, not-found) from unexpected ones (log + alert). Standards like RFC 7807 `application/problem+json` formalize this.

**Example:** `409 Conflict` for a duplicate signup with `{ "code": "EMAIL_TAKEN", "traceId": "abc" }` lets the client react precisely and lets support correlate logs.

**Interview angle:** "What status code for a duplicate resource? For a valid request that fails business rules?" Know 400 vs 401 vs 403 vs 404 vs 409 vs 422 vs 429 vs 500 vs 503, and why leaking stack traces is a security issue.

## Long-running jobs and the async job pattern

**Why it matters:** Some work can't finish within an HTTP timeout. Seniors must know the accepted async-request pattern.

**Detail:** For work exceeding a reasonable request window (report generation, video encoding), return **202 Accepted** with a job ID immediately, process in a background worker/queue, and let the client poll a status endpoint or receive a webhook/websocket push on completion. Persist job state so it survives restarts.

**Example:** "Export all my data" returns `202 { jobId }`; a worker builds the file, uploads to S3, and the status endpoint returns a download URL when ready.

**Interview angle:** "An endpoint takes 5 minutes and times out — redesign it." → accept + 202 + job ID + background worker + status/notification. Connects to queues and idempotency.

## Rate limiting and quotas at the API layer

**Why it matters:** APIs must protect themselves from abuse and noisy neighbors. (Covered deeply in the Rate Limiting category; here it's about *where* in the API.)

**Detail:** Enforce per-client/per-key limits (token bucket is common), return **429** with `Retry-After` and `RateLimit-*` headers, and distinguish authenticated quotas from anonymous limits. Usually enforced at the gateway with a shared store (Redis) so limits hold across instances.

**Example:** Free tier = 100 req/min, paid = 10k req/min, enforced at the gateway keyed on API key, returning `429` + `Retry-After: 12`.

**Interview angle:** "How do you stop one client from overwhelming your API?" → rate limiting at the gateway, per-key, with informative 429s. They may bridge into distributed limiting (Redis) — see the Rate Limiting category.

## Caching strategy for APIs

**Why it matters:** The fastest query is the one you don't run. Knowing where and how to cache responses is a major performance lever. (Deep dive in Caching & CDN.)

**Detail:** Cache at multiple layers: HTTP caching (`Cache-Control`, `ETag`, `304 Not Modified`), CDN/edge for public GETs, and an application cache (Redis) for expensive computed results. Mark responses cacheable/non-cacheable deliberately; never cache personalized data publicly. Plan invalidation up front.

**Example:** A public product listing gets `Cache-Control: public, max-age=60` and is served from the CDN; a per-user cart is `Cache-Control: private, no-store`.

**Interview angle:** "This read-heavy endpoint is hammering the DB — what do you do?" → cache (HTTP/CDN for public, Redis for computed), with an invalidation plan. Trap: caching personalized/authenticated responses publicly leaks data.

## Designing for partial failure and graceful degradation

**Why it matters:** In a distributed system *something* is always down. Mature APIs degrade instead of erroring out wholesale.

**Detail:** Identify which dependencies are critical vs optional. For optional ones, return partial responses or fallbacks when they fail (e.g., omit recommendations, serve cached data, default values) rather than failing the whole request. Use timeouts + breakers so a slow optional dependency can't sink the core response.

**Example:** A product page's core (price, description) comes from a critical service; reviews and recommendations are optional. If the recommendation service is down, the page still renders without it.

**Interview angle:** "The recommendations service is down — should the product page error out?" → no; degrade gracefully, render core data, drop the optional section. Shows you think about user impact and dependency criticality, not just happy paths.

---

**Related:** [Database & Storage](#/database-storage) · [Caching & CDN](#/caching-cdn) · [Rate Limiting](#/rate-limiting) · [Concurrency & Distributed Systems](#/concurrency-distributed) · [System Design](#/system-design)
