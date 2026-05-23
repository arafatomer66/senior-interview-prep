# Frontend

The layer the user actually touches. At senior level, "frontend" stops being about CSS tricks and becomes about **rendering strategy, performance budgets, and architecture under real network and device constraints**. Interviewers probe whether you understand what the browser is *doing*, not just which framework hook to call.

## Rendering strategies: CSR vs SSR vs SSG vs ISR

**Why it matters:** The single biggest frontend architecture decision. It dictates time-to-first-byte, SEO, server cost, and how fresh your data is. Picking wrong forces an expensive rewrite.

**Detail:** **CSR** (client-side rendering) ships an empty shell + JS bundle; the browser fetches data and renders — fast deploys, poor first paint and SEO. **SSR** renders HTML per request on the server — good SEO and first paint, higher server load and latency. **SSG** pre-renders HTML at build time — fastest and cheapest, but stale until rebuilt. **ISR** (incremental static regeneration) serves static pages but re-generates them in the background after a TTL — static speed with bounded staleness.

**Example:** A marketing page → SSG. A dashboard behind login → CSR (no SEO need). A product catalog that changes hourly → ISR with a 60s revalidate. A personalized feed → SSR or streaming SSR.

**Interview angle:** Expect "How would you render an e-commerce product page?" The strong answer separates the *static shell* (SSG/ISR for SEO + speed) from *personalized fragments* (client-fetched). Watch for the follow-up: "What happens to SEO with CSR?" — crawlers may not execute JS reliably or may deprioritize.

## The critical rendering path

**Why it matters:** Explains *why* a page is slow to appear even after bytes arrive. Senior engineers optimize the path, not just the payload.

**Detail:** The browser builds the DOM from HTML, the CSSOM from CSS, combines them into the render tree, runs **layout** (geometry) then **paint** then **composite**. CSS is render-blocking; synchronous JS is parser-blocking. The path's length determines first paint.

**Example:** A single `<link>` to a 200KB CSS file blocks rendering until it downloads and parses. Inlining critical CSS and deferring the rest cuts first paint dramatically. `<script>` without `defer`/`async` blocks HTML parsing at its position.

**Interview angle:** "Why is my page blank for 2 seconds even though HTML loaded fast?" → render-blocking CSS or a synchronous JS bundle. Know `defer` (executes after parse, in order) vs `async` (executes whenever it arrives, out of order).

## Reflow vs repaint

**Why it matters:** The difference between a janky 10fps interaction and a smooth 60fps one often comes down to triggering layout unnecessarily.

**Detail:** **Reflow (layout)** recomputes element geometry — expensive, can cascade to the whole subtree. **Repaint** redraws pixels without geometry changes — cheaper. Changing `width`/`top`/`font-size` reflows; changing `color`/`visibility` repaints. Animating `transform`/`opacity` skips both (composited on the GPU).

**Example:** Animating `left` from 0→100px reflows every frame. Animating `transform: translateX(100px)` runs on the compositor, untouched by layout. Reading `offsetHeight` in a loop after writes causes **layout thrashing** — forced synchronous reflows.

**Interview angle:** "Why is this scroll animation janky?" Look for layout-triggering properties in the animation and read-after-write patterns. Batch DOM reads then writes.

## Hydration and the uncanny valley

**Why it matters:** SSR's hidden cost. The page *looks* ready but isn't interactive — a classic senior gotcha that shows up as "I clicked and nothing happened."

**Detail:** SSR sends HTML, then the client downloads JS and **hydrates** — attaches event listeners and rebuilds component state to match the server markup. Between paint and hydration the UI is visible but dead. Large apps suffer long hydration. Mitigations: **partial/progressive hydration**, **islands architecture** (hydrate only interactive bits), **React Server Components** (ship zero JS for static parts), and **streaming SSR**.

**Example:** A news site SSRs the article (static, no JS) and only hydrates the comment box and share buttons as islands — 90% less client JS.

**Interview angle:** "User sees the button instantly but clicks do nothing for 3s — why?" The answer is the hydration gap. Bonus: explain `useEffect` not firing until hydration completes.

## Core Web Vitals: LCP, CLS, INP

**Why it matters:** Google's user-experience metrics affect ranking and are the industry's shared performance language. Seniors are expected to know the thresholds and the levers.

