# Hosting & Deployment

How code gets from a commit to running in production safely. Senior interviews focus on **shipping without downtime, rolling back fast, and keeping environments reproducible** — the difference between "deploy is scary" and "deploy is boring."

## Deployment strategies: blue-green, canary, rolling

**Why it matters:** How you release determines blast radius and rollback speed. Choosing the right strategy is the core deployment design question.

**Detail:** **Rolling** — replace instances in batches; no extra capacity needed, but mixed versions run simultaneously and rollback is slow. **Blue-green** — run two full environments; deploy to green, flip the router, keep blue ready for instant rollback (doubles infra cost during deploy). **Canary** — route a small % of traffic to the new version, watch metrics, then ramp up; catches problems with minimal user impact but needs good observability and automation.

**Example:** A high-risk change goes out as a canary: 1% → watch error rate/latency → 10% → 50% → 100%, auto-rolling back if metrics regress. A simple config change uses rolling.

**Interview angle:** "How do you deploy a risky change to millions of users?" → canary with metric-gated promotion + auto-rollback. Know blue-green's instant-rollback benefit and its cost, and that rolling means version skew (your API and DB must tolerate it).

## Containers vs VMs

**Why it matters:** The packaging decision underlying modern deployment. Seniors must articulate the isolation/overhead trade-off.

**Detail:** **VMs** virtualize hardware — each has a full guest OS; strong isolation, heavy (GBs, slow boot). **Containers** share the host kernel and isolate at the process level (namespaces + cgroups) — lightweight (MBs, sub-second start), dense, portable, but weaker isolation (kernel shared). Containers made microservices and fast autoscaling practical.

**Example:** Packing 50 microservice instances on one host: containers (shared kernel, fast start) vastly outperform 50 VMs (50 guest OSes). For hard multi-tenant isolation, VMs (or microVMs like Firecracker) are safer.

**Interview angle:** "Containers vs VMs — when each?" → containers for density/speed/portability and same-trust workloads; VMs/microVMs when you need strong isolation between untrusted tenants. Know containers share the host kernel (the key security caveat).

## Immutable infrastructure

**Why it matters:** "Don't patch servers, replace them" eliminates configuration drift — a major source of "works on that box, not this one" incidents.

**Detail:** Instead of mutating running servers (SSH in, install, tweak), you build a versioned **image** and deploy fresh instances from it; to change anything, build a new image and replace. This makes deployments reproducible, rollbacks trivial (deploy the old image), and kills snowflake servers. Pairs with infrastructure-as-code and autoscaling.

**Example:** A new release bakes a new AMI/container image; the autoscaling group replaces instances with the new image. Rollback = point back at the previous image. No one ever SSHes in to fix things.

**Interview angle:** "What's immutable infrastructure and why?" → no in-place mutation, replace via versioned images, eliminating drift and enabling clean rollbacks. Contrast with config-drift pain of mutable servers.

## The 12-Factor App

**Why it matters:** The canonical checklist for cloud-native apps. Interviewers use it to test whether you build deployable, scalable services by default.

**Detail:** Key factors: **config in the environment** (not in code), **explicit dependencies**, **stateless processes** (state in backing services), **backing services as attached resources** (swap a DB by changing a URL), **port binding**, **disposability** (fast startup/graceful shutdown), **dev/prod parity**, and **logs as event streams** (write to stdout, let the platform route them). The thread throughout: statelessness + externalized config = horizontal scalability.

**Example:** The app reads `DATABASE_URL` from the environment, writes logs to stdout, holds no local session state, and starts in seconds — so the platform can run N identical copies and replace them freely.

**Interview angle:** "What makes an app cloud-native / easily deployable?" → cite 12-factor principles, especially stateless processes, env config, and logs to stdout. These recur in scaling and observability questions.

## Environment configuration and secrets management

**Why it matters:** Leaked secrets and config-in-code cause breaches and "it works in staging but not prod" failures. A daily senior concern.

