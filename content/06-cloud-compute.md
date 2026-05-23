# Cloud & Compute

Where the infrastructure actually runs. Senior cloud questions are about **choosing the right compute model, scaling economically, and designing for the failure of any single component** — plus understanding who's responsible for what.

## IaaS vs PaaS vs SaaS

**Why it matters:** The fundamental cloud abstraction ladder. It frames every "build vs buy vs manage" decision and how much operational burden you take on.

**Detail:** **IaaS** (EC2, raw VMs) — you get compute/storage/network; you manage OS, runtime, scaling, patching. Max control, max ops. **PaaS** (App Engine, Heroku, Fargate-ish, Cloud Run) — you deploy code; the platform handles OS, scaling, runtime. Less control, less ops. **SaaS** (Gmail, Stripe) — you just consume the product. The trade-off axis is **control vs operational burden**.

**Example:** Hosting a custom database with specific kernel tuning → IaaS. Deploying a standard web app fast → PaaS. Sending email → use SaaS (SES/SendGrid), don't run a mail server.

**Interview angle:** "Where would you run X and why?" They want the control-vs-burden trade-off, not a brand name. Senior instinct: use managed/SaaS unless you have a specific reason to own the layer below.

## Serverless vs containers vs VMs

**Why it matters:** The central compute-model decision today. Each has distinct cost, latency, and operational profiles that seniors must match to workload.

**Detail:** **Serverless (FaaS, Lambda)** — event-driven functions, scale-to-zero, pay-per-invocation, no server management; great for spiky/bursty/glue workloads, but suffers **cold starts**, execution-time limits, and statelessness. **Containers (ECS/Cloud Run/K8s)** — long-running, portable, predictable performance, more control; you manage scaling/orchestration. **VMs** — full control, legacy/stateful/specialized workloads. The decision hinges on traffic shape, latency sensitivity, and operational appetite.

**Example:** A webhook handler firing sporadically → Lambda (scale-to-zero, pay nothing when idle). A steady high-traffic API → containers (no cold starts, cheaper at sustained load). A workload needing a specific GPU/kernel → VM.

**Interview angle:** "When is serverless the wrong choice?" → sustained high traffic (cost crosses over vs containers), latency-critical paths (cold starts), long-running jobs (timeouts), or heavy local state. Knowing the *crossover* point shows real judgment.

## Autoscaling: horizontal vs vertical

**Why it matters:** Scaling automatically with demand is the whole promise of cloud. Seniors must know the mechanisms, signals, and limits.

**Detail:** **Vertical scaling** (scale up) = bigger instance — simple, but capped by max instance size and usually requires downtime/restart. **Horizontal scaling** (scale out) = more instances behind a load balancer — near-unlimited, but requires **stateless** services. **Autoscaling** adds/removes instances based on signals (CPU, memory, request rate, queue depth, custom metrics). Watch scale-up lag (instances take time to boot — pre-warm or scale on leading indicators).

**Example:** A queue-backed worker autoscales on **queue depth** (a leading indicator of load) rather than CPU, adding workers before the backlog grows and removing them when it drains.

