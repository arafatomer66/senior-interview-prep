# Concurrency & Distributed Systems

The hardest category: reasoning about things happening at the same time, on the same machine (concurrency) and across machines that can fail and disagree (distributed systems). Senior interviews probe whether you understand **why concurrent and distributed correctness is genuinely hard** and the patterns that tame it.

## Concurrency vs parallelism

**Why it matters:** Constantly conflated. Getting the distinction right is a basic competency check.

**Detail:** **Concurrency** = *dealing with* many things at once (structure — interleaving tasks, making progress on multiple things, even on one core). **Parallelism** = *doing* many things at once (execution — literally simultaneous, requires multiple cores). You can have concurrency without parallelism (a single-threaded event loop interleaving I/O) and parallelism is one way to execute concurrent work. Concurrency is about composition/coordination; parallelism is about hardware-level simultaneity.

**Example:** Node's single-threaded event loop is *concurrent* (juggles thousands of connections) but not *parallel* (one core). A multi-threaded program crunching numbers on 8 cores is parallel. Goroutines provide concurrency that the Go runtime *may* execute in parallel.

**Interview angle:** "Concurrency vs parallelism?" → concurrency = managing multiple tasks (structure/interleaving); parallelism = simultaneous execution (multiple cores). The "single-threaded but concurrent" example (event loop) cements that you understand the difference.

## Race conditions and data races

**Why it matters:** The fundamental concurrency bug — nondeterministic, hard to reproduce, and a frequent source of production corruption. Seniors must recognize and prevent them.

**Detail:** A **race condition** is when correctness depends on the unpredictable timing/interleaving of concurrent operations. A **data race** specifically is concurrent unsynchronized access to shared mutable state where at least one is a write. The classic is **read-modify-write** without atomicity: two threads read a counter (5), each increment (6), each write — final value 6 instead of 7 (a **lost update**). Prevent with synchronization (locks, atomics) or by avoiding shared mutable state (immutability, message passing, confinement).

**Example:** Two requests both read `balance = 100`, both subtract 30, both write `70` — but two withdrawals happened; the balance should be `40`. The read-modify-write wasn't atomic. An atomic decrement or a lock (or a DB `UPDATE ... WHERE`) fixes it.

**Interview angle:** "What's a race condition and how do you prevent it?" → timing-dependent correctness over shared mutable state (lost-update example); prevent via atomicity/locks or eliminating shared mutability. The non-atomic read-modify-write example is the canonical illustration. Connects to optimistic/pessimistic locking (Database).

## Locks, mutexes, and synchronization

**Why it matters:** The primary tool for protecting shared state — and a source of its own problems (deadlock, contention). Seniors know the tools and their costs.

**Detail:** A **mutex/lock** enforces mutual exclusion (one thread in the critical section at a time). Variants: **read-write locks** (many readers OR one writer — better for read-heavy data), **semaphores** (limit N concurrent accessors), **spinlocks** (busy-wait, for very short critical sections). Costs: **contention** (threads waiting serialize and kill parallelism), overhead, and the risk of deadlock/priority inversion. Keep critical sections small; prefer lock-free/atomic operations or immutable data where possible.

**Example:** A read-write lock on a rarely-updated config cache lets many threads read concurrently while a write briefly excludes all — far better throughput than a plain mutex that serializes even reads.

**Interview angle:** "How do you protect shared state, and what's the cost?" → mutex/RW-lock/semaphore, but watch contention (serialization defeats parallelism) and deadlock. Knowing that *over-locking* serializes everything (negating multi-core benefit) and that read-write locks help read-heavy cases shows real depth.

## Deadlock, livelock, and starvation

**Why it matters:** The classic failure modes of lock-based concurrency. Knowing the four deadlock conditions and prevention is a staple senior question.

**Detail:** **Deadlock** — two+ threads each hold a lock the other needs, waiting forever. Requires all four **Coffman conditions**: mutual exclusion, hold-and-wait, no preemption, and circular wait. Break any one to prevent it — most practically by enforcing a **global lock ordering** (always acquire locks in the same order → no circular wait), or using timeouts/try-lock. **Livelock** — threads keep responding to each other and make no progress (busy but stuck). **Starvation** — a thread never gets the resource (unfair scheduling).

