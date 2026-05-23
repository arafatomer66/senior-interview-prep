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