**Detail:** Keep config (DB URLs, feature flags, keys) **out of the codebase** and inject per environment. **Secrets** (passwords, API keys, certs) go in a dedicated manager (AWS Secrets Manager, Vault, SSM Parameter Store) — encrypted, access-controlled, audited, rotatable — never in git, env files committed to the repo, or images. Distinguish non-secret config from secrets.

**Example:** Production DB credentials live in Secrets Manager, fetched at boot via the instance's IAM role and rotated automatically; the repo contains zero credentials. A leaked repo exposes no secrets.

**Interview angle:** "Where do secrets live and how are they rotated?" → secret manager with IAM-scoped access, automatic rotation, audit logs; never in code/images. Trap: `.env` committed to git, or secrets baked into Docker images (visible in layers).

## Reverse proxies

**Why it matters:** The component sitting in front of app servers handling TLS, routing, and buffering. Seniors should know what it does and why.

**Detail:** A **reverse proxy** (Nginx, Envoy, HAProxy) fronts backend servers and handles **TLS termination**, request routing/path-based routing, compression, static-file serving, request buffering (protecting slow backends from slow clients), and basic load balancing. It centralizes cross-cutting edge concerns and hides backend topology from clients.

**Example:** Nginx terminates HTTPS, gzips responses, serves `/static/` from disk, and proxies `/api/` to the Node app — so the app handles only application logic over plain HTTP internally.

**Interview angle:** "What does a reverse proxy do for you?" → TLS termination, routing, buffering, compression, load balancing, hiding internals. Distinguish from a forward proxy (client-side). Connects to load balancing and the API gateway.

## Zero-downtime deployments

**Why it matters:** Users shouldn't notice deploys. Achieving this requires coordinating instance replacement, connection draining, and backward compatibility.

**Detail:** Combine: a deployment strategy that keeps capacity (rolling/blue-green), **health checks** so traffic only goes to ready instances, **connection draining** (let in-flight requests finish before terminating an instance), graceful shutdown (handle SIGTERM), and **backward-compatible DB migrations** (old + new code coexist). Readiness vs liveness probes prevent routing to a not-yet-ready instance.

**Example:** During a rolling deploy, the LB stops sending new requests to a draining instance, waits for its open requests to complete, then it's replaced — users see no errors. The migration was expand/contract so both versions work against the same schema.

**Interview angle:** "How do you deploy with zero downtime?" → keep capacity + health/readiness checks + connection draining + graceful shutdown + backward-compatible migrations. The migration coordination is the part juniors miss.

## Feature flags

**Why it matters:** Decoupling deploy from release is a senior superpower — ship code dark, turn it on gradually, kill it instantly. Reduces deploy risk dramatically.

**Detail:** **Feature flags** gate code paths at runtime so you can deploy code disabled, enable for internal users, do percentage/canary rollouts, run A/B tests, and instantly **kill-switch** a bad feature without a redeploy. Costs: flag debt (clean up stale flags), testing combinatorics, and an external dependency (cache flag state). Tools: LaunchDarkly, Unleash, or homegrown.

**Example:** A risky new checkout flow ships behind a flag, enabled for the team, then 1% of users, then 50%; a spike in errors flips the flag off in seconds — no rollback deploy needed.

**Interview angle:** "How do you separate deploying code from releasing a feature?" → feature flags + gradual rollout + kill switch. Bonus: discuss flag debt and that flags + trunk-based development enable continuous deployment.

## Rollbacks and forward-fixes

**Why it matters:** When a deploy goes bad, recovery speed is everything. Seniors plan rollback *before* deploying.

**Detail:** Prefer fast, automated rollback (redeploy the previous immutable image / flip blue-green / disable the flag). The catch: **rolling back code is easy; rolling back a DB migration is not** — if the new code already wrote new-schema data, reverting can lose or corrupt it. Hence backward-compatible migrations (expand/contract) so you can roll back code without touching the schema. Sometimes a forward-fix is safer than rollback.

**Example:** A bug ships; because the schema change was additive and the feature is flag-gated, you flip the flag off (instant) rather than rolling back the deploy or migration.

