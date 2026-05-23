# Error Tracking & Logs

Observability: the ability to understand what your system is doing in production from the outside. Senior interviews probe whether you can **debug a distributed system you can't attach a debugger to** — through logs, metrics, traces, and well-designed alerts.

## The three pillars: logs, metrics, traces

**Why it matters:** The mental model for observability. Each pillar answers different questions; seniors know which to reach for and how they complement each other.

**Detail:** **Logs** — discrete timestamped events with context; answer "what exactly happened in this request?" (detailed but high-volume/expensive). **Metrics** — numeric time-series aggregates (counters, gauges, histograms); answer "what's the overall trend/rate/percentile?" (cheap, great for dashboards/alerts, but no per-request detail). **Traces** — the path of a single request across services with timing per hop; answer "where did this request spend time / fail?" Used together: a metric alerts you, a trace localizes the slow service, logs reveal the exact cause.

**Example:** A latency-metric alert fires → a trace shows 90% of the time is in the payment service → that service's logs show the slow third-party call timing out and retrying.

**Interview angle:** "Walk me through debugging a production latency spike." → metrics (detect/quantify) → traces (localize the bottleneck) → logs (root cause). Articulating how the three pillars chain together is the senior answer; naming them without the workflow is shallow.

## Structured logging

**Why it matters:** Free-text logs are nearly useless at scale — you can't query them. Structured logging is the difference between grep-and-pray and actual analysis.

**Detail:** Log **structured key-value/JSON** events (`{"level":"error","event":"payment_failed","order_id":123,"amount":4999,"trace_id":"abc"}`) instead of interpolated prose. This makes logs queryable, filterable, and aggregatable in a log platform — "show all `payment_failed` events for amount > 100 in the last hour" becomes a query. Standardize fields across services (timestamp, level, service, trace_id, user_id) so logs from different services correlate.

**Example:** `log.error("payment failed for order " + id)` can't be aggregated; `log.error({event:"payment_failed", order_id:id, reason})` lets you count failures by reason and slice by any field in the log platform.

**Interview angle:** "Why structured logging?" → queryable/aggregatable/correlatable vs unparseable prose; standardized fields enable cross-service analysis. Bonus: log levels discipline and not logging PII/secrets.

## Correlation IDs and trace context propagation

**Why it matters:** In a microservice request touching 10 services, you need to stitch all the logs/spans for *one* request together. Correlation IDs are how. A frequent senior probe.

**Detail:** Generate a unique **correlation/trace ID** at the entry point (or accept an incoming one) and **propagate it** through every downstream call (HTTP headers like W3C `traceparent`, message metadata) and include it in every log line and span. Now you can retrieve the complete story of one request across all services by filtering on that ID. Without it, distributed logs are an unsearchable haystack.

**Example:** A request gets `trace_id: abc123` at the gateway; every service it touches logs that ID and passes it onward. When it fails, filtering all logs by `abc123` reconstructs the entire cross-service journey.

**Interview angle:** "A request failed somewhere across 8 services — how do you trace it?" → correlation/trace ID generated at entry and propagated via headers into all logs and spans. This is *the* answer for debugging distributed requests; not knowing it is a gap.

## Distributed tracing

**Why it matters:** The pillar purpose-built for microservices — visualizing where a request spends time across service boundaries. Essential senior knowledge for any distributed system.

**Detail:** A **trace** represents one request as a tree of **spans** (each span = one operation/service hop with start/end time and metadata), linked by the propagated trace context. Tools (OpenTelemetry as the standard instrumentation, backends like Jaeger/Tempo/Datadog) visualize the waterfall, exposing latency contributors, serial vs parallel calls, and failure points. **Sampling** (head or tail) controls volume/cost — you rarely store 100% of traces.

**Example:** A trace waterfall reveals a request makes three downstream calls *sequentially* (300ms total) that could run in parallel (100ms) — an optimization invisible from metrics or logs alone.

**Interview angle:** "How do you find what makes a request slow in a microservice architecture?" → distributed tracing (spans + waterfall) via OpenTelemetry. Bonus: sampling strategies (tail-based to keep error/slow traces) and that the trace context is the same propagated ID from correlation.

## Metrics: counters, gauges, histograms

**Why it matters:** Knowing the metric *types* and especially why **averages lie** (use percentiles) is a classic senior discriminator.

