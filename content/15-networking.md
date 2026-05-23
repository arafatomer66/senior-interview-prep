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

## The OSI and TCP/IP layered models

**Why it matters:** The mental scaffold for the whole network stack — it lets you place any protocol, tool, or failure at the right layer and reason about it. Interviewers use it to check structured thinking.

**Detail:** The **OSI model** has 7 layers: **Physical** (cables/signals), **Data Link** (MAC, switches, Ethernet), **Network** (IP, routing), **Transport** (TCP/UDP, ports), **Session**, **Presentation**, **Application** (HTTP, DNS, TLS). The practical **TCP/IP model** collapses these into Link → Internet (IP) → Transport (TCP/UDP) → Application. Each layer adds its own header (encapsulation) and only talks to the layers directly above/below. "L4 vs L7 load balancing," "L3 routing," and "L2 switch" all reference these layers.

**Example:** A request to fetch a page: HTTP (L7) rides on TLS (L6-ish/L7), over TCP (L4), over IP (L3), over Ethernet/WiFi (L2/L1) — each layer wraps the previous in its header and is unwrapped on the other side. A "Layer 7 load balancer" routes on HTTP content; a "Layer 4" one routes on TCP/IP only.

**Interview angle:** "What layer does X operate at?" → place TCP/UDP at L4 (transport), IP at L3 (network), HTTP/DNS/TLS at L7 (application), switches at L2, routers at L3. The model also frames L4-vs-L7 load balancing (Scaling). Knowing the practical TCP/IP 4-layer view (not just rote-listing 7 OSI layers) is the senior signal.

## HTTP fundamentals: methods, status codes, statelessness

**Why it matters:** HTTP is the protocol most senior work runs on; precise knowledge of methods, status semantics, and statelessness underlies API design and debugging.

**Detail:** HTTP is **stateless** — each request is independent, carrying its own context (so state lives in cookies/tokens/server stores; this statelessness is what enables horizontal scaling). **Methods** have semantics: GET (safe, idempotent, cacheable), POST (non-idempotent — creates), PUT (idempotent — replace), PATCH (partial), DELETE (idempotent). **Status code classes**: 2xx success, 3xx redirect, 4xx client error, 5xx server error — and the specific ones matter (401 vs 403, 404 vs 410, 429, 502 vs 503 vs 504). **Headers** carry metadata (auth, content negotiation, caching, cookies).

**Example:** A `PUT /users/1` with the same body twice leaves the same result (idempotent) — safe to retry; two `POST /users` create two users (not idempotent) — needs an idempotency key to retry safely. A gateway returning `504` means an upstream timed out; `502` means it returned a bad response.

**Interview angle:** "Which HTTP methods are idempotent, and why does it matter?" → GET/PUT/DELETE idempotent, POST not → drives safe retries (connect to idempotency in APIs). Bonus: status-code precision (401 vs 403, 502 vs 503 vs 504) and HTTP statelessness enabling horizontal scaling. (Status codes are summarized in the Quick Reference.)

## TCP flow control, congestion control, and head-of-line blocking

**Why it matters:** Explains why TCP throughput behaves the way it does under loss/latency, and why HTTP/2 and HTTP/3 made the choices they did. Deeper transport understanding.

**Detail:** **Flow control** (receiver-driven, via the advertised window) stops a fast sender from overwhelming a slow receiver. **Congestion control** (network-driven: slow start, congestion avoidance, AIMD — back off multiplicatively on loss, probe additively) stops senders from overwhelming the *network*; it's why throughput ramps up gradually and drops sharply on packet loss. **Head-of-line (HOL) blocking**: because TCP guarantees in-order delivery, one lost packet stalls *everything* behind it — so HTTP/2's many streams over one TCP connection all stall on a single loss, which is precisely why HTTP/3 moved to QUIC over UDP (independent streams).

