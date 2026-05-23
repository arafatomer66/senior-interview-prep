# Availability & Recovery

Keeping the system up, and getting it back fast when (not if) something fails. Senior interviews probe whether you **design for failure as the default**, quantify reliability honestly, and have concrete recovery plans rather than hope.

## High availability and redundancy

**Why it matters:** Availability comes from eliminating single points of failure. The foundational principle behind every HA design.

**Detail:** **High availability (HA)** means the system keeps serving despite component failures, achieved through **redundancy** — no single point of failure (SPOF). Run multiple instances across multiple **Availability Zones**, replicate databases, use redundant load balancers, and ensure any single component can fail without taking the system down. Identify SPOFs explicitly (that one LB? the single primary DB? a shared cache?) and add redundancy or failover for each.

**Example:** App instances across 3 AZs behind a redundant LB, a Multi-AZ database with a standby, and a clustered cache — losing any one instance, AZ, or the primary DB doesn't cause an outage.

**Interview angle:** "How do you make this highly available?" → eliminate SPOFs via redundancy across failure domains (multi-AZ), with automatic failover. The senior move is to *hunt for the SPOF*: "what's the one thing that, if it dies, takes everything down?" — and there's almost always one (often the database or a shared dependency).

## The nines of availability

**Why it matters:** Reliability is quantified in "nines," and seniors must know what each level *actually costs in downtime* — and that more nines get exponentially harder/pricier.

**Detail:** Availability % maps to allowed downtime: **99%** ≈ 3.65 days/year, **99.9%** ("three nines") ≈ 8.77 hours/year, **99.99%** ("four nines") ≈ 52.6 min/year, **99.999%** ("five nines") ≈ 5.26 min/year. Each additional nine costs disproportionately more (redundancy, automation, multi-region). Also: dependencies multiply — a service depending on five 99.9% components has *worse* than 99.9% combined availability.

**Example:** A "five nines" target allows only ~5 minutes of downtime *per year* — requiring automated failover, multi-region, and no manual recovery steps. Most products genuinely need three or four nines, not five.

**Interview angle:** "What does 99.99% availability mean in downtime, and is five nines worth it?" → ~52 min/year for four nines; five nines is exponentially costlier and usually overkill. Bonus: **availability multiplies across dependencies** — a chain of 99.9% services is less reliable than any single one. Knowing the cost curve and dependency math shows calibrated judgment.

## Failover: automatic vs manual

**Why it matters:** Redundancy is useless if switching to the backup is slow or broken. Failover mechanics and their pitfalls are core senior knowledge.