**Detail:** **Counter** — monotonically increasing (requests served, errors); you rate() it. **Gauge** — a value that goes up/down (memory in use, queue depth, active connections). **Histogram** — distribution of values in buckets, enabling **percentiles** (p50/p95/p99 latency). Averages hide tail latency — an "average 100ms" can mask a p99 of 5s affecting your most active users. Always alert and SLO on percentiles, not means.

**Example:** Avg latency 120ms looks fine, but p99 = 4s means 1% of requests (often your heaviest users / largest payloads) are painfully slow. The histogram reveals it; the average conceals it.

**Interview angle:** "Why not just track average latency?" → averages hide the tail; use p95/p99 histograms because tail latency is what users actually feel and what compounds in fan-out requests. Reaching for percentiles unprompted is a strong signal.

## RED and USE methods

**Why it matters:** Frameworks for *what* to measure, so you don't drown in arbitrary metrics. Seniors instrument systematically.

**Detail:** **RED** (for request-driven services): **Rate** (requests/sec), **Errors** (failed requests/sec), **Duration** (latency distribution) — the user-facing health of a service. **USE** (for resources): **Utilization**, **Saturation** (queue/wait), **Errors** — the health of a resource (CPU, disk, connection pool). RED tells you the service is unhealthy; USE tells you which resource is the cause.

**Example:** RED shows the API's error rate spiking and latency climbing (symptom); USE shows the DB connection pool at 100% utilization with requests queuing (cause) — pointing straight at pool exhaustion.

**Interview angle:** "What metrics would you put on a service dashboard?" → RED for the service (rate/errors/duration as percentiles) + USE for its key resources. Naming these frameworks shows you instrument deliberately rather than ad hoc.

## SLI, SLO, SLA, and error budgets

**Why it matters:** The language of reliability targets and the framework that balances reliability against feature velocity. Core SRE concepts seniors are expected to know precisely.

**Detail:** **SLI** (Indicator) — a measured signal of health (e.g., % of requests < 300ms, % non-5xx). **SLO** (Objective) — your internal target for an SLI (e.g., 99.9% success over 30 days). **SLA** (Agreement) — the contractual promise to customers with penalties (looser than the SLO). **Error budget** = 1 − SLO (99.9% → 0.1% allowed failure); spend it on releases/risk. If you blow the budget, freeze risky changes and focus on reliability; if you have budget to spare, ship faster.

**Example:** A 99.9% monthly SLO = ~43 minutes of allowed downtime. After an incident eats most of the budget, the team pauses feature launches and prioritizes hardening until the budget recovers.

**Interview angle:** "Difference between SLO and SLA, and what's an error budget for?" → SLO = internal target, SLA = external contract (looser), error budget = allowed unreliability that governs the velocity-vs-stability trade-off. The error-budget-drives-decisions concept is the senior insight, not just the definitions.

## Alerting: symptom-based, not cause-based

**Why it matters:** Bad alerting either pages on noise (alert fatigue) or misses real outages. Designing actionable alerts is a senior responsibility.

**Detail:** Alert on **symptoms users feel** (error rate up, latency SLO breach, checkout failing) rather than every internal cause (high CPU may be harmless). Every page should be **actionable and urgent** — if it's not, it's a dashboard/ticket, not a page. Combat **alert fatigue** (people ignore noisy alerts → miss real ones) by tuning thresholds, alerting on sustained conditions (not single spikes), using multi-window burn-rate alerts on SLOs, and deduping/grouping. Cause-based alerts supplement for faster diagnosis but shouldn't all page.

**Example:** Page on "checkout error rate > 1% for 5 min" (user-impacting, actionable). Don't page on "CPU > 80%" (often fine and self-resolving) — make it a dashboard, or alert only if it correlates with latency.

**Interview angle:** "What makes a good alert?" → symptom-based (user impact), actionable, urgent; avoid alert fatigue from noisy cause-based pages. Bonus: SLO burn-rate alerting. Knowing *not* to page on every CPU spike is the maturity signal.

## Centralized log aggregation

**Why it matters:** Logs scattered across hundreds of ephemeral instances are useless. Centralization is mandatory at scale, and seniors know the architecture and cost trade-offs.

**Detail:** Ship logs off each instance to a central platform (ELK/OpenSearch, Loki, Splunk, Datadog, CloudWatch) where they're indexed and searchable across the whole fleet. In containerized/serverless environments, instances are ephemeral — local logs vanish on restart, so apps log to **stdout** and the platform collects/ships them (12-factor). Manage cost with retention policies, sampling, and tiering (hot searchable vs cold archived), since log volume/indexing is expensive.