**Example:** On a lossy mobile link, a single dropped packet makes a TCP connection pause all buffered data until it's retransmitted — stalling every HTTP/2 stream sharing that connection. HTTP/3's QUIC streams are independent, so one stream's loss doesn't block the others.

**Interview angle:** "Why does HTTP/3 use UDP instead of TCP?" → to escape TCP-level head-of-line blocking (one lost packet stalling all multiplexed streams) and combine transport+TLS setup. Bonus: congestion control (AIMD/slow-start) explaining throughput ramp and loss sensitivity — and that adaptive rate limiting borrows AIMD (Rate Limiting). Connects to HTTP versions.

## PKI, certificate chains, and trust

**Why it matters:** "How does your browser know the server is really your bank?" — the trust model behind all of HTTPS. Certificate problems are a frequent real-world outage, so seniors must understand the chain.

**Detail:** **Public Key Infrastructure (PKI)** establishes trust via a hierarchy: a server's certificate is signed by an intermediate **Certificate Authority (CA)**, which chains up to a **root CA** whose certificate is pre-installed in the OS/browser **trust store**. The client validates the full chain (each cert signed by the next), checks the cert's hostname matches, that it's unexpired, and that it isn't revoked (CRL/OCSP/OCSP-stapling). Trust is transitive: you trust the root, the root vouches for the intermediate, the intermediate vouches for the server. Let's Encrypt automates issuance/renewal; **mTLS** adds a client cert so the server also verifies the client.

**Example:** Visiting your bank, the browser receives the bank's cert + intermediate, verifies the chain ends at a trusted root in its store, confirms the hostname and expiry, and (ideally) checks revocation — only then is the padlock shown. A self-signed cert (no trusted chain) or an expired one breaks this and warns the user.

**Interview angle:** "How does HTTPS know to trust a server's certificate?" → certificate chain validation up to a trusted root CA in the trust store, plus hostname/expiry/revocation checks. Bonus: OCSP/CRL for revocation, mTLS for mutual auth, and that expired certs are a top outage cause (automate renewal). Connects to TLS handshake and encryption-in-transit (Security).

## BGP and internet routing

**Why it matters:** How packets actually find their way across the global internet, and the basis for anycast and some spectacular outages. Shows you understand the internet below your app.

