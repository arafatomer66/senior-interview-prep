# Auth & Permissions

Who you are and what you're allowed to do. This layer is unforgiving — a single mistake leaks accounts or data. Senior interviews probe whether you understand the **protocols, the token lifecycle, and the failure modes**, not just "we use Auth0."

## Authentication vs Authorization

**Why it matters:** Conflating them is the most basic auth error. Every design conversation starts by separating identity from permission.

**Detail:** **Authentication (AuthN)** answers "who are you?" — verifying identity via password, token, biometric, etc. **Authorization (AuthZ)** answers "what can you do?" — checking permissions on a resource. AuthN happens first and produces a principal; AuthZ uses that principal to allow/deny actions. They're enforced at different points and fail differently (401 vs 403).

**Example:** Logging in proves you're `alice` (AuthN). Trying to delete `bob`'s post checks whether `alice` may do that (AuthZ) — she's authenticated but not authorized → 403.

**Interview angle:** "What's the difference between 401 and 403?" → 401 = not authenticated (who are you?), 403 = authenticated but not allowed (you can't do that). Mixing these up is an instant red flag.

## Sessions vs JWT (stateful vs stateless)

**Why it matters:** The defining auth architecture choice, with real trade-offs around scaling, revocation, and security. A staple senior question.

**Detail:** **Server sessions:** server stores session state, client holds an opaque session ID (cookie). Easy to revoke (delete the session), but requires shared session storage to scale horizontally. **JWT:** a signed, self-contained token the server validates without a lookup — stateless, scales trivially, but **can't be easily revoked** before expiry and can bloat. Common hybrid: short-lived JWT access token + server-tracked refresh token.

**Example:** Logout with sessions = delete the session row, instantly invalid. Logout with a stateless JWT = the token is still valid until it expires unless you maintain a denylist (which reintroduces state).

**Interview angle:** "How do you revoke a JWT immediately?" The honest answer: you can't, purely statelessly — you need short expiry + a denylist or a token-version check, which adds state. Candidates who claim JWTs are "just better" miss the revocation trade-off.

## OAuth 2.0 and OpenID Connect (OIDC)

**Why it matters:** The backbone of "Sign in with Google" and third-party API access. Seniors must know the flows and that OAuth ≠ OIDC.

**Detail:** **OAuth 2.0** is an *authorization* framework — it grants an app delegated access (a scoped access token) to resources without sharing the password. **OIDC** layers *authentication* on top, adding an **ID token** (a JWT with identity claims). The recommended flow for web/mobile is **Authorization Code with PKCE**: redirect to the provider, get a one-time code, exchange it server-side (or with PKCE on public clients) for tokens. The deprecated **implicit flow** exposed tokens in the URL.

**Example:** "Sign in with Google" uses OIDC: you authenticate with Google, the app receives an ID token proving who you are plus an access token to call Google APIs you consented to.

**Interview angle:** "Walk through the OAuth authorization code flow." Know the actors (resource owner, client, auth server, resource server), why PKCE exists (protects the code exchange for public clients), and that OAuth alone authorizes — OIDC authenticates. Trap: using an access token as proof of identity.

## RBAC vs ABAC

**Why it matters:** The two dominant authorization models. Choosing well determines whether permissions stay manageable as the product grows.

**Detail:** **RBAC** (role-based) assigns permissions to roles, roles to users — simple, auditable, but explodes into role-combinations for fine-grained needs ("role explosion"). **ABAC** (attribute-based) evaluates policies over attributes of the user, resource, action, and context (`allow if user.dept == doc.dept AND time < 6pm`) — flexible and fine-grained, but harder to reason about and audit. **ReBAC** (relationship-based, e.g. Google Zanzibar) models permissions as graph relationships ("is editor of").

**Example:** RBAC: `admin`, `editor`, `viewer`. ABAC: "a manager can approve expenses under $5k in their own region." The ABAC rule would need many RBAC roles to express.

**Interview angle:** "Design permissions for a doc-sharing app where access depends on ownership and sharing." Pure RBAC struggles; they want ABAC/ReBAC reasoning (per-resource relationships). Discuss role explosion as the reason RBAC alone fails here.

## Token storage and the refresh token rotation

**Why it matters:** Where you store tokens decides your XSS/CSRF exposure, and refresh rotation is the modern standard for limiting stolen-token damage.

**Detail:** **Access tokens** are short-lived (minutes); **refresh tokens** are long-lived and exchange for new access tokens. Store refresh tokens in `HttpOnly`, `Secure`, `SameSite` cookies (unreadable by JS → XSS-resistant). **Refresh token rotation:** each use issues a new refresh token and invalidates the old; if an old (already-used) token reappears, it signals theft → revoke the whole family.

**Example:** Access token expires every 15 min; the app silently exchanges the refresh token for a new pair. If an attacker steals and uses a refresh token, the legitimate client's next use detects reuse and the session family is revoked.

**Interview angle:** "Where do you store the refresh token and why?" → `HttpOnly` cookie for XSS safety + CSRF protection. Follow-up: "How does rotation detect theft?" → reuse detection on a one-time-use refresh token.

## Password hashing (bcrypt, scrypt, Argon2)

**Why it matters:** Storing passwords wrong is negligence that makes headlines. Seniors must know *why* fast hashes and plain encryption are wrong.

**Detail:** Never store plaintext or reversible encryption, and never use fast hashes (MD5/SHA-256) alone — GPUs crack billions/sec. Use a **slow, salted, adaptive** password hash: **bcrypt**, **scrypt**, or **Argon2id** (current recommendation; memory-hard, resists GPU/ASIC). The **salt** (unique per password, stored with the hash) defeats rainbow tables; the **work factor** is tuned upward as hardware improves. A **pepper** (secret, not in the DB) adds defense in depth.

**Example:** Argon2id with a per-user salt and a cost tuned to ~250ms per hash makes offline cracking of a leaked DB economically impractical.

**Interview angle:** "How do you store passwords?" → salted Argon2id/bcrypt, never SHA/MD5, explain salt (anti-rainbow-table) and work factor (slow on purpose). Trap: "we hash with SHA-256" — too fast, crackable. Bonus: pepper, and rate-limiting login attempts.

## Multi-Factor Authentication (MFA)

**Why it matters:** Passwords leak constantly; MFA is the single biggest account-takeover defense. Seniors should know the factor types and their weaknesses.

**Detail:** Factors: **something you know** (password), **have** (phone/TOTP app/hardware key), **are** (biometric). **TOTP** (authenticator apps) generates time-based codes from a shared secret. **SMS OTP** is MFA but weak (SIM-swap, interception). **WebAuthn/FIDO2 passkeys** use public-key crypto bound to the device and origin — phishing-resistant, the gold standard.

**Example:** Even with a stolen password, an attacker can't log in without the TOTP code or passkey. A passkey additionally can't be phished because it's cryptographically bound to the real site's origin.

**Interview angle:** "Is SMS-based 2FA secure?" → it's better than nothing but vulnerable to SIM-swapping and interception; prefer TOTP or WebAuthn/passkeys. Knowing passkeys are phishing-resistant (origin-bound) shows current awareness.

## Single Sign-On (SSO) and SAML

**Why it matters:** Enterprise customers require SSO; it's table stakes for B2B. Seniors must know the protocols and the federation model.

**Detail:** **SSO** lets one identity provider (IdP) authenticate a user across many apps (service providers). **SAML** (XML-based) is the legacy enterprise standard; **OIDC** is the modern alternative. The IdP holds identity; apps trust assertions/tokens from it. SCIM handles user provisioning/deprovisioning. Just-in-time provisioning creates accounts on first SSO login.

**Example:** An employee logs into Okta once and accesses Slack, Jira, and your SaaS without re-entering credentials; deprovisioning in Okta instantly cuts access everywhere.

**Interview angle:** "A B2B customer wants SSO — what does that involve?" → support SAML/OIDC federation with their IdP, map assertions to your user model, handle provisioning (SCIM/JIT) and deprovisioning. Bonus: SP-initiated vs IdP-initiated flows.

## Principle of least privilege

**Why it matters:** The blast radius of any compromise is bounded by the privileges granted. A foundational security principle that interviewers expect you to apply everywhere.

**Detail:** Grant every user, service, and token the **minimum** permissions needed, for the **minimum time**. Apply to DB users (the app shouldn't connect as superuser), IAM roles (scope to specific actions/resources), API scopes, and human access (just-in-time elevation). Default-deny, then add grants explicitly.

**Example:** The web app's DB user can `SELECT/INSERT/UPDATE` on its tables but not `DROP` or access other schemas; the read-only reporting service gets `SELECT` only. A leaked credential then can't drop tables.

**Interview angle:** "Your app was compromised — how do you limit the damage?" → least privilege everywhere (scoped DB/IAM permissions, short-lived tokens), so a compromise can't escalate. Often paired with "what's wrong with the app connecting as DB admin?"

## Scopes, claims, and token contents

**Why it matters:** What's *in* a token determines what AuthZ decisions you can make without a lookup — and what you might leak. Seniors design token payloads deliberately.

**Detail:** **Scopes** define what an access token is allowed to do (`read:orders`). **Claims** are statements in the token (`sub`, `roles`, `exp`, `aud`, `iss`). Keep tokens lean — don't stuff sensitive data (it's base64, not encrypted, in a JWT). Always validate `exp`, `iss`, `aud`, and the signature. Put authorization-relevant claims in, but verify critical permissions server-side for sensitive actions.

**Example:** A token carries `roles: ["editor"]` so most checks need no DB hit, but transferring money re-checks permissions and account state server-side rather than trusting a possibly-stale claim.

**Interview angle:** "Can you put the user's role in the JWT and trust it?" → yes for coarse checks, but JWT claims can be stale (role revoked mid-session) and are readable by anyone, so sensitive actions need fresh server-side checks. Trap: putting secrets in a JWT thinking it's encrypted.

## mTLS and service-to-service auth

**Why it matters:** Internal services must authenticate each other, not just users. Seniors know auth applies between machines too.

**Detail:** **Mutual TLS (mTLS)** has both client and server present certificates, so each verifies the other's identity — common in service meshes (Istio/Linkerd) for zero-trust internal traffic. Alternatives: signed service tokens, mutual API keys, or workload identity (SPIFFE/SPIRE). The point: don't assume the internal network is trusted.

**Example:** In a service mesh, the payment service only accepts calls from services presenting a valid mesh-issued cert; a compromised pod without a valid identity can't call it.

**Interview angle:** "How do microservices authenticate each other?" → mTLS / service mesh identity / signed tokens, under a zero-trust model (never trust the network). Contrasts with the outdated "it's behind the firewall, so it's safe" assumption.

## API keys vs tokens

**Why it matters:** A common design decision for machine clients. Misusing API keys (long-lived, broad, hard to rotate) creates standing risk.

**Detail:** **API keys** are simple long-lived secrets identifying an application — easy but coarse, no built-in expiry, and dangerous if leaked. **OAuth tokens** are scoped, expiring, and revocable. For server-to-server, scoped API keys or client-credentials OAuth work; keys should be hashed at rest, scoped, rate-limited, and rotatable. Never embed keys in client-side code or commits.

**Example:** A partner integration uses a scoped, rotatable API key limited to specific endpoints and rate-limited; if it leaks, you rotate it and the blast radius is bounded.

**Interview angle:** "When is an API key OK vs when do you need OAuth?" → keys for simple trusted server-to-server; OAuth when you need delegation, scopes, expiry, and per-user consent. Trap: API keys in frontend JS or git history.

## CSRF and SameSite cookies

**Why it matters:** A classic web vulnerability tied directly to how cookie-based auth works. Auth and security overlap here.

**Detail:** **CSRF** tricks an authenticated user's browser into making an unwanted request that auto-sends their cookie. Defenses: **SameSite cookies** (`Lax`/`Strict` so cookies don't ride cross-site requests — now the browser default-ish), **CSRF tokens** (unguessable per-session token required on state-changing requests), and checking `Origin`/`Referer`. Token-in-header auth (not cookies) is naturally CSRF-immune.