**Example:** Thread A locks account1 then waits for account2; Thread B locks account2 then waits for account1 → deadlock. Fix: always lock accounts in a fixed order (e.g., by ID ascending), so both grab the lower ID first — no circular wait.

**Interview angle:** "What causes deadlock and how do you prevent it?" → the four Coffman conditions; break circular wait via consistent lock ordering (or timeouts/try-lock). The lock-ordering fix and the transfer-between-accounts example are exactly what they want. Bonus: distinguishing deadlock from livelock/starvation.

## Atomic operations and memory models

**Why it matters:** Lock-free coordination and the subtle reality that modern CPUs/compilers reorder operations. A depth topic that separates strong systems engineers.

**Detail:** **Atomic operations** (compare-and-swap/CAS, atomic increment) complete indivisibly without locks — the building blocks of lock-free data structures and the basis of optimistic concurrency. **Memory models** define visibility/ordering guarantees: CPUs and compilers **reorder** instructions and cache writes, so without proper synchronization (memory barriers, `volatile`/atomics with the right ordering), one thread may not see another's writes, or see them out of order. This is why "it worked in testing" concurrency bugs are so insidious.

**Example:** **CAS** powers an optimistic counter: read value, compute new, atomically swap only if it hasn't changed; on failure, retry. Without a memory barrier, a flag set by one thread might never become visible to another spinning on it (it reads a stale cached copy).

**Interview angle:** "What's compare-and-swap / why are atomics useful?" → indivisible RMW enabling lock-free coordination + optimistic concurrency. Bonus: instruction/memory reordering means you need atomics/barriers for visibility — naming that the hardware reorders is an advanced signal. Connects to optimistic locking (Database).

## The CAP theorem (distributed)

**Why it matters:** The foundational distributed-systems trade-off. Frequently misstated; precise framing signals real understanding. (Also in Database.)

**Detail:** In a distributed system, during a **network partition (P)** you must choose **consistency (C)** — every node sees the same data, reject requests that can't guarantee it — or **availability (A)** — every request gets a response, possibly stale. Since partitions are unavoidable, the real choice is **CP** vs **AP** *when partitioned*. **PACELC** extends it: *else* (no partition), trade **latency vs consistency**. The misconception "pick 2 of 3" is wrong — P isn't optional.

**Example:** During a partition, a **CP** system (e.g., a strongly-consistent store) refuses writes it can't safely replicate (stays correct, sacrifices availability); an **AP** system (e.g., Dynamo/Cassandra) keeps accepting writes on both sides and reconciles later (stays available, risks conflicts).

**Interview angle:** "Explain CAP." → during a partition, choose consistency or availability (not "2 of 3" — partition tolerance is mandatory). Bonus: PACELC's latency-vs-consistency trade-off when there's *no* partition, which is the more common everyday decision.

## Consensus (Paxos, Raft)

**Why it matters:** Getting distributed nodes to *agree* despite failures is the hard core of distributed systems — behind leader election, replicated logs, and coordination services. Seniors should know the problem and that Raft solves it understandably.

**Detail:** **Consensus** = multiple nodes agreeing on a single value/order even with failures and message delays. **Paxos** is the seminal (notoriously hard-to-understand) algorithm; **Raft** achieves the same with an understandable design: elect a **leader** (via randomized election timeouts), the leader appends entries to a **replicated log**, and an entry commits once a **majority (quorum)** acknowledges. A majority quorum ensures any two quorums overlap, preventing divergent decisions. Consensus tolerates minority failures (need ⌊N/2⌋+1 alive). Used by etcd, Consul, ZooKeeper, and replicated databases.

**Example:** A 5-node Raft cluster keeps working if 2 nodes fail (3 = majority remain). When the leader dies, a follower times out, starts an election, and a new leader is chosen once a majority votes for it — preserving a single consistent log.

**Interview angle:** "How do distributed nodes agree on a leader / a value?" → consensus via Raft/Paxos: leader election + majority-quorum replicated log; tolerates a minority of failures. Knowing *why a majority quorum works* (overlap prevents split decisions) and that you need an odd number / N/2+1 is the senior depth. Connects to split-brain prevention (Availability).

## Eventual consistency and conflict resolution

**Why it matters:** The consistency model behind most highly-available distributed stores. Seniors must understand how divergent replicas reconcile.