**Detail:** The internet is a network of **Autonomous Systems** (ISPs, big networks) that exchange routes via **BGP** (Border Gateway Protocol) — essentially advertising "I can reach these IP ranges." Routers pick paths based on these advertisements. BGP is trust-based and historically insecure: a misconfigured or malicious advertisement can **hijack** traffic (announce someone else's IPs) or cause major outages (a bad route withdrawal can make a whole company unreachable). **Anycast** works *because of* BGP — the same IP is advertised from many locations, and BGP routes each user to the nearest one (used by CDNs, DNS, DDoS absorption).

**Example:** A 2021 outage took a major platform offline when a faulty BGP withdrawal effectively erased its routes from the internet — even though its servers were fine, nobody could find them. Conversely, Cloudflare/Google DNS use anycast (one IP, advertised globally via BGP) so you reach the closest PoP automatically.

**Interview angle:** "How does anycast route users to the nearest location / how do packets cross the internet?" → BGP route advertisements between autonomous systems; anycast advertises one IP from many sites and BGP picks the nearest. Bonus: BGP's trust-based fragility (route hijacks, withdrawal outages). Connects to global load balancing (Scaling) and CDN/edge.

## VPNs and tunneling

**Why it matters:** Secure connectivity between networks (corporate access, cloud VPCs, hybrid) relies on tunneling. A practical networking concept seniors encounter in infra design.

**Detail:** A **VPN** creates an encrypted **tunnel** over a public network, making remote hosts/networks behave as if directly connected and private. **Tunneling** encapsulates one protocol's packets inside another (e.g., IPsec, WireGuard, TLS). Use cases: remote employee access to internal resources, **site-to-site** VPNs linking a datacenter to a cloud VPC (hybrid cloud), and connecting VPCs. Modern **zero-trust network access (ZTNA)** is increasingly replacing broad VPN access (which grants wide network reach once connected) with per-application, identity-verified access.

**Example:** A company connects its on-prem datacenter to its AWS VPC via a site-to-site IPsec VPN (or Direct Connect), so internal services reach cloud databases over private addresses as if on one network. Remote engineers use a WireGuard VPN to reach internal tools.

**Interview angle:** "How do you securely connect your office/datacenter to your cloud network?" → site-to-site VPN (IPsec/WireGuard) tunneling over the internet, or a dedicated link (Direct Connect). Bonus: VPN's "broad access once in" weakness and the shift toward zero-trust/ZTNA per-app access (connect to zero trust in Auth). 

## WebRTC and peer-to-peer real-time

**Why it matters:** Real-time audio/video/data (calls, conferencing, live collaboration, gaming) often can't tolerate a server round-trip for media. WebRTC is the standard, and its NAT-traversal machinery is the interesting part.

**Detail:** **WebRTC** enables direct **peer-to-peer** media/data between browsers with low latency (no media server hop). The hard part is connecting peers behind NATs: **STUN** servers help a peer discover its public IP/port; **TURN** servers **relay** traffic when direct P2P fails (symmetric NATs); **ICE** is the framework that tries candidate paths and picks the best. A **signaling** channel (your server, via WebSocket) exchanges connection metadata to bootstrap the P2P link, but the media itself flows peer-to-peer (or via TURN relay as fallback). For many participants, an **SFU** (selective forwarding unit) media server is used instead of full-mesh P2P.

**Example:** A video call uses WebRTC: your server signals the two peers to each other (via WebSocket), STUN discovers their public addresses, ICE establishes a direct P2P media stream (low latency); if a restrictive NAT blocks direct connection, a TURN server relays the media as a fallback.

**Interview angle:** "How would you build low-latency video calling, and what's hard about it?" → WebRTC for P2P media; the hard part is NAT traversal (STUN/TURN/ICE) plus a signaling channel, with TURN relay fallback and SFU for group calls. Knowing STUN-vs-TURN (discover vs relay) and that NAT traversal is the real challenge is the senior signal. Connects to NAT (above) and WebSockets.

## Network reliability: loss, MTU, retransmission, jitter

**Why it matters:** Networks are unreliable by nature — packets drop, reorder, and fragment. Understanding these realities explains performance issues and informs protocol/timeout choices.

**Detail:** Real networks exhibit **packet loss** (congestion, errors → TCP retransmits, costing latency; UDP apps must tolerate it), **reordering**, **jitter** (variable latency — bad for real-time media, smoothed with buffers), and **MTU** limits (max packet size ~1500 bytes on Ethernet; oversized packets fragment, hurting performance, and "MTU black holes" from misconfigured path MTU discovery cause mysterious stalls). These realities mean: always set timeouts, expect and handle retries, design idempotent operations (a "lost" response may mean the request succeeded), and choose TCP vs UDP based on whether you can tolerate loss. The network is a best-effort medium, not a reliable pipe.

**Example:** A request "fails" with a timeout, but the server actually processed it — the *response* was lost to packet loss. Without idempotency, the client's retry double-processes. (This is exactly why idempotency matters across APIs/Concurrency.) Separately, a VPN lowering the effective MTU can silently break large requests until path-MTU/MSS clamping is fixed.

**Interview angle:** "What network realities do you design around?" → packet loss/reordering/jitter and MTU — hence timeouts, retries with backoff, idempotency (a lost response ≠ failed request), and buffering for real-time. Tying "lost response, not failed request" to idempotency (APIs, Concurrency) and the two-generals problem is a strong cross-cutting signal.

---

**Related:** [Frontend](#/frontend) · [Security & RLS](#/security-rls) · [Cloud & Compute](#/cloud-compute) · [Concurrency & Distributed Systems](#/concurrency-distributed)