**Example:** A malicious page submits a hidden form to `yourbank.com/transfer`; without SameSite or a CSRF token, the browser includes the session cookie and the transfer succeeds. `SameSite=Lax` blocks the cross-site cookie.

**Interview angle:** "You use cookie auth — how do you prevent CSRF?" → SameSite cookies + CSRF tokens on mutations. Connects back to "where do you store tokens" (cookies → CSRF risk; localStorage → XSS risk).

## Account recovery and the "forgot password" attack surface

**Why it matters:** Recovery flows are often the weakest link — attackers target them instead of the login. Seniors design them defensively.

**Detail:** Password reset must use a **single-use, expiring, cryptographically random token** sent out-of-band (email), never reveal whether an account exists (to prevent enumeration), rate-limit requests, and invalidate sessions on reset. Security questions are weak (often guessable/public). Avoid leaking timing differences that reveal account existence.

**Example:** "Forgot password" always responds "if an account exists, we sent a link" (no enumeration), the link contains a 32-byte random token valid for 15 minutes and usable once, and using it logs out all other sessions.

**Interview angle:** "Design a secure password reset." They listen for: no account enumeration, single-use expiring random token, rate limiting, and session invalidation. Forgetting enumeration protection is a common miss.

## Session management: expiry, fixation, and concurrent sessions

