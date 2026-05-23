/* ─────────────────────────────────────────────────────────────────
   Senior Interview Prep — Full-Stack Production Reality
   Zero-build SPA: hash router, runtime markdown fetch, search, theme.
   ───────────────────────────────────────────────────────────────── */

// ── Manifest ──────────────────────────────────────────────────────
// `color` echoes the layer's band in the stacked-cylinder model.
// `group` drives sidebar + home grouping. `pinned` items sit above the groups.
const CATEGORIES = [
  { num: '★',  slug: 'cheat-sheet',             title: 'Quick Reference',                icon: '⚡', file: 'content/00-cheat-sheet.md',                     color: '#5EEAD4', pinned: true, group: 'Reference', desc: 'The numbers & tables: latency, nines, Big-O, status codes, isolation levels.' },
  { num: '01', slug: 'frontend',                title: 'Frontend',                       icon: '🖥️', file: 'content/01-frontend.md',                         color: '#F5A623', group: 'The Production Stack', desc: 'Rendering, Core Web Vitals, hydration, reactivity, a11y, the client event loop.' },
  { num: '02', slug: 'apis-backend',            title: 'APIs & Backend Logic',           icon: '🔌', file: 'content/02-apis-backend-logic.md',               color: '#2D6CDF', group: 'The Production Stack', desc: 'REST/GraphQL/gRPC, idempotency, pagination, async, contracts, the N+1.' },
  { num: '03', slug: 'database-storage',        title: 'Database & Storage',             icon: '🗄️', file: 'content/03-database-storage.md',                 color: '#2A7E7E', group: 'The Production Stack', desc: 'ACID, isolation, indexing, sharding, replication, CAP, query plans.' },
  { num: '04', slug: 'auth-permissions',        title: 'Auth & Permissions',             icon: '🔑', file: 'content/04-auth-permissions.md',                 color: '#4C9A5E', group: 'The Production Stack', desc: 'AuthN vs AuthZ, sessions vs JWT, OAuth/OIDC, RBAC/ABAC, hashing, MFA.' },
  { num: '05', slug: 'hosting-deployment',      title: 'Hosting & Deployment',           icon: '🚀', file: 'content/05-hosting-deployment.md',               color: '#6B7280', group: 'The Production Stack', desc: 'Blue-green/canary, containers, 12-factor, secrets, zero-downtime, flags.' },
  { num: '06', slug: 'cloud-compute',           title: 'Cloud & Compute',                icon: '☁️', file: 'content/06-cloud-compute.md',                    color: '#9AA0A6', group: 'The Production Stack', desc: 'IaaS/PaaS/SaaS, serverless vs containers, autoscaling, multi-AZ, cost models.' },
  { num: '07', slug: 'cicd-version-control',    title: 'CI/CD & Version Control',        icon: '🔁', file: 'content/07-cicd-version-control.md',             color: '#E8732C', group: 'The Production Stack', desc: 'Trunk vs GitFlow, pipelines, artifacts, rollbacks, test pyramid, monorepo.' },
  { num: '08', slug: 'security-rls',            title: 'Security & RLS',                 icon: '🛡️', file: 'content/08-security-rls.md',                     color: '#E84C2C', group: 'The Production Stack', desc: 'OWASP Top 10, SQLi/XSS/CSRF, RLS, encryption, secrets, CORS, defense in depth.' },
  { num: '09', slug: 'rate-limiting',           title: 'Rate Limiting',                  icon: '⏱️', file: 'content/09-rate-limiting.md',                    color: '#D62E2E', group: 'The Production Stack', desc: 'Token/leaky bucket, windows, distributed limiting, 429s, abuse & DDoS.' },
  { num: '10', slug: 'caching-cdn',             title: 'Caching & CDN',                  icon: '⚡', file: 'content/10-caching-cdn.md',                      color: '#9E2A2A', group: 'The Production Stack', desc: 'Cache-aside/write-through, invalidation, TTL/eviction, CDN, stampede.' },
  { num: '11', slug: 'load-balancing-scaling',  title: 'Load Balancing & Scaling',       icon: '⚖️', file: 'content/11-load-balancing-scaling.md',           color: '#6B3FA0', group: 'The Production Stack', desc: 'L4 vs L7, algorithms, sticky sessions, horizontal scaling, health checks.' },
  { num: '12', slug: 'error-tracking-logs',     title: 'Error Tracking & Logs',          icon: '📊', file: 'content/12-error-tracking-logs.md',              color: '#C0392B', group: 'The Production Stack', desc: 'Structured logs, trace IDs, three pillars, tracing, SLI/SLO/SLA, alerting.' },
  { num: '13', slug: 'availability-recovery',   title: 'Availability & Recovery',        icon: '🩺', file: 'content/13-availability-recovery.md',            color: '#3FA9D6', group: 'The Production Stack', desc: 'HA, nines, failover, RPO/RTO, DR, circuit breakers, chaos engineering.' },
  { num: '14', slug: 'system-design',           title: 'System Design',                  icon: '🧩', file: 'content/14-system-design.md',                    color: '#8B5CF6', group: 'Cross-Cutting Rounds', desc: 'Estimation, designing common systems, trade-off framing, the interview itself.' },
  { num: '15', slug: 'networking',              title: 'Networking',                     icon: '🌐', file: 'content/15-networking.md',                       color: '#4F46E5', group: 'Cross-Cutting Rounds', desc: 'DNS, TCP/UDP, HTTP/1-2-3, TLS handshake, "type a URL", sockets, WebSockets.' },
  { num: '16', slug: 'concurrency-distributed', title: 'Concurrency & Distributed Systems', icon: '🧵', file: 'content/16-concurrency-distributed-systems.md', color: '#DB2777', group: 'Cross-Cutting Rounds', desc: 'Races, deadlocks, consensus, eventual consistency, queues, delivery semantics.' },
  { num: '17', slug: 'dsa',                      title: 'Data Structures & Algorithms',   icon: '🧮', file: 'content/17-data-structures-algorithms.md',       color: '#65A30D', group: 'Cross-Cutting Rounds', desc: 'Big-O, hashmaps, trees, heaps, graphs, sorting, DP, pattern recognition.' },
  { num: '18', slug: 'system-design-playbook',  title: 'System Design Playbook',         icon: '📐', file: 'content/18-system-design-playbook.md',           color: '#0EA5E9', group: 'Practice', desc: 'Worked end-to-end designs: URL shortener, feed, chat, rate limiter, payments, autocomplete.' },
];

