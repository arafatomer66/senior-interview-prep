# Quick Reference

The numbers and tables a senior is expected to recall on demand — for estimation, debugging, and design rounds. Skim before an interview; memorize the orders of magnitude, not the exact digits.

## Latency numbers every engineer should know

Approximate, order-of-magnitude (the point is the *ratios*, not exact values):

| Operation | Time | Relative |
|---|---|---|
| L1 cache reference | ~1 ns | — |
| Branch mispredict | ~3 ns | — |
| L2 cache reference | ~4 ns | — |
| Mutex lock/unlock | ~17 ns | — |
| Main memory (RAM) reference | ~100 ns | 100× L1 |
| Compress 1 KB (e.g. Zippy) | ~2 µs | — |
| Read 1 MB sequentially from RAM | ~3 µs | — |
| SSD random read | ~16 µs | — |
| Read 1 MB sequentially from SSD | ~50 µs | — |
| Round trip within same datacenter | ~0.5 ms | — |
| Read 1 MB sequentially from disk (HDD) | ~1–2 ms | — |
| Disk seek (HDD) | ~5–10 ms | — |
| Round trip CA ↔ Netherlands | ~150 ms | — |

**Rules of thumb:** memory is ~100× faster than SSD, SSD ~100× faster than HDD seek; **cross-continent RTT (~150ms) dwarfs everything** — chatty protocols die on latency, not bandwidth. Sequential ≫ random for disk.

## Powers of two & data size

| Power | Exact-ish | Name | Bytes |
|---|---|---|---|
| 2¹⁰ | ~1 thousand | KB | 1,024 |
| 2²⁰ | ~1 million | MB | ~1 million |
| 2³⁰ | ~1 billion | GB | ~1 billion |
| 2⁴⁰ | ~1 trillion | TB | ~1 trillion |
| 2⁵⁰ | ~10¹⁵ | PB | ~1 quadrillion |

**Estimation helpers:** ~**86,400 s/day ≈ 10⁵**. So **1 M requests/day ≈ 12 QPS**; **1 B requests/day ≈ 12k QPS**. ASCII char ≈ 1 byte; UUID ≈ 16 bytes; typical row ≈ hundreds of bytes. Apply a **peak factor of 2–10×** over average for spiky traffic.

## Availability "nines" → downtime

| Availability | Downtime / year | Downtime / month | Downtime / day |
|---|---|---|---|
| 99% (two nines) | 3.65 days | 7.3 hours | 14.4 min |
| 99.9% (three nines) | 8.77 hours | 43.8 min | 1.44 min |
| 99.95% | 4.38 hours | 21.9 min | 43 s |
| 99.99% (four nines) | 52.6 min | 4.4 min | 8.6 s |
| 99.999% (five nines) | 5.26 min | 26 s | 864 ms |

**Note:** availability **multiplies** across hard dependencies — a service relying on five independent 99.9% components is worse than 99.9% overall. Each extra nine costs disproportionately more.

## Big-O complexity

| Notation | Name | Example |
|---|---|---|
| O(1) | constant | hashmap lookup, array index |
| O(log n) | logarithmic | binary search, balanced BST/B-tree op |
| O(n) | linear | scan, single loop |
| O(n log n) | linearithmic | efficient comparison sorts (merge/quick/heap) |
| O(n²) | quadratic | nested loops, naive pair comparison |
| O(2ⁿ) | exponential | naive subsets / brute-force combinatorics |
| O(n!) | factorial | permutations / brute-force TSP |

**Data-structure ops (average):** array index O(1) / search O(n); hashmap insert/lookup O(1) avg, O(n) worst; balanced BST O(log n); heap peek O(1), insert/extract O(log n); BFS/DFS O(V+E). **Input-size hints:** n ≤ ~20 → O(2ⁿ)/backtracking OK; n ≤ ~500 → O(n³); n ≤ ~10⁴ → O(n²); n ≤ ~10⁶ → O(n log n) or O(n); n > 10⁸ → O(log n)/O(1).

## HTTP status codes

| Code | Meaning | Use |
|---|---|---|
| 200 OK / 201 Created / 204 No Content | success | GET / POST-create / DELETE-no-body |
| 301 / 302 / 304 | moved permanently / found (temp) / not modified | redirects; 304 = cache validators (ETag) hit |
| 400 Bad Request | malformed/invalid input | validation failure |
| 401 Unauthorized | **not authenticated** | missing/invalid credentials |
| 403 Forbidden | **authenticated but not allowed** | authorization failure |
| 404 / 410 | not found / gone | missing now / intentionally removed |
| 409 Conflict | state conflict | duplicate, version conflict |
| 422 Unprocessable | semantically invalid | well-formed but fails business rules |
| 429 Too Many Requests | rate limited | + `Retry-After` |
| 500 Internal Server Error | unhandled server error | bug/exception |
| 502 / 503 / 504 | bad gateway / unavailable / gateway timeout | upstream bad / overloaded-or-down / upstream timed out |