**Interview angle:** "Your deploy broke prod — roll back the code, but you already ran a migration. Now what?" → this is why migrations must be backward-compatible and decoupled from code; discuss expand/contract and flags. A great discriminator.

## Health checks: liveness vs readiness

**Why it matters:** Orchestrators rely on these to route traffic and restart instances. Getting them wrong causes either downtime or crash loops.

**Detail:** A **liveness** probe asks "is this process alive, or should it be killed and restarted?" A **readiness** probe asks "can this instance serve traffic *right now*?" — fail it during startup, warm-up, or when a critical dependency is down, and the LB stops routing to it without killing it. Conflating them causes restart loops (readiness failure misread as liveness) or routing to unready instances.

**Example:** On boot, a service fails readiness until it has loaded its cache and connected to the DB — so it isn't sent traffic prematurely — while liveness stays healthy so it isn't killed.

**Interview angle:** "Difference between liveness and readiness probes?" → liveness = restart if failed; readiness = pull from LB if failed (but keep running). Trap: a readiness check that calls a downstream dependency can take your whole fleet out of rotation if that dependency blips.

## Graceful shutdown

**Why it matters:** Abruptly killed processes drop in-flight requests and corrupt work. Handling shutdown signals is a hallmark of production-grade services.

**Detail:** On **SIGTERM** (sent before SIGKILL during scale-down/deploy), the app should stop accepting new requests, finish in-flight ones within a grace period, flush logs/metrics, close DB connections and consumers cleanly, then exit. Coordinate with the LB/orchestrator's connection draining and `terminationGracePeriod`.

**Example:** A worker receives SIGTERM, stops pulling new jobs, finishes its current job, acks it, closes the queue connection, and exits — no half-processed job, no dropped request.

**Interview angle:** "What happens to in-flight requests when you scale down or deploy?" → graceful shutdown on SIGTERM + connection draining; otherwise you drop requests/corrupt state. Shows you think about the instance lifecycle, not just the happy path.

## Infrastructure as Code (IaC)

**Why it matters:** Manual console clicking is unrepeatable and undocumented. IaC makes infrastructure versioned, reviewable, and reproducible — a baseline senior expectation. (Deeper in Cloud & Compute.)

**Detail:** Declare infrastructure (networks, servers, DBs, IAM) in code (Terraform, CloudFormation, Pulumi, CDK), version it in git, review changes via PR, and apply through a pipeline. Benefits: reproducible environments, drift detection, disaster recovery (recreate from code), and an audit trail. Declarative tools converge to a desired state.

**Example:** `terraform apply` provisions the entire staging environment identically to production from the same modules; spinning up a DR region is re-running the code with different variables.

**Interview angle:** "How do you keep staging and prod identical?" → IaC with shared modules + per-env variables. Bonus: state management, plan/apply review, and treating infra changes like code changes.

## Build artifacts and reproducible builds

**Why it matters:** "Build once, deploy everywhere" prevents the environment from changing what ships. Reproducibility underpins trustworthy rollbacks.

**Detail:** Build a **single immutable artifact** (container image, jar, bundle) once in CI, version it, store it in a registry, and promote that *same* artifact through staging → prod (never rebuild per environment). Pin dependency versions (lockfiles) and base images by digest so the same inputs produce the same output. Environment differences come only from injected config.

**Example:** CI builds `myapp:1.4.2@sha256:...`, runs tests against it, promotes the exact digest to prod. The thing tested is the thing deployed — no "rebuilt and now it's different."

**Interview angle:** "Why build once and promote instead of rebuilding per environment?" → eliminates build-time variance; what you tested is what you ship; clean rollback to a known artifact. Trap: separate builds for staging and prod.

## Orchestration and scheduling (Kubernetes basics)

**Why it matters:** Kubernetes is the de facto container orchestrator; seniors should understand its model even if they don't write YAML daily.