const PINNED = CATEGORIES.filter((c) => c.pinned);
const STACK  = CATEGORIES.filter((c) => !c.pinned);
const GROUPS = ['The Production Stack', 'Cross-Cutting Rounds', 'Practice'];
const BY_SLUG = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));

// ── DOM refs ──────────────────────────────────────────────────────
const $nav      = document.getElementById('nav');
const $content  = document.getElementById('content');
const $toc      = document.getElementById('toc');
const $search   = document.getElementById('search');
const $results  = document.getElementById('search-results');
const $theme    = document.getElementById('theme-toggle');
const $sidebar  = document.getElementById('sidebar');
const $sToggle  = document.getElementById('sidebar-toggle');
const $sOverlay = document.getElementById('sidebar-overlay');
const $hlLight  = document.getElementById('hl-light');
const $hlDark   = document.getElementById('hl-dark');

// ── Theme ─────────────────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $hlLight.disabled = theme === 'dark';
  $hlDark.disabled  = theme === 'light';
  localStorage.setItem('sip-theme', theme);
}
$theme.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
applyTheme(localStorage.getItem('sip-theme') || 'dark');

// ── Sidebar nav ───────────────────────────────────────────────────
function navItem(c) {
  return `
    <a class="nav-item" href="#/${c.slug}" data-slug="${c.slug}" style="--cat-color:${c.color}">
      <span class="nav-num">${c.num}</span>
      <span class="nav-label">${escapeHtml(c.title)}</span>
    </a>`;
}
function renderNav() {
  const groupBlock = (name) => `
    <div class="nav-group">
      <div class="nav-group-title">${name}</div>
      ${STACK.filter((c) => c.group === name).map(navItem).join('')}
    </div>`;
  $nav.innerHTML = `
    <div class="nav-group">
      <a class="nav-item nav-home" href="#/home" data-slug="home">
        <span class="nav-icon">⌂</span><span>Home</span>
      </a>
      ${PINNED.map(navItem).join('')}
    </div>
    ${GROUPS.map(groupBlock).join('')}`;
}
function setActive(slug) {
  document.querySelectorAll('.nav-item').forEach((a) => {
    a.classList.toggle('active', a.dataset.slug === slug);
  });
}
$sToggle.addEventListener('click', () => {
  $sidebar.classList.toggle('open');
  $sOverlay.classList.toggle('open');
});
$sOverlay.addEventListener('click', () => {
  $sidebar.classList.remove('open');
  $sOverlay.classList.remove('open');
});