**Detail:** **LCP** (Largest Contentful Paint) — time to render the largest above-fold element; good < 2.5s. Fixed by optimizing the hero image/font and reducing render-blocking resources. **CLS** (Cumulative Layout Shift) — visual stability; good < 0.1. Fixed by setting explicit dimensions on images/ads and reserving space. **INP** (Interaction to Next Paint, replaced FID in 2024) — responsiveness to input; good < 200ms. Fixed by breaking up long tasks and reducing main-thread work.

**Example:** An image without `width`/`height` loads and pushes content down → CLS spike. Reserving the box with an aspect-ratio fixes it.

**Interview angle:** Know that **INP replaced FID**. A common trap: "How do you fix CLS?" answered with "lazy load images" — wrong; lazy loading without reserved space *causes* CLS.

## Bundle splitting and tree-shaking

**Why it matters:** JS is the most expensive resource (parse + compile + execute). Shipping less of it is the highest-leverage frontend perf win.

**Detail:** **Code splitting** breaks the bundle into chunks loaded on demand (route-based or component-based via dynamic `import()`). **Tree-shaking** removes unused exports via static ES module analysis — only works with ESM, not CommonJS, and is defeated by side effects. **Lazy loading** defers offscreen/non-critical chunks.

**Example:** A heavy charting library used on one route is dynamically imported so it never loads on the home page. Importing `import { debounce } from 'lodash-es'` tree-shakes; `import _ from 'lodash'` pulls the whole library.

**Interview angle:** "Bundle is 2MB — how do you cut it?" Answer route-based splitting, tree-shakeable imports, analyzing with a bundle analyzer, replacing heavy deps (moment → date-fns/Temporal). Mention `sideEffects: false` in package.json.

## Virtual DOM vs fine-grained reactivity (signals)