**Interview angle:** "How do you handle a 10x traffic spike?" → horizontal autoscaling (requires statelessness), scale on the right metric, account for boot latency, and protect downstream (DB connection limits don't autoscale!). Trap: autoscaling the app but melting the database.

## Managed services trade-offs

**Why it matters:** "Use the managed version" is usually right, but seniors must articulate when ownership is worth the cost — and the lock-in.

**Detail:** Managed services (RDS, ElastiCache, SQS, managed Kafka) offload patching, backups, failover, and scaling — saving enormous ops time and reducing risk. Costs: higher $ per unit, less control/tuning, version lag, and **vendor lock-in**. Self-hosting gives control and portability but demands expertise and on-call burden you probably underestimate.

**Example:** Use RDS (managed Postgres) instead of self-managed Postgres on EC2 — automated backups, Multi-AZ failover, and patching are worth the premium for almost everyone. Self-host only if you need an extension/version RDS won't support.

**Interview angle:** "Managed DB or run your own?" → managed by default (reliability/ops savings); self-host only for specific control needs, weighing lock-in. The mature answer values engineering time over the cost delta.

## Multi-AZ and multi-region

**Why it matters:** The foundation of cloud high availability. Confusing AZ-level and region-level redundancy is a common gap.

**Detail:** A **region** is a geographic area; an **Availability Zone (AZ)** is an isolated datacenter within it (independent power/network). **Multi-AZ** survives a datacenter failure with low-latency sync replication — the default for production HA. **Multi-region** survives a whole-region outage and reduces global latency, but is far more complex (async replication, data sovereignty, conflict handling, cost). Most apps need multi-AZ; few truly need multi-region.

**Example:** RDS Multi-AZ keeps a synchronous standby in another AZ for automatic failover. A global app adds read replicas or active-active regions for latency and region-failure survival — at significant complexity.

**Interview angle:** "How do you make this highly available?" → multi-AZ first (covers the common failure, low complexity). Only invoke multi-region when the requirement (region failure tolerance or global latency) justifies the cost. Trap: jumping to multi-region for an app that only needs multi-AZ.

## Cloud cost models: on-demand, reserved, spot

**Why it matters:** Cloud bills balloon without cost-aware architecture. Seniors are expected to optimize compute spend, not just performance.

**Detail:** **On-demand** — pay per hour/second, no commitment, most expensive; for variable/unpredictable load. **Reserved Instances / Savings Plans** — commit 1–3 years for ~40–70% off; for steady baseline load. **Spot** — bid on spare capacity at up to ~90% off, but can be reclaimed with ~2 min notice; for fault-tolerant, interruptible workloads (batch, CI, stateless workers). A common pattern: reserved for baseline, on-demand for normal variance, spot for burst/batch.

**Example:** A baseline of 10 always-on instances → Savings Plan. Bursty traffic above that → on-demand. A nightly batch job → spot (cheap, and interruption just retries).

**Interview angle:** "Your AWS bill doubled — how do you cut it?" → right-size instances, reserved/savings for steady load, spot for interruptible work, scale-to-zero serverless for spiky, and find idle/oversized resources. Knowing spot's interruption model and where it's safe is a strong signal.

## Cold starts

**Why it matters:** The signature latency cost of serverless. Seniors must know what causes them and how to mitigate.

**Detail:** A **cold start** happens when a new function instance must be initialized (provision sandbox, load runtime, init code/connections) before handling a request — adding 100ms to several seconds, worse for heavy runtimes (JVM) and large dependency graphs. Mitigations: provisioned concurrency (keep instances warm), smaller deployment packages, lighter runtimes, lazy-loading non-critical init, and avoiding VPC-attached cold starts where possible.

**Example:** A Java Lambda cold-starts in ~3s; switching to a leaner runtime, trimming dependencies, and enabling provisioned concurrency cuts user-facing p99 latency dramatically.

**Interview angle:** "Users report random slow requests on your Lambda API — why?" → cold starts on scale-out / after idle. Fixes: provisioned concurrency, smaller packages, keep-warm, or move latency-critical paths to containers. Connects to serverless trade-offs.

## The shared responsibility model

**Why it matters:** Misunderstanding who secures what causes breaches (e.g., public S3 buckets). A foundational cloud-security concept interviewers expect.

**Detail:** The cloud provider secures the **cloud** (physical datacenters, hypervisor, managed-service internals); **you** secure what's **in** the cloud (your data, IAM config, network rules, OS patching on IaaS, app code, access controls). The line shifts by service: with IaaS you patch the OS; with PaaS/SaaS the provider does more. Most breaches are customer-side misconfiguration, not provider failure.

**Example:** AWS guarantees S3 durability and infrastructure security; making a bucket public and leaking data is *your* misconfiguration — squarely on the customer side of the line.

**Interview angle:** "Whose fault is a leaked public S3 bucket?" → the customer's; the provider secures infrastructure, you secure configuration and data. Be able to draw the line for IaaS vs PaaS vs SaaS.

## Networking primitives: VPC, subnets, security groups

**Why it matters:** Cloud network isolation is where you enforce least-privilege at the infrastructure layer. Seniors design network boundaries.

**Detail:** A **VPC** is your isolated virtual network. **Public subnets** (route to an internet gateway) host load balancers/bastions; **private subnets** host app servers and databases (no direct inbound internet; outbound via NAT). **Security groups** are stateful instance-level firewalls (allow rules); **NACLs** are stateless subnet-level rules. Default-deny, then open only required ports between specific tiers.

**Example:** The ALB sits in a public subnet; app servers and the DB sit in private subnets. The DB's security group only allows port 5432 *from the app servers' security group* — nothing from the internet.

**Interview angle:** "How do you make sure the database isn't reachable from the internet?" → private subnet, no public IP, security group allowing only the app tier. Knowing security groups are stateful (return traffic auto-allowed) vs NACLs stateless is a depth signal.

## Object storage, block storage, file storage

**Why it matters:** Picking the wrong storage type wastes money and performance. Seniors match storage class to access pattern.

**Detail:** **Object storage** (S3) — flat namespace of immutable objects via API, infinitely scalable, cheap, HTTP-accessible, great for static assets/backups/data lakes; not a filesystem. **Block storage** (EBS) — raw volumes attached to one instance, low latency, for databases and boot disks. **File storage** (EFS/NFS) — shared POSIX filesystem mountable by many instances. Object storage also has tiers (Standard → Infrequent Access → Glacier) trading retrieval time for cost.

**Example:** Database data files → EBS (block, low-latency, single attach). User uploads → S3 (object, served via CDN). A shared content directory across many app servers → EFS.

**Interview angle:** "Where do you store X?" → match access pattern: object for blobs/static, block for DB volumes, file for shared POSIX needs. Bonus: lifecycle policies tiering old data to Glacier for cost.

## Edge computing and global distribution

**Why it matters:** Latency is physics — light takes ~150ms round-trip across the globe. Seniors push compute and data toward users.

**Detail:** **Edge compute** (Cloudflare Workers, Lambda@Edge, regional edge functions) runs logic at points of presence near users for personalization, auth, redirects, and caching decisions without hitting origin. Pair with edge data (KV stores, replicated read caches). The trade-off: limited runtime/CPU/memory at the edge and eventual consistency of edge state.

**Example:** Geo-routing, A/B bucketing, and JWT validation run in an edge worker in <10ms near the user; only genuine dynamic data round-trips to the origin region.

**Interview angle:** "How do you cut latency for users far from your region?" → CDN + edge compute for cacheable/lightweight logic, multi-region for stateful data. Know edge runtime constraints.

## Capacity planning and right-sizing

**Why it matters:** Over-provisioning wastes money; under-provisioning causes outages. Seniors plan capacity with data, not vibes.

**Detail:** Estimate load (RPS, data growth, peak/avg ratio), benchmark per-instance capacity, add headroom for spikes and failover (e.g., N+1 across AZs so losing one AZ doesn't overload others), and right-size by observing real utilization (downsize idle instances, fix oversized ones). Continuously revisit — workloads drift. Combine with autoscaling for variance.

**Example:** Running 3 AZs at ≤66% utilization each means losing one AZ leaves the other two able to absorb its traffic without overload. Spotting instances at 5% CPU flags right-sizing savings.

**Interview angle:** "How many instances do you need?" → derive from load × per-instance capacity + headroom + failover redundancy, validated against real metrics. Trap: sizing for average instead of peak, or no failover headroom.

## Disaster recovery strategies in the cloud

**Why it matters:** Region-level and account-level failures happen. Seniors choose a DR strategy matched to RPO/RTO and budget. (RPO/RTO defined in Availability & Recovery.)

**Detail:** DR patterns by cost/recovery-speed: **Backup & Restore** (cheapest, slow RTO — restore from backups), **Pilot Light** (core systems minimally running, scale up on failover), **Warm Standby** (scaled-down full copy always running), **Multi-site Active-Active** (full capacity everywhere, near-zero RTO, most expensive). IaC makes recreating environments feasible; data replication strategy drives RPO.

**Example:** A startup uses Backup & Restore (nightly cross-region backups, accept hours of RTO). A bank runs active-active across regions (seconds of RTO, double the infra).

**Interview angle:** "Design DR for this system." → ask for RPO/RTO and budget first, then pick the pattern that fits. Naming the four patterns and tying them to RPO/RTO/cost is the senior answer; one-size-fits-all is the junior one.

## IAM, roles, and least-privilege in the cloud

**Why it matters:** Cloud IAM misconfig is a leading breach cause. Seniors design tight, role-based access for both humans and workloads.

**Detail:** Grant **roles** (temporary credentials assumed by services/users) rather than long-lived access keys; scope policies to specific actions and resource ARNs; default-deny. Workloads use **instance/pod roles** (no embedded keys). Humans get least-privilege, time-bound, MFA-protected access. Audit with access analyzers; rotate and avoid wildcard (`*`) policies.

**Example:** The app's EC2 instance role allows only `s3:GetObject` on one bucket and `secretsmanager:GetSecretValue` on its own secret — a compromised instance can't touch anything else. No access keys live on disk.

**Interview angle:** "How does your app authenticate to AWS without storing keys?" → instance/pod IAM roles providing rotated temporary credentials. Trap: hardcoded access keys (leak risk). Connects to least privilege and shared responsibility.

## Avoiding and managing vendor lock-in

**Why it matters:** Deep coupling to proprietary services trades portability for velocity. Seniors make that trade-off consciously, not accidentally.

**Detail:** Proprietary managed services (DynamoDB, Lambda, proprietary queues) boost speed but lock you in; open standards (Postgres, Kubernetes, S3-compatible APIs, OpenTelemetry) preserve portability at some convenience cost. Mitigations: abstraction layers at boundaries, standard protocols, and IaC. But over-abstracting "to stay portable" often costs more than the lock-in you feared — usually a calculated bet, not avoidance at all costs.

**Example:** Choosing managed Postgres (portable) over a proprietary DB keeps migration feasible; choosing Lambda accepts lock-in for development speed — a deliberate decision documented as such.

**Interview angle:** "How much should we worry about cloud lock-in?" → it's a deliberate trade-off (velocity vs portability), mitigated by standards/abstractions where the risk is high, but don't cripple velocity chasing theoretical portability. Calibrated judgment is the signal.

## FinOps and cost observability

**Why it matters:** Cost is now an engineering metric. Seniors instrument and attribute spend, not just performance.

**Detail:** **FinOps** brings cost visibility and accountability to engineering: tag resources for cost attribution (per team/service/feature), set budgets and anomaly alerts, review the bill regularly, and treat cost as a first-class non-functional requirement. Architectural choices (serverless vs always-on, data egress, storage tiers, chatty cross-AZ traffic) have direct cost consequences worth modeling up front.

**Example:** Tagging every resource by service reveals one feature's analytics pipeline drives 40% of the bill via cross-region data transfer — invisible without cost attribution, fixable by colocating.

**Interview angle:** "How do you keep cloud costs under control as you grow?" → tagging/attribution, budgets + anomaly alerts, architectural cost awareness (egress, AZ traffic, idle resources), and regular review. Mentioning that data transfer/egress is a sneaky cost shows real experience.

## Service quotas and limits

**Why it matters:** Cloud accounts have soft and hard limits on nearly everything, and hitting one mid-incident or mid-scaling-event causes outages that look mysterious. A real operational gotcha seniors plan around.

**Detail:** Every cloud service has **quotas** — max instances per region, Lambda concurrent executions, API rate limits, IP/ENI counts, account-level caps. Many are soft (raisable via a support request that *takes time*) and some are hard. The trap: autoscaling tries to add capacity during a spike but hits the instance/concurrency quota and *can't*, so the outage continues despite "infinite cloud." Plan by knowing your critical limits, requesting increases *ahead* of need (not during an incident), monitoring usage against quotas, and load-testing to the real ceiling.

**Example:** A traffic surge triggers autoscaling, but the account's vCPU quota in that region is maxed, so no new instances launch and the site stays down — even though "the cloud is elastic." The fix (a quota increase) takes hours of support turnaround you don't have mid-incident. Pre-raising the quota would have prevented it.

**Interview angle:** "Autoscaling didn't add capacity during a spike despite available budget — why?" → hit a service quota/limit (instances, Lambda concurrency, ENIs); soft limits need *advance* increase requests. Knowing the cloud isn't actually infinite — and that you pre-raise quotas and monitor against them — is real operational seniority. Connects to capacity planning.

## Cloud networking connectivity (peering, PrivateLink, Transit Gateway)

**Why it matters:** Connecting VPCs, accounts, and on-prem securely is core cloud architecture, and the options have real trade-offs in routing, security, and cost.

**Detail:** Options to connect networks privately (without traversing the public internet): **VPC peering** (direct 1:1 link between two VPCs — simple, but non-transitive, so N VPCs need a mesh of N² peerings), **Transit Gateway** (a hub-and-spoke router connecting many VPCs/on-prem — scales the mesh problem away), **PrivateLink / VPC endpoints** (expose a *specific service* privately without exposing whole networks — least-privilege connectivity, great for SaaS/cross-account service access), and **Direct Connect / VPN** for on-prem links. Choose by scale (peering for a few, Transit Gateway for many), and granularity (PrivateLink to share one service vs peering to join networks).

**Example:** A company with 30 VPCs uses a Transit Gateway hub instead of ~435 individual peerings. To let another account consume just its payments API privately, it uses PrivateLink (exposes only that service endpoint), not full VPC peering (which would join entire networks and over-share).

**Interview angle:** "How do you privately connect many VPCs / expose one service across accounts?" → Transit Gateway for many-VPC hub-and-spoke (peering doesn't scale / isn't transitive), PrivateLink for least-privilege single-service exposure, Direct Connect/VPN for on-prem. Knowing peering is non-transitive and PrivateLink is service-scoped is the depth signal. Connects to VPC/networking (Networking).

## Multi-account strategy and governance

**Why it matters:** Mature cloud orgs don't run everything in one account — they use many accounts for isolation, blast-radius control, and billing. A senior/architect-level concern.

**Detail:** Using **separate accounts** per environment (prod/staging/dev) and per team/workload provides hard **isolation** (a blast radius / security boundary — a compromise or runaway cost in one account doesn't touch others), clean **billing attribution**, and independent quotas. An **organization** with a **landing zone** (AWS Organizations + Control Tower, GCP folders) centralizes governance: guardrails via **Service Control Policies** (org-wide deny rules nothing can override), centralized logging/audit, consolidated billing, and standardized account provisioning. This is the cloud-scale application of least privilege and blast-radius isolation.

**Example:** Prod and dev are separate accounts, so a developer's mistake (or a leaked dev credential) can't touch production resources — a hard boundary, not just IAM policy. An org-level SCP denies disabling CloudTrail in *any* account, a guardrail no individual account admin can override.

**Interview angle:** "Would you run prod and dev in the same cloud account?" → no; separate accounts give hard isolation (blast radius, security, billing), governed by an org with landing zone + SCPs for guardrails. Recognizing accounts as a *security/blast-radius boundary* (stronger than IAM within one account) is the senior signal. Connects to least privilege and cell-based isolation.

## Object storage consistency and durability

**Why it matters:** Object storage (S3) has a specific durability and consistency model that affects correctness; assuming filesystem semantics causes bugs. Seniors know the guarantees.

**Detail:** Object stores like S3 offer extreme **durability** (11 nines — via replication across devices/AZs) and high availability, but they're **not a filesystem**: objects are immutable (you replace, not edit-in-place), there's no atomic rename/move (it's copy+delete), and listings can lag. **Consistency**: S3 now provides **strong read-after-write consistency** for new objects and overwrites (it was eventually consistent before Dec 2020 — older designs added workarounds for that). There's no locking/transactions across objects, so coordinating concurrent writers needs external mechanisms (conditional writes, versioning, a separate lock). Use object storage for blobs/backups/static assets — not as a transactional database or a POSIX filesystem.

**Example:** Two processes "appending" to the same S3 object actually each overwrite it (no append, no locking) → one clobbers the other. The correct pattern is separate objects + a manifest, or versioning, not treating S3 like a mutable file. Relying on a `list` immediately after upload could historically miss the object (eventual listing).

**Interview angle:** "Can you treat S3 like a filesystem / database?" → no: immutable objects (no in-place edit, no atomic rename), no cross-object transactions/locking, listings can lag; but 11-nines durability and now strong read-after-write for objects. Knowing the no-atomic-rename and no-locking limits (and the 2020 consistency change) is real S3 experience. Connects to object storage (Database) and large media (System Design).

---

**Related:** [Hosting & Deployment](#/hosting-deployment) · [Load Balancing & Scaling](#/load-balancing-scaling) · [Availability & Recovery](#/availability-recovery) · [Networking](#/networking)