**Detail:** **Failover** redirects to a healthy/standby component when the primary fails. **Automatic** failover (health-check-triggered, e.g., RDS Multi-AZ promoting the standby) minimizes downtime but risks **split-brain** (two nodes both think they're primary → data divergence) — prevented by quorum/fencing. **Manual** failover is safer against false positives but slower (human in the loop). Failover must be *tested regularly* — untested failover often fails when you finally need it (stale config, missing capacity, DNS TTL delays).

**Example:** RDS Multi-AZ auto-promotes the standby on primary failure in ~60–120s. A poorly designed cluster without quorum could split-brain during a network partition, with both halves accepting writes and diverging.

**Interview angle:** "What's split-brain and how do you prevent it?" → two nodes both acting as primary during a partition; prevent with quorum/consensus and fencing. Follow-up: "automatic or manual failover?" → automatic for speed (with safeguards against flapping/split-brain), but *test it* — untested failover is a liability.

## Graceful degradation

**Why it matters:** When a dependency fails, degrading beats a total outage. The instinct to keep core functionality alive while shedding the rest is a senior hallmark.

**Detail:** Design so partial failures cause partial loss of function, not full failure. Identify critical vs non-critical features; when a non-critical dependency fails, disable or fall back (cached/default/empty) for that feature while the core keeps working. Pair with timeouts and circuit breakers so a slow/dead dependency can't drag down the whole request. The opposite — one minor dependency failing everything — is a brittle, tightly-coupled design.

**Example:** If the recommendation service is down, the product page still renders (price, description, add-to-cart) and just omits recommendations. If the rating service is slow, show cached ratings or hide the widget — never block the page.

**Interview angle:** "A non-critical service is down — should the whole page error?" → no; degrade gracefully (omit/fallback the optional part), protected by timeouts + circuit breakers. Tying feature criticality to fallback behavior, rather than treating all dependencies as required, is the senior signal. (Connects to graceful degradation in APIs and load shedding in Scaling.)

## RPO and RTO

**Why it matters:** The two numbers that define your recovery requirements and drive every backup/DR decision. Seniors quantify recovery, not just promise it.

**Detail:** **RPO (Recovery Point Objective)** — maximum acceptable *data loss*, measured in time ("we can lose at most 5 minutes of data") — drives backup frequency and replication strategy. **RTO (Recovery Time Objective)** — maximum acceptable *downtime* to recover ("back up within 1 hour") — drives DR architecture (backup-restore vs warm standby vs active-active). Tighter RPO/RTO costs exponentially more; set them per business need, not aspirationally.

**Example:** A bank ledger needs RPO ≈ 0 (no data loss — synchronous replication) and low RTO (fast failover). An internal analytics tool might accept RPO = 24h (nightly backup) and RTO = 8h (restore from backup) for far less cost.

**Interview angle:** "What RPO and RTO would you design for, and how do they change the architecture?" → define acceptable data loss (RPO → backup/replication frequency) and downtime (RTO → DR pattern), recognizing tighter = costlier. Always *ask for* RPO/RTO before proposing a DR design — assuming them is a junior move.

## Backups and tested restores

**Why it matters:** "We have backups" is a dangerous illusion until a restore has been verified. Untested backups fail exactly when you need them.

**Detail:** Effective backups are: **automated**, **off-site/cross-region** (a backup in the same failure domain dies with the primary), **encrypted**, **retention-policied**, and — critically — **regularly restore-tested**. Combine full backups with continuous WAL/transaction-log archiving for **point-in-time recovery** (restore to any moment, e.g., just before a bad delete). The cardinal rule: an untested backup is not a backup — restores fail for subtle reasons (corruption, missing dependencies, wrong version, incomplete data).

**Example:** A quarterly restore drill spins up last night's backup into an isolated environment and validates data integrity — catching that the backup silently excluded a critical table *before* a real disaster, not during one.

**Interview angle:** "How confident are you that your backups work?" → only as confident as your last *tested restore*; backups must be automated, off-site, encrypted, retained, and restore-drilled, with PITR for granular recovery. The "untested backup = no backup" principle and restore drills separate seniors from box-tickers. (See also Database backups/PITR.)

## Disaster recovery strategies

**Why it matters:** Region-level and catastrophic failures require a deliberate, cost-matched recovery plan. Seniors pick the strategy that fits RPO/RTO and budget. (Cloud specifics in Cloud & Compute.)

**Detail:** DR patterns, cheapest/slowest to costliest/fastest: **Backup & Restore** (restore from backups into a new environment — low cost, high RTO), **Pilot Light** (minimal core always running in the DR region, scale up on failover), **Warm Standby** (a scaled-down full copy running, ready to scale to full), **Multi-site Active-Active** (full capacity in multiple regions serving live traffic — near-zero RTO, highest cost/complexity). IaC makes recreating environments feasible; the data replication approach sets the achievable RPO.

**Example:** A startup uses Backup & Restore across regions (accepts hours of RTO for low cost). A payment platform runs active-active across regions (seconds of RTO, double infrastructure) because downtime is intolerable.

**Interview angle:** "Design DR for this system." → ask RPO/RTO/budget first, then pick: backup-restore / pilot light / warm standby / active-active, justifying with the cost-vs-recovery-speed trade-off. Naming the four tiers and matching one to stated requirements is the senior answer.

## Circuit breakers

**Why it matters:** The pattern that stops a failing dependency from cascading into a system-wide outage. A staple resilience-design question.

**Detail:** A **circuit breaker** wraps calls to a dependency and tracks failures. **Closed** (normal) → calls pass through. After a failure threshold, it trips **Open** → calls **fail fast** (immediately error/fallback without waiting on the dead dependency) for a cooldown — sparing threads and giving the dependency room to recover. Then **Half-Open** → let a few trial calls through; success closes it, failure re-opens. This prevents the resource exhaustion (threads/connections piling up on a hung dependency) that turns one service's failure into everyone's.

**Example:** The payment service starts timing out; without a breaker, every request blocks for 30s, exhausting the thread pool and taking down the whole app. A breaker trips open, fails those calls instantly (with a "try again later" fallback), and the rest of the app stays responsive.

**Interview angle:** "How do you stop one failing dependency from taking down everything?" → circuit breaker (fail fast when open) + timeouts + bulkheads. Explain the closed/open/half-open states and *why* failing fast protects the caller's resources. Connects to timeouts/backpressure in APIs.

## Bulkheads and isolation

**Why it matters:** The complement to circuit breakers — isolating resources so one overloaded component can't sink the others. Shows depth in resilience patterns.

**Detail:** Named after ship compartments, the **bulkhead** pattern partitions resources (thread pools, connection pools, queues) so that exhaustion in one area doesn't starve the rest. Give each dependency or workload class its own pool/quota; if one floods, only its bulkhead fills, and unrelated functionality keeps working. Combine with circuit breakers: bulkheads contain the blast radius, breakers stop the bleeding.

**Example:** Separate thread pools for the (flaky) recommendation service and the (critical) checkout service. A flood of slow recommendation calls exhausts only the recommendation pool; checkout's pool is untouched and keeps serving — instead of one shared pool where recommendations starve checkout.

**Interview angle:** "What's the bulkhead pattern?" → resource isolation (separate pools/quotas per dependency) so one component's exhaustion can't starve the others; pairs with circuit breakers for blast-radius containment. Knowing both patterns and how they complement each other is a strong resilience signal.

## Idempotency and safe recovery

**Why it matters:** Recovery often means retrying or replaying work; without idempotency, recovery itself corrupts data (double-processing). Ties resilience to correctness.

**Detail:** During failures and recovery, operations get retried, messages get redelivered, and jobs get re-run — so processing must be **idempotent** (same effect whether executed once or many times) to avoid double charges, duplicate records, or corrupted state. Achieve it with idempotency keys, dedup tables, conditional writes/upserts, or designing operations to be naturally repeatable. This is what makes "just retry it" a safe recovery strategy rather than a data-corruption risk.

**Example:** A queue redelivers a "charge customer" message after a worker crash mid-processing; an idempotency key (or a unique constraint on the transaction) ensures the customer is charged exactly once despite the duplicate delivery.

**Interview angle:** "Your worker crashes mid-job and the message is redelivered — how do you avoid double-processing?" → idempotent processing (idempotency key / dedup / upsert / conditional write). The link between recovery (retries/replays) and correctness (idempotency) is a sophisticated, high-signal connection. (See APIs and Concurrency for more.)

## Chaos engineering

**Why it matters:** The discipline of *proactively* injecting failure to verify resilience works before real failures expose it. A mark of mature reliability practice.

**Detail:** **Chaos engineering** deliberately injects controlled failures into production (or production-like) systems — killing instances, adding latency, partitioning networks, exhausting resources — to validate that redundancy, failover, timeouts, and degradation actually work as designed. Run as controlled experiments with a hypothesis ("killing one AZ should not cause user-facing errors"), a limited blast radius, and monitoring to abort. It surfaces hidden SPOFs, untested failover, and missing timeouts *on your terms* rather than at 3am.

**Example:** A "GameDay" terminates a random production instance (Netflix's Chaos Monkey) to confirm the system self-heals with no user impact; an experiment adding latency to a dependency verifies the circuit breaker trips and the feature degrades gracefully.

**Interview angle:** "How do you know your failover/HA actually works?" → chaos engineering: controlled failure injection (kill instances, inject latency, partition networks) as hypothesis-driven experiments with limited blast radius. The mindset — "you don't know it's resilient until you've broken it on purpose" — is a strong senior signal, and pairs naturally with the failover-testing point.

## Capacity headroom and failure-domain planning

**Why it matters:** Redundancy only helps if the survivors can absorb the failed component's load. A subtle capacity point that catches people who think "multi-AZ" is automatically safe.

**Detail:** Plan capacity so that losing a failure domain doesn't overload the rest (**N+1**/N+2 redundancy). If three AZs each run at 90% utilization and one fails, the remaining two can't absorb the redistributed load → cascading overload → outage *despite* redundancy. Run each domain at a utilization that leaves room for a peer's failure (e.g., ≤66% across 3 AZs so two can carry three AZs' worth). Apply the same logic to instances, replicas, and connection pools.

**Example:** Three AZs at ≤66% utilization each: lose one, and the other two rise to ~100% — surviving. At 90% each, losing one pushes the survivors past capacity and they fall over too, turning a single-AZ failure into a full outage.

**Interview angle:** "You're multi-AZ but a single AZ failure caused a full outage — how?" → no failure-domain headroom; survivors couldn't absorb the redistributed load (cascading overload). Fix: capacity-plan for N−1 with utilization headroom. This nuance — redundancy without spare capacity isn't real redundancy — is a high-signal senior insight that ties availability to capacity planning.

## Active-active vs active-passive redundancy

**Why it matters:** The two fundamental redundancy topologies, with very different cost, complexity, and recovery-time profiles. Seniors choose based on RTO and budget.

**Detail:** **Active-passive** — one node serves while a standby waits idle, taking over on failure. Simpler (no concurrent-write conflicts), but the standby's capacity sits unused and failover has a delay (detect + promote + redirect). **Active-active** — all nodes serve simultaneously, so you get full capacity utilization and near-instant failover (survivors already handling traffic), but it's harder: concurrent writes risk conflicts, you need conflict resolution / careful partitioning, and capacity must leave headroom to absorb a failed node's load. Active-active also improves latency (serve from multiple locations).

**Example:** RDS Multi-AZ is active-*passive* (standby idle until failover). A globally distributed app running active-active across regions serves users from all regions at once and survives a region loss with no promotion step — but must handle cross-region write conflicts.

**Interview angle:** "Active-active or active-passive?" → passive = simpler, idle standby, failover delay; active = full utilization + fast failover but write-conflict/consistency complexity and needs capacity headroom. Connecting active-active to conflict resolution (eventual consistency) and capacity headroom shows full understanding.

## Quorum and avoiding split-brain

**Why it matters:** The mechanism that lets a redundant cluster agree on who's in charge during a partition — without it, redundancy causes *more* corruption (split-brain), not less.

**Detail:** **Split-brain** is when a network partition leaves two sides each believing they're the active leader, both accepting writes and diverging. The defense is **quorum** — require a majority (⌊N/2⌋+1) of nodes to agree before acting, so at most one side of any partition can have a majority and the minority side steps down (or fences itself). This is why clusters use an **odd number** of nodes (3, 5) — to always have a decisive majority — and why **fencing** (forcibly isolating the old leader, e.g., STONITH) prevents a zombie primary from corrupting data.

**Example:** A 5-node cluster partitions 3-vs-2; the 3-node side has quorum and stays active, the 2-node side loses quorum and stops serving writes — no divergence. A 2-node "cluster" can't form a quorum on either side of a partition, so it either fully stops or risks split-brain (hence odd counts / a witness/tiebreaker node).

**Interview angle:** "How does a cluster avoid two leaders during a network partition?" → quorum (majority required to act) + fencing; use an odd node count so a majority always exists. Directly connects to consensus/Raft (Concurrency) and the failover discussion — naming fencing and the odd-number rule is the depth signal.

## Cascading failures and retry storms

**Why it matters:** The mechanism by which a small, localized failure amplifies into a total outage — the single most important failure mode for seniors to understand and prevent.

**Detail:** A **cascading failure** happens when one component's failure overloads others until the whole system collapses: a slow dependency causes callers' threads to pile up (resource exhaustion) → callers fail → their callers retry → **retry storms** multiply load on the already-struggling component → it can never recover → failure spreads outward. Triggers include retry amplification, lack of timeouts, shared resource exhaustion, and load redistribution after a partial failure overloading survivors. Defenses: **timeouts** (don't pile up on a hung dependency), **circuit breakers** (fail fast), **bulkheads** (isolate resources), **backoff + jitter** on retries, **load shedding**, and capacity headroom. The insidious part: the system often *can't self-recover* even after the root cause clears, because retry load keeps it pinned down.

**Example:** A DB slows slightly → query threads block → the connection pool exhausts → requests fail → clients retry immediately → 3× the load hits the struggling DB → total outage. Even when the DB recovers, the retry storm keeps it saturated until traffic is shed. Timeouts + breaker + backoff/jitter would have contained the original blip.

**Interview angle:** "How does one slow service cause a full outage, and how do you prevent it?" → cascading failure via resource exhaustion + retry amplification; prevent with timeouts, circuit breakers, bulkheads, backoff+jitter, and load shedding. Emphasizing that retry storms prevent self-recovery (and why jitter matters) is a top-tier reliability signal. Connects to timeouts/retries (APIs) and breakers/bulkheads above.

## MTBF, MTTR, and optimizing for recovery

**Why it matters:** Reliability has two levers — failing less often and recovering faster — and seniors know that in distributed systems, *recovery speed* usually matters more than failure prevention.

**Detail:** **MTBF** (Mean Time Between Failures) — how often it breaks. **MTTR** (Mean Time To Recovery) — how long to restore service. **MTTD** (Mean Time To Detect) — how long to even notice. Availability ≈ MTBF / (MTBF + MTTR), so you improve it by raising MTBF *or* lowering MTTR. Since failures are inevitable in complex distributed systems, mature orgs invest heavily in **lowering MTTR/MTTD** (fast detection via good alerting, fast rollback, automated remediation, practiced runbooks) rather than chasing the impossible goal of never failing. Fast, safe rollback is often the single biggest MTTR win.

**Example:** Two teams both have occasional bad deploys (similar MTBF). Team A takes 45 min to notice and manually fix (high MTTD+MTTR); Team B auto-detects in 1 min and one-click rolls back in 2 min — far higher availability despite the same failure rate, purely from faster recovery.

**Interview angle:** "Should you focus on preventing failures or recovering from them?" → both, but in distributed systems prioritize low MTTR/MTTD (fast detect + rollback + auto-remediation) because failure is inevitable; availability ≈ MTBF/(MTBF+MTTR). The "optimize for recovery, not just prevention" mindset is exactly the senior/SRE signal. Connects to fast rollback (Hosting) and alerting (Observability).

## Self-healing and auto-remediation

**Why it matters:** Systems that automatically detect and fix common failures recover faster than any human and free engineers from toil. A hallmark of mature, scalable operations.

**Detail:** **Self-healing** automatically responds to failures without human intervention: orchestrators restart crashed pods and reschedule them off dead nodes; autoscaling replaces unhealthy instances (failing health checks → terminated and recreated from an immutable image); auto-remediation runbooks trigger on alerts (e.g., auto-restart a stuck consumer, auto-clear a full disk, auto-failover a DB). The principle: encode the common manual fixes as automation so the system recovers in seconds, reserving humans for novel problems. Guardrails matter — auto-remediation needs limits (don't infinitely restart-loop, don't mask a real problem) and observability so humans know what it did.

**Example:** Kubernetes detects a pod failing its liveness probe, kills and restarts it, and if the node is dead, reschedules the pod elsewhere — all automatically. An auto-remediation rule restarts a memory-leaking service when it crosses a threshold and pages a human only if it recurs (so the underlying leak still gets fixed).

**Interview angle:** "How do you recover from common failures without waking someone up?" → self-healing (orchestrator restarts/reschedules, autoscaling replaces unhealthy instances) + auto-remediation runbooks, with guardrails (restart limits) and observability so it doesn't silently mask problems. Connects to immutable infra (Hosting) and health checks (Scaling).

## Dead-letter queues and poison-message handling

**Why it matters:** In async/queue-based systems, one un-processable message can block or infinitely retry, jamming the whole pipeline. DLQs are the standard recovery mechanism.

**Detail:** A **poison message** is one a consumer can't process (malformed, references missing data, triggers a bug) — naive at-least-once redelivery retries it forever, blocking the queue or burning resources. The fix: after N failed attempts, move it to a **dead-letter queue (DLQ)** — a separate holding queue for failed messages — so the main queue keeps flowing. The DLQ is then monitored, inspected, and reprocessed (after a fix) or discarded. Pair with idempotent consumers (retries are safe), a max-retry/redelivery limit, and alerting on DLQ depth (a growing DLQ signals a systemic problem).

**Example:** A malformed event repeatedly crashes the order-processing worker; without a DLQ it's redelivered endlessly, blocking all orders behind it. With a DLQ, after 5 failures it's shunted aside, the queue continues, and an alert on DLQ depth prompts an engineer to inspect and (after fixing) replay it.

**Interview angle:** "A bad message keeps crashing your queue consumer — what happens and how do you handle it?" → poison message; cap retries and route to a DLQ (monitored, replayable) so the pipeline isn't blocked, with idempotent consumers. Connects to delivery semantics/idempotency (Concurrency) and queues (System Design).

## Multi-region active-active: the data problem

**Why it matters:** Going multi-region for availability/latency is "easy" for stateless compute but genuinely hard for *data* — the consistency challenges are where senior depth shows.

**Detail:** Running active-active across regions means writes can originate in any region, so you face: **write conflicts** (the same record edited in two regions concurrently — needs conflict resolution: last-write-wins, CRDTs, or app merge), **replication lag** (cross-region latency of 50–150ms means regions are briefly inconsistent), and **data residency/sovereignty** (some data legally can't leave a region). Strategies: **partition by region** (each record has a home region that owns its writes — avoids conflicts), **single-writer-per-record**, or accept eventual consistency with conflict resolution. Truly globally-consistent writes (e.g., Spanner) require special infrastructure (synchronized clocks) and pay a latency cost. Most teams partition data by region rather than allow conflicting global writes.

**Example:** A global app pins each user's data to their home region (writes go there, other regions read a replica) — avoiding cross-region write conflicts entirely while still surviving a region failure (promote a replica) and serving low-latency local reads. Allowing the same user's profile to be written in two regions at once would require CRDT/merge logic instead.

**Interview angle:** "What makes multi-region active-active hard, given stateless compute scales easily?" → the data: write conflicts (need resolution/CRDTs), replication lag/eventual consistency, and data residency; commonly solved by partitioning data by home region (single-writer) rather than allowing global conflicting writes. Connects to CAP, replication, and conflict resolution (Database, Concurrency).

## DR drills, game days, and testing recovery

**Why it matters:** Untested recovery procedures fail when you need them. Seniors treat DR and failover as something you *practice*, not just document — the operational complement to chaos engineering.

**Detail:** Recovery capabilities decay silently — backups develop gaps, failover configs drift, runbooks go stale, and the team forgets the steps. **DR drills / game days** periodically exercise the real procedures: restore a backup into an isolated environment and validate it (proving RPO/RTO are actually met), trigger a failover, or simulate a region loss — measuring whether you hit your targets and surfacing the gaps (missing capacity, stale DNS TTLs, undocumented steps, permissions) *on your schedule* rather than during a real disaster. Game days also build team muscle memory so incident response is practiced, not improvised. This is chaos engineering's planned, larger-scope sibling.

**Example:** A quarterly game day fails over the primary region to DR and runs production traffic there for an hour — discovering the DR region's instance limits were too low and a secret wasn't replicated, *before* a real outage forces the discovery. The restore drill confirms the backup actually restores within the 1-hour RTO.

**Interview angle:** "How do you know your DR plan and failover actually work?" → regular DR drills / game days (test restores, trigger failovers, simulate region loss) that validate RPO/RTO and surface gaps on your terms, plus building team muscle memory. The "untested recovery = no recovery" principle, applied to DR/failover (not just backups), is a strong senior signal. Connects to chaos engineering, tested backups, and runbooks.

---

**Related:** [Load Balancing & Scaling](#/load-balancing-scaling) · [Database & Storage](#/database-storage) · [Concurrency & Distributed Systems](#/concurrency-distributed) · [Cloud & Compute](#/cloud-compute) · [Error Tracking & Logs](#/error-tracking-logs)