**Example:** Across 200 ephemeral containers, an engineer searches all logs for a `trace_id` in one query in Kibana — impossible if logs only lived on each (now-recycled) container's disk.

**Interview angle:** "Where do logs go in a containerized environment?" → stdout → collected and shipped to a central aggregator (ephemeral instances lose local logs). Bonus: cost control via retention/sampling/tiering, and that high-cardinality fields blow up indexing cost.

## Error tracking and aggregation (Sentry-style)

**Why it matters:** Raw logs bury exceptions; dedicated error tracking surfaces, groups, and prioritizes them. A distinct, expected tool in the senior toolkit.

**Detail:** Error trackers (Sentry, Rollbar, Bugsnag) capture exceptions with full context — stack trace, request data, user, release version, breadcrumbs — and **group** identical errors (fingerprinting) so 10,000 occurrences of one bug appear as one issue with a count, not 10,000 log lines. They track regressions (which release introduced it), frequency, affected users, and integrate with alerting/issue trackers. This turns "errors are somewhere in the logs" into a prioritized, deduplicated, actionable list.

**Example:** A new release triggers a null-pointer error; Sentry groups all occurrences, tags it to the release that introduced it, shows it affects 4% of users, and alerts the team — far faster than spotting it in a flood of logs.

**Interview angle:** "How do you know which errors actually matter?" → error tracking with grouping/fingerprinting, frequency, affected-user count, and release correlation to prioritize. Distinguishing error tracking (deduped, prioritized exceptions) from logging (raw events) shows tooling maturity.

## Cardinality and the cost of observability

**Why it matters:** Observability isn't free — naive instrumentation explodes cost. Seniors design telemetry that's affordable and still useful.

**Detail:** **Cardinality** = the number of unique label/field combinations. High-cardinality labels on *metrics* (e.g., user ID, request ID as a metric label) cause a combinatorial explosion of time-series that overwhelms the metrics backend and the bill. Rule of thumb: high-cardinality identifiers belong in **logs/traces** (where you query individual events), not in **metric labels** (which should be low-cardinality dimensions like endpoint, status, region). Control log/trace cost with sampling and retention.

**Example:** Adding `user_id` as a Prometheus metric label creates a separate time-series per user — millions of series, crushing the system. Keep `user_id` in logs/traces; keep metric labels to bounded dimensions like `endpoint` and `status_code`.

**Interview angle:** "Why is putting user_id as a metric label a problem?" → cardinality explosion (one series per unique value) wrecks the metrics backend and cost; identifiers go in logs/traces, not metric labels. This is a sharp senior-level discriminator that catches people who've only used observability superficially.

## Health checks, heartbeats, and synthetic monitoring

**Why it matters:** Passive observability (waiting for real traffic to reveal problems) isn't enough. Seniors add active checks to catch issues before users do.

**Detail:** **Synthetic monitoring** runs scripted probes against critical user flows (login, checkout) from outside, on a schedule, to detect outages and latency regressions proactively — even during low traffic. **Heartbeats/dead-man's-switches** alert when an expected signal *stops* (a cron job that didn't run, a service that went silent — absence of data is itself a signal). Combine with real-user monitoring (RUM) for actual user-experienced performance.

**Example:** A synthetic check logs in and completes a test checkout every minute from three regions; it catches a broken checkout at 3am with zero real traffic, before customers hit it. A heartbeat alerts when the nightly billing job fails to report completion.