**Detail:** **Eventual consistency** — replicas may temporarily diverge but converge once writes stop propagating. The hard part is **conflict resolution** when concurrent writes to different replicas disagree: strategies include **last-write-wins** (simple, but loses data and needs synced clocks), **version vectors / vector clocks** (detect concurrency vs causality), application-level merge, or **CRDTs** (data types mathematically guaranteed to merge conflict-free regardless of order). Anti-entropy / read-repair / Merkle trees reconcile replicas in the background.

**Example:** A shopping cart on an AP store gets items added on two partitioned replicas; on reconciliation, last-write-wins would drop one addition, so Dynamo-style systems **merge** (union) the carts — or use a CRDT set so both additions survive automatically.

**Interview angle:** "Two replicas took conflicting writes during a partition — how do you resolve it?" → LWW (lossy), vector clocks (detect causality), app merge, or CRDTs (conflict-free by construction). The shopping-cart merge example and naming CRDTs are strong signals. Connects to replication (Database).

## Idempotency and delivery semantics (exactly/at-least/at-most-once)

**Why it matters:** "Exactly-once delivery" is largely a myth over an unreliable network; understanding the real options and how idempotency rescues correctness is essential distributed knowledge. (Also in APIs, Availability.)

**Detail:** **At-most-once** — may lose messages, never duplicates (fire-and-forget). **At-least-once** — never loses, may duplicate (retry until acked — the common, practical choice). **Exactly-once delivery** is effectively impossible over an unreliable network (the two-generals problem) — but **exactly-once *processing*** is achievable by combining at-least-once delivery with **idempotent consumers** (dedup by message ID, idempotency keys, conditional writes) so duplicates have no effect. "Exactly-once" systems (Kafka) achieve it via idempotent producers + transactional offsets, not by magic delivery.

**Example:** A payment queue uses at-least-once delivery (so nothing is lost) plus an idempotency key on each charge, so a redelivered message after a worker crash doesn't double-charge — the effect is exactly-once *processing* despite duplicate delivery.

**Interview angle:** "Can you guarantee exactly-once delivery?" → not delivery over an unreliable network; achieve exactly-once *processing* via at-least-once + idempotent/dedup'd consumers. Debunking the exactly-once-delivery myth and pivoting to idempotency is a high-signal senior answer.

## The two-generals and Byzantine generals problems

**Why it matters:** The theoretical impossibility results that explain *why* distributed agreement is fundamentally hard. Cited to show you understand the limits, not just the tools.

**Detail:** **Two Generals** — two parties communicating over a lossy channel can never be *certain* they've reached agreement (each ack needs an ack, infinitely) — proving guaranteed coordination over unreliable links is impossible, which is why we settle for at-least-once + idempotency. **Byzantine Generals** — agreement when some nodes may be *malicious/arbitrary* (not just crash); solvable only with enough honest nodes (BFT consensus needs > 2/3 honest), relevant to blockchains and adversarial environments. Crash-fault consensus (Raft) assumes nodes fail by stopping, not by lying.

**Example:** Two-generals is why "did the payment go through?" can't be answered with certainty over a flaky network — hence idempotency + reconciliation. Byzantine fault tolerance is why blockchains tolerate malicious participants (PBFT, proof-of-work/stake) at the cost of needing a supermajority of honest nodes.

**Interview angle:** "Why can't you guarantee agreement over an unreliable network?" → two-generals impossibility (hence idempotency/retries instead of certainty). Bonus: Byzantine vs crash faults (Raft handles crash-stop; BFT handles malicious nodes, needing >2/3 honest). Citing these shows theoretical grounding.

## Distributed transactions, 2PC, and sagas

**Why it matters:** Maintaining atomicity across services/databases is a core microservices problem. Knowing why classic 2PC is avoided and what replaces it is senior-level.

**Detail:** **Two-Phase Commit (2PC)** — a coordinator asks all participants to *prepare*, then *commit* if all agree; gives atomicity but **blocks** (participants hold locks awaiting the coordinator) and the coordinator is a SPOF — so it scales poorly and is avoided in microservices. The modern alternative is the **Saga pattern**: a sequence of local transactions, each with a **compensating action** to undo on failure (e.g., refund if a later step fails) — giving eventual consistency without distributed locks. Sagas are choreographed (events) or orchestrated (a coordinator service).

