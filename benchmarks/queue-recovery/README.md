# Assessment queue recovery benchmark

Queue refresh previously rebuilt a set of earlier sequences by scanning all
assessments for each pending item. The change indexes positive sequences
once per workspace in the current transaction snapshot and computes its first
missing prefix once. When the queue starts empty, the already sorted batch is
appended without repeatedly searching the growing queue for insertion points.
The fresh-state check immediately before each evaluation remains in place.

## Recorded results

The [raw five-pair capture](recorded-2026-12-13.json) records all trial times,
process CPU times, input/final-state digests, hardware and measured source hash.

| Events / workspaces / sequence shape | Before median | After median | Time reduction |
| --- | ---: | ---: | ---: |
| 1,000 / 1 / dense | 253.59 ms | 128.18 ms | 49.45% |
| 5,000 / 1 / dense | 4,351.93 ms | 300.77 ms | 93.09% |
| 5,000 / 20 / dense | 2,315.75 ms | 304.09 ms | 86.87% |
| 5,000 / 20 / missing first event | 1,087.92 ms | 305.91 ms | 71.88% |

For the 5,000-event, one-workspace case, median process CPU time decreased
from 4,203 to 250 ms. Time reduction is `1 - median(after) / median(before)`.
Each workload uses one excluded warmup pair and five serial fresh-process
pairs with alternating before/after order and no profiler enabled.

Timing measures `service.initialize()` through the project's file-backed test
repository, including service fixture reads/writes. An injected blocked
evaluator prevents model work from being included. Imports and process startup
are excluded. These are **local queue-recovery measurements**, not PostgreSQL,
HTTP/network, real-model inference or production throughput results.

Complete persisted states matched in all four workloads and 12 additional
deterministic differential fixtures, excluding only clock-dependent
`updatedAt` fields. The differential fixtures mix workspaces, terminal/pending
states, missing/invalid/duplicate/legacy sequences and gaps.

## Reproduce

Requirements: Node.js 20+, Python 3.11+, Git and the locked backend dependencies
in both checkouts. Run from the repository root, choosing a new sibling path.

```sh
git worktree add --detach ../codepulse-before 0cbe3904f2191207c1e726e7f3d46d499407dd24
npm --prefix backend ci --ignore-scripts
npm --prefix ../codepulse-before/backend ci --ignore-scripts
node --test --test-concurrency=1 backend/test/issue-detection.test.mjs backend/test/ollama-endpoint.test.mjs backend/test/issue-type-evidence.test.mjs
node --test --test-concurrency=1 benchmarks/queue-recovery/replay.test.mjs
python benchmarks/queue-recovery/benchmark.py --baseline-repo ../codepulse-before --trials 5
```

Do not set `NODE_TEST_CONTEXT` in the parent when invoking `node --test`;
Node's test runner sets its child context. The direct-node benchmark worker
sets a fixture context and clears `DATABASE_URL` in its own child environment.
It does not connect to production services.

`runs/result.json` and per-trial files are ignored by Git. `--output PATH`
chooses another directory. The runner rejects a baseline HEAD that differs
from the pinned commit. `--trials 1` verifies the portable runner and output
equivalence; use five pairs on an otherwise idle machine for performance.

The replay regression makes 200 concurrent deliveries of 100 synthetic events
in each of three trials: exactly 100 ordered assessments/evaluator calls,
zero duplicates and one active issue case. It verifies requests complete while
the evaluator is blocked. Its elapsed times are not throughput claims.
The 14 focused existing tests also passed against the optimized service.

Captured results predate the publication commit; their product source hash
identifies the measured implementation. The portable scripts preserve the
same timed worker and fixture construction. This change and benchmark were
developed with AI assistance and are presented for review.

## PostgreSQL and actual Qwen inference

The [second capture](recorded-postgres-qwen-2026-12-13.json) extends the fixture
benchmark with real PostgreSQL 16.16 repositories and the default application's
Ollama provider calling the installed `qwen3:4b` model.

- After the context fix, five paired 5,000-event recovery trials reduce median
  initialization from **5,939.38 to 2,283.24 ms (61.56%)**. Median process CPU
  falls from **5,141 to 1,672 ms**. All committed aggregate states match, with
  only clock-dependent `updatedAt` excluded. Imports, seed and separate
  state-verification reads are outside the timer. Each worker exits before
  scheduled model work; no scheduler is monkey-patched.
- Three actual-model trials each deliver eight calls for four unique events.
  Across the trials: **24 deliveries, 12 assessments, 12 actual model HTTP
  calls, zero duplicate assessments, zero provider failures, and nine accepted
  evidence references**, all independently checked against exact source or
  observed Python execution results.
- These are the **same four synthetic fixture identities repeated**, not 12
  independent accuracy samples. Post-filter issue labels match **3/4 fixtures
  in each trial**; the recursive fixture remains insufficient evidence. Raw
  responses include incorrect model findings rejected by the existing evidence
  and nontermination gates. This does not satisfy the independent D-06 quality
  gate or prove general model accuracy.
- The initial unbounded-context attempt returned HTTP 500 with CUDA KV-cache
  allocation OOM. The fix sends an explicit 8,192-token default, configurable
  through `CODEPULSE_OLLAMA_CONTEXT_TOKENS` (2,048-32,768). A separate live
  default-8,192 smoke test succeeds; repeated trials use 4,096 tokens. Request
  content must fit the configured window.

The separate warmup request uses 2,048 context tokens. Real application calls
use 4,096, and their timings include any context/model reload reported in
`load_duration_ns`. Median service-level completion for the four-event batch
is 23.83 seconds; median actual model HTTP call is 3.52 seconds. These are not
an application HTTP load test or production latency numbers. The host also
had limited disk space; all trial ranges and CPU times are published.

Use only a fresh, owned local database named `cv_nvidia_bench` with the checked-in
schema. The benchmark replaces its synthetic issue collections and requires a
loopback database URL. Do not point it at an existing application database.

```sh
# DATABASE_URL must identify that isolated local database.
node backend/database/migrate.mjs
python benchmarks/queue-recovery/postgres-benchmark.py --baseline-repo ../codepulse-before
python benchmarks/queue-recovery/live-model-benchmark.py --ollama-url http://127.0.0.1:11434
```

Set the Ollama URL to the reachable local host in your environment. The live
runner selects Qwen3:4B, 4,096 context tokens, 512 output tokens, temperature
zero and no fallback provider. `prepare_live_cases.py` executes the four known
Python programs to obtain real runner outputs; the application's provider and
PostgreSQL repositories are not replaced with mocks. New context regression
coverage exercises default, custom, lower/upper bounds and invalid settings.
