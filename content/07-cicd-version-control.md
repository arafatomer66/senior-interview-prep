# CI/CD & Version Control

How a team turns commits into shipped software repeatedly and safely. Senior questions here probe **branching discipline, pipeline design, and the cultural practices** (small batches, automated gates) that let teams deploy many times a day without fear.

## Git branching models: trunk-based vs GitFlow

**Why it matters:** Branching strategy shapes integration frequency, merge pain, and release cadence. The wrong one for your team causes either chaos or glacial delivery.

**Detail:** **Trunk-based development** — everyone commits to `main` (or very short-lived branches merged within a day), behind feature flags; favors continuous integration, small batches, and continuous deployment. **GitFlow** — long-lived `develop`, `release`, `feature`, and `hotfix` branches; structured for scheduled releases but causes painful long-running merges and delayed integration. Industry has largely moved toward trunk-based for high-velocity teams.

**Example:** A team deploying 20×/day uses trunk-based + flags. A team shipping quarterly boxed software with multiple supported versions might still use release branches.

**Interview angle:** "Trunk-based or GitFlow — why?" → trunk-based for continuous delivery (small batches, frequent integration, fewer merge conflicts), with flags to hide unfinished work; GitFlow only when you need parallel released versions. Connecting branching to integration frequency and batch size is the senior insight.

## Merge vs rebase

**Why it matters:** A daily Git decision that affects history readability and can corrupt shared branches if misused. A common interview probe into Git fluency.

**Detail:** **Merge** preserves true history with a merge commit (non-linear but accurate). **Rebase** replays your commits onto the latest base, producing linear history but **rewriting commit hashes**. The golden rule: **never rebase commits that others have already pulled** (shared/public branches) — it rewrites shared history and breaks everyone. Rebase local/private work to clean it up; merge to integrate shared branches.

**Example:** Before opening a PR, rebase your private feature branch onto `main` for a clean linear history. Never rebase `main` itself after others have based work on it.

**Interview angle:** "When is rebasing dangerous?" → on shared/published branches (rewrites history others depend on). Bonus: `git rebase -i` for cleanup, and that fast-forward vs merge-commit affects whether history is linear.

## CI pipeline stages

**Why it matters:** A well-structured pipeline catches problems early and cheaply. Seniors design the stage ordering and fail-fast behavior.

**Detail:** A typical pipeline: **lint/format** → **build/compile** → **unit tests** → **integration tests** → **security/dependency scan** → **build artifact** → **deploy to staging** → **E2E/smoke tests** → **promote to prod**. Order cheap, fast-failing checks first (fail in seconds, not after a 20-min E2E run). Run independent stages in parallel. The pipeline is the quality gate: nothing reaches prod that didn't pass it.

**Example:** Lint and unit tests run in 30s and block immediately on failure; the slow E2E suite only runs after the cheap checks pass and the artifact is built — saving compute and developer time.

**Interview angle:** "Design a CI pipeline." → ordered fast-fail stages, parallelism, a single artifact built once, gates before prod. Bonus: caching dependencies/build layers for speed and keeping the pipeline under ~10 min so it doesn't bottleneck the team.

## Continuous Integration vs Continuous Delivery vs Continuous Deployment

**Why it matters:** These three are constantly conflated. Precise definitions signal you understand the actual practices, not just the buzzwords.

**Detail:** **Continuous Integration (CI)** — developers merge to mainline frequently; every merge triggers automated build + tests. **Continuous Delivery (CD)** — every passing build is *always releasable*; deploying to prod is a manual button press. **Continuous Deployment** — every passing build *automatically* deploys to prod with no human gate. The progression is about how automated and frequent the path to production is.

**Example:** CI = "tests run on every merge." Continuous Delivery = "we *can* ship any green commit with one click." Continuous Deployment = "every green commit ships itself within minutes."

