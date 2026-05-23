# Data Structures & Algorithms

The coding-round foundation. Even senior interviews include DSA — not to test memorized algorithms, but to see whether you **choose the right data structure, reason about complexity, and recognize patterns** under time pressure. The bar is fluency and trade-off awareness, not obscure tricks.

## Big-O notation and complexity analysis

**Why it matters:** The universal language for comparing efficiency and the lens for every algorithm decision. You cannot discuss trade-offs without it.

**Detail:** **Big-O** describes how runtime/space grows with input size `n`, focusing on the dominant term and worst case: O(1) constant, O(log n) logarithmic, O(n) linear, O(n log n), O(n²) quadratic, O(2ⁿ) exponential. Analyze **time and space** separately. Mind **amortized** complexity (e.g., dynamic-array append is O(1) amortized despite occasional O(n) resizes) and **average vs worst case** (hashmap lookup is O(1) average, O(n) worst with collisions). Constants and lower-order terms are dropped but can matter in practice.

**Example:** A nested loop over `n` items is O(n²) — fine for n=100, catastrophic for n=1M (10¹² operations). Recognizing this drives you to a hashmap (O(n)) or sort + two-pointer (O(n log n)) instead.

**Interview angle:** State the time *and* space complexity of your solution unprompted, and improve it ("this is O(n²); can we do O(n) with a hashmap?"). Bonus: amortized analysis and average-vs-worst-case nuance (hashmap, quicksort). Failing to analyze complexity is a senior-level red flag.

## Arrays and dynamic arrays

**Why it matters:** The most fundamental structure and the backbone of countless solutions. Knowing its access/insert costs and cache behavior is baseline.

**Detail:** Arrays give **O(1)** index access (contiguous memory → also cache-friendly) but **O(n)** insertion/deletion in the middle (shifting). **Dynamic arrays** (vector, ArrayList, Python list) grow by reallocating to a larger buffer when full — **amortized O(1) append** (doubling strategy spreads the occasional O(n) copy). Great default for sequential access and indexing; poor for frequent middle insertions.

**Example:** Appending a million items to a dynamic array is amortized O(1) each because capacity doubles on resize, so total copying is O(n) overall — not O(n²). Inserting at the front a million times, however, is O(n²).

**Interview angle:** "Why is array append amortized O(1) but front-insert O(n)?" → doubling on resize amortizes appends; front-insert shifts all elements. Bonus: arrays' cache-friendliness (contiguous memory) often beats theoretically-better structures in practice — a real-world performance insight.

## Hash maps / hash tables

**Why it matters:** The single most useful structure in coding interviews — O(1) average lookup is the key to converting O(n²) brute force into O(n). Master it.

**Detail:** A **hash table** maps keys to values via a hash function into buckets: **O(1) average** insert/lookup/delete, **O(n) worst case** (many collisions). Collisions resolved by **chaining** (buckets hold lists) or **open addressing** (probe for the next slot). Load factor triggers resizing/rehashing. Requires a good hash function and immutable/consistent keys. The go-to for membership checks, frequency counting, deduplication, and caching/memoization.

**Example:** "Two-sum": for each number, check if `target - num` is in a hashmap of seen values — O(n) one pass, instead of O(n²) checking all pairs. The hashmap turns a nested-loop search into constant-time lookup.

**Interview angle:** Hashmaps are the first tool to reach for when you see "find/count/dedup/has-seen." Articulate O(1) average vs O(n) worst (collisions) and when worst case matters. Bonus: hash collisions, load factor/rehashing, and that hashmaps lose ordering (use a tree/sorted structure if order matters).

## Linked lists

**Why it matters:** Tests pointer manipulation and appears in many interview problems. The access/insert trade-off vs arrays is fundamental.

**Detail:** A **linked list** stores nodes with pointers to the next (singly) or next+prev (doubly). **O(1)** insert/delete *given the node* (just relink pointers), but **O(n)** access/search (must traverse — no random indexing) and poor cache locality (scattered memory). Useful when you do many insertions/deletions at known positions and don't need random access; underlies LRU caches (doubly-linked list + hashmap), queues, and adjacency lists.

**Example:** An **LRU cache** combines a hashmap (O(1) key lookup) with a doubly-linked list (O(1) move-to-front / evict-from-back) to get O(1) get and put — a classic interview problem leveraging the linked list's O(1) relinking.

