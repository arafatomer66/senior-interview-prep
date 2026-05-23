# Database & Storage

Where the truth lives. Senior database questions are about **correctness under concurrency, performance at scale, and the trade-offs between consistency, availability, and cost**. The database is usually the hardest thing to scale and the easiest to corrupt.

## ACID

**Why it matters:** The guarantees that let you reason about correctness. Misunderstanding them causes data corruption, lost money, and impossible-to-reproduce bugs.

**Detail:** **Atomicity** — a transaction is all-or-nothing. **Consistency** — it moves the DB from one valid state to another (constraints hold). **Isolation** — concurrent transactions don't see each other's partial work (degree set by isolation level). **Durability** — once committed, it survives crashes (via write-ahead log + fsync). These are what relational DBs give you and what many NoSQL stores relax.

**Example:** Transferring money: debit A and credit B must both happen or neither (atomicity); the total must stay constant (consistency); a concurrent reader mustn't see only the debit (isolation); after commit it survives a power loss (durability).

**Interview angle:** "What does ACID actually guarantee?" Don't just expand the acronym — explain each with the money-transfer example and which property each isolation level weakens.

## Isolation levels and concurrency anomalies

**Why it matters:** The default isolation level in your DB probably allows anomalies you don't expect. This is where subtle production bugs hide.

**Detail:** From weakest to strongest: **Read Uncommitted** (dirty reads), **Read Committed** (no dirty reads; allows non-repeatable reads — Postgres default), **Repeatable Read** (no non-repeatable reads; allows phantoms — MySQL/InnoDB default, implemented with MVCC), **Serializable** (no anomalies, behaves as if transactions ran one at a time, at a performance cost). Anomalies: dirty read, non-repeatable read, phantom read, lost update, write skew.

**Example:** Two transactions both read a seat as "available" and both book it → lost update / write skew under weak isolation. Serializable or `SELECT ... FOR UPDATE` prevents it.

**Interview angle:** "What's the default isolation level and what can still go wrong?" Strong candidates name Read Committed (Postgres) and describe a write-skew scenario. Then: how to prevent it (higher isolation, explicit locks, unique constraints).

## Indexing: B-tree, composite, covering

**Why it matters:** Indexes are the difference between a 5ms and a 5s query. Knowing how they work — and their cost — is core senior knowledge.

**Detail:** A **B-tree** index keeps keys sorted, giving O(log n) lookups, range scans, and ordered reads. A **composite index** `(a, b, c)` serves queries filtering on a left-to-right prefix (`a`, `a,b`, `a,b,c`) — order matters. A **covering index** includes all columns a query needs so the DB answers from the index alone (index-only scan, no table heap fetch). Indexes speed reads but slow writes and consume storage.

**Example:** Index `(user_id, created_at)` serves `WHERE user_id=? ORDER BY created_at` perfectly; it does *not* efficiently serve `WHERE created_at=?` alone (wrong prefix).

**Interview angle:** "You added an index and the query is still slow — why?" Possible: wrong column order for the predicate, low selectivity, function on the column (`WHERE lower(email)=` skips the plain index), or the planner choosing a seq scan. Know that over-indexing hurts writes.

## Normalization vs denormalization

**Why it matters:** The fundamental schema trade-off: integrity and write-efficiency vs read-performance. Seniors choose deliberately per workload.

**Detail:** **Normalization** (3NF) eliminates redundancy — each fact stored once — giving integrity and cheap writes, but reads need joins. **Denormalization** duplicates data to avoid joins, speeding reads at the cost of write complexity and the risk of inconsistency (must update copies). OLTP leans normalized; analytics/read-heavy paths often denormalize.

**Example:** Storing `author_name` on every `post` row (denormalized) makes the feed query join-free but means renaming an author updates many rows.

**Interview angle:** "Your feed query joins 6 tables and is slow — options?" → denormalize hot fields, add a read model/materialized view, or cache. Trade-off discussion (write amplification, consistency) is what they're listening for.

## SQL vs NoSQL

**Why it matters:** A foundational architecture choice frequently asked as "would you use SQL or NoSQL for X?" The naive "NoSQL scales better" answer fails.

**Detail:** **Relational (SQL)** — strong schema, ACID, joins, flexible ad-hoc queries; scales vertically and via read replicas/sharding (harder). **NoSQL** families: **document** (MongoDB — flexible schema), **key-value** (Redis/DynamoDB — fast simple access), **wide-column** (Cassandra — write-heavy, horizontally scalable), **graph** (Neo4j — relationship queries). NoSQL trades joins/ACID/flexible queries for scale and schema flexibility, and demands you model around access patterns.

**Example:** Financial ledger → relational (ACID, integrity). Massive write-heavy event log → Cassandra. Session store / leaderboard → Redis. Social graph → graph DB.