**Detail:** Kubernetes runs containers (in **pods**) across a cluster, handling scheduling, self-healing (restart failed pods), scaling (HPA), rolling updates, service discovery, and config/secret injection. Core objects: **Pod**, **Deployment** (declarative replicas + rollout), **Service** (stable virtual IP / LB), **ConfigMap/Secret**, **Ingress**. You declare desired state; the control loop reconciles reality to it.

**Example:** A Deployment specifies `replicas: 5`; if a node dies, the scheduler reschedules its pods elsewhere to restore 5 — self-healing without human action.

**Interview angle:** "What does Kubernetes give you over running containers manually?" → declarative desired-state, self-healing, rolling updates, scaling, service discovery. Know the reconciliation-loop mental model and the cost (operational complexity — "do you actually need k8s?").

## CDN and edge for hosting static and dynamic content

**Why it matters:** Where content is served from affects latency and origin load. Seniors push work to the edge appropriately. (Deep dive in Caching & CDN.)

**Detail:** Serve static assets and cacheable responses from a **CDN** (CloudFront, Cloudflare, Fastly) at edge locations near users; offload TLS and absorb traffic spikes/DDoS at the edge. **Edge compute** (Cloudflare Workers, Lambda@Edge) runs logic close to users for personalization, auth checks, and A/B routing without a round trip to origin.

**Example:** A global app serves its SPA bundle and images from the CDN edge (sub-50ms worldwide) and runs auth-redirect logic in an edge worker, hitting origin only for dynamic data.

**Interview angle:** "How do you reduce latency for a global user base?" → CDN/edge for static + cacheable dynamic, multi-region origin for the rest. Connects hosting to caching and load balancing.

## Static site hosting and JAMstack (and GitHub Pages)

**Why it matters:** Not everything needs a server. Knowing when static hosting suffices shows cost-awareness and right-sizing.

**Detail:** **Static hosting** (GitHub Pages, Netlify, Cloudflare Pages, S3+CloudFront) serves pre-built HTML/CSS/JS from a CDN — cheap, fast, secure (no server to exploit), trivially scalable. Dynamic needs are met via client-side calls to APIs/serverless functions (the **JAMstack** model). Limits: no server-side secrets, build-time data only (unless client-fetched).

**Example:** A docs site or marketing page is built to static files and served from GitHub Pages' CDN for free — no servers, no scaling worries, instant global delivery. (This very repo's site is hosted exactly this way.)

**Interview angle:** "When would you *not* run a backend server for the frontend?" → static/JAMstack when content is mostly static or data is fetched client-side; pair with serverless for dynamic bits. Shows you don't over-engineer.

## Multi-environment promotion (dev → staging → prod)

**Why it matters:** A disciplined promotion path catches issues before users do. Seniors design the pipeline and the parity between stages.

**Detail:** Code/artifacts flow through environments with increasing fidelity to prod: **dev** (fast iteration), **staging/pre-prod** (prod-like, integration + smoke tests, ideally same IaC), and **production**. Maintain **dev/prod parity** to avoid environment-specific surprises; gate promotions on tests and approvals. Use the *same artifact* across stages, varying only injected config.

**Example:** A release passes CI in dev, deploys to a prod-mirroring staging where E2E and load tests run, then promotes the identical image to prod via canary. Staging uses the same Terraform modules as prod.

**Interview angle:** "Walk me through how a change reaches production." They want a coherent promotion pipeline with parity, automated gates, single-artifact promotion, and a safe prod rollout — tying CI/CD, IaC, and deployment strategy together.

## Service mesh and the sidecar pattern

**Why it matters:** As microservices proliferate, cross-cutting concerns (mTLS, retries, observability, traffic routing) are best handled by infrastructure, not duplicated in every service. The service mesh is the standard answer seniors should know.

**Detail:** A **service mesh** (Istio, Linkerd) deploys a **sidecar** proxy (e.g., Envoy) alongside each service instance; all traffic flows through the sidecar, which transparently handles **mTLS** (zero-trust service identity), **retries/timeouts/circuit breaking**, **load balancing**, **traffic shifting** (canary/blue-green at the mesh layer), and **telemetry** (metrics/traces) — without changing application code. A **control plane** configures all the sidecars centrally. Trade-off: significant operational complexity and a per-request latency/resource cost from the proxy hop, so it's overkill for small systems.

