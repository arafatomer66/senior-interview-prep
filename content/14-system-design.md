# System Design

The defining senior interview round. It's open-ended on purpose: there's no single right answer, only well-reasoned trade-offs. Interviewers assess how you **structure ambiguity, estimate, choose between options, and justify decisions** — not whether you memorized an architecture.

## How to run a system design interview

**Why it matters:** The biggest failure mode is jumping straight to a diagram. The *process* is what's graded; a structured approach signals seniority before you draw a single box.

**Detail:** A reliable structure: **(1) Clarify requirements** (functional + non-functional), **(2) Scope/estimate** the scale (users, QPS, data), **(3) Define APIs**, **(4) High-level design** (boxes: clients, LB, services, DB, cache, queue), **(5) Deep-dive** on the hard parts the interviewer cares about, **(6) Identify bottlenecks and scale** them, **(7) Discuss trade-offs, failures, and edge cases**. Drive the conversation, but check in with the interviewer on priorities.

**Example:** Asked to "design Twitter," you spend the first 5 minutes on requirements and scale ("How many users? Read-heavy? Do we need the timeline real-time?") before any architecture — then design to *those* numbers.

**Interview angle:** The meta-skill: clarify before designing, state assumptions, and narrate trade-offs. Candidates who immediately draw microservices without asking about scale or requirements fail regardless of the diagram's quality.

## Clarifying functional vs non-functional requirements

**Why it matters:** Designing the wrong system perfectly is still failure. Separating *what it does* from *how well it must do it* scopes everything downstream.

**Detail:** **Functional requirements** — features/behaviors ("users can post, follow, view a timeline"). **Non-functional requirements (NFRs)** — qualities: scale (users/QPS), latency targets, availability, consistency needs, durability, read/write ratio, security/compliance. NFRs drive the architecture far more than features do — "100 users" and "100M users" need completely different designs for the same feature set. Always pin down scale, latency, consistency, and availability expectations early.

**Example:** "Design a URL shortener" — functional: shorten + redirect. Non-functional: massive read:write skew (redirects ≫ creations), redirects must be <50ms, links live for years, ~billions of URLs. Those NFRs (read-heavy, low-latency, huge keyspace) shape the entire design.

**Interview angle:** "What questions do you ask first?" → functional scope + the NFRs (scale, latency, consistency, availability, read/write ratio). The read/write ratio especially steers caching/replication decisions — asking for it is a strong signal.

## Back-of-the-envelope estimation

**Why it matters:** Estimation grounds the design in reality — it tells you whether you need one server or a thousand, one DB or sharding. Seniors quantify; juniors hand-wave.

**Detail:** Estimate **QPS** (daily active users × actions/user ÷ 86,400s, then × a peak factor of ~2–10), **storage** (objects/day × size × retention), and **bandwidth**. Memorize rough numbers: ~100k seconds/day, 1M req/day ≈ ~12 QPS average, an SSD read ~100µs, a network round trip within a region ~0.5ms, cross-continent ~150ms, 1 char ≈ 1 byte. Round aggressively — the goal is the right *order of magnitude*, not precision.

**Example:** 100M DAU each making 10 requests/day → ~1B req/day → ~12k QPS average → ~50–100k QPS at peak. That immediately tells you this is a multi-server, sharded, cached system — not a single box.

**Interview angle:** "Estimate the QPS and storage." → show the arithmetic (DAU × actions ÷ seconds × peak factor; data/day × retention). The point is demonstrating the calculation drives design decisions (peak QPS → number of servers, storage → sharding). Knowing the latency cheat-sheet numbers is a bonus signal.

## Designing the data model and choosing storage

**Why it matters:** The storage choice is usually the highest-stakes decision and the hardest to change. It must match access patterns, scale, and consistency needs.

**Detail:** Pick storage from the access patterns and NFRs (see Database category): relational for complex queries/transactions/integrity; NoSQL (document/wide-column/KV) for scale + flexible schema modeled around queries; object storage for blobs; a cache for hot reads; a search index (Elasticsearch) for full-text. Often **polyglot persistence** — different stores for different needs (e.g., Postgres for orders, Redis for sessions, S3 for media, Elasticsearch for search). Design the schema/keys around the dominant queries.

**Example:** A chat system: messages in a wide-column store (Cassandra — write-heavy, partition by conversation), user/profile data in Postgres, media in S3, presence in Redis. No single store fits all access patterns.