**Interview angle:** "Difference between continuous delivery and continuous deployment?" → the manual approval gate before prod (delivery has it, deployment doesn't). Knowing continuous deployment requires strong automated testing + flags + monitoring + fast rollback shows you grasp the prerequisites.

## Artifact management

**Why it matters:** Build outputs must be versioned, stored, and promoted — not rebuilt. Ties directly to reproducible, rollback-able deploys.

**Detail:** Store immutable, versioned build artifacts (container images, packages, binaries) in a **registry/repository** (ECR, Artifactory, npm/Maven registries). Promote the *same* artifact through environments; never rebuild per stage. Tag with version + commit SHA, retain history for rollback, scan for vulnerabilities, and sign artifacts for supply-chain integrity.

**Example:** CI pushes `service:1.8.0` (tagged with the git SHA) to ECR; staging and prod both pull that exact digest. Rolling back means redeploying `service:1.7.x` — already sitting in the registry.

**Interview angle:** "How do you roll back quickly?" → redeploy a previously built, stored artifact (don't rebuild). This requires immutable versioned artifacts in a registry. Connects to build-once-promote-everywhere from the hosting layer.

## Database migrations in the pipeline

**Why it matters:** Migrations are the riskiest part of automated deploys because they're stateful and hard to roll back. Coordinating them is a senior skill.

**Detail:** Run migrations as a controlled pipeline step (versioned, ordered, idempotent — tools like Flyway/Liquibase/Prisma Migrate). Make them **backward-compatible** (expand/contract) so they decouple from code rollback. Decide ordering: migrate before deploying code that needs the new schema, but only additive changes so old code still works. Avoid long table locks (covered in Database). Test migrations on prod-like data.

**Example:** The pipeline applies an additive migration (new nullable column), then deploys code; both old and new app versions function during the rolling deploy. Destructive cleanup happens in a later, separate release.

**Interview angle:** "How do migrations fit into zero-downtime CD?" → backward-compatible additive migrations applied as a gated step, decoupled from code so you can roll back code without reverting schema. The hardest part of CD and a strong discriminator.

## The test pyramid

**Why it matters:** Test strategy determines pipeline speed and confidence. An inverted pyramid (mostly slow E2E tests) makes CI slow and flaky — a classic anti-pattern.

**Detail:** Lots of fast, cheap **unit tests** (base), fewer **integration tests** (middle), few slow **E2E/UI tests** (top). Unit tests give fast feedback and pinpoint failures; E2E tests give confidence but are slow, brittle, and expensive to maintain. The **ice-cream cone** anti-pattern (mostly E2E) yields slow, flaky pipelines. Add contract tests between services to catch integration breaks without full E2E.

**Example:** 2,000 unit tests run in 40s, 200 integration tests in 3 min, 20 critical-path E2E tests in 5 min — fast feedback with confidence concentrated on the riskiest flows.

**Interview angle:** "Your CI takes 45 minutes and tests are flaky — what's wrong?" → likely an inverted pyramid (too many slow E2E tests). Rebalance toward unit/integration, parallelize, and quarantine flaky tests. Bonus: contract testing for microservices.

## Monorepo vs polyrepo

**Why it matters:** Repository structure affects code sharing, CI complexity, and team coordination. A recurring architecture decision at scale.

**Detail:** **Monorepo** — all code in one repo: easy cross-project refactors, shared tooling, atomic changes across services, unified versioning; but needs build tooling that builds/tests *only what changed* (Bazel, Nx, Turborepo) or CI gets slow, and access control is coarser. **Polyrepo** — one repo per service: clear ownership and isolation, independent CI, but cross-cutting changes span many PRs and dependency/version drift is harder to manage.

**Example:** Google/Meta run massive monorepos with affected-only build graphs. A small team with independent services and clear ownership may prefer polyrepos for simplicity.

**Interview angle:** "Monorepo or polyrepo?" → no universal answer; weigh cross-project change frequency, tooling maturity (affected-graph builds), team boundaries, and CI scalability. Knowing monorepos *require* smart incremental build tooling is the key insight.

## Pull requests, code review, and branch protection

**Why it matters:** Review is a primary quality and knowledge-sharing gate. Seniors set up the process and protections that keep `main` healthy.

**Detail:** Protect `main` with required passing CI, required reviews (CODEOWNERS for sensitive areas), and no direct pushes. Keep PRs **small** (easier to review well; large PRs get rubber-stamped). Reviews catch bugs, spread knowledge, and enforce standards — but shouldn't be a velocity bottleneck (use draft PRs, async review, and automate style with linters so humans review logic, not formatting).

**Example:** A PR can't merge until CI is green and a CODEOWNER of the payments module approves; the formatter runs in CI so reviewers discuss design and correctness, not tabs vs spaces.

**Interview angle:** "What makes code review effective?" → small PRs, automated style/lint (free up humans for logic), required reviews on sensitive code, fast turnaround. Bonus: branch protection rules and why large PRs degrade review quality.

## Pipeline-as-code and reproducible CI

**Why it matters:** CI config in the repo (versioned, reviewed) beats clicking in a UI. Reproducibility and auditability are senior expectations.

**Detail:** Define pipelines as code (GitHub Actions YAML, GitLab CI, Jenkinsfile) committed alongside the app, so pipeline changes are reviewed and versioned with the code. Pin tool versions and use containerized/hermetic build steps so a build is reproducible across machines and time. Cache dependencies; isolate jobs; avoid hidden state on the runner.

**Example:** `.github/workflows/ci.yml` defines the entire pipeline; changing a test step is a reviewed PR, and any runner produces the same result because the build runs in a pinned container image.

**Interview angle:** "Why pipeline-as-code?" → versioned, reviewable, reproducible, portable across runners; no undocumented UI config. Connects to IaC philosophy — infra and pipelines both as code.

## Semantic versioning and release management

**Why it matters:** Versioning communicates compatibility to consumers. For libraries and APIs, getting it wrong breaks downstream users.

**Detail:** **SemVer** = `MAJOR.MINOR.PATCH`: MAJOR for breaking changes, MINOR for backward-compatible features, PATCH for backward-compatible fixes. Consumers pin/range accordingly (`^1.2.0` allows minor/patch). Automate changelogs and version bumps from **Conventional Commits** (`feat:`, `fix:`, `feat!:`). For apps you may use date-based or commit-SHA versioning instead.

**Example:** A library removing a public function bumps to `2.0.0`; consumers on `^1.x` aren't auto-upgraded and broken. Adding a function is `1.3.0`; a bug fix is `1.2.1`.

**Interview angle:** "When do you bump the major version?" → on any breaking change to the public contract. Bonus: Conventional Commits driving automated SemVer/changelogs, and the difference between versioning a library (compatibility signal) vs an app (just traceability).

## Build caching and pipeline speed

**Why it matters:** Slow CI throttles the whole team's velocity. Optimizing it is a high-leverage, frequently-discussed senior task.

**Detail:** Speed up pipelines via dependency caching (don't re-download node_modules/Maven every run), Docker layer caching, **incremental/affected-only builds** (only rebuild/test what changed — Nx/Bazel/Turborepo), parallelizing independent jobs, and test sharding. Target keeping CI under ~10 minutes so it stays a fast feedback loop rather than a context-switch-inducing wait.

**Example:** A monorepo CI computes the dependency graph and only tests the two affected packages out of 40, dropping a 25-min run to 3 min; Docker layer caching skips reinstalling unchanged dependencies.

**Interview angle:** "CI is the bottleneck — speed it up." → caching (deps + Docker layers), affected-only builds, parallelization/sharding, removing flaky/slow tests. Tying slow CI to reduced developer throughput and larger batch sizes shows systems thinking.

## Deployment automation and GitOps

**Why it matters:** Manual deploys are error-prone and unauditable. Automated, git-driven deployment is the modern standard seniors are expected to know.

**Detail:** **GitOps** treats git as the single source of truth for *desired state*: you commit the desired infra/deployment state, and a controller (Argo CD, Flux) continuously reconciles the cluster to match — every change is a reviewed, auditable commit, and drift is auto-corrected. Rollback = `git revert`. Contrasts with imperative "run this deploy script" approaches.

**Example:** Bumping the image tag in a git-tracked manifest triggers Argo CD to roll out the new version; if someone manually changes the cluster, the controller reverts it back to the committed state.

**Interview angle:** "What's GitOps and why use it?" → git as source of truth for desired state, automated reconciliation, auditable changes, easy rollback (git revert), drift correction. Bonus: pull-based (controller in cluster) vs push-based deployment models.

## Secrets and security in the pipeline

**Why it matters:** CI systems hold powerful credentials and are a prime supply-chain attack target. Securing the pipeline is a senior responsibility.

**Detail:** Inject secrets from a secret store / CI secret vault (never hardcode in YAML or logs); mask them in output; scope deploy credentials with least privilege; prefer short-lived OIDC-federated cloud credentials over long-lived keys. Scan for committed secrets (pre-commit hooks, scanners). Treat the CI runner as a high-value target — pin third-party actions by SHA, limit permissions of automation tokens.

**Example:** The pipeline assumes a cloud role via OIDC for the few minutes of a deploy (no stored keys), pulls runtime secrets from Vault, and pins each third-party GitHub Action to a commit SHA to prevent a hijacked tag from running malicious code.

**Interview angle:** "How do you handle deploy credentials in CI safely?" → short-lived OIDC-federated roles, secret store injection, least-privilege scoping, masked logs, pinned dependencies. Connects to supply-chain security (see Security category).

## Rollback and progressive delivery in the pipeline

**Why it matters:** The pipeline shouldn't just ship — it should ship *safely* with automated guardrails. Seniors automate the safety net.

**Detail:** Integrate progressive delivery (canary/blue-green) into the pipeline with **automated metric analysis**: after deploying, the pipeline watches error rate/latency/SLOs and auto-promotes or auto-rolls-back. Tools like Argo Rollouts/Flagger automate this. Combine with feature flags for instant kill switches independent of the deploy. Define rollback as a first-class, tested pipeline path — not an improvised scramble.

**Example:** The pipeline canaries to 5%, queries Prometheus for error-rate delta over 10 minutes, automatically rolls back if it exceeds a threshold, and otherwise promotes to 100% — no human watching dashboards at 2am.

**Interview angle:** "How do you deploy frequently without it being scary?" → automated progressive delivery with metric-gated promotion/rollback + flags + fast artifact rollback. The whole CI/CD philosophy: make deploys small, reversible, and automatic so they're routine, not events.