**401 vs 403:** 401 = who are you? (authentication). 403 = you can't do that (authorization). **502 vs 503 vs 504:** upstream returned garbage / service is down or overloaded / upstream took too long.

## HTTP methods

| Method | Safe | Idempotent | Cacheable | Use |
|---|---|---|---|---|
| GET | ✅ | ✅ | ✅ | read |
| HEAD | ✅ | ✅ | ✅ | headers only |
| POST | ❌ | ❌ | rarely | create / non-idempotent action |
| PUT | ❌ | ✅ | ❌ | replace |
| PATCH | ❌ | ❌ | ❌ | partial update |
| DELETE | ❌ | ✅ | ❌ | remove |

**Idempotent (GET/PUT/DELETE) → safe to retry. POST is not → use an idempotency key to retry safely.**

## SQL isolation levels & anomalies

| Level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| Read Uncommitted | possible | possible | possible |
| Read Committed *(Postgres default)* | prevented | possible | possible |
| Repeatable Read *(MySQL/InnoDB default)* | prevented | prevented | possible* |
| Serializable | prevented | prevented | prevented |

*InnoDB's Repeatable Read prevents most phantoms via gap locks. Higher isolation = more correctness, less concurrency. Also watch **lost update** and **write skew** under weaker levels — fix with `SELECT ... FOR UPDATE`, a version column, or Serializable.

## CAP quick recall

During a **network partition**, choose: **CP** (stay consistent, reject/err — banking, inventory) or **AP** (stay available, risk stale/conflicting — feeds, carts). Partition tolerance isn't optional in a distributed system, so it's C-vs-A *when partitioned*. **PACELC:** else (no partition), trade **latency vs consistency**.

## Caching patterns & failure modes

| Pattern | Behavior |
|---|---|
| Cache-aside | app reads cache → miss → DB → populate (most common) |
| Read-through | cache loads from DB on miss transparently |
| Write-through | write cache + DB synchronously (consistent, slower writes) |
| Write-behind | write cache, async flush to DB (fast, durability risk) |
| Write-around | write DB only, cache fills on read |

**Failure modes:** **stampede/thundering herd** (one hot key expires → flood; fix: lock/coalesce, stale-while-revalidate, TTL jitter). **Avalanche** (many keys expire at once; fix: TTL jitter). **Penetration** (queries for nonexistent keys; fix: cache negatives + Bloom filter). **Eviction:** LRU (recency) / LFU (frequency). Hashed-asset URL → `Cache-Control: immutable, max-age=1yr`; HTML → `no-cache` + ETag.

## Rate-limiting algorithms

| Algorithm | Bursts? | Notes |
|---|---|---|
| Token bucket | yes (up to capacity) | most common; capacity = burst, refill = rate |
| Leaky bucket | no (smooths output) | constant output rate, drops on overflow |
| Fixed window | yes (boundary 2× burst) | simplest; boundary-burst flaw |
| Sliding window log | exact | memory-heavy (stores timestamps) |
| Sliding window counter | near-exact | weighted approximation; common in prod |

Distributed → shared atomic state (Redis Lua). Over limit → **429 + `Retry-After`**. Per-key for fairness, per-IP for anonymous (NAT/rotation caveats).

## Load-balancing algorithms

Round-robin (uniform), weighted RR (capacity), least-connections (variable durations), least-response-time (latency), IP/consistent-hash (affinity, minimal remap on node change). **L4** = transport (IP/port, fast, content-blind); **L7** = HTTP-aware (path/header routing, TLS termination).

## Recovery objectives

**RPO** (Recovery Point Objective) = max acceptable **data loss** (drives backup/replication frequency). **RTO** (Recovery Time Objective) = max acceptable **downtime** (drives DR pattern). DR tiers cheapest→fastest: **Backup & Restore → Pilot Light → Warm Standby → Active-Active**. **MTBF** (between failures), **MTTR** (to recover), **MTTD** (to detect); availability ≈ MTBF / (MTBF + MTTR).

## Estimation worked example

> "Design Twitter — estimate it." 100M DAU × 10 reads/day = **1B reads/day** ÷ 86,400 ≈ **~12k QPS avg** → **~50–100k QPS peak** (×5–8). Writes: say 100M tweets/day ÷ 86,400 ≈ **~1.2k writes/sec**. Storage: 100M tweets/day × ~300 bytes × 365 × 5 yr ≈ **~55 TB** of tweet text (media separate, in object storage). Conclusion: read-heavy, multi-server, cached, sharded — *not* a single box. The arithmetic *drives* the design.

---

**Related:** [System Design](#/system-design) · [System Design Playbook](#/system-design-playbook) · [Database & Storage](#/database-storage) · [Availability & Recovery](#/availability-recovery)
