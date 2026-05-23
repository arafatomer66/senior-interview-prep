<div align="center">

# Senior Interview Prep

**The must-know concepts a senior software engineer is expected to master — the full-stack production reality, layer by layer.**

Vibe coders think full-stack is *frontend + backend*. Production reality is a stack of layers, and senior interviews probe every one. This is the must-know set: **17 categories**, each concept documented with **why it matters**, the **detail**, a concrete **example**, and the **interview angle**.

<p>
  <a href="https://arafatomer66.github.io/senior-interview-prep/"><img alt="Live site" src="https://img.shields.io/badge/READ%20IT-Live%20Site-5EEAD4?style=for-the-badge" /></a>
  <a href="#the-17-categories"><img alt="Categories" src="https://img.shields.io/badge/Categories-17-38BDF8?style=for-the-badge" /></a>
  <a href="#the-17-categories"><img alt="Concepts" src="https://img.shields.io/badge/Concepts-250%2B-8B5CF6?style=for-the-badge" /></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" /></a>
</p>

</div>

---

## Why this repo exists

Most "interview prep" is either a flat list of buzzwords or a wall of LeetCode. Neither prepares you for a senior round, where the questions are open-ended and the interviewer is listening for **judgment and trade-offs**, not recall.

This repo organizes the real knowledge around the **production stack** — the layers an actual system is built from — and documents each concept the way a senior is expected to discuss it:

- **Why it matters** — why a senior must know this
- **Detail** — the real mechanics and trade-offs
- **Example** — a concrete scenario, with numbers where it helps
- **Interview angle** — how it's actually asked, the follow-ups, and the gotchas they probe

It deliberately covers the **13 production layers** (the picture below) **plus** the cross-cutting senior rounds — **System Design, Networking, Concurrency & Distributed Systems, and Data Structures & Algorithms**.

## At a glance

| | |
|---|---|
| **Categories** | 17 (13 production layers + 4 cross-cutting) |
| **Concepts** | 250+ |
| **Per concept** | Concept · Why · Detail · Example · Interview angle |
| **Format** | One markdown file per category in [`content/`](content/) |
| **Website** | Zero-build static SPA on GitHub Pages (dark "terminal" theme) |
| **License** | MIT |

## The 17 categories

> The first 13 are the **Full-Stack Production Reality** stack — the layers a real system is built from. The last 4 are the cross-cutting senior interview rounds.

<details open>
<summary><strong>The production stack (13 layers)</strong></summary>

| # | Category | Concepts | What it covers |
|---|---|---|---|
| 01 | [Frontend](content/01-frontend.md) | 20 | Rendering (CSR/SSR/SSG/ISR), Core Web Vitals, hydration, reactivity, a11y, the client event loop |
| 02 | [APIs & Backend Logic](content/02-apis-backend-logic.md) | 20 | REST/GraphQL/gRPC, idempotency, pagination, async/event-driven, contracts, the N+1 |
| 03 | [Database & Storage](content/03-database-storage.md) | 19 | ACID, isolation, indexing, sharding, replication, CAP, query plans, migrations |
| 04 | [Auth & Permissions](content/04-auth-permissions.md) | 19 | AuthN vs AuthZ, sessions vs JWT, OAuth/OIDC, RBAC/ABAC, hashing, MFA, IDOR |
| 05 | [Hosting & Deployment](content/05-hosting-deployment.md) | 17 | Blue-green/canary, containers, 12-factor, secrets, zero-downtime, feature flags |
| 06 | [Cloud & Compute](content/06-cloud-compute.md) | 16 | IaaS/PaaS/SaaS, serverless vs containers, autoscaling, multi-AZ, cost models |
| 07 | [CI/CD & Version Control](content/07-cicd-version-control.md) | 15 | Trunk vs GitFlow, pipelines, artifacts, test pyramid, monorepo, GitOps |
| 08 | [Security & RLS](content/08-security-rls.md) | 16 | OWASP Top 10, SQLi/XSS/CSRF, RLS, encryption, secrets, SSRF, defense in depth |
| 09 | [Rate Limiting](content/09-rate-limiting.md) | 12 | Token/leaky bucket, windows, distributed limiting with Redis, 429s, DDoS |
| 10 | [Caching & CDN](content/10-caching-cdn.md) | 13 | Cache-aside/write-through, invalidation, TTL/eviction, CDN, stampede |
| 11 | [Load Balancing & Scaling](content/11-load-balancing-scaling.md) | 13 | L4 vs L7, algorithms, sticky sessions, horizontal scaling, the DB bottleneck |
| 12 | [Error Tracking & Logs](content/12-error-tracking-logs.md) | 13 | Three pillars, structured logs, trace IDs, tracing, SLI/SLO/SLA, alerting |
| 13 | [Availability & Recovery](content/13-availability-recovery.md) | 12 | HA, nines, failover, RPO/RTO, DR, circuit breakers, chaos engineering |

</details>

<details open>
<summary><strong>Cross-cutting senior rounds (4)</strong></summary>

| # | Category | Concepts | What it covers |
|---|---|---|---|
| 14 | [System Design](content/14-system-design.md) | 12 | Estimation, designing common systems, trade-off framing, the interview process itself |
| 15 | [Networking](content/15-networking.md) | 12 | DNS, TCP/UDP, HTTP/1-2-3, TLS handshake, "type a URL", sockets, WebSockets |
| 16 | [Concurrency & Distributed Systems](content/16-concurrency-distributed-systems.md) | 12 | Races, deadlocks, consensus, eventual consistency, delivery semantics, clocks |
| 17 | [Data Structures & Algorithms](content/17-data-structures-algorithms.md) | 12 | Big-O, hashmaps, trees, heaps, graphs, sorting, DP, pattern recognition |

</details>

## How to use this repo

- **Browsing / studying** — open the [live site](https://arafatomer66.github.io/senior-interview-prep/): search across every concept (`⌘K`), per-layer color coding, dark/light themes.
- **Reading on GitHub** — each category is a single markdown file in [`content/`](content/); skim the `##` headings as a checklist, read the ones you're shaky on.
- **Interview week** — read the "Interview angle" line of every concept in the categories you'll be tested on; those are the questions and follow-ups you'll actually hear.
- **Self-assessment** — for each concept, can you give the *why*, the *trade-off*, and a concrete *example* unprompted? If not, that's your study list.

## Per-concept template

Every concept in every category file follows the same shape:

```markdown
## <Concept name>

**Why it matters:** <why a senior must know this>

**Detail:** <the real mechanics and trade-offs>

**Example:** <a concrete scenario / numbers / code>

**Interview angle:** <how it's asked, the follow-ups and gotchas>
```

## Running the site locally

The site is a zero-build static SPA that fetches the markdown at runtime, so it must be **served over HTTP** (opening `index.html` from disk breaks `fetch`):

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Contributing

PRs welcome. Keep the per-concept template, write at senior depth (explain *why* and the trade-offs, not just definitions), and put the real interview trap in the "Interview angle". To add a category, add `content/NN-<slug>.md` and a matching entry in the `CATEGORIES` array in `app.js`.

---

<div align="center">

*The full-stack production reality — every layer, every must-know concept.*

MIT © [arafatomer66](LICENSE)

</div>
