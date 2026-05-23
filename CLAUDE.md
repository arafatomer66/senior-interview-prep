# CLAUDE.md — context for AI assistants working in this repo

## 1. What this repo is

**Senior Interview Prep** — a public reference repo + premium static website that documents
the **must-know concepts a senior software engineer is expected to master in interviews**,
organized around the *Full-Stack Production Reality* stack (the layered model: frontend →
backend → database → auth → hosting → cloud → CI/CD → security → rate limiting → caching →
load balancing → observability → availability), expanded with the cross-cutting senior
rounds: **System Design, Networking, Concurrency & Distributed Systems, and DSA**.

There is **no application code** here. The content lives in markdown; a zero-build SPA renders
it as a browsable site on GitHub Pages.

- Live site: https://arafatomer66.github.io/senior-interview-prep/
- Repo: https://github.com/arafatomer66/senior-interview-prep (public)

## 2. Topology

```
senior-interview-prep/
├── index.html        # SPA shell (topbar, sidebar nav, content, TOC) — served at site root
├── styles.css        # terminal/interview dark theme + per-layer color tokens
├── app.js            # hash router, runtime markdown fetch, search, scroll-spy TOC, theme
├── README.md         # hero + collapsible category TOC (repo landing)
├── .nojekyll         # serve files as-is (no Jekyll)
└── content/
    └── NN-<slug>.md  # one file per category (17 total), fetched at runtime by app.js
```

The site fetches `content/*.md` over HTTP at runtime — it must be **served**, not opened from
disk (`file://` breaks fetch). Locally: `python3 -m http.server 8000` then open
`http://localhost:8000`.

## 3. Content conventions

Each category file is `# <Category>` H1 + a one-line intro, then concept entries as `##`
headings. Every concept follows this exact template (keep it consistent — the site and the
study value depend on it):

```markdown
## <Concept name>

**Why it matters:** <1-2 sentences — why a senior must know this>

**Detail:** <core mechanics, trade-offs, the real explanation>

**Example:** <concrete scenario / code / numbers>

**Interview angle:** <how it's asked, the follow-ups and gotchas they probe>
```

- Target **~20+ concepts per category**.
- `##` headings become the on-page TOC + search anchors. Don't use `##` for anything but a
  concept entry.
- To add a new category: add the `content/NN-*.md` file **and** a matching entry in the
  `CATEGORIES` array in `app.js` (slug, title, file, icon, color, num).

## 4. The 17 categories

01 Frontend · 02 APIs & Backend Logic · 03 Database & Storage · 04 Auth & Permissions ·
05 Hosting & Deployment · 06 Cloud & Compute · 07 CI/CD & Version Control · 08 Security & RLS ·
09 Rate Limiting · 10 Caching & CDN · 11 Load Balancing & Scaling · 12 Error Tracking & Logs ·
13 Availability & Recovery · 14 System Design · 15 Networking ·
16 Concurrency & Distributed Systems · 17 Data Structures & Algorithms

## 5. House style

- Calibrated, honest content. Senior-level — explain the *why* and the trade-offs, not just
  definitions. Call out common interview traps in the "Interview angle".
- Default repo visibility for this user's side projects: **public**.
- When making git commits on the user's behalf, end with:
  `Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>`

*Lineage: structure mirrors `arafatomer66/aws-for-devs`; the site is adapted from the
`sharedeal-social-spec` static spec library.*