**Interview angle:** "How do you detect an outage before customers report it?" → synthetic monitoring of critical flows + heartbeats for absence-of-signal + alerting on SLO burn. Knowing that *missing* data must trigger alerts (dead-man's-switch) — not just bad data — is a subtle senior point.

## Debugging in production and post-mortems

**Why it matters:** Senior engineers lead incident response and turn failures into systemic improvements. The blameless post-mortem culture is an expected concept.

**Detail:** Production debugging relies on the observability stack (no debugger): correlate metrics → traces → logs by trace ID, check recent deploys/config changes (the usual suspect), and form/test hypotheses. After resolution, run a **blameless post-mortem**: timeline, root cause (often via "5 whys"), impact, what went well/poorly, and concrete action items to prevent recurrence. Blameless culture (focus on systems, not individuals) encourages honest disclosure and real learning. Distinguish mitigation (stop the bleeding) from root-cause fix.

**Example:** An incident is mitigated by rolling back the suspect deploy (fast); the post-mortem later finds the root cause was a missing migration guard and produces action items (add a CI check, improve the alert) — and names no scapegoat.

**Interview angle:** "Walk me through how you'd handle a production incident." → detect (alert) → mitigate first (rollback/feature-flag/shed load) → diagnose via observability → root-cause fix → blameless post-mortem with action items. Emphasizing "mitigate before fully diagnosing" and "blameless" reflects real on-call maturity.

## Observability vs monitoring

**Why it matters:** A conceptual distinction interviewers use to separate people who bolt on dashboards from those who design systems they can actually debug. The buzzword "observability" has real meaning.

**Detail:** **Monitoring** watches for *known* failure modes — predefined dashboards and alerts on metrics you knew to track ("known unknowns"). **Observability** is the property of being able to ask *new* questions about your system's behavior after the fact, without shipping new code — to debug "unknown unknowns" you didn't anticipate. It comes from rich, high-cardinality, high-dimensional telemetry (wide structured events you can slice arbitrarily) rather than just pre-aggregated metrics. Monitoring tells you *that* something's wrong; observability lets you explore *why*, including for novel failures.

**Example:** Monitoring alerts "error rate up." Observability lets you then ask "which customers, on which app version, in which region, calling which endpoint, with which feature flag?" — slicing rich event data to find the answer, even though no one pre-built that dashboard.

**Interview angle:** "What's the difference between monitoring and observability?" → monitoring = predefined known-unknowns (dashboards/alerts); observability = ability to investigate unknown-unknowns from rich high-cardinality telemetry without new instrumentation. Tying it to high-cardinality wide events (and contrasting with low-cardinality metrics) is the senior signal.

## The four golden signals

**Why it matters:** Google SRE's canonical "what to monitor for a user-facing system" — a widely-referenced framework alongside RED/USE that interviewers expect you to know.

**Detail:** The **four golden signals**: **Latency** (how long requests take — split successful vs failed, use percentiles), **Traffic** (demand — requests/sec), **Errors** (rate of failed requests), and **Saturation** (how "full" the system is — the most constrained resource's utilization, the leading indicator of impending trouble). If you can only measure four things, measure these. Saturation is the subtle one — it predicts problems *before* latency/errors degrade.

**Example:** A service dashboard shows latency (p50/p95/p99), traffic (RPS), error rate, and saturation (e.g., thread-pool or connection-pool utilization). Saturation creeping toward 100% warns of trouble before users feel the latency spike.

**Interview angle:** "What four things would you monitor on any service?" → latency, traffic, errors, saturation (the golden signals). Knowing saturation is the *leading* indicator (RED covers the first three; saturation is the early warning) shows you understand why all four matter. Compare/contrast with RED and USE.

## Sampling strategies (head vs tail)

**Why it matters:** Storing 100% of traces/logs at scale is prohibitively expensive, but naive sampling drops exactly the rare errors you need. The sampling strategy is a real cost/visibility trade-off.

**Detail:** **Head-based sampling** decides at the *start* of a request whether to keep its trace (e.g., keep 1%) — cheap and simple, but it randomly discards rare slow/error traces (the interesting ones). **Tail-based sampling** buffers traces and decides at the *end*, after seeing the outcome — so you can keep 100% of errors and slow requests and sample the boring fast successes. Tail sampling needs more infrastructure (buffer all spans until the trace completes) but gives far better signal per dollar. Logs use similar dynamic/priority sampling (keep all errors, sample info).

**Example:** With 1% head sampling, a rare 1-in-10,000 error trace is almost never captured. Tail-based sampling keeps every error and slow trace plus 1% of normal traffic — the same storage budget, but it retains the diagnostically valuable traces.

**Interview angle:** "You can't store every trace — how do you sample without losing the errors?" → tail-based sampling (decide after outcome; keep all errors/slow, sample the rest) over head-based (random, drops rare events). Knowing tail sampling needs span buffering is the depth signal. Connects to cardinality/cost.

## OpenTelemetry and instrumentation standardization

**Why it matters:** Vendor-specific instrumentation locks you in and fragments telemetry. OpenTelemetry is the industry-standard answer, and seniors should know it exists and why it matters.

**Detail:** **OpenTelemetry (OTel)** is a vendor-neutral standard (and SDK set) for generating and exporting traces, metrics, and logs — instrument once with OTel APIs and export to *any* backend (Jaeger, Prometheus, Datadog, etc.), swappable via config. It standardizes context propagation (W3C `traceparent`), semantic conventions (consistent attribute names), and the collector (a pipeline for receiving, processing, sampling, and routing telemetry). It decouples instrumentation from your observability vendor, avoiding lock-in.

**Example:** A polyglot system instruments every service with OpenTelemetry; the OTel Collector applies tail sampling and ships data to whichever backend the team chooses — switching from one vendor to another is a config change, not a re-instrumentation project.

**Interview angle:** "How do you instrument services without locking into one observability vendor?" → OpenTelemetry (vendor-neutral instrumentation + collector, export anywhere). Bonus: the collector for centralized sampling/processing, and W3C trace context for cross-service propagation. Connects to correlation IDs and vendor lock-in (Cloud).

## Log levels and logging discipline

**Why it matters:** Undisciplined logging is either useless (everything at INFO) or ruinously expensive and noisy. What and how to log at each level is a practical senior skill.

**Detail:** Use levels deliberately: **ERROR** (something failed, needs attention), **WARN** (recoverable/abnormal but handled), **INFO** (significant business events — sparingly), **DEBUG** (detailed diagnostics, off in prod by default, runtime-togglable). Log enough context to act (IDs, trace ID) but **never log secrets, tokens, passwords, or PII** (creates a compliance breach in your logs). Avoid logging in hot loops (cost + noise) and avoid logging-and-rethrowing the same exception at every layer (duplicate noise). Make levels runtime-adjustable to debug prod without redeploying.

**Example:** A failed payment logs ERROR with the order ID and trace ID (actionable, correlatable) but *not* the card number. DEBUG logging of request bodies is off in prod but can be flipped on for one service to investigate, then off again — without a deploy.

**Interview angle:** "What do you log at each level, and what do you never log?" → ERROR/WARN/INFO/DEBUG with clear criteria; never secrets/PII (a logging-as-data-leak risk, an OWASP concern); runtime-adjustable levels. The "don't log PII/secrets" point bridges into Security.

## Time-series data: retention, downsampling, and aggregating percentiles

**Why it matters:** Metrics storage has its own scaling math, and a classic statistical trap (you can't average percentiles) catches many engineers. Real depth in observability.

**Detail:** Metrics are stored in **time-series databases** (Prometheus, etc.) that scale via **retention policies** (raw high-resolution data for days, then **downsampled**/rolled-up to coarser granularity for long-term trends) to bound storage. The statistical trap: **you cannot average percentiles** — averaging the p99 of ten servers does *not* give the true fleet p99 (percentiles aren't additive). To aggregate correctly you need the underlying distribution (histograms, e.g., Prometheus histogram buckets / HDR histograms), then compute the percentile over the combined buckets.

**Example:** Server A's p99 = 100ms, Server B's p99 = 900ms. Averaging gives 500ms — but the true combined p99 could be anything depending on traffic split and distribution shape. Computing it from merged histogram buckets gives the correct fleet-wide p99.

**Interview angle:** "Can you average the p99 across your servers to get the overall p99?" → no — percentiles aren't averageable; aggregate from histograms/buckets instead. This is a sharp gotcha that signals real understanding of metrics. Bonus: retention + downsampling for long-term storage cost.

## On-call, alert routing, and runbooks

**Why it matters:** Detection is worthless if the right person isn't reached with the context to act. The operational side of observability — a senior leadership responsibility.

**Detail:** Effective incident response needs: **alert routing** (the right team/owner is paged, based on service ownership, not a single firehose), **escalation policies** (if unacked in N minutes, escalate to secondary/manager), **on-call rotations** (sustainable schedules, not one hero), and **runbooks** (per-alert documented diagnosis/mitigation steps so the responder isn't starting from zero at 3am). Pair with severity levels (SEV1–4) that set response expectations, and track alert quality (page volume, false-positive rate, MTTR) to keep the system healthy. Every actionable alert should link to its runbook.

**Example:** A "checkout error rate high" alert pages the payments on-call with a linked runbook (check recent deploys → roll back → verify the provider's status page → escalate to SEV1 if not resolved in 15 min); if unacknowledged in 5 minutes, it escalates to the secondary.

**Interview angle:** "An alert fires at 3am — what makes the response effective?" → routed to the owning on-call, with escalation, a linked runbook, and a severity level setting expectations. Mentioning tracking MTTR and page volume (to combat alert fatigue and burnout) shows operational maturity. Connects to alerting and post-mortems.

---

**Related:** [Availability & Recovery](#/availability-recovery) · [APIs & Backend Logic](#/apis-backend) · [System Design](#/system-design)