**Interview angle:** Common problems: reverse a linked list, detect a cycle (Floyd's fast/slow pointers), merge sorted lists, LRU cache. Know the array-vs-linked-list trade-off (random access O(1) vs O(n); middle insert O(n) vs O(1)) and that linked lists have poor cache performance.

## Stacks and queues

**Why it matters:** Simple but everywhere — function calls, undo, BFS/DFS, scheduling. Recognizing when LIFO vs FIFO fits is a quick competency signal.

**Detail:** **Stack** (LIFO) — push/pop/peek at one end, O(1); models recursion/call stack, undo, backtracking, expression parsing, and DFS (explicit stack). **Queue** (FIFO) — enqueue/dequeue at opposite ends, O(1); models task scheduling, buffering, and BFS. Variants: **deque** (both ends — used in sliding-window problems), **priority queue/heap** (ordered by priority), **circular buffer** (fixed-size ring).

**Example:** Matching balanced parentheses uses a stack (push openers, pop on closers — mismatch or leftover = invalid). BFS level-order traversal uses a queue. A sliding-window-maximum problem uses a monotonic deque.

**Interview angle:** Recognize the structure from the problem: "most recent / nesting / backtracking / undo" → stack; "process in order / level-by-level / first-come" → queue; "k largest / next by priority" → heap. Knowing DFS↔stack and BFS↔queue is essential.

## Trees and binary search trees

**Why it matters:** Hierarchical data and ordered operations show up constantly. BSTs and balanced trees underlie databases, indexes, and many problems.

**Detail:** A **binary tree** has ≤2 children per node; traversals: **in-order** (left-root-right → sorted output for a BST), **pre-order**, **post-order**, **level-order** (BFS). A **BST** keeps left < root < right, giving **O(log n)** search/insert/delete *when balanced* — but **O(n)** if it degenerates into a linked list (sorted inserts). **Self-balancing** trees (AVL, **Red-Black**) guarantee O(log n) by rebalancing; B-trees/B+-trees (high fan-out) power database indexes and filesystems. Tries handle prefix/string lookups.

**Example:** In-order traversal of a BST yields sorted elements. A database index uses a B+-tree (not a binary BST) because high fan-out minimizes disk reads — O(log n) with a tiny base, so even billions of rows are a few levels deep. (See Database indexing.)

**Interview angle:** Know the traversals (and that in-order on a BST = sorted), why an unbalanced BST degrades to O(n), and that real systems use balanced/B-trees. Common problems: validate a BST, lowest common ancestor, tree height/diameter, level-order traversal. Bonus: connecting B-trees to DB indexes.

## Heaps and priority queues

**Why it matters:** The efficient answer to "top-k" and "next-most-urgent" problems — a frequent interview pattern with an elegant O(n log k) solution.

**Detail:** A **binary heap** is a complete tree maintaining the heap property (min-heap: parent ≤ children), giving **O(1)** peek-min, **O(log n)** insert/extract-min, usually stored compactly in an array. It backs the **priority queue** abstraction. The signature use is **top-k**: keep a heap of size k while scanning n elements → O(n log k), far better than sorting everything (O(n log n)). Also powers Dijkstra's algorithm and merge-k-sorted-lists.

**Example:** "Find the 10 largest of a billion numbers" → a min-heap of size 10: for each number, if it's bigger than the heap's min, replace it. O(n log 10) ≈ O(n), with O(10) space — you never sort or hold all billion in memory.

**Interview angle:** Recognize "top-k / k-th largest / merge k / running median / schedule by priority" → heap. State the O(n log k) advantage over full sorting, and the O(k) space win for streaming data. A very common pattern worth instantly recognizing.

## Graphs and graph traversal (BFS/DFS)

**Why it matters:** Graphs model networks, dependencies, relationships, and maps — and graph problems are common at senior level. BFS/DFS are the workhorses.

**Detail:** A **graph** = nodes + edges (directed/undirected, weighted/unweighted), represented as an **adjacency list** (space-efficient for sparse graphs, the usual choice) or **adjacency matrix** (O(1) edge lookup, O(V²) space, for dense graphs). **BFS** (queue) explores level by level → finds **shortest path in unweighted** graphs, level/distance problems. **DFS** (stack/recursion) goes deep → cycle detection, topological sort, connected components, path existence. Both are O(V + E) with an adjacency list.

**Example:** Shortest path in an unweighted maze → BFS (first time you reach the target is the shortest). Detecting a dependency cycle in a build graph, or ordering tasks with dependencies → DFS-based topological sort.

**Interview angle:** "Shortest path" → BFS (unweighted) or **Dijkstra** (weighted, non-negative) or **Bellman-Ford** (negative edges). Know BFS vs DFS use cases, adjacency list vs matrix trade-off, and O(V+E). Common problems: number of islands, course schedule (topo sort/cycle detection), clone graph, word ladder.

## Sorting algorithms

**Why it matters:** A classic topic testing whether you understand algorithmic trade-offs (time, space, stability) rather than just calling `.sort()`.

**Detail:** Comparison sorts are bounded by **O(n log n)**. **Merge sort** — stable, guaranteed O(n log n), but O(n) extra space (good for linked lists / external sort). **Quicksort** — in-place, O(n log n) average but **O(n²) worst case** (bad pivots — mitigated by randomized/median pivots), not stable; usually fastest in practice. **Heapsort** — O(n log n), in-place, not stable. **Timsort** (Python/Java default) — hybrid, stable, exploits existing order. Non-comparison sorts (**counting/radix**) achieve O(n) for bounded integer keys. **Stability** (preserving equal elements' order) matters when sorting by multiple keys.

**Example:** Sorting records by date then by name needs a **stable** sort (or a composite key). Quicksort's O(n²) worst case (already-sorted input with a naive first-element pivot) is why production sorts randomize the pivot or use introsort/Timsort.

**Interview angle:** "Quicksort vs merge sort?" → quicksort: in-place, fast average, O(n²) worst, unstable; merge sort: stable, guaranteed O(n log n), O(n) space. Know the O(n log n) comparison lower bound, when O(n) counting/radix applies, and why stability matters. Rarely asked to implement, often asked to compare.

## Recursion, backtracking, and divide-and-conquer

**Why it matters:** Core problem-solving paradigms behind tree/graph problems, combinatorics, and many "generate all / find a valid configuration" questions.

**Detail:** **Recursion** solves a problem via smaller instances of itself (needs a base case; watch stack-overflow depth and redundant recomputation). **Divide-and-conquer** splits into independent subproblems, solves, and combines (merge sort, binary search, quickselect). **Backtracking** incrementally builds candidates and **prunes** branches that can't lead to a solution (returns/undoes choices) — for constraint-satisfaction and combinatorial search (permutations, subsets, N-queens, Sudoku, word search). Pruning is what makes exponential search spaces tractable.

**Example:** Generating all valid combinations of `n` pairs of parentheses uses backtracking: add `(` if any remain, add `)` if it keeps the string valid, backtrack otherwise — pruning invalid branches early instead of generating all 2ⁿ strings and filtering.

**Interview angle:** Recognize "generate all / find all valid / explore configurations" → backtracking (with pruning to cut the search space). Know divide-and-conquer (binary search, quickselect for k-th element in O(n) average) and recursion's pitfalls (depth limits, exponential blowup without memoization → leads into DP).

## Dynamic programming and memoization

**Why it matters:** The most feared interview topic. DP turns exponential brute-force recursion into polynomial time by reusing subproblem results — recognizing when it applies is a key senior skill.

**Detail:** **DP** applies when a problem has **overlapping subproblems** (the same subproblem recurs) and **optimal substructure** (optimal solution built from optimal subsolutions). Two styles: **top-down memoization** (recursion + cache results) and **bottom-up tabulation** (fill a table iteratively). The art is defining the **state** (what parameters uniquely identify a subproblem) and the **recurrence** (how states relate). Classic problems: Fibonacci, coin change, knapsack, longest common subsequence, edit distance, longest increasing subsequence.

**Example:** Naive recursive Fibonacci is O(2ⁿ) (it recomputes `fib(n-2)` exponentially many times). Memoizing each `fib(k)` once makes it O(n) — the same overlapping-subproblem insight scales to coin change, edit distance, etc.

**Interview angle:** Recognize DP from "minimum/maximum/count of ways / can we reach" + a recursive structure with overlapping subproblems. Approach: define the state, write the recurrence, add memoization, optionally convert to tabulation and optimize space. Articulating "overlapping subproblems + optimal substructure" as the *trigger* for DP — and starting from a recursive solution then memoizing — is exactly the senior method.

## Common patterns: two pointers, sliding window, binary search

**Why it matters:** Most interview problems are variations on a handful of patterns. Pattern recognition is what lets seniors solve unseen problems quickly under pressure — the real skill being tested.

**Detail:** **Two pointers** — converge from both ends or run at different speeds (sorted-array pair sums, palindrome check, removing duplicates, cycle detection). **Sliding window** — a moving range over a sequence for subarray/substring problems (longest substring without repeats, max sum of size-k window) — turns O(n²) into O(n). **Binary search** — O(log n) on sorted/monotonic search spaces; also "binary search on the answer" for optimization problems where you can test feasibility. **Fast/slow pointers** (Floyd's) — cycle detection. Recognizing the applicable pattern is faster and more reliable than deriving from scratch.

**Example:** "Longest substring without repeating characters" → sliding window with a hashmap of last-seen positions: expand the window, shrink when a repeat appears — O(n) instead of checking all O(n²) substrings.

**Interview angle:** The meta-skill of this whole category: map the problem to a known pattern. Cues — "sorted array + find pair" → two pointers; "contiguous subarray/substring" → sliding window; "sorted/monotonic / minimize-the-maximum" → binary search (possibly on the answer); "find the duplicate / cycle" → fast-slow pointers. Verbalizing the pattern you recognize, then complexity, then coding cleanly is the senior approach — and matters more than memorizing individual problems.

## Space complexity and in-place algorithms

**Why it matters:** Interviewers grade *both* time and space, and "can you do it in O(1) extra space?" is a frequent follow-up. Ignoring memory is a common candidate blind spot.

**Detail:** **Space complexity** measures extra memory used as input grows — counting auxiliary structures and, importantly, the **recursion call stack** (a recursive traversal is O(h) space for stack depth, not O(1)). **In-place** algorithms use O(1) extra space by mutating the input (e.g., reversing an array, in-place quicksort partition, two-pointer rearrangement). The classic trade-off: a hashmap turns O(n²) time into O(n) time *at the cost of* O(n) space — sometimes the interviewer then asks for the O(1)-space version. Always state space alongside time and know whether your recursion adds stack space.

**Example:** Reversing an array in place with two pointers is O(1) space; building a reversed copy is O(n). Recursive DFS is O(h) space (call stack) — converting to iterative with an explicit stack is still O(h), but tail-recursion or Morris traversal can achieve O(1).

**Interview angle:** "Can you reduce the space?" → know in-place techniques (two pointers, input mutation) and that recursion costs stack space (O(h)). State time *and* space for every solution, and recognize the time-vs-space trade-off (hashmap speeds time but costs space). Forgetting the call stack in space analysis is a common miss.

## Tries (prefix trees)

**Why it matters:** The specialized structure for string/prefix problems (autocomplete, dictionaries, IP routing). Recognizing when a trie beats a hashmap is a senior signal.

**Detail:** A **trie** stores strings as a tree of characters, where each path from the root spells a prefix and shared prefixes share nodes. Lookup/insert is **O(L)** (length of the string), independent of the number of stored words — and crucially it supports **prefix queries** (all words starting with "pre") and ordered traversal, which a hashmap cannot do efficiently. Cost: memory overhead (many nodes/pointers; mitigated by compressed/radix tries). Used for autocomplete, spell-check, IP longest-prefix routing, and word-search problems.

**Example:** Autocomplete: a trie of the dictionary returns all completions of "pyth" by walking to the "pyth" node and collecting its subtree — O(prefix length + results), versus scanning every word with a hashmap (which has no notion of prefixes).

**Interview angle:** "How would you build autocomplete / find all words with a prefix?" → trie (O(L) operations, native prefix queries) over a hashmap (no prefix support). Know the memory trade-off and radix/compressed tries. Common problems: implement a trie, word search II, replace-words. Recognizing "prefix" → trie is the cue.

## Greedy algorithms

**Why it matters:** A core paradigm that's elegant when it works and wrong when it doesn't — and knowing *which* is the skill. Often contrasted with DP.

**Detail:** A **greedy algorithm** makes the locally-optimal choice at each step, hoping for a global optimum. It's fast and simple but only correct when the problem has the **greedy-choice property** and **optimal substructure** — otherwise it produces a suboptimal answer. Classic *correct* greedy: interval scheduling (pick earliest finish time), Huffman coding, Dijkstra, minimum spanning tree (Kruskal/Prim). Classic *failure*: 0/1 knapsack (greedy by value/weight ratio is wrong — needs DP); coin change with arbitrary denominations (greedy fails; DP is correct). The senior move is to *prove or sanity-check* that greedy is valid, not assume it.

**Example:** Activity selection (max non-overlapping meetings) is correctly solved greedily by always picking the meeting that finishes earliest. But making change for 30¢ with coins {25, 10, 1}: greedy gives 25+1+1+1+1+1 (6 coins); optimal is 10+10+10 (3 coins) — greedy fails, DP wins.

**Interview angle:** "Would a greedy approach work here?" → only if the greedy-choice property holds; otherwise it's subtly wrong and you need DP. Naming a case where greedy *fails* (coin change, 0/1 knapsack) and that you'd verify the greedy property shows real judgment, not pattern-matching. Connects to DP.

## Union-Find (disjoint set union)

**Why it matters:** The go-to structure for connectivity, grouping, and cycle-detection problems — near-constant-time operations that surprise people. A frequent graph-problem tool.

**Detail:** **Union-Find (DSU)** maintains a collection of disjoint sets with two operations: **find** (which set is x in?) and **union** (merge two sets). With **path compression** (flatten the tree on find) and **union by rank/size** (attach smaller under larger), both run in near-O(1) amortized (inverse-Ackermann α(n), effectively constant). It's the efficient answer to dynamic connectivity ("are x and y connected?"), counting connected components, detecting cycles in an undirected graph, and Kruskal's MST.

**Example:** "Number of connected components" or "are these accounts the same person (merge accounts)": union each connected pair, then count distinct roots — near-O(n) total. Detecting a cycle while building a graph: if union finds two nodes already in the same set, adding that edge creates a cycle.

**Interview angle:** "How do you efficiently track connectivity / merge groups / detect cycles in an undirected graph?" → Union-Find with path compression + union by rank (near-O(1) amortized). Recognizing "grouping / connected / merge / cycle" → DSU, and naming the two optimizations, is the senior signal. Common problems: number of provinces, redundant connection, accounts merge, Kruskal's MST.

## Shortest-path algorithms

**Why it matters:** Weighted-graph shortest path is a common, named-algorithm topic. Choosing the right one (and knowing their constraints) signals real algorithmic grounding.

**Detail:** **BFS** — shortest path in an **unweighted** graph (O(V+E)). **Dijkstra** — single-source shortest path with **non-negative** weights, using a min-heap (O((V+E) log V)); fails with negative edges. **Bellman-Ford** — handles **negative** edge weights and detects negative cycles, but slower (O(V·E)). **Floyd-Warshall** — all-pairs shortest paths via DP (O(V³)), good for dense graphs / small V. **A\*** — Dijkstra plus a heuristic to guide the search toward the goal (faster for pathfinding like maps/games when you have a good heuristic). Pick by: weighted vs not, negative edges, single-source vs all-pairs.

**Example:** GPS routing on a road network → Dijkstra (or A* with a straight-line-distance heuristic for speed). A currency-arbitrage check (negative cycles) → Bellman-Ford. All-pairs distances in a small graph → Floyd-Warshall. Unweighted maze → plain BFS.

**Interview angle:** "Which shortest-path algorithm and why?" → BFS (unweighted), Dijkstra (non-negative weights, heap), Bellman-Ford (negative edges / cycle detection), Floyd-Warshall (all-pairs), A* (heuristic-guided). Knowing **Dijkstra breaks with negative edges** (use Bellman-Ford) is the key discriminator. Connects to graphs/BFS-DFS and greedy (Dijkstra is greedy).

## Bit manipulation

**Why it matters:** Bitwise tricks enable O(1) space/time solutions and appear in optimization-flavored problems. Fluency signals low-level competence.

**Detail:** Operating on individual bits with **AND, OR, XOR, NOT, shifts**. Key tricks: **XOR** of a value with itself is 0 and is commutative (find the unpaired element, swap without a temp), `x & (x-1)` clears the lowest set bit (count set bits / check power of two), `x & 1` tests parity, shifts multiply/divide by powers of two, and a **bitmask** represents a set of up-to-64 booleans in one integer (subset enumeration, bitmask DP). These give constant-space solutions and compact state representations.

**Example:** "Find the single number where every other appears twice" → XOR all elements; pairs cancel to 0, leaving the unique value — O(n) time, O(1) space, no hashmap. "Is x a power of two?" → `x > 0 && (x & (x-1)) == 0`.

**Interview angle:** "Can you do this without extra space using bit tricks?" → XOR for find-the-unique/pairing, `x&(x-1)` for set bits / power-of-two, bitmask for compact set state (and bitmask DP). The XOR-to-find-the-single-number trick is a classic. Worth knowing even if rarely the main topic — it's a frequent "optimize further" follow-up.

## Prefix sums and difference arrays

**Why it matters:** A simple precomputation that turns repeated range queries from O(n) each into O(1) — a high-leverage technique behind many "subarray/range" problems.

**Detail:** A **prefix sum** array stores cumulative sums so any range sum is `prefix[j] - prefix[i-1]` in **O(1)** after O(n) preprocessing — instead of re-summing each query in O(n). It generalizes: prefix products, 2D prefix sums (submatrix sums in O(1)), and prefix-sum-plus-hashmap solves "count subarrays with sum k" in O(n). The complementary **difference array** applies many range *updates* in O(1) each, then reconstructs the final array in O(n) — efficient for batched range increments. Both trade O(n) space/precompute for fast queries/updates.

**Example:** Many "sum of elements between i and j" queries → precompute prefix sums once, answer each in O(1). "Count subarrays summing to k" → prefix sums + a hashmap of seen prefix counts, O(n). Applying 1000 "add v to range [l,r]" updates → a difference array does each in O(1), then one O(n) pass materializes the result.

**Interview angle:** "Optimize repeated range-sum queries / count subarrays with a target sum." → prefix sums (O(1) range queries after O(n) prep), prefix-sum + hashmap for subarray-sum-k, difference array for batched range updates. Recognizing "range sum / subarray sum" → prefix sums is the cue; it's a frequent building block. Connects to sliding window and the two-pointer family.

## The senior coding-interview approach

**Why it matters:** At senior level, *how* you solve a coding problem — communication, structure, testing — matters as much as reaching the answer. Strong engineers who jump straight to code (or freeze silently) underperform their ability.

**Detail:** A reliable process: **(1) Clarify** the problem, inputs, constraints, and edge cases (don't assume — ask about input size, ranges, duplicates, empty/null); **(2) State a brute-force** approach and its complexity first (shows you can solve it, gives a baseline); **(3) Optimize** — identify the bottleneck and the applicable pattern (hashmap? sorting? two pointers? DP?), stating the improved complexity; **(4) Code** cleanly with good names, talking through it; **(5) Test** by walking through examples and edge cases (empty, single element, overflow, duplicates), fixing bugs you find. Communicate throughout — the interviewer is evaluating your reasoning, not just the final code. The input size often hints at the target complexity (n≤20 → exponential/bitmask OK; n≤10⁵ → need O(n log n) or better).

**Example:** Given "two sum," you clarify (sorted? duplicates? one answer?), state the O(n²) brute force, then optimize to O(n) with a hashmap (explaining the complement insight), code it cleanly, and test with an empty array, a single element, and a no-solution case — narrating each step.

**Interview angle:** This is the meta-skill of the whole category. Interviewers explicitly reward: clarifying before coding, stating brute-force-then-optimize with complexities, recognizing the pattern (the real value of knowing the patterns), clean communicated code, and self-testing edge cases. Using input-size as a complexity hint (n≤20 → exponential is fine) shows experience. Silent coding or jumping to a memorized solution without communicating reasoning is the senior-level anti-pattern. Connects to the pattern-recognition concept and to system design's clarify-first discipline.

---

**Related:** [System Design](#/system-design) · [System Design Playbook](#/system-design-playbook)