**Interview angle:** "SQL or NoSQL for a social feed?" There's no single right answer — they want trade-off reasoning tied to access patterns, consistency needs, and scale. Trap: "NoSQL because it scales" without acknowledging you lose joins and must denormalize.

## Transactions and locking (optimistic vs pessimistic)

**Why it matters:** Concurrency control determines correctness and throughput. The optimistic/pessimistic choice is a classic senior design question.

**Detail:** **Pessimistic locking** locks rows up front (`SELECT ... FOR UPDATE`), blocking others — safe under high contention but reduces concurrency and risks deadlocks. **Optimistic locking** assumes conflicts are rare: read a version/timestamp, and on update check it hasn't changed (`WHERE version = :v`); if it did, retry. Great for low contention, wasteful under high contention (many retries).

**Example:** Editing a wiki page: optimistic (version column) — if someone else saved first, the second save fails and re-merges. Decrementing limited inventory under heavy load: pessimistic or atomic `UPDATE ... SET qty = qty - 1 WHERE qty > 0`.

**Interview angle:** "Two users edit the same record — how do you avoid lost updates?" → optimistic version check or pessimistic lock, chosen by contention level. Know how deadlocks arise (lock ordering) and how DBs detect/resolve them.

## Sharding and partitioning

**Why it matters:** When one DB node can't hold the data or handle the writes, you split it. Sharding is hard and largely irreversible — seniors must understand the pitfalls.

**Detail:** **Partitioning** splits a table by a key — **vertical** (columns into separate tables) or **horizontal** (rows by range/hash/list). **Sharding** is horizontal partitioning across separate machines. Key choices: **range** (good for ranges, risks hotspots), **hash** (even distribution, no range queries), **directory/lookup**. Hard parts: cross-shard joins/transactions, rebalancing, choosing a shard key that avoids hotspots.

**Example:** Sharding users by `hash(user_id)` spreads load evenly; sharding by `signup_date` range creates a hotspot on the newest shard. A celebrity user can hotspot a single shard regardless.

