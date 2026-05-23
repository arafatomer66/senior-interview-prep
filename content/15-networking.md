# Networking

The substrate everything else runs on. Senior interviews assume you know what actually happens on the wire — DNS, TCP, TLS, HTTP versions — because network behavior explains latency, failures, and "it works locally but not in prod" mysteries.

## What happens when you type a URL and press Enter

**Why it matters:** The canonical full-stack networking question. It's a guided tour of the whole stack; how much depth you bring reveals your level instantly.

**Detail:** The sequence: **(1) URL parsing**, **(2) DNS resolution** (browser/OS cache → recursive resolver → root → TLD → authoritative → IP), **(3) TCP handshake** (SYN/SYN-ACK/ACK) to the server (or to a CDN edge), **(4) TLS handshake** (negotiate cipher, exchange keys, verify cert) for HTTPS, **(5) HTTP request** sent, **(6) server processes** (load balancer → app → DB), **(7) HTTP response** returns, **(8) browser renders** (parse HTML, build DOM/CSSOM, fetch subresources, paint — the critical rendering path). Each step adds latency and can fail.

**Example:** Visiting `https://example.com`: resolve to `93.184.x.x` (DNS), open a TCP connection, complete the TLS handshake, send `GET /`, receive HTML, then fetch CSS/JS/images and render — often hitting a CDN edge instead of the origin.

**Interview angle:** This open-ended question lets you demonstrate breadth. A senior answer touches DNS caching layers, TCP vs TLS handshakes (and why HTTPS adds round trips), CDN/LB involvement, and the rendering path — going as deep as the interviewer steers. It connects networking to every other category.

## DNS resolution

**Why it matters:** DNS is the internet's phone book and a frequent source of outages and confusing caching bugs. Seniors must know the resolution chain and TTL behavior.