**Interview angle:** "What database and why?" → justify from access patterns, scale, consistency, and query needs; don't default to one type. Recognizing that *one system uses several stores* (polyglot persistence) for different data is a senior-level point.

## Designing for read-heavy vs write-heavy workloads

**Why it matters:** The read/write profile fundamentally changes the architecture. Applying the wrong optimizations wastes effort and misses bottlenecks.

**Detail:** **Read-heavy** (most web apps, social feeds): scale with caching, read replicas, CDNs, denormalization, and precomputation (e.g., fan-out-on-write to precompute feeds). **Write-heavy** (logging, metrics, IoT): scale with write-optimized stores (LSM-tree DBs like Cassandra), batching, queues to absorb bursts, sharding the write path, and append-only designs. Identify the dominant direction early and optimize that path.

**Example:** A social feed is read-heavy → precompute each user's timeline on write (fan-out-on-write) and cache it, trading write work for fast reads. A metrics ingestion pipeline is write-heavy → buffer in a queue, batch-write to a columnar/LSM store.

**Interview angle:** "Is this read- or write-heavy, and how does that change your design?" → read-heavy → caching/replicas/CDN/precompute; write-heavy → queues/batching/write-optimized stores/sharding. The classic deep-dive: "feed generation — fan-out on write vs on read?" (precompute for most users, fall back to fan-out-on-read for celebrities with millions of followers — a hybrid).

## Caching strategy in system design

**Why it matters:** Caching is the most common scaling lever and appears in nearly every design. Placing it well and addressing invalidation is expected. (Deep dive in Caching & CDN.)

**Detail:** Decide *what* to cache (hot reads, computed results, sessions), *where* (CDN/edge for static, Redis for app data, in-process for ultra-hot), the *pattern* (cache-aside usually), TTL/invalidation, and how to handle stampedes. State the consistency trade-off explicitly. Caching often turns an infeasible DB load into a trivial one — but introduces staleness you must bound.

**Example:** A trending-posts endpoint reading the DB millions of times/sec is cached in Redis with a short TTL + stampede protection, cutting DB load by ~99% and making the design feasible at scale.

**Interview angle:** Expect "this read load will crush your DB — what now?" → caching layer with a stated invalidation/staleness strategy and stampede protection. Mentioning the consistency cost (not just "add a cache") is what separates a senior answer.

## Asynchronous processing and message queues

**Why it matters:** Decoupling work via queues is fundamental to scalable, resilient design. It's a near-universal component in system design answers.

**Detail:** Use **message queues** (Kafka, SQS, RabbitMQ) to decouple producers from consumers: absorb traffic spikes (buffer), smooth load, enable async/background processing, retry failed work, and decouple service availability. Choose delivery semantics (at-least-once is common → consumers must be idempotent), and decide queue (point-to-point) vs pub/sub (fan-out to many consumers). Kafka adds durable, replayable, ordered logs for event streaming.

**Example:** Video upload → return immediately, push an "encode" job to a queue; a worker pool encodes asynchronously and notifies on completion. A spike of uploads just grows the queue rather than overwhelming the encoders. (See APIs and Concurrency.)

**Interview angle:** "How do you handle this expensive/spiky work?" → queue + worker pool (async), with idempotent consumers (at-least-once delivery) and a DLQ for poison messages. Knowing queues provide buffering, decoupling, *and* retry/durability — and that consumers must be idempotent — is the senior depth.

## Consistency models and trade-offs

**Why it matters:** Choosing strong vs eventual consistency is a defining design decision with direct UX and architecture consequences. Tied to CAP. (See Database and Concurrency.)

**Detail:** **Strong consistency** — every read sees the latest write (simpler reasoning, but costs latency/availability, harder to scale geographically). **Eventual consistency** — replicas converge over time; reads may be briefly stale (highly available and scalable, but the app must tolerate staleness). Pick per data type: financial balances need strong; like-counts/feeds tolerate eventual. Intermediate models (read-your-writes, monotonic reads, causal) target specific UX needs.

**Example:** A bank balance → strong consistency (never show a wrong number). A social like-count → eventual (briefly showing 41 instead of 42 likes is fine, and buys massive scalability/availability).