**Interview angle:** "Your DB can't handle the write volume — what do you do?" → first scale up / read replicas / caching, *then* shard as a last resort (it's complex and one-way). The killer follow-up: "How do you pick a shard key?" (even distribution + matches access pattern + avoids hotspots).

## Replication: leader-follower, sync vs async

**Why it matters:** How databases achieve read scaling and high availability — and the source of subtle "I just wrote it but can't read it" bugs.

**Detail:** **Leader-follower (primary-replica):** writes go to the leader, which replicates to followers that serve reads. **Synchronous** replication waits for followers to confirm (no data loss on failover, higher write latency); **asynchronous** is faster but risks losing recent writes if the leader dies before replicating, and causes **replication lag**. **Multi-leader** and **leaderless** (Dynamo-style quorums) trade more write availability for conflict resolution complexity.

**Example:** A user updates their profile (write to leader) then reloads (read from a lagging replica) and sees the old value — read-after-write inconsistency from async replication.

**Interview angle:** "User saves a change and immediately sees the old value — why?" → replication lag reading from an async replica. Fixes: read-your-writes (route the user's reads to the leader briefly, or read from leader after a write), or sticky/causal consistency.

## CAP theorem (and PACELC)

**Why it matters:** The framing for every distributed-data trade-off. Frequently misquoted, so getting it right signals real understanding.

**Detail:** **CAP:** during a **network partition (P)**, you must choose **consistency (C)** or **availability (A)** — you can't have both. Partitions are unavoidable, so the real choice is CP (refuse/err to stay consistent) vs AP (stay up, risk stale/conflicting data). **PACELC** extends it: *else* (no partition), you still trade **latency vs consistency**.

**Example:** A bank balance → CP (better to reject a read than show a wrong balance). A shopping cart or social feed → AP (better to stay available and reconcile later).

**Interview angle:** Common trap: "CAP means pick 2 of 3." Wrong — partition tolerance isn't optional in a distributed system; you pick C *or* A *when partitioned*. Bonus: cite PACELC for the no-partition latency/consistency trade-off.

## Connection pooling

**Why it matters:** Databases handle a limited number of connections; exhausting them is a common production outage. Pooling is the standard fix and a frequent debugging topic.

**Detail:** Opening a DB connection is expensive (TCP + auth + session setup). A **connection pool** keeps a fixed set of reusable connections. Size it carefully: too small starves the app, too large overwhelms the DB (Postgres connections are heavy — often capped at a few hundred). Serverless/many-instance deployments multiply connections, so use an external pooler (PgBouncer, RDS Proxy).

**Example:** 50 Lambda instances each opening 10 connections = 500 connections, blowing past Postgres's limit. PgBouncer multiplexes them down to a small pool.

**Interview angle:** "Your app intermittently fails with 'too many connections' — why?" → unbounded/oversized pools, leaked connections, or many serverless instances. Fix: bound the pool, use an external pooler, ensure connections are released.

## Query plans and EXPLAIN

**Why it matters:** The senior's tool for diagnosing slow queries. "Read the EXPLAIN" separates people who guess from people who know.

**Detail:** `EXPLAIN ANALYZE` shows how the planner executes a query: scan types (**seq scan** vs **index scan** vs **index-only scan**), join algorithms (nested loop, hash join, merge join), estimated vs actual rows, and cost. A seq scan on a large table, a bad row estimate, or a nested loop over millions of rows flags the problem.

**Example:** `EXPLAIN` shows a seq scan on a 10M-row table for `WHERE email = ?` → no index on `email`; adding one switches it to an index scan. A huge gap between estimated and actual rows signals stale statistics → `ANALYZE`.

**Interview angle:** "A query is slow — walk me through diagnosing it." → `EXPLAIN ANALYZE`, look for seq scans / bad estimates / expensive joins, then index or rewrite. Mentioning statistics/`ANALYZE` and index-only scans shows depth.

## MVCC (Multi-Version Concurrency Control)

**Why it matters:** How Postgres/MySQL let readers and writers not block each other. Explains "bloat" and vacuum, a real operational concern.

**Detail:** Instead of locking on read, MVCC keeps multiple **versions** of a row; each transaction sees a consistent snapshot as of its start. Readers never block writers and vice versa. The cost: old versions accumulate as **dead tuples** and must be cleaned up (Postgres `VACUUM`); neglecting it causes table bloat and transaction-ID wraparound risk.

**Example:** A long-running report (snapshot) reads consistent data while writes proceed concurrently; the writes create new row versions the report doesn't see.

**Interview angle:** "How do reads not block writes in Postgres?" → MVCC + snapshots. Follow-up: "What's VACUUM for?" → reclaim dead tuples, prevent bloat and XID wraparound. Knowing this signals real Postgres ops experience.

## Write-Ahead Log (WAL)

**Why it matters:** The mechanism behind durability, crash recovery, and replication. Comes up in "how does the DB not lose data on a crash?"

**Detail:** Before changing data files, the DB appends the change to a sequential **write-ahead log** and fsyncs it. On crash, it replays the WAL to recover committed transactions and roll back uncommitted ones. Sequential WAL writes are fast; the data files are updated lazily. The WAL also feeds replication and point-in-time recovery.

**Example:** Power dies mid-transaction. On restart, the DB replays the WAL: committed changes are reapplied, the half-done uncommitted transaction is discarded — durability + atomicity preserved.

**Interview angle:** "How does a database guarantee durability without fsyncing every data page?" → WAL: sequential append + fsync the log, lazy data-file writes, replay on recovery. Bonus: WAL shipping for replication and PITR.

## OLTP vs OLAP

**Why it matters:** Running analytics on your transactional DB is a classic scaling mistake. Knowing the split shows you understand workload separation.

**Detail:** **OLTP** (transactional) — many small, fast reads/writes, row-oriented storage, normalized, low latency (your app DB). **OLAP** (analytical) — few huge aggregating queries over historical data, **column-oriented** storage (compresses well, scans only needed columns), denormalized star schemas (data warehouse/lakehouse). Move analytics off OLTP via ETL/ELT or CDC into a warehouse.

**Example:** A "total revenue by region for the last 3 years" query on the live OLTP DB locks resources and slows checkout; running it in a columnar warehouse (BigQuery/Snowflake/Redshift) is fast and isolated.

**Interview angle:** "Analytics queries are slowing down the app — fix it." → separate OLAP from OLTP: replicate/ETL into a warehouse, use columnar storage. Bonus: explain *why* columnar wins for aggregation (only reads relevant columns, great compression).

## Object/blob storage vs database storage

**Why it matters:** Storing large files in the DB is a common rookie mistake. Seniors know what belongs where.

**Detail:** Store large binary objects (images, video, documents) in **object storage** (S3/GCS) — cheap, infinitely scalable, served via CDN with presigned URLs — and keep only the **metadata + URL** in the database. Putting blobs in the DB bloats it, slows backups, and wastes expensive transactional storage.

**Example:** A user uploads a profile photo: the app stores the file in S3 and saves `{ url, size, content_type }` in Postgres. The browser uploads/downloads directly to S3 via presigned URLs, bypassing the app server.

**Interview angle:** "Where do you store user-uploaded images?" → object storage + metadata in the DB + CDN + presigned URLs. Trap: BLOB columns in the relational DB (backup/perf/cost problems).

## Caching the database layer

**Why it matters:** Read-heavy systems must cache to protect the DB. The patterns and pitfalls (covered fully in Caching & CDN) are core senior knowledge.

**Detail:** Put a cache (Redis) in front of expensive/hot reads using cache-aside (read cache, miss → DB → populate). Plan invalidation on writes. Beware staleness, cache stampede on expiry, and the consistency gap between cache and DB. For the full strategies, see the Caching category.

**Example:** A product's price is read thousands of times per second; cache it in Redis with a short TTL and invalidate on price change, cutting DB load by 99%.

**Interview angle:** "Your DB is read-bound — before sharding, what's cheaper?" → read replicas + caching. Shows you reach for the simpler scaling lever first.

## Data modeling for access patterns (esp. NoSQL)

**Why it matters:** In NoSQL you model the schema around *queries*, not entities. Getting this wrong forces full scans or huge rewrites.

**Detail:** Relational modeling normalizes around entities and lets you query flexibly later. NoSQL (especially DynamoDB/Cassandra) requires you to know your access patterns first and design partition/sort keys so each query hits one partition. Single-table design, composite keys, and duplication are normal. The partition key must spread load and match how you read.

**Example:** In DynamoDB, to fetch "all orders for a user, newest first," use partition key `USER#id` and sort key `ORDER#timestamp` — one efficient query, no scan.

**Interview angle:** "Design the DynamoDB keys for this access pattern." They're testing whether you design around queries and avoid hot partitions and table scans — the opposite mindset from relational design.

## Backups, PITR, and durability strategy

**Why it matters:** "We have backups" is meaningless until you've tested a restore. Data-loss prevention is a senior responsibility. (Recovery objectives covered in Availability & Recovery.)

**Detail:** Combine periodic **full backups** with continuous WAL archiving for **point-in-time recovery (PITR)** — restore to any moment, crucial for undoing a bad migration or accidental delete. Backups must be off-site, encrypted, retention-policied, and **restore-tested regularly**. Define RPO (max acceptable data loss) and RTO (max acceptable downtime).

**Example:** A bad `DELETE` without `WHERE` wipes a table at 2:03pm. PITR restores the DB to 2:02pm, losing only one minute of data.

**Interview angle:** "How would you recover from an accidental mass delete in production?" → PITR to just before the delete (replica/clone, then reconcile). The trap: assuming a nightly snapshot is enough (you'd lose up to a day; you can't surgically undo). Bonus: untested backups = no backups.

## Database migrations and zero-downtime schema changes

**Why it matters:** Schema changes on live, large tables can lock them and cause outages. Doing them safely is a daily senior skill.

**Detail:** Migrations must be **backward-compatible** and applied so old and new code coexist during rollout. The **expand/contract (parallel change)** pattern: add new column/table (expand), backfill, deploy code writing to both, switch reads, then remove the old (contract) — never rename/drop in one step. Beware locking operations on big tables (adding a NOT NULL column with a default, or an index without `CONCURRENTLY`).

**Example:** Renaming `name` → `full_name`: add `full_name`, backfill in batches, write both, migrate reads, then drop `name` — across several deploys, never breaking the running app.

**Interview angle:** "How do you rename a column on a 500M-row table with zero downtime?" → expand/contract, batched backfill, `CREATE INDEX CONCURRENTLY`, no blocking DDL. This is a strong senior discriminator — juniors propose a single `ALTER`.

## Foreign keys and referential integrity

**Why it matters:** Whether the database enforces relationships (vs trusting the app) is a real design decision with correctness and performance implications — and a frequent "why is my data inconsistent?" root cause.

**Detail:** A **foreign key** constrains a column to reference a valid row in another table, and the DB enforces **referential integrity** — you can't insert an orphan, and `ON DELETE`/`ON UPDATE` actions (CASCADE, SET NULL, RESTRICT) define what happens to children when a parent changes. Pros: the DB guarantees consistency regardless of app bugs. Cons: enforcement adds write overhead and locking, and FKs complicate sharding (cross-shard references can't be enforced) — so some high-scale systems drop DB-level FKs and enforce integrity in the app, accepting the risk. It's a trade-off, not a default.

**Example:** A `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE` guarantees no order ever references a missing user, and deleting a user removes their orders atomically. In a sharded system where orders and users live on different shards, that FK can't be enforced by the DB and integrity moves to the application.

**Interview angle:** "Do you use database foreign keys, and when wouldn't you?" → they enforce integrity in the DB (safer than trusting app code) but add write/lock overhead and break across shards — high-scale sharded systems often enforce integrity in the app instead. Knowing CASCADE/RESTRICT semantics and the sharding conflict is the senior nuance. Connects to sharding.

---

**Related:** [Caching & CDN](#/caching-cdn) · [Load Balancing & Scaling](#/load-balancing-scaling) · [Concurrency & Distributed Systems](#/concurrency-distributed) · [Availability & Recovery](#/availability-recovery) · [System Design](#/system-design)