**Why it matters:** Sessions outlive the login moment; managing their lifecycle prevents hijacking and stale-access bugs.

**Detail:** Set idle and absolute timeouts. **Regenerate the session ID on login** to prevent **session fixation** (attacker pre-sets a known session ID). Bind sessions to some context cautiously (IP/User-Agent can break mobile users). Provide "log out everywhere," and invalidate sessions on password change or privilege change. Use `Secure`/`HttpOnly` cookies.

**Example:** On successful login the server issues a *new* session ID, so a session ID an attacker tricked the user into using before login is now useless.

**Interview angle:** "What's session fixation and how do you prevent it?" → regenerate the session ID upon authentication. Bonus: idle vs absolute timeout, and invalidating sessions on sensitive changes.

## Authorization enforcement points (and IDOR)

**Why it matters:** *Where* you check permissions determines whether attackers can bypass them. Missing object-level checks is one of the most common real-world breaches.

**Detail:** Enforce AuthZ on the **server**, on **every** request, at the **object level** — not just by hiding UI. **IDOR** (Insecure Direct Object Reference) is accessing `/orders/123` and changing it to `/orders/124` to read someone else's data because the server only checked authentication, not ownership. Always verify the principal may act on *that specific resource*.

**Example:** `GET /api/invoices/1001` must check that the invoice belongs to the requesting user, not just that the user is logged in. Otherwise enumerating IDs leaks every invoice.