// ── Marked config ─────────────────────────────────────────────────
const renderer = new marked.Renderer();
renderer.code = function (code, language) {
  const lang = (language || '').toLowerCase();
  let highlighted;
  try {
    highlighted = lang && hljs.getLanguage(lang)
      ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
      : hljs.highlightAuto(code).value;
  } catch {
    highlighted = escapeHtml(code);
  }
  return `<pre><code class="hljs language-${lang}">${highlighted}</code></pre>`;
};
renderer.heading = function (text, level, raw) {
  const slug = raw.toString().toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
  return `<h${level} id="${slug}">${text}<a class="heading-anchor" href="#${slug}" aria-label="Anchor">#</a></h${level}>`;
};
renderer.table = function (header, body) {
  return `<div class="table-wrap"><table><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
};
marked.setOptions({ renderer, breaks: false, gfm: true });

// ── Fetch + render ────────────────────────────────────────────────
const cache = new Map();
async function fetchDoc(slug) {
  if (cache.has(slug)) return cache.get(slug);
  const cat = BY_SLUG[slug];
  if (!cat) return null;
  const res = await fetch(cat.file);
  if (!res.ok) throw new Error(`Failed to load ${cat.file}: ${res.status}`);
  const text = await res.text();
  cache.set(slug, text);
  return text;
}

function catCard(c) {
  return `
    <a class="cat-card" href="#/${c.slug}" style="--cat-color:${c.color}">
      <div class="cat-card-top">
        <span class="cat-card-num">${c.num}</span>
        <span class="cat-card-emoji">${c.icon}</span>
      </div>
      <h3 class="cat-card-title">${escapeHtml(c.title)}</h3>
      <p class="cat-card-desc">${escapeHtml(c.desc)}</p>
    </a>`;
}
function renderHome() {
  const groupSection = (name) => `
    <h2 class="section-title">${name}</h2>
    <div class="cat-grid">${STACK.filter((c) => c.group === name).map(catCard).join('')}</div>`;

  const ref = PINNED[0];
  $content.innerHTML = `
    <section class="hero">
      <span class="hero-eyebrow">Full-Stack Production Reality</span>
      <h1>The Senior Engineer Interview, Layer by Layer</h1>
      <p class="hero-sub">
        Vibe coders think full-stack is <em>frontend + backend</em>. Production reality is a
        stack of layers — and senior interviews probe every one. This is the must-know set:
        <strong>18 categories</strong>, <strong>340+ concepts</strong>, each with
        <strong>why it matters</strong>, the <strong>detail</strong>, a concrete
        <strong>example</strong>, and the <strong>interview angle</strong>.
      </p>
    </section>

    <div class="stats-grid">
      <div class="stat-card"><div class="stat-value">18</div><div class="stat-label">Categories</div></div>
      <div class="stat-card"><div class="stat-value">340+</div><div class="stat-label">Concepts</div></div>
      <div class="stat-card"><div class="stat-value">6</div><div class="stat-label">Worked designs</div></div>
      <div class="stat-card"><div class="stat-value">0</div><div class="stat-label">Build steps</div></div>
    </div>

    <a class="ref-banner" href="#/${ref.slug}">
      <span class="ref-banner-icon">${ref.icon}</span>
      <span class="ref-banner-text"><strong>Quick Reference</strong> — ${escapeHtml(ref.desc)}</span>
      <span class="ref-banner-arrow">→</span>
    </a>

    ${GROUPS.map(groupSection).join('')}`;
  $toc.innerHTML = '';
  document.getElementById('toc-pane').style.visibility = 'hidden';
}

async function renderDoc(slug) {
  const cat = BY_SLUG[slug];
  if (!cat) return renderNotFound();

  $content.innerHTML = '<div class="loader"><div class="spinner"></div></div>';
  try {
    const text = await fetchDoc(slug);
    const html = marked.parse(text);
    $content.innerHTML = `
      <div class="cat-banner" style="--cat-color:${cat.color}">
        <span class="cat-banner-num">${cat.num}</span>
        <span class="cat-banner-label">${escapeHtml(cat.title)}</span>
      </div>
      <article class="markdown">${html}</article>`;
    buildTOC();
    $content.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    enableScrollSpy();
  } catch (err) {
    console.error(err);
    $content.innerHTML = `
      <article class="markdown">
        <h1>Failed to load</h1>
        <p>Could not load <code>${escapeHtml(cat.file)}</code>.</p>
        <p>This site must be served over HTTP — opening <code>index.html</code> from disk breaks <code>fetch</code>. Try:</p>
        <pre><code>python3 -m http.server 8000
# then open http://localhost:8000</code></pre>
        <p>Error: <code>${escapeHtml(String(err))}</code></p>
      </article>`;
    $toc.innerHTML = '';
  }
}

function renderNotFound() {
  $content.innerHTML = `
    <article class="markdown">
      <h1>Not found</h1>
      <p>That page doesn't exist. <a href="#/home">← Back to home</a></p>
    </article>`;
  $toc.innerHTML = '';
}

// ── TOC + scroll spy ──────────────────────────────────────────────
function buildTOC() {
  const headings = $content.querySelectorAll('.markdown h2, .markdown h3');
  const pane = document.getElementById('toc-pane');
  if (!headings.length) { $toc.innerHTML = ''; pane.style.visibility = 'hidden'; return; }
  pane.style.visibility = 'visible';
  $toc.innerHTML = Array.from(headings).map((h) => {
    const text = h.textContent.replace(/#$/, '').trim();
    return `<a href="#${h.id}" class="depth-${h.tagName === 'H2' ? 2 : 3}" data-target="${h.id}">${escapeHtml(text)}</a>`;
  }).join('');
}
function enableScrollSpy() {
  const links = $toc.querySelectorAll('a');
  if (!links.length) return;
  const targets = Array.from(links).map((a) => document.getElementById(a.dataset.target)).filter(Boolean);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        links.forEach((l) => l.classList.toggle('active', l.dataset.target === entry.target.id));
      }
    });
  }, { rootMargin: '-80px 0px -70% 0px', threshold: 0 });
  targets.forEach((t) => observer.observe(t));
}

// ── Routing ───────────────────────────────────────────────────────
function handleHashChange() {
  const fullHash = location.hash.slice(1);          // "/frontend#idempotency"
  const [path, anchor] = fullHash.split('#');
  const slug = (path || '/home').replace(/^\//, '') || 'home';
  setActive(slug);
  $sidebar.classList.remove('open');
  $sOverlay.classList.remove('open');
  const render = slug === 'home' ? Promise.resolve(renderHome()) : renderDoc(slug);
  render.then(() => {
    if (anchor) {
      const el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  });
}
window.addEventListener('hashchange', handleHashChange);

// ── Search (concept-level, across all category files) ─────────────
let searchIndex = null;
async function buildSearchIndex() {
  const out = [];
  await Promise.all(CATEGORIES.map(async (c) => {
    let text = '';
    try { text = await fetchDoc(c.slug); } catch { /* ignore */ }
    // Split into concept sections by H2 so search can deep-link.
    const lines = (text || '').split('\n');
    let cur = null;
    for (const line of lines) {
      const m = /^##\s+(.+?)\s*$/.exec(line);
      if (m) {
        if (cur) out.push(cur);
        const heading = m[1].trim();
        const id = heading.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
        cur = { cat: c, heading, id, body: '' };
      } else if (cur) {
        cur.body += line + ' ';
      }
    }
    if (cur) out.push(cur);
  }));
  return out;
}
function searchDocs(q) {
  if (!searchIndex || !q.trim()) return [];
  const needle = q.toLowerCase().trim();
  const results = [];
  for (const s of searchIndex) {
    const titleHit = s.heading.toLowerCase().includes(needle);
    const idx = s.body.toLowerCase().indexOf(needle);
    if (titleHit || idx !== -1) {
      let snippet = '';
      if (idx !== -1) {
        const start = Math.max(0, idx - 40);
        const end = Math.min(s.body.length, idx + needle.length + 90);
        snippet = (start > 0 ? '… ' : '') + s.body.slice(start, end) + (end < s.body.length ? ' …' : '');
        snippet = snippet.replace(/\*\*/g, '').replace(new RegExp(escapeRegex(needle), 'gi'), (m) => `<mark>${m}</mark>`);
      }
      results.push({ ...s, snippet, score: titleHit ? 100 : 50 - Math.min(idx, 50) });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 12);
}
function renderSearchResults(q) {
  if (!q.trim()) { $results.hidden = true; return; }
  const results = searchDocs(q);
  if (!results.length) {
    $results.innerHTML = `<div class="search-result"><div class="search-result-title">No results for "${escapeHtml(q)}"</div></div>`;
    $results.hidden = false;
    return;
  }
  $results.innerHTML = results.map((r) => `
    <a class="search-result" href="#/${r.cat.slug}#${r.id}">
      <div class="search-result-cat"><span class="dot" style="background:${r.cat.color}"></span>${escapeHtml(r.cat.title)}</div>
      <div class="search-result-title">${escapeHtml(r.heading)}</div>
      ${r.snippet ? `<div class="search-result-snippet">${r.snippet}</div>` : ''}
    </a>`).join('');
  $results.hidden = false;
}
let searchTimer = null;
$search.addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderSearchResults(e.target.value), 100);
});
$search.addEventListener('focus', () => { if ($search.value.trim()) renderSearchResults($search.value); });
document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) $results.hidden = true; });
$results.addEventListener('click', () => { $search.value = ''; $results.hidden = true; });
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $search.focus(); $search.select(); }
  if (e.key === 'Escape') { $results.hidden = true; $search.blur(); }
});

// ── Utilities ─────────────────────────────────────────────────────
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// ── Boot ──────────────────────────────────────────────────────────
(function boot() {
  renderNav();
  if (!location.hash) location.hash = '#/home';
  handleHashChange();
  setTimeout(async () => { searchIndex = await buildSearchIndex(); }, 800);
})();
