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