**Interview angle:** "Strong or eventual consistency here?" → choose per data criticality, citing the CAP/PACELC trade-off (consistency vs availability/latency). Demonstrating you'd use *different* consistency for different data in the same system is a strong senior signal.

## Single points of failure and availability design

**Why it matters:** A design that works only on the happy path isn't a senior design. Interviewers explicitly probe "what happens when X fails?" (See Availability & Recovery.)

**Detail:** Walk the design and ask, for each component, "what if this dies?" Eliminate SPOFs with redundancy (multi-AZ, replicas, redundant LBs), add failover, timeouts, circuit breakers, and graceful degradation. Address the database SPOF (replication + failover), the cache (does the system survive a cold/empty cache?), and shared dependencies. Quantify the availability target (nines) and design to it.

**Example:** Asked "what if your primary DB fails?" → multi-AZ standby with automatic failover; "what if Redis is down?" → fall back to the DB (degraded latency, not an outage) and protect against the resulting stampede.

**Interview angle:** Proactively address failure modes before being asked — "the DB is a SPOF, so I'd add a replica with failover; if the cache dies we fall back to the DB with stampede protection." This failure-first thinking is exactly what distinguishes senior design from a happy-path diagram.

## Microservices vs monolith

**Why it matters:** A trade-off interviewers love because the trendy answer (microservices) is often wrong for the stated scale. Tests calibrated judgment over hype.

**Detail:** **Monolith** — one deployable: simpler to build/test/deploy/debug, fast for small teams, no network/distributed-data overhead; but couples teams and can get unwieldy at large scale. **Microservices** — independent services per domain: independent scaling/deploys, team autonomy, fault isolation; but huge operational complexity (distributed transactions, network failures, observability, eventual consistency, deployment orchestration). Start with a well-structured monolith (or "modular monolith") and extract services when team/scale pain justifies it — premature microservices are a top architecture mistake.

**Example:** A 5-person startup with 10k users should build a modular monolith (ship fast, low ops). A 500-engineer org with independent domains benefits from microservices (team autonomy, independent scaling) despite the operational cost.

**Interview angle:** "Microservices or monolith?" → depends on team size, scale, and domain boundaries; default to a modular monolith and extract services when justified, because microservices add major distributed-systems complexity. Reflexively choosing microservices "because scale" without acknowledging the cost is a junior tell.

## Rate limiting, idempotency, and abuse in the design

**Why it matters:** Production designs must address protection and correctness, not just the happy path. Strong candidates weave these in unprompted. (See Rate Limiting, APIs.)

**Detail:** Include rate limiting (protect from abuse/overload, enforce quotas — token bucket at the gateway with Redis-backed distributed state), idempotency (idempotency keys for non-idempotent operations like payments, since clients retry), and input validation/authz. These show you're designing a *real* system that survives untrusted clients and network retries, not a demo.

**Example:** A payments design includes idempotency keys (so a retried charge doesn't double-charge), gateway rate limiting (abuse/cost control), and a webhook with signature verification + dedup for async confirmation.

**Interview angle:** Proactively mentioning idempotency for retried writes and rate limiting for protection — without being prompted — signals production maturity. The classic deep-dive "client retries the payment after a timeout — prevent double charge" → idempotency key.

## Trade-off articulation and justifying decisions

**Why it matters:** System design has no perfect answer — only trade-offs. The entire round is really about whether you can *reason about and defend* choices. This is the skill being measured.

**Detail:** For every significant decision, name the alternatives and articulate the trade-off ("I'd use eventual consistency here for availability and scale, accepting brief staleness, because like-counts don't need to be exact — for the wallet balance I'd use strong consistency instead"). Acknowledge what your design is *bad* at and when you'd revisit it. There's rarely a uniquely correct architecture; demonstrating you understand the consequences of each choice *is* the right answer.

**Example:** "Fan-out-on-write gives fast reads but expensive writes and is terrible for celebrity accounts with 50M followers — so I'd use a hybrid: fan-out-on-write for normal users, fan-out-on-read for celebrities." That trade-off reasoning matters more than the specific choice.

**Interview angle:** The throughline of the whole category: *narrate trade-offs and justify decisions with the requirements.* Interviewers probe "why not X?" — a confident, reasoned comparison (not defensiveness or "X is just bad") is what earns the senior signal. State assumptions, own the downsides, and tie every choice back to the NFRs.