**Example:** An order spanning payment, inventory, and shipping services: instead of 2PC, a saga charges payment, reserves inventory, books shipping — and if shipping fails, runs compensations (release inventory, refund payment). No service holds a cross-service lock.

**Interview angle:** "How do you keep a transaction atomic across microservices?" → avoid 2PC (blocking + coordinator SPOF); use the saga pattern (local transactions + compensating actions, eventual consistency). Knowing *why* 2PC is shunned (blocking, locks held across the network, coordinator failure) is the discriminator. Connects to event-driven design (APIs, System Design).

## Clocks, ordering, and logical time

**Why it matters:** "Just use timestamps" fails in distributed systems because clocks drift and disagree. Understanding logical ordering is a hallmark of distributed-systems literacy.

**Detail:** Physical clocks on different machines **drift** and aren't perfectly synced (NTP only bounds skew), so wall-clock timestamps can't reliably order events across nodes (a "later" event may have an earlier timestamp). **Logical clocks** capture causality instead: **Lamport timestamps** give a total order consistent with causality (but can't tell concurrent from causal); **vector clocks** detect whether two events are causally related or truly concurrent. Google's **TrueTime** (Spanner) uses GPS/atomic clocks with bounded uncertainty to order globally — at hardware cost.

**Example:** Two nodes both write "set status"; node B's clock is 200ms ahead, so its later-arriving write has an *earlier* timestamp — last-write-wins by wall clock picks the wrong winner. Vector clocks reveal the writes were concurrent (a real conflict to resolve), and Lamport clocks give a consistent total order.

**Interview angle:** "Why not just use timestamps to order events across servers?" → clock drift/skew makes wall-clock ordering unreliable; use logical clocks (Lamport/vector) for causality, or TrueTime for bounded global ordering. Knowing vector clocks distinguish concurrent vs causal events is a strong senior-level signal. Connects to conflict resolution above.

## Thread pools and bounded executors

**Why it matters:** Spawning a thread per task doesn't scale (threads are expensive) and unbounded concurrency causes resource exhaustion. Thread pools are the standard control, and their sizing/queueing is a real production concern.

**Detail:** A **thread pool** reuses a fixed set of worker threads to execute queued tasks, amortizing thread-creation cost and **bounding concurrency** so you don't exhaust memory/CPU. Sizing: CPU-bound work ≈ number of cores; I/O-bound work can run more (threads mostly wait). The pool's **task queue** must be **bounded** — an unbounded queue hides overload (tasks pile up, latency explodes, eventual OOM) instead of applying backpressure. When the queue is full, a **rejection policy** (reject/caller-runs/drop) decides what happens, turning silent overload into explicit backpressure.

**Example:** A web server with a fixed pool of 200 threads and a bounded queue: under a spike, excess requests are rejected fast (429/503) rather than queuing unboundedly until the server OOMs. An unbounded queue would accept everything, latency would climb to minutes, and the server would eventually crash.

**Interview angle:** "Why use a thread pool with a *bounded* queue instead of unlimited threads/queue?" → bound concurrency to avoid resource exhaustion; a bounded queue + rejection policy turns overload into explicit backpressure instead of OOM. Sizing (cores for CPU-bound, more for I/O-bound) and the unbounded-queue trap are the senior signals. Connects to backpressure/load shedding (Scaling).

## Producer-consumer and blocking queues

**Why it matters:** The fundamental pattern for decoupling work rates between threads (and the in-process analog of message queues). Appears constantly in concurrent design.

**Detail:** The **producer-consumer** pattern has producers put work onto a shared **queue** and consumers take from it, decoupling their rates and smoothing bursts. A **blocking queue** (bounded) provides built-in backpressure: producers block when it's full, consumers block when it's empty — naturally throttling fast producers to the consumers' pace. This is the in-memory version of queue-based load leveling, and gets the synchronization right for you (no manual locks). It's how thread pools, logging pipelines, and stream processors are structured internally.

**Example:** A log shipper: app threads (producers) push log events onto a bounded blocking queue; a background thread (consumer) batches and ships them. If shipping slows, the queue fills and producers briefly block (backpressure) rather than buffering unboundedly into OOM — or the policy drops low-priority logs.

**Interview angle:** "How do you safely hand work between threads at different rates?" → producer-consumer with a bounded blocking queue (built-in backpressure: block-when-full/empty), the in-process analog of a message queue. Knowing the *bounded* queue provides backpressure (vs unbounded → OOM) ties it to thread pools and queue-based load leveling.

## Futures, promises, and async/await

**Why it matters:** The modern model for composing asynchronous work without callback hell or blocking threads. Senior fluency in async is expected, along with its pitfalls.

**Detail:** A **future/promise** represents a value that will be available later; you attach continuations or `await` it. **async/await** is syntactic sugar making async code read sequentially while not blocking the underlying thread (the runtime suspends the coroutine and frees the thread to do other work until the awaited result is ready). This is how event-loop runtimes (Node, Python asyncio) handle massive I/O concurrency on few threads. Pitfalls: **blocking inside async code** (a synchronous/CPU-bound call stalls the event loop or starves the pool), forgetting to `await` (fire-and-forget bugs, unhandled rejections), and mixing blocking and async carelessly.

**Example:** `await Promise.all([fetchA(), fetchB()])` runs two I/O calls concurrently on one thread (overlapping their wait time), versus awaiting them sequentially (additive latency). But a CPU-heavy `JSON.parse` of a huge payload inside an async handler blocks Node's event loop, stalling *all* concurrent requests — offload it to a worker.

**Interview angle:** "How does async/await give concurrency without many threads, and what breaks it?" → suspends on I/O and frees the thread (event-loop model), giving high I/O concurrency cheaply; breaks when you do blocking/CPU-bound work inside it (stalls the loop) — offload to workers. Connects to the event loop (Frontend) and concurrency models (APIs).

## The actor model and message passing

**Why it matters:** A fundamentally different concurrency approach — avoid shared mutable state entirely — underlying Erlang/Akka and resilient distributed systems. Shows breadth beyond locks.

**Detail:** In the **actor model**, the unit of concurrency is an **actor**: an isolated entity with private state that communicates *only* by sending immutable **messages** to other actors' mailboxes, processing one message at a time. Because no state is shared, there are **no locks, races, or deadlocks** from shared memory — concurrency bugs shift to message ordering/delivery. Actors are cheap (millions of them), location-transparent (an actor can be local or on another node — natural distribution), and support supervision hierarchies for fault tolerance ("let it crash" + supervisor restarts). This is "share nothing, communicate by messages," the opposite of "share memory, coordinate with locks."

**Example:** WhatsApp (Erlang) handles millions of concurrent connections as lightweight actors/processes, each owning one connection's state, communicating by messages — no shared-memory locking. A crashing actor is isolated and restarted by its supervisor without taking down others.

**Interview angle:** "What's an alternative to lock-based shared-state concurrency?" → the actor model: isolated state + message passing (no shared memory → no races/deadlocks), cheap and location-transparent (natural distribution), with supervision for fault tolerance. Contrasting "share memory + locks" vs "share nothing + messages" is the senior framing. Connects to Go channels (CSP) and message queues.

## Immutability and shared-nothing

**Why it matters:** The simplest way to win at concurrency is to have nothing to synchronize. Seniors prefer eliminating shared mutable state over guarding it with locks.

**Detail:** Most concurrency bugs come from **shared mutable state**. Remove the sharing or the mutability and the bugs disappear: **immutable data** can be read by any number of threads with zero synchronization (no writer to race with); **thread confinement** keeps state owned by one thread; **copy-on-write** and persistent data structures give safe sharing without locks; **shared-nothing** architectures (each worker owns its own state, coordinate by messages) avoid contention entirely. The principle: don't reach for a lock to protect shared mutable state if you can instead make it immutable or unshared.

**Example:** A config object that's replaced wholesale (immutable + atomic reference swap) lets thousands of threads read it lock-free; updating publishes a new immutable object rather than mutating the shared one in place — no read lock, no torn reads, no race.

**Interview angle:** "How do you avoid concurrency bugs without drowning in locks?" → eliminate shared mutable state: immutability (lock-free reads), thread confinement, copy-on-write, shared-nothing + message passing. The mindset — "the best lock is the one you don't need" — is a strong senior signal. Connects to functional/immutable approaches and the actor model.

## Amdahl's law and the limits of parallelism

**Why it matters:** Adding cores has diminishing returns bounded by the serial fraction. Knowing this prevents the naive "just parallelize it / add more cores" answer.

**Detail:** **Amdahl's law**: the maximum speedup from parallelism is capped by the **serial (non-parallelizable) portion** of the work. If 10% must run serially, even infinite cores give at most 10× speedup — the serial 10% dominates. Real systems also pay **coordination overhead** (synchronization, contention, communication) that can make *more* threads *slower* past a point. **Gustafson's law** offers a more optimistic view for problems that grow with capacity. The lesson: identify and minimize the serial bottleneck; throwing cores at a workload with a large serial fraction or heavy lock contention yields little.

**Example:** A job that's 95% parallelizable caps at ~20× speedup no matter how many cores (the 5% serial part is the ceiling). And a hot lock in the "parallel" section can serialize threads so adding cores increases contention and *reduces* throughput — the opposite of intent.

**Interview angle:** "Will adding more cores/threads keep making this faster?" → no — Amdahl's law caps speedup at the serial fraction, and coordination/contention overhead can make more threads slower; find and shrink the serial bottleneck. Citing Amdahl's law and the contention-makes-it-slower point is a strong signal. Connects to lock contention (above) and scaling limits.

## Distributed locks and fencing tokens

**Why it matters:** Coordinating exclusive access *across machines* is far harder than an in-process mutex, and the naive approaches are subtly broken. A favorite senior distributed-systems probe.

**Detail:** A **distributed lock** (via Redis, ZooKeeper, etcd) grants one node exclusive access across a cluster — but it's fraught: the lock holder can pause (GC, network delay) past the lock's expiry, the lock auto-releases, another node acquires it, and now *two* nodes act simultaneously. **Redlock** (multi-node Redis locking) is debated/criticized for exactly these timing assumptions. The robust fix is **fencing tokens**: the lock service issues a monotonically increasing token with each grant; the protected resource rejects any write carrying an older token than it's already seen — so a stalled old holder's late write is rejected even if it still "thinks" it holds the lock. Locks alone aren't safe without fencing.

**Example:** Node A acquires a lock and pauses for a GC longer than the lock TTL; the lock expires, Node B acquires it (token 34) and writes. Node A resumes (still thinking it holds the lock, token 33) and tries to write — the storage rejects it because it's already seen token 34. Without fencing tokens, A's stale write would corrupt the data.

**Interview angle:** "What's the danger with distributed locks, and how do you make them safe?" → a holder can stall past expiry → two holders; fencing tokens (monotonic, resource rejects stale tokens) prevent the late write from a stalled holder. Knowing Redlock's controversy and that *fencing tokens* (not the lock alone) provide safety is a high-end distributed-systems signal. Connects to consensus and idempotency.

## Quorum reads/writes and coordination services

**Why it matters:** How leaderless distributed databases tune the consistency/availability trade-off, and how clusters coordinate. Core mechanics behind Dynamo-style stores and systems like ZooKeeper/etcd.

**Detail:** In leaderless replication (Dynamo, Cassandra) with N replicas, you choose **W** (replicas that must ack a write) and **R** (replicas read from). If **R + W > N**, read and write sets overlap, guaranteeing a read sees the latest write (strong-ish consistency); tuning them trades consistency vs availability vs latency (e.g., W=1 for fast writes but weaker consistency, or W=N for durability but low write availability). **Coordination services** (**ZooKeeper**, **etcd**, Consul) provide consensus-backed primitives — leader election, distributed locks, config, service discovery, membership — so applications don't reimplement consensus; they're the reliable "source of truth for cluster state" (etcd backs Kubernetes).

**Example:** A Cassandra cluster with N=3 using R=2, W=2 (R+W=4>3) guarantees read-your-writes consistency since any read quorum overlaps any write quorum by at least one node. Kubernetes stores all cluster state in etcd, relying on its Raft-backed consensus for a consistent, fault-tolerant control plane.

**Interview angle:** "How do leaderless stores get consistency, and what's R+W>N?" → quorum reads/writes; R+W>N forces read/write set overlap so reads see the latest write, with R and W tuning the consistency/availability/latency trade-off. Bonus: coordination services (ZooKeeper/etcd) for consensus-backed locks/election/membership (etcd backs k8s). Connects to consensus, CAP, and replication (Database).

---

**Related:** [Database & Storage](#/database-storage) · [Availability & Recovery](#/availability-recovery) · [APIs & Backend Logic](#/apis-backend) · [System Design](#/system-design)