**Detail:** DNS maps names to IPs through a hierarchy: client/OS cache → **recursive resolver** (ISP/8.8.8.8) → **root** servers → **TLD** servers (`.com`) → **authoritative** nameservers (the domain's). Records: **A**/**AAAA** (IPv4/IPv6), **CNAME** (alias), **MX** (mail), **TXT** (verification/SPF), **NS**. **TTL** controls caching duration — high TTL = fast/cached but slow to change; low TTL = quick propagation but more queries. DNS also enables load balancing (multiple A records, GeoDNS) and failover.

**Example:** Changing a server's IP: you lower the record's TTL *in advance*, then update — but clients/resolvers caching the old IP keep hitting the old server until their TTL expires. This is why "DNS changes take time to propagate."

**Interview angle:** "Why did my DNS change not take effect immediately?" → TTL-based caching at multiple layers. Bonus: using DNS for load balancing/failover and its weakness (caching delays failover — clients keep the cached IP), which is why DNS-based failover is slow. Know CNAME-can't-coexist-with-other-records-at-the-apex gotcha.

## TCP vs UDP

**Why it matters:** The fundamental transport choice. Knowing the guarantees each provides — and the cost of those guarantees — underlies protocol design.

**Detail:** **TCP** — connection-oriented, reliable, ordered, with handshake, acknowledgments, retransmission, flow control, and congestion control. Guarantees delivery and order at the cost of latency/overhead. **UDP** — connectionless, no delivery/order guarantees, no handshake; minimal overhead and latency. Use TCP when you need reliability (web, APIs, file transfer); UDP when speed beats reliability and you can tolerate/handle loss (video/voice streaming, gaming, DNS queries). QUIC/HTTP3 famously builds reliability *on top of UDP* to escape TCP's limitations.

**Example:** A video call uses UDP — a dropped frame is better discarded than retransmitted late (stale). A bank transaction uses TCP — every byte must arrive, in order, exactly once.

**Interview angle:** "TCP or UDP for X, and why?" → reliability/ordering needs vs latency tolerance. Bonus: TCP's head-of-line blocking and why QUIC chose UDP. Knowing TCP provides congestion control (and what that does under loss) is a depth signal.

## The TCP handshake and connection lifecycle

**Why it matters:** The three-way handshake's latency cost explains why connection reuse matters, and TCP state explains real production issues (TIME_WAIT, connection limits).

**Detail:** TCP opens with a **three-way handshake**: SYN → SYN-ACK → ACK (one round trip before any data). It closes with a four-way FIN/ACK exchange, leaving the closer in **TIME_WAIT** briefly (to handle stray packets), which can exhaust ports/connections under high churn. Because the handshake costs a round trip, reusing connections (HTTP keep-alive, connection pools) avoids paying it repeatedly — a major latency optimization.

**Example:** Opening a new TCP+TLS connection per request adds multiple round trips each time; HTTP keep-alive reuses one connection for many requests, and connection pools reuse DB connections — eliminating repeated handshakes. A server with thousands of short-lived connections may pile up TIME_WAIT sockets.

**Interview angle:** "Why is connection reuse / keep-alive important?" → avoids paying the TCP (and TLS) handshake round trips per request. Bonus: TIME_WAIT exhaustion under high connection churn, and why connection pooling exists. Connects to connection pooling in the Database category.

## TLS/SSL handshake and HTTPS

**Why it matters:** Every production system uses TLS; understanding the handshake explains HTTPS latency, certificate errors, and how trust is established.

**Detail:** TLS provides **encryption** (privacy), **integrity** (tamper detection), and **authentication** (the server's certificate, signed by a trusted CA, proves identity). The handshake negotiates the protocol/cipher, the server presents its certificate, and they establish a shared symmetric key (modern TLS uses ECDHE for **forward secrecy**) — TLS 1.3 does this in **one round trip** (down from two in 1.2), with 0-RTT resumption. Then bulk data uses fast symmetric encryption. Certificates chain to a trusted root; mismatched/expired certs break the handshake.

**Example:** Connecting to `https://` triggers the handshake; the browser verifies the cert chains to a trusted CA and matches the hostname. An expired cert or hostname mismatch aborts with a security error — a common production incident (forgotten cert renewal → site down).

**Interview angle:** "What does TLS give you and how does the handshake work?" → encryption + integrity + authentication; negotiate cipher, verify cert, derive shared key (asymmetric to exchange, symmetric for data). Bonus: TLS 1.3's reduced round trips, forward secrecy, and that expired certs are a frequent outage cause. Connects to encryption-in-transit (Security).

## HTTP/1.1 vs HTTP/2 vs HTTP/3

**Why it matters:** The evolution directly addresses real performance problems. Knowing what each version fixed shows you understand web performance at the protocol level.

**Detail:** **HTTP/1.1** — one request at a time per connection (or limited pipelining); browsers open ~6 parallel connections, and requests suffer **head-of-line (HOL) blocking**. **HTTP/2** — **multiplexing** many streams over one TCP connection, header compression (HPACK), server push; but still suffers TCP-level HOL blocking (one lost packet stalls all streams on that connection). **HTTP/3** — runs over **QUIC (UDP)**, eliminating TCP HOL blocking (independent streams), with faster connection setup (combines transport + TLS handshake) and connection migration (survives network changes).

**Example:** Loading a page with 50 assets: HTTP/1.1 needs ~6 connections and queues requests; HTTP/2 sends all 50 multiplexed over one connection; HTTP/3 does so without one lost packet stalling the others. HTTP/3 shines on lossy mobile networks.

**Interview angle:** "What problem does HTTP/2 solve, and what does HTTP/3 add?" → H2: multiplexing + header compression (fixes H1 HOL/connection limits); H3: QUIC/UDP removes TCP-level HOL blocking and speeds setup. Knowing that H2 still has *TCP-level* HOL blocking (the reason for H3) is the senior-level distinction.

## Sockets, ports, and the connection tuple

**Why it matters:** Foundational vocabulary for how processes communicate over the network. Explains port exhaustion and how servers handle many clients.

**Detail:** A **socket** is an endpoint (IP + port). A TCP connection is uniquely identified by the **4-tuple** (source IP, source port, dest IP, dest port) — so one server port (e.g., :443) handles many simultaneous connections, distinguished by the client's IP/port. Ports below 1024 are privileged; ephemeral ports (client side) are limited (~28k–64k), so a single client making many connections to one server can exhaust ephemeral ports.

**Example:** A web server listens on port 443; 10,000 clients connect to that *same* port, each connection distinguished by the client's unique (IP, port) — the 4-tuple keeps them separate. A load-test client hammering one target may run out of ephemeral source ports.

**Interview angle:** "How does one server port handle thousands of connections?" → the connection 4-tuple makes each unique despite the shared server port. Bonus: ephemeral port exhaustion under high outbound connection counts (a real load-testing/proxy issue). Demystifies the listen-port vs connection distinction.

## WebSockets and real-time communication

**Why it matters:** Real-time features (chat, live updates, collaboration) need persistent bidirectional connections. Seniors must know the options and their trade-offs.

**Detail:** **WebSockets** upgrade an HTTP connection to a persistent, full-duplex TCP channel — the server can push to the client without polling, ideal for chat/gaming/live dashboards. Alternatives: **Server-Sent Events (SSE)** (server→client one-way push over HTTP, simpler, auto-reconnect — good for feeds/notifications), **long polling** (fallback). Trade-offs: WebSockets are stateful (each connection pins to a server → scaling/load-balancing challenges, need sticky routing or a shared pub/sub backplane like Redis to broadcast across instances).

**Example:** A chat app uses WebSockets for instant bidirectional messaging; a stock-ticker uses SSE (server-push only). Scaling WebSockets across many servers needs a Redis pub/sub backplane so a message received on server A reaches users connected to server B.

**Interview angle:** "How do you build real-time updates, and how do you scale it?" → WebSockets (bidirectional) or SSE (one-way); the scaling challenge is stateful persistent connections needing a pub/sub backplane to broadcast across instances. Recognizing the *statefulness* problem (vs stateless HTTP) is the senior insight.

## Latency, bandwidth, and the physics of distance

**Why it matters:** Latency is bounded by the speed of light — no amount of bandwidth fixes a slow round trip. Seniors design around this physical limit.

**Detail:** **Bandwidth** = throughput (bits/sec); **latency** = round-trip delay. They're independent — a fat pipe with high latency still feels slow for chatty protocols. Cross-continent RTT is ~100–150ms minimum (physics), so a protocol needing many sequential round trips is slow regardless of bandwidth. Mitigations: reduce round trips (HTTP/2 multiplexing, connection reuse, batching), move data closer (CDN/edge), and parallelize. Chatty designs (N sequential calls) are killed by latency, not bandwidth.

**Example:** An API requiring 10 sequential round trips to a server 150ms away takes ≥1.5s no matter the bandwidth. Batching those into one request, or moving the endpoint to a nearby edge, is the only real fix.

**Interview angle:** "Adding bandwidth didn't make it faster — why?" → the bottleneck is latency (round trips), not throughput; reduce/parallelize round trips and move data closer (CDN/edge). Knowing latency and bandwidth are independent — and that distance imposes a physical floor — is a frequently-tested senior concept.

## NAT, firewalls, and private vs public addressing

**Why it matters:** Explains why "it works on localhost but not from outside," and underlies cloud network design (public/private subnets). Practical networking seniors are expected to grasp.

**Detail:** **NAT (Network Address Translation)** lets many devices share one public IP by rewriting addresses/ports (and is why IPv4 hasn't fully run out). Private IP ranges (10.x, 172.16–31.x, 192.168.x) aren't internet-routable — hosts in private subnets reach out via NAT but can't be reached inbound directly. **Firewalls/security groups** filter traffic by rules. This is exactly the cloud model: app servers/DBs in private subnets (no inbound internet), exposed only through a load balancer in a public subnet.

**Example:** A database in a private subnet has no public IP; it makes outbound calls via a NAT gateway but is unreachable from the internet — only the app tier (also private) can connect to it, and users reach the app only through the public-subnet load balancer.

**Interview angle:** "How do you keep your database off the public internet while it still pulls updates?" → private subnet (no inbound) + NAT for outbound; expose the app via a public-subnet LB only. Connects networking to cloud security groups/VPC design (Cloud & Compute, Security).

## IPv4 vs IPv6 and addressing basics

**Why it matters:** IPv4 exhaustion shaped modern networking (NAT, CGNAT); IPv6 is increasingly default. Seniors should understand the addressing landscape.

**Detail:** **IPv4** — 32-bit (~4.3B addresses), long exhausted, hence NAT and CIDR. **IPv6** — 128-bit (effectively unlimited), no NAT needed (every device can have a public address), simpler routing, mandatory IPsec support. **CIDR** notation (`10.0.0.0/16`) defines network/host split and subnet sizes (the `/N` = number of network bits). Dual-stack (running both) is the common transition state. Subnetting with CIDR is how cloud VPCs/subnets are carved up.

**Example:** A VPC `10.0.0.0/16` (65k addresses) is split into subnets like `10.0.1.0/24` (256 addresses) per AZ. The `/24` means 24 network bits, leaving 8 host bits = 256 addresses. IPv6 mostly removes the scarcity that forced this careful carving.

**Interview angle:** "What does /24 mean in CIDR?" → the first 24 bits are the network portion, leaving 8 host bits (256 addresses). Bonus: why NAT exists (IPv4 exhaustion) and what IPv6 changes (abundance, no NAT). Practical for anyone designing cloud networks.

## Proxies: forward vs reverse, and the network path

**Why it matters:** Proxies sit at key control points (security, caching, load balancing). Distinguishing forward vs reverse and knowing what each does is expected. (Reverse proxy also in Hosting.)

**Detail:** A **forward proxy** sits in front of *clients* (outbound) — used for egress filtering, anonymity, corporate access control, caching outbound requests. A **reverse proxy** sits in front of *servers* (inbound) — TLS termination, load balancing, caching, request routing, hiding backend topology, WAF. Layers in a real request path: client → forward proxy (maybe) → DNS → CDN edge → reverse proxy/LB → app → DB. Each hop adds latency and a potential failure/observability point.

**Example:** A corporate forward proxy filters/logs employees' outbound web traffic; a reverse proxy (Nginx/Envoy/CloudFront) in front of the app fleet terminates TLS, caches responses, and load-balances — clients only ever see the reverse proxy, never the real backends.

**Interview angle:** "Forward vs reverse proxy?" → forward = client-side (egress control/anonymity); reverse = server-side (TLS/LB/cache/routing, hides backends). Being able to trace the full client-to-database network path and name what each hop does ties the whole networking layer together.
