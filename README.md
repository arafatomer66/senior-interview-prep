<div align="center">

<img src="favicon.svg" width="72" alt="" />

# Senior Interview Prep

**The must-know concepts a senior software engineer is expected to master — the full-stack production reality, layer by layer.**

Vibe coders think full-stack is *frontend + backend*. Production reality is a stack of layers, and senior interviews probe every one. This is the must-know set: **18 categories**, **340+ concepts**, each documented with **why it matters**, the **detail**, a concrete **example**, and the **interview angle** — plus **6 worked system-design walkthroughs** and a **quick-reference cheat sheet**.

<p>
  <a href="https://arafatomer66.github.io/senior-interview-prep/"><img alt="Live site" src="https://img.shields.io/badge/READ%20IT-Live%20Site-5EEAD4?style=for-the-badge" /></a>
  <a href="#the-categories"><img alt="Categories" src="https://img.shields.io/badge/Categories-18-38BDF8?style=for-the-badge" /></a>
  <a href="#the-categories"><img alt="Concepts" src="https://img.shields.io/badge/Concepts-340%2B-8B5CF6?style=for-the-badge" /></a>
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

It covers the **13 production layers** (the picture below), the **4 cross-cutting senior rounds** — System Design, Networking, Concurrency & Distributed Systems, and DSA — and a **System Design Playbook** of worked end-to-end designs.

## At a glance

| | |
|---|---|
| **Categories** | 18 (13 production layers + 4 cross-cutting + 1 playbook) |
| **Concepts** | 340+ (20 per category) |
| **Worked designs** | 6 (URL shortener, feed, chat, rate limiter, payments, autocomplete) |
| **Per concept** | Concept · Why · Detail · Example · Interview angle |
| **Quick Reference** | latency numbers, nines, Big-O, status codes, isolation levels |
| **Website** | Zero-build static SPA on GitHub Pages (dark "terminal" theme, ⌘K search) |
| **License** | MIT |

## The categories

> The first 13 are the **Full-Stack Production Reality** stack — the layers a real system is built from. Then the cross-cutting senior rounds, and a worked-designs playbook. Every category has **20 concepts**.

**[⚡ Quick Reference](content/00-cheat-sheet.md)** — the numbers & tables to recall on demand: latency cheat-sheet, nines→downtime, Big-O, HTTP status codes, SQL isolation levels, caching/rate-limiting/LB summaries, RPO/RTO.

<details open>
<summary><strong>The production stack (layers 01–13)</strong></summary>

| # | Category | What it covers |
|---|---|---|
| 01 | [Frontend](content/01-frontend.md) | Rendering (CSR/SSR/SSG/ISR), Core Web Vitals, hydration, reactivity, a11y, the client event loop |
| 02 | [APIs & Backend Logic](content/02-apis-backend-logic.md) | REST/GraphQL/gRPC, idempotency, pagination, async/event-driven, contracts, the N+1 |
| 03 | [Database & Storage](content/03-database-storage.md) | ACID, isolation, indexing, sharding, replication, CAP, query plans, migrations |
| 04 | [Auth & Permissions](content/04-auth-permissions.md) | AuthN vs AuthZ, sessions vs JWT, OAuth/OIDC, RBAC/ABAC, hashing, MFA, IDOR |
| 05 | [Hosting & Deployment](content/05-hosting-deployment.md) | Blue-green/canary, containers, 12-factor, secrets, zero-downtime, service mesh |
| 06 | [Cloud & Compute](content/06-cloud-compute.md) | IaaS/PaaS/SaaS, serverless vs containers, autoscaling, multi-AZ, cost models, quotas |
| 07 | [CI/CD & Version Control](content/07-cicd-version-control.md) | Trunk vs GitFlow, pipelines, artifacts, test pyramid, monorepo, GitOps, merge queues |
| 08 | [Security & RLS](content/08-security-rls.md) | OWASP Top 10, SQLi/XSS/CSRF, RLS, encryption, secrets, SSRF, KMS, compliance |
| 09 | [Rate Limiting](content/09-rate-limiting.md) | Token/leaky bucket, windows, distributed limiting with Redis, 429s, DDoS, GCRA |
| 10 | [Caching & CDN](content/10-caching-cdn.md) | Cache-aside/write-through, invalidation, TTL/eviction, CDN, stampede, avalanche |
| 11 | [Load Balancing & Scaling](content/11-load-balancing-scaling.md) | L4 vs L7, algorithms, consistent hashing, the DB bottleneck, cell-based architecture |
| 12 | [Error Tracking & Logs](content/12-error-tracking-logs.md) | Three pillars, structured logs, trace IDs, tracing, SLI/SLO/SLA, golden signals |
| 13 | [Availability & Recovery](content/13-availability-recovery.md) | HA, nines, failover, RPO/RTO, DR, circuit breakers, chaos engineering, cascading failures |

</details>

<details open>
<summary><strong>Cross-cutting senior rounds (14–17)</strong></summary>

| # | Category | What it covers |
|---|---|---|
| 14 | [System Design](content/14-system-design.md) | Estimation, storage choice, trade-off framing, unique IDs, fan-out, the interview process |
| 15 | [Networking](content/15-networking.md) | DNS, TCP/UDP, HTTP/1-2-3, TLS/PKI, "type a URL", sockets, WebSockets, BGP, WebRTC |
| 16 | [Concurrency & Distributed Systems](content/16-concurrency-distributed-systems.md) | Races, deadlocks, consensus, eventual consistency, delivery semantics, distributed locks, clocks |
| 17 | [Data Structures & Algorithms](content/17-data-structures-algorithms.md) | Big-O, hashmaps, trees, heaps, graphs, sorting, DP, tries, union-find, pattern recognition |

</details>

<details open>
<summary><strong>Practice (18)</strong></summary>

| # | Category | What it covers |
|---|---|---|
| 18 | [System Design Playbook](content/18-system-design-playbook.md) | 6 worked end-to-end designs: URL shortener · news feed · chat · distributed rate limiter · payment system · typeahead autocomplete |

</details>

## How to use this repo

- **Browsing / studying** — open the [live site](https://arafatomer66.github.io/senior-interview-prep/): search across every concept (`⌘K`), per-layer color coding, dark/light themes, cross-links between categories.
- **Reading on GitHub** — each category is a single markdown file in [`content/`](content/); skim the `##` headings as a checklist, read the ones you're shaky on.
- **Cramming** — start with the [Quick Reference](content/00-cheat-sheet.md), then read the "Interview angle" line of every concept in the categories you'll be tested on.
- **System design rounds** — work through the [Playbook](content/18-system-design-playbook.md) to internalize the clarify→estimate→design→scale reasoning pattern.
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
