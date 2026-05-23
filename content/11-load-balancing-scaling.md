# Load Balancing & Scaling

Distributing traffic across many machines and growing capacity with demand. Senior interviews probe whether you understand **the layers at which you balance, the algorithms, what blocks scaling, and where the real bottleneck always ends up** (usually the database).

## What a load balancer does

**Why it matters:** The foundation. Beyond "spreads traffic," a load balancer is the control point for health, scaling, and zero-downtime deploys.

**Detail:** A **load balancer (LB)** distributes incoming requests across multiple backend instances, providing: traffic distribution (capacity), **health checking** (route only to healthy instances), high availability (route around failures), a single stable entry point (clients don't know backend topology), TLS termination, and the seam that enables rolling deploys and autoscaling. It's the precondition for horizontal scaling.

**Example:** Five app instances sit behind an LB on one DNS name; the LB health-checks each, removes a failing one from rotation automatically, and spreads requests so no single instance is overwhelmed.

**Interview angle:** "What does a load balancer give you beyond spreading load?" → health-based routing, HA/failover, single entry point, TLS termination, enabling rolling deploys + autoscaling. Seeing the LB as the operational control point (not just a splitter) is the senior view.

## L4 vs L7 load balancing

**Why it matters:** The fundamental layer distinction. It determines what routing decisions the LB can make and at what cost.

**Detail:** **Layer 4 (transport)** balances on TCP/UDP — IP + port only; fast, protocol-agnostic, can't see request content (no path/header routing). **Layer 7 (application)** balances on HTTP — can route by URL path, host, headers, cookies; enables content-based routing, SSL termination, request rewriting, and sticky sessions, at higher CPU cost. Most web apps use L7 (ALB, Nginx, Envoy); L4 (NLB) suits raw TCP, extreme throughput, or non-HTTP protocols.

**Example:** L7 routes `/api/*` to the API fleet and `/static/*` to a static fleet based on the URL path. An L4 LB just forwards TCP connections and couldn't make that path-based decision.

**Interview angle:** "L4 vs L7 load balancing?" → L4 = transport-level (IP/port, fast, content-blind); L7 = application-level (HTTP-aware, path/header routing, SSL termination, costlier). "Can it route based on URL?" → only L7. A standard discriminator.

## Load balancing algorithms

**Why it matters:** The distribution algorithm affects fairness and performance, especially with heterogeneous instances or uneven request costs.

**Detail:** **Round-robin** — cycle through instances; simple, ignores load/capacity. **Weighted round-robin** — proportional to instance capacity. **Least connections** — send to the instance with fewest active connections; better when request durations vary. **Least response time** — factor in latency. **IP/consistent hash** — route by a hash of client IP or a key, so the same client/key consistently hits the same instance (needed for sticky/cache-affinity, and minimizes remapping when instances change).

**Example:** With long-lived, variable-duration requests (some 10ms, some 10s), round-robin overloads instances that drew long requests; **least connections** balances actual load better.

**Interview angle:** "Which algorithm and why?" → round-robin for uniform short requests; least-connections for variable durations; consistent hashing for cache affinity/sticky needs. Explaining *why* round-robin fails with uneven request costs shows real understanding.

## Sticky sessions (session affinity)

**Why it matters:** A common crutch for stateful apps — and a scaling anti-pattern. Seniors know why to avoid it.

**Detail:** **Sticky sessions** pin a client to one instance (via cookie or IP hash) so server-side session state is found. It "works" but undermines load balancing (uneven distribution), breaks on instance failure (state lost, user logged out), and hampers autoscaling/deploys (can't freely move traffic). The better fix: make services **stateless** by externalizing session state to a shared store (Redis) or a signed token (JWT), so any instance can serve any request.

**Example:** An app keeping sessions in instance memory needs sticky sessions; when that instance is replaced during a deploy, those users are logged out. Moving sessions to Redis removes the stickiness requirement entirely.

**Interview angle:** "When do you need sticky sessions, and what's the downside?" → needed only when state is local to an instance; downsides are uneven load, failure on instance loss, and harder scaling/deploys — so prefer statelessness (externalized state). Reaching for statelessness over stickiness is the senior instinct.

## Horizontal vs vertical scaling

**Why it matters:** The core scaling decision. Each has a ceiling and prerequisites; conflating them or ignoring the limits is a junior mistake.

**Detail:** **Vertical (scale up)** — bigger machine (more CPU/RAM); simple, no app changes, but capped by max instance size, often needs downtime, and is a single point of failure. **Horizontal (scale out)** — more machines behind an LB; near-unlimited and fault-tolerant, but requires **statelessness** and adds distributed-systems complexity (coordination, consistency). Vertical is the quick first step; horizontal is how you scale beyond one machine and gain redundancy.

**Example:** A DB hitting CPU limits scales *up* first (bigger instance — easy). The stateless web tier scales *out* (add instances) for both capacity and redundancy across AZs.

**Interview angle:** "How do you scale this?" → vertical for a quick bump (esp. stateful components like the primary DB), horizontal for unbounded growth + redundancy (requires statelessness). Knowing horizontal scaling *demands* statelessness ties this to the whole architecture.

## Stateless services as the scaling prerequisite

**Why it matters:** The single most important enabler of horizontal scaling, zero-downtime deploys, and autoscaling. It recurs across every scaling discussion.

**Detail:** A **stateless** service holds no client-specific state in local memory between requests — sessions, uploads, and progress live in shared backing stores (Redis, DB, object storage) or tokens. This lets any instance handle any request, so the LB can distribute freely, instances can be added/removed/replaced at will, and failures don't lose state. Statefulness (local sessions, local files, in-memory caches treated as truth) is what blocks all of this.

**Example:** A file-upload handler that writes to local disk breaks horizontal scaling (the file only exists on one instance). Writing to S3 instead makes it stateless and scalable.

**Interview angle:** "Why can't you just add more instances?" → because the service is stateful (local sessions/files/state); externalize state to make it stateless first. This is the recurring root-cause answer in scaling questions.

## Health checks and removing bad instances

**Why it matters:** A load balancer is only as good as its health checking. Bad checks route users to dead instances or pull the whole fleet offline.

**Detail:** The LB periodically probes each instance; on failure it stops routing there (and autoscaling may replace it). Use a **readiness/health endpoint** that reflects real ability to serve (dependencies reachable, warmed up), but beware **dependency-coupled checks** — if the health check calls a shared downstream that blips, *every* instance fails its check simultaneously and the whole fleet drops out (cascading outage). Tune thresholds (consecutive failures) to avoid flapping.

**Example:** A health check that queries the database fails for all instances when the DB briefly hiccups → the LB marks the entire fleet unhealthy → total outage, even though the app was fine. A shallow "process is up" liveness check plus a separate, carefully-scoped readiness check avoids this.

**Interview angle:** "Your DB had a 2-second blip and your *entire* app went down — why?" → health checks coupled to the shared dependency failed fleet-wide. Fix: decouple liveness from deep dependency checks, use thresholds, and consider failing "degraded" not "down." A subtle, high-signal reliability question.

## Service discovery

**Why it matters:** In dynamic environments, instances come and go constantly. How services *find* each other is essential plumbing seniors should understand.

**Detail:** **Service discovery** maintains a registry of healthy instances so callers can find them despite churn. **Client-side** discovery: the client queries a registry (Consul, etcd, Eureka) and load-balances itself. **Server-side**: clients hit a stable LB/DNS name that resolves to current instances. Platforms bake this in — Kubernetes Services give a stable virtual IP/DNS name that always routes to current healthy pods; DNS-based discovery is common but watch TTL/caching staleness.

**Example:** In Kubernetes, `payment-service` resolves to a stable ClusterIP; as pods scale or restart, the Service automatically tracks the current healthy set — callers never hardcode pod IPs.

**Interview angle:** "How does service A find service B when B's instances keep changing?" → service discovery (registry + health), via a stable name (k8s Service/DNS) or a client-side registry. Bonus: DNS caching pitfalls and why hardcoding IPs fails in dynamic environments.

## The database as the scaling bottleneck

**Why it matters:** You can scale the stateless tier infinitely, but the database is usually where scaling actually gets hard. Recognizing this is a senior hallmark.

**Detail:** The app tier scales out easily; the **stateful database** doesn't. As you add app instances, they all converge on the DB, which has connection limits and a write ceiling. Scaling the DB, in escalating order of complexity: **vertical scale-up**, **read replicas** (offload reads — but writes still go to one primary, and replication lag appears), **caching** (offload reads entirely), **connection pooling** (avoid exhausting connections), and finally **sharding** (split writes — complex, often one-way). The write path is the hardest to scale.

**Example:** Scaling from 5 to 50 app instances multiplies DB connections and read load until the DB saturates. The fix isn't more app instances — it's read replicas + caching + a connection pooler, and sharding only if write volume truly exceeds one primary.

**Interview angle:** "You scaled the app tier 10× but it's still slow — why?" → the database is the bottleneck (connection exhaustion, write ceiling, read load). Fix in order: caching → read replicas → pooling → sharding. The instinct that *the DB is where scaling gets hard* separates seniors from juniors who just "add servers."

## Read replicas and read/write splitting

**Why it matters:** The standard first move for scaling read-heavy databases. Seniors know its mechanics and its consistency catch.

**Detail:** A primary handles writes and replicates to **read replicas** that serve read queries — scaling read throughput linearly with replicas. The catch is **replication lag**: async replicas can be milliseconds-to-seconds behind, so a read right after a write may see stale data (read-after-write inconsistency). Route writes + read-your-own-writes to the primary; route bulk/analytics/eventually-consistent reads to replicas.

**Example:** A reporting dashboard reads from replicas (stale-tolerant), while a user editing then immediately viewing their profile reads from the primary to avoid seeing their pre-edit data.

**Interview angle:** "How do you scale a read-heavy database, and what breaks?" → read replicas for read scaling; replication lag breaks read-after-write — mitigate by routing the user's own post-write reads to the primary. Connects directly to replication and CAP in the Database category.

## Autoscaling policies and the metrics that drive them

**Why it matters:** Reactive scaling on the wrong signal causes lag, oscillation, or runaway cost. Seniors choose signals and guardrails carefully.

**Detail:** Scale on the metric that best predicts load: CPU/memory for compute-bound work, **request rate** or **p95 latency** for web tiers, **queue depth** for worker tiers (a *leading* indicator). Account for **boot/warm-up latency** (scale on leading indicators or pre-warm; instances aren't instant). Use cooldowns and step/target-tracking policies to prevent **flapping** (rapid scale up/down oscillation). Set min/max bounds to cap cost and guarantee baseline capacity. Predictive/scheduled scaling helps for known patterns.

**Example:** A worker fleet scales on SQS queue depth: backlog rising past a threshold adds workers *before* latency degrades; a cooldown prevents thrashing as the queue drains.

**Interview angle:** "What do you autoscale on, and what goes wrong?" → pick a leading indicator (queue depth, request rate) over lagging CPU where possible; handle boot latency, flapping (cooldowns), and min/max bounds. Also: "autoscaling the app can overwhelm a non-scaling DB" — a critical caveat.

## Global load balancing and geo-routing

**Why it matters:** Serving a worldwide audience needs traffic distributed across regions, not just instances. Seniors know the DNS/anycast layer above the regional LB.

**Detail:** **Global load balancing** routes users to the best region via **GeoDNS** (resolve to the nearest region's IP), **anycast** (the same IP announced from many locations; the network routes to the closest), or a global LB service. It handles latency-based routing (nearest healthy region), failover (route away from a down region), and weighted routing (canary by region). Below it, each region has its own regional LB over local instances.

**Example:** A user in Europe is geo-routed to the EU region's LB; if the EU region fails health checks, global routing fails them over to the US region — at the cost of higher latency until EU recovers.

**Interview angle:** "How do you route global traffic to the nearest region and fail over regions?" → GeoDNS/anycast/global LB with latency-based routing + health-based regional failover, atop per-region LBs. Connects scaling to multi-region availability (see Availability & Recovery).

## Backpressure, load shedding, and graceful degradation under load

**Why it matters:** Scaling has limits and lag; when demand exceeds capacity *right now*, the system must protect itself instead of collapsing. Seniors design the overload behavior.

**Detail:** When load exceeds capacity faster than autoscaling can respond, controlled degradation beats total failure: **load shedding** (reject/deprioritize low-value requests with `503` to keep critical paths alive), **backpressure** (bounded queues that signal upstream to slow down rather than buffering infinitely into OOM), **concurrency limits** (cap in-flight work), and **graceful degradation** (disable expensive optional features under stress). Combine with circuit breakers so a struggling dependency doesn't cascade.

**Example:** Under a flash-sale spike, the system sheds analytics and recommendation calls (503) and queues checkout with bounded backpressure, keeping the money-making path alive while autoscaling catches up — instead of every request failing.

**Interview angle:** "Traffic spikes 50× instantly — autoscaling can't keep up in time. What happens?" → load shedding + backpressure + concurrency limits + degrading optional features, so critical paths survive. The insight that *autoscaling has lag and you need a self-protection layer beneath it* is a strong senior signal, tying scaling to reliability.

## Consistent hashing

**Why it matters:** The algorithm that makes distributed caches, sharded stores, and hash-based load balancing survive node changes without remapping everything. A staple distributed-scaling question.

**Detail:** Naive `hash(key) % N` remaps *almost every* key when N changes (add/remove a node), causing a cache-wide miss storm or massive data reshuffling. **Consistent hashing** places nodes and keys on a hash ring; a key belongs to the next node clockwise, so adding/removing a node only remaps keys in *one segment* (~1/N of keys), not all of them. **Virtual nodes** (each physical node mapped to many ring points) smooth out uneven distribution and load.

**Example:** A 10-node cache cluster using `% N` loses ~90% of cached entries when one node is added (every key remaps). With consistent hashing, adding the 11th node only moves ~1/11 of keys — the rest stay put, so the cache stays warm.

**Interview angle:** "You add a node to your cache cluster and hit rate collapses — why and fix?" → modulo hashing remaps all keys; use consistent hashing (with virtual nodes) so only ~1/N move. Used by Cassandra, DynamoDB, memcached clients, and L7 hash balancing — naming virtual nodes is the depth signal.

## Queue-based load leveling

**Why it matters:** When demand spikes faster than you can scale, a queue absorbs the burst and lets consumers process at a sustainable rate — a fundamental scaling/resilience pattern.

**Detail:** Instead of every request synchronously hitting the backend, place a **queue** between producers and consumers. Bursts accumulate in the queue (which scales cheaply) while consumers drain it at their steady capacity — decoupling arrival rate from processing rate. This protects the backend from spikes, smooths load, and lets you scale consumers independently. Trade-off: added latency (async) and the queue itself must be monitored (growing backlog = under-capacity signal, and a scaling trigger).

**Example:** An image-processing service can handle 100 jobs/sec; a viral upload spike sends 10,000/sec. A queue buffers the surge and workers drain it at 100/sec (a temporary backlog), instead of the backend collapsing under 100× load. Queue depth then drives worker autoscaling.

**Interview angle:** "Traffic spikes far faster than autoscaling can react — how do you not fall over?" → queue-based load leveling: buffer the burst, process at sustainable rate, scale consumers on queue depth. Connects to async processing (APIs, System Design) and backpressure — the queue *is* the buffer that makes bursty load survivable.

## CQRS and read/write separation

**Why it matters:** Reads and writes often have wildly different scale and shape; separating them lets each scale independently — a key pattern for high-scale read-heavy systems.

**Detail:** **CQRS** (Command Query Responsibility Segregation) splits the write model (commands — normalized, transactional) from the read model (queries — denormalized, optimized for how data is displayed), often in separate stores kept in sync via events. Reads scale out massively on cheap denormalized replicas/projections without contending with writes; writes stay clean and consistent. Cost: complexity and eventual consistency between the write and read sides. Pairs naturally with event sourcing.

**Example:** An e-commerce order service writes normalized orders (command side) and asynchronously projects them into a denormalized "order history" read store optimized for the UI — so millions of history reads never touch or slow the transactional write path.

**Interview angle:** "Reads and writes have very different scale/shape — how do you design for that?" → CQRS: separate read/write models (and stores), synced via events, accepting eventual consistency on the read side. Knowing the eventual-consistency cost and the event-sync mechanism is the senior depth.

## Scaling stateful systems

**Why it matters:** Stateless tiers scale trivially; the real difficulty (and the most interesting scaling questions) is scaling the *stateful* parts. Seniors must articulate why and how.

**Detail:** Stateful systems (databases, stateful caches, WebSocket servers, leader-based services) can't just add interchangeable instances — the state must be **partitioned (sharded)** across nodes, **replicated** for availability, and rebalanced as nodes change, all while preserving consistency. This brings shard-key selection, hot partitions, cross-shard queries/transactions, replication lag, and rebalancing — the genuinely hard problems. The standard playbook: keep services stateless wherever possible and concentrate the unavoidable state in purpose-built systems (sharded DBs, distributed caches) that handle partitioning/replication for you.

**Example:** Scaling 1M concurrent WebSocket connections: the connection state is inherently per-server, so you shard users across servers and use a Redis pub/sub backplane to route messages between them — versus a stateless HTTP tier where you'd just add boxes behind an LB.

**Interview angle:** "Why is scaling the database (or WebSocket layer) harder than the web tier?" → state must be sharded + replicated + rebalanced with consistency, vs interchangeable stateless instances. The strategy — minimize state, push the rest into systems built to partition it — is the senior answer. Connects to sharding/replication (Database) and WebSockets (Networking).

## Scaling the load balancer and the entry tier

**Why it matters:** The load balancer can itself become the bottleneck or SPOF. Seniors know the LB isn't magic — it has limits and needs its own scaling/redundancy.

**Detail:** A single LB has finite throughput/connections and is a SPOF. Scale and harden the entry tier with: **redundant LBs** (active-active or active-passive), **DNS round-robin / GeoDNS** distributing across multiple LB IPs, and **anycast** (the same IP announced from many locations; the network routes to the nearest, giving distribution + failover at the IP layer). For extreme scale, **DSR (direct server return)** lets backends respond directly to clients, bypassing the LB on the return path. The entry tier is a layered hierarchy (DNS → anycast → regional LBs → instances), not one box.

**Example:** A global service uses anycast IPs at the edge (routing users to the nearest PoP and surviving a PoP failure transparently), behind which each region runs redundant L7 load balancers over the instance fleet — no single LB or IP is a chokepoint or SPOF.

**Interview angle:** "Isn't the load balancer itself a single point of failure / bottleneck?" → yes; scale it with redundant LBs + DNS/anycast tiers (and DSR for return-path offload at extreme scale). Recognizing the LB's own limits and the layered entry hierarchy is a strong signal. Connects to global load balancing and DNS (Networking).

## Cell-based architecture and shuffle sharding

**Why it matters:** Beyond raw scale, large systems isolate failure into independent "cells" so one bad tenant or failure can't take everyone down — a sophisticated availability-at-scale pattern (used heavily at AWS).

**Detail:** **Cell-based architecture** partitions the system into independent, full-stack **cells** (each with its own LB, compute, and data), routing each customer/tenant to one cell. A failure (bad deploy, poison workload, overload) is contained to that cell, so the blast radius is `1/number-of-cells` instead of everyone. **Shuffle sharding** assigns each tenant a random *combination* of nodes so that even overlapping tenants rarely share their full set — dramatically reducing the chance one abusive tenant degrades another. Together they bound blast radius and isolate noisy neighbors.

**Example:** A platform with 8 cells routes tenants across them; a poison request that crashes a cell affects only ~1/8 of customers. Shuffle sharding gives each tenant a unique mix of workers so a single overwhelming tenant collides with very few others.

**Interview angle:** "How do you keep one bad tenant or a bad deploy from taking down all customers at scale?" → cell-based architecture (isolated full-stack cells, blast radius = 1/cells) + shuffle sharding (randomized node sets minimize overlap). A high-end answer connecting scaling to blast-radius isolation (Availability, bulkheads).

## Connection management during scaling events

**Why it matters:** Scaling in/out and deploys constantly add and remove instances; mishandling in-flight connections drops user requests. Graceful connection handling is what makes elastic scaling invisible to users.

**Detail:** When the LB removes an instance (scale-in, deploy, health failure), it must **drain connections** — stop sending new requests but let in-flight ones finish within a timeout — and the instance handles **SIGTERM** with graceful shutdown (finish work, close cleanly). On scale-*out*, new instances must pass **readiness** checks (warmed up, dependencies connected) before receiving traffic, or early requests fail. Also mind long-lived connections (WebSockets, HTTP keep-alive) that pin clients to instances being removed — they need reconnection logic. Cleanly managing the connection lifecycle is what makes autoscaling seamless.

**Example:** Autoscaling removes 5 instances at off-peak: the LB drains them (in-flight requests complete over ~30s) while routing new traffic to survivors, and each instance shuts down gracefully on SIGTERM — users notice nothing. Without draining, those 5 instances' in-flight requests would error.

**Interview angle:** "What happens to requests on an instance when autoscaling removes it?" → connection draining + graceful SIGTERM shutdown; new instances gated by readiness on scale-out. Long-lived connections need reconnection handling. Ties scaling to zero-downtime deploys (Hosting) and the readiness-vs-liveness distinction.

---

**Related:** [Database & Storage](#/database-storage) · [Caching & CDN](#/caching-cdn) · [Availability & Recovery](#/availability-recovery) · [Concurrency & Distributed Systems](#/concurrency-distributed) · [System Design](#/system-design)