**Interview angle:** "What's IDOR and how do you prevent it?" → enforce object-level authorization server-side (check ownership/relationship per request), use unguessable IDs as defense-in-depth (not as the only control). This is OWASP's #1 (Broken Access Control) — expect it.

## Centralized vs decentralized authorization

**Why it matters:** In microservices, where authorization logic lives affects consistency, latency, and auditability. A senior architecture question.

**Detail:** **Decentralized:** each service enforces its own rules — fast, autonomous, but logic drifts and is hard to audit. **Centralized policy** (a policy engine like OPA/Cedar, or a Zanzibar-style service) keeps authorization rules in one auditable place that services query or embed. Trade-off: a central service adds a dependency/latency; embedded policy (OPA sidecar) mitigates that.

**Example:** Using Open Policy Agent, services send `{user, action, resource}` to a local OPA sidecar evaluating shared Rego policies — consistent rules, low latency, centrally versioned.

**Interview angle:** "How do you keep authorization consistent across 30 services?" → centralized/shared policy (OPA/Cedar/Zanzibar) vs duplicated logic, weighing latency, autonomy, and auditability.

## Zero-trust architecture

**Why it matters:** The modern security posture replacing "trust the internal network." Seniors are expected to know the principle even if they haven't implemented it fully.

**Detail:** **Zero trust** = "never trust, always verify." No implicit trust from network location; every request is authenticated, authorized, and encrypted regardless of origin. Built on strong identity (users and workloads), least privilege, micro-segmentation, mTLS, and continuous verification. Replaces the castle-and-moat (hard perimeter, soft interior) model.