**Example:** With a mesh, shifting 5% of traffic to a canary, enforcing mTLS between services, and getting consistent retry/timeout behavior + golden-signal metrics for every service requires zero app code — it's all sidecar config from the control plane. Without it, each service would reimplement those concerns.

**Interview angle:** "How do you handle mTLS, retries, and traffic shifting across 50 services without changing every codebase?" → service mesh + sidecar proxies (handle cross-cutting concerns in infra), with a control plane. Know the cost (complexity + latency hop) and that it's overkill for small systems. Connects to mTLS/zero-trust (Auth), circuit breakers (Availability), and canary deploys.

## Configuration drift and detection

**Why it matters:** Environments silently diverge from their intended state over time, causing "works in staging, breaks in prod" mysteries. Detecting and preventing drift is core to reliable operations.

**Detail:** **Configuration drift** is when running infrastructure diverges from its declared/source-of-truth state — via manual hotfixes, out-of-band changes, or untracked tweaks. It causes irreproducible environments and surprise failures. Defenses: **immutable infrastructure** (replace, never mutate, so drift can't accumulate), **IaC with drift detection** (`terraform plan` shows real-vs-declared diffs), **GitOps** controllers that continuously reconcile reality to the git-declared state (auto-correcting manual changes), and disabling manual prod access. The principle: the declared state is the truth, and any deviation is detected and corrected, not left to fester.

**Example:** An engineer SSHes in to bump a config value to fix an incident; weeks later that undocumented change causes a different failure that no one can explain because it's not in any repo. With GitOps, the controller would have reverted the manual change back to the declared state (forcing the fix into git), and with immutable infra there'd be no box to SSH into.

**Interview angle:** "Why does 'works in staging, fails in prod' happen, and how do you prevent it?" → configuration drift; prevent with immutable infra, IaC + drift detection (terraform plan), and GitOps reconciliation. Connects to immutable infrastructure, IaC, and GitOps (CI/CD).

## Deploying stateful services

**Why it matters:** Stateless deploys are easy; deploying databases and other stateful systems safely is genuinely hard and a frequent source of outages. Seniors know why and how it differs.

**Detail:** Stateful services (databases, stateful caches, brokers) can't be casually replaced like stateless instances — they hold data with identity, persistent storage, and often quorum/leadership. Deploying them needs: **ordered, careful rollouts** (don't replace all replicas at once — lose quorum/data), **persistent storage** that survives instance replacement (attached volumes, not ephemeral disk), **leader/quorum awareness** (drain/step-down a leader before replacing it), and **backward-compatible data/schema changes** (expand/contract). In Kubernetes, **StatefulSets** (stable identities, ordered rollout, persistent volume claims) exist precisely for this, versus Deployments for stateless pods. Generally, prefer **managed** stateful services (RDS, managed Kafka) so the provider handles the hard parts.

**Example:** Upgrading a 3-node database cluster, you roll one node at a time, waiting for it to rejoin and resync before the next (preserving quorum) — replacing all three at once would lose data and quorum. A StatefulSet gives each node a stable identity and persistent volume so a replaced pod reattaches its data; a plain Deployment would orphan the data.

**Interview angle:** "Why is deploying a database harder than a stateless service, and how do you do it?" → state has identity + persistent storage + quorum/leadership, so you need ordered rollouts, persistent volumes, leader-aware draining, and backward-compatible schema (or just use a managed service). Knowing StatefulSets vs Deployments and the quorum-preservation point is the senior signal. Connects to zero-downtime migrations (Database) and quorum (Availability).

---

**Related:** [CI/CD & Version Control](#/cicd-version-control) · [Cloud & Compute](#/cloud-compute) · [Load Balancing & Scaling](#/load-balancing-scaling) · [Availability & Recovery](#/availability-recovery)