**Why it matters:** The defining architectural split of modern frameworks (React's vDOM vs Solid/Svelte/Vue signals). Tests whether you understand *how* re-rendering actually works.

**Detail:** The **virtual DOM** (React) re-runs components to produce a new tree, diffs it against the old, and patches the real DOM. Simple model, but diffing has overhead and triggers unnecessary re-renders without `memo`. **Signals** track dependencies at the value level and update *only* the exact DOM nodes that depend on a changed value — no diffing, no component re-execution.

**Example:** In React, a parent state change re-renders all children unless memoized. In Solid, updating a signal updates only the one text node bound to it.

**Interview angle:** "Why does my whole list re-render when one item changes?" → vDOM re-render semantics; fix with keys, `memo`, and state colocation. Bonus points for knowing signals avoid the problem structurally.

## State management patterns

**Why it matters:** State is where frontend complexity concentrates. Seniors must categorize state and choose the lightest tool, not reach for Redux reflexively.

**Detail:** Distinguish **server state** (cached remote data — use React Query/SWR/RTK Query, which handle caching, revalidation, dedup) from **client state** (UI-local — useState/Zustand/Jotai) from **URL state** (filters/pagination — belongs in the query string). Global stores (Redux) are for genuinely shared, cross-cutting client state. Over-globalizing state is a common anti-pattern.

**Example:** Putting fetched data in Redux means you hand-roll caching, loading, and invalidation. React Query does it in a hook with stale-while-revalidate built in.

**Interview angle:** "Where would you keep the current search filters?" Strong answer: the URL, so it's shareable and survives refresh. Weak answer: global store.

## Accessibility (a11y) and ARIA

**Why it matters:** Legal requirement (ADA/WCAG), and a marker of engineering maturity. Seniors are expected to bake it in, not bolt it on.

**Detail:** Use **semantic HTML first** (`<button>`, `<nav>`, `<label>`) — it gives keyboard and screen-reader behavior for free. ARIA *supplements* semantics for custom widgets; the first rule of ARIA is "don't use ARIA if a native element works." Ensure keyboard navigation, focus management (especially in modals), color contrast (WCAG AA = 4.5:1), and visible focus indicators.

**Example:** A `<div onClick>` styled as a button isn't focusable or keyboard-operable. A real `<button>` is. A modal must trap focus and restore it on close.

**Interview angle:** "Make this custom dropdown accessible." They want `role`, `aria-expanded`, keyboard arrow handling, and focus management — and ideally "I'd use a native `<select>` or a vetted headless library."

## Browser storage: cookies, localStorage, sessionStorage, IndexedDB

**Why it matters:** Choosing the wrong store leaks tokens to XSS or breaks across tabs. Security and correctness both ride on this.

**Detail:** **Cookies** auto-send with requests (good for auth; use `HttpOnly` + `Secure` + `SameSite` to resist XSS/CSRF). **localStorage** is synchronous, ~5MB, persistent, same-origin, JS-readable (so XSS-exposed). **sessionStorage** is per-tab and cleared on close. **IndexedDB** is async, large, structured — for offline/PWA data.

**Example:** Storing a JWT in localStorage exposes it to any XSS. An `HttpOnly` cookie is unreadable by JS, mitigating token theft (but needs CSRF protection).

**Interview angle:** "Where do you store the auth token?" The senior answer weighs `HttpOnly` cookie (XSS-safe, CSRF-exposed) vs localStorage (CSRF-safe, XSS-exposed) and lands on cookies + CSRF tokens for most web apps.

## Debounce vs throttle

**Why it matters:** The canonical "control event frequency" question and a real fix for expensive handlers on scroll/resize/keypress.

**Detail:** **Debounce** waits until events *stop* for N ms, then fires once — ideal for search-as-you-type. **Throttle** fires at most once per N ms during a stream — ideal for scroll/resize where you want periodic updates. Both reduce work; they differ in *when* the callback runs.

**Example:** Debounce a search input (fire 300ms after the user stops typing). Throttle a scroll position tracker (update at most every 100ms).

**Interview angle:** Often a live-coding task: "implement debounce." Know the closure + `setTimeout` pattern and the trailing/leading edge variants.

## The browser event loop, microtasks vs macrotasks

**Why it matters:** Explains async ordering bugs and UI jank. A senior must predict execution order of Promises vs timers.

**Detail:** The call stack runs synchronous code. When it empties, the loop drains the **microtask queue** (Promises, `queueMicrotask`, `MutationObserver`) *fully*, then takes one **macrotask** (`setTimeout`, I/O, events), then drains microtasks again, then renders. Microtasks always run before the next macrotask and before paint.

**Example:** `setTimeout(fn, 0)` runs *after* a `Promise.resolve().then(fn)` even though the timeout is 0, because microtasks drain first.

**Interview angle:** The classic "what's the output order" puzzle mixing `console.log`, `setTimeout`, and `.then`. A long microtask chain can starve rendering — relevant to INP.

## Web Workers and offloading the main thread

**Why it matters:** The only way to do heavy computation without freezing the UI. Seniors reach for them when INP suffers.

**Detail:** JS is single-threaded on the main thread. **Web Workers** run scripts on a separate thread, communicating via `postMessage` (structured clone — no shared memory except `SharedArrayBuffer`). They can't touch the DOM. Use them for parsing, crypto, image processing, or large data transforms.

**Example:** Parsing a 50MB CSV on the main thread freezes the tab; doing it in a worker keeps the UI at 60fps and posts results back.

**Interview angle:** "How do you keep the UI responsive during heavy computation?" → Web Worker, or chunk the work with `requestIdleCallback`/`scheduler.yield()` to avoid long tasks.

## CDN-served assets and caching headers

**Why it matters:** Static assets dominate page weight; serving them from the edge with correct caching is a baseline senior expectation.

**Detail:** Serve JS/CSS/images/fonts from a CDN close to users. Use **content-hashed filenames** (`app.a1b2c3.js`) with `Cache-Control: max-age=31536000, immutable` — the hash changes on rebuild, so you cache forever and bust safely. HTML stays short-lived or `no-cache` so it always points at the newest hashed assets.

**Example:** Deploy a new build → `app.[newhash].js`; old clients keep their cached old file, new clients fetch the new one, no stale-asset bugs.

**Interview angle:** "How do you cache static assets aggressively without serving stale code?" → hashed filenames + long immutable cache on assets, short cache on the HTML entry point.

## Content Security Policy (CSP)

**Why it matters:** The strongest defense-in-depth against XSS. Senior frontend engineers are expected to know it exists and how it constrains code.

**Detail:** CSP is a response header listing allowed sources for scripts, styles, images, etc. A strict policy blocks inline scripts and `eval`, neutralizing most injected-script XSS. Use nonces or hashes to allow specific inline scripts. Report-only mode lets you roll it out safely.

**Example:** `Content-Security-Policy: script-src 'self' 'nonce-abc123'` blocks any `<script>` without that nonce — so an injected `<script>alert(1)</script>` won't execute.

**Interview angle:** Comes up in the security crossover: "Beyond escaping, how do you mitigate XSS?" → CSP as defense-in-depth. Know that inline handlers and `eval` fight against strict CSP.

## Progressive Web Apps and Service Workers

**Why it matters:** Offline support, installability, and background sync. Tests understanding of the network-proxy model on the client.

**Detail:** A **Service Worker** is a background script that intercepts network requests, enabling offline caching strategies (cache-first, network-first, stale-while-revalidate), push notifications, and background sync. It runs separately from the page and persists across sessions. PWAs add a manifest for installability.

**Example:** A news PWA caches the app shell (cache-first) and articles (stale-while-revalidate) so it opens instantly and works on the subway.

**Interview angle:** "How would you make this work offline?" → service worker + cache strategy per resource type. Gotcha: SW lifecycle (install/activate/update) and the "stuck on old version" problem — handled with `skipWaiting`/`clients.claim` and versioned caches.

## Responsive design and performance budgets

**Why it matters:** Real users are on mid-range Android phones over 4G, not your M-series laptop on fiber. Seniors design for the constraint, not the demo.

**Detail:** **Responsive** layouts adapt via fluid grids, flexbox, and media/container queries. **Performance budgets** set hard limits (e.g., < 170KB JS, LCP < 2.5s on 4G) enforced in CI so regressions fail the build. Use `srcset`/`sizes` for responsive images and modern formats (WebP/AVIF).

**Example:** A CI check fails the PR if the main bundle exceeds 200KB gzipped, forcing the team to justify every new dependency.

**Interview angle:** "How do you prevent the bundle from creeping up over time?" → budgets enforced in CI, bundle analysis on PRs, dependency review.

## Optimistic UI updates

**Why it matters:** Perceived performance. Senior engineers know UX latency is about *perception*, and optimistic updates make apps feel instant.

**Detail:** Update the UI immediately as if the server succeeded, fire the request in the background, and **roll back** if it fails. Pairs with a mutation cache (React Query's `onMutate`/`onError` rollback). Requires careful reconciliation when the server's response differs.

**Example:** Liking a post: the heart fills instantly; if the request fails, it reverts and shows a toast. The user never waits on the round-trip.

**Interview angle:** "How do you make a 'like' button feel instant?" → optimistic update + rollback on error + reconciliation with server truth. Follow-up: handling rapid double-clicks (idempotency, debouncing).

## Memory leaks in single-page apps

**Why it matters:** SPAs run for a long time without page reloads, so leaks accumulate and degrade or crash the tab. A senior-level reliability concern.

**Detail:** Common causes: event listeners not removed on unmount, `setInterval`/subscriptions left running, detached DOM nodes held by closures, and growing caches. Clean up in effect teardown (`useEffect` return, `AbortController` for fetches, unsubscribe in `ngOnDestroy`).

**Example:** A component adds a `window.resize` listener on mount but never removes it; navigating in and out 50 times leaves 50 listeners firing.

**Interview angle:** "Your SPA gets slower the longer it runs — why?" → leaked listeners/timers/subscriptions. Know how to find them with the Chrome heap snapshot and the detached-nodes view.

## Cross-browser and rendering quirks

**Why it matters:** "Works on my machine" isn't shippable. Seniors anticipate engine differences and feature support.

**Detail:** Differences across Chromium, Gecko (Firefox), and WebKit (Safari) in CSS features, date parsing, scrolling, and form controls. Use feature detection (`if ('IntersectionObserver' in window)`), progressive enhancement, autoprefixing, and polyfills only where needed. Safari/iOS is the usual outlier (e.g., `100vh` and storage quirks).

**Example:** `100vh` on iOS Safari includes the address bar, breaking full-height layouts; `100dvh` (dynamic viewport) fixes it.

**Interview angle:** "It works in Chrome but not Safari — how do you approach it?" → reproduce on the real engine, check caniuse/feature support, isolate, and prefer standards + graceful degradation over UA sniffing.

---

**Related:** [APIs & Backend Logic](#/apis-backend) · [Caching & CDN](#/caching-cdn) · [Networking](#/networking) · [Security & RLS](#/security-rls)