**Example:** Even a request from inside the VPC to the payments service must present a valid identity and pass authorization — a compromised internal host can't freely move laterally.

**Interview angle:** "What does zero trust mean and why move to it?" → no trusted network; verify every request; assume breach. Contrast with perimeter security and explain why lateral movement after a breach motivated the shift.

## Rate limiting and brute-force protection on auth endpoints

**Why it matters:** Login, OTP, and reset endpoints are prime targets for credential stuffing and brute force. Protecting them is a specific senior expectation.

**Detail:** Apply stricter rate limits to auth endpoints (per-IP and per-account), add exponential backoff/lockout after failures, use CAPTCHA or proof-of-work on suspicious patterns, and detect **credential stuffing** (distributed attempts using leaked password lists). Pair with breach-password checks (HaveIBeenPwned k-anonymity API) and MFA.

**Example:** After 5 failed logins for an account, require a CAPTCHA and add delay; detect a single IP trying thousands of accounts and block it — defeating credential stuffing.

**Interview angle:** "How do you protect a login endpoint from brute force and credential stuffing?" → per-account + per-IP rate limits, lockout/backoff, CAPTCHA, breached-password checks, MFA. Connects to the Rate Limiting and Security categories.

## JWT validation pitfalls

**Why it matters:** JWTs are easy to issue but easy to validate *wrong*, and the classic mistakes are real, exploited vulnerabilities. Seniors must know how verification fails.

**Detail:** Common JWT pitfalls: the **`alg: none`** attack (a token claims no signature; a naive verifier accepts it unsigned), **algorithm confusion** (a token signed with HMAC using the server's *public* RSA key as the secret, if the verifier picks the algorithm from the token's header), not verifying **`exp`/`nbf`** (expired tokens accepted), ignoring **`aud`/`iss`** (a token minted for another service accepted), trusting unverified claims for authorization, and putting sensitive data in the (merely base64-encoded, not encrypted) payload. The fixes: pin the expected algorithm server-side (don't trust the header's `alg`), always verify signature + expiry + issuer + audience, and never treat the payload as confidential.

**Example:** A library that reads the `alg` from the token header and a verifier that accepts `alg: none` lets an attacker forge any identity by submitting an unsigned token with `{"sub":"admin"}`. Pinning `alg: RS256` server-side and rejecting anything else closes it.

**Interview angle:** "What goes wrong when validating JWTs?" → `alg:none`, algorithm confusion (HMAC-with-RSA-public-key), skipping exp/iss/aud checks, and treating the payload as secret. Pin the algorithm server-side and verify all standard claims. Knowing the `alg:none` and algorithm-confusion attacks specifically is a strong security-aware signal. Connects to sessions-vs-JWT and Security.

---

**Related:** [Security & RLS](#/security-rls) · [APIs & Backend Logic](#/apis-backend) · [Networking](#/networking)
