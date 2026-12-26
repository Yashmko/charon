# CHARON release status

**Release candidate on PR #4; not merged, tagged, or published.** Version
remains 0.1.0. The acceptance criteria are in [goal.md](goal.md). The three
independent-review defects are resolved on implementation commit
`bc07c47371f58ba2c6b35a828753a5d4064b0558`. A later
**documentation/evidence-only** PR-head commit does not change that evaluated
code. Run-by-run commit hashes and exact counts are in
[the current release-candidate results](docs/evaluation/RELEASE_CANDIDATE_RESULTS.md)
and its five [raw follow-up reports](docs/evaluation/raw/release-candidate/review-fixes/).
The previous raw release-candidate runs and historical Part 1/2 evidence remain
intact.

| Gate | Status | Evidence |
| --- | --- | --- |
| 1, 9 Installation and checks | Satisfied | Python 3.11.2 on Linux. **365 tests passed**; `ruff check .` clean; strict `mypy charon tests` clean on **107 files**. Wheel and sdist build; `twine check --strict` passes. Fresh wheel install with `replay` extra: both version commands, import from site-packages, CLI help, and `pip check` pass. PR #4 CI Python 3.11 and 3.12 passed on implementation commit; final PR-head checks must also be read on GitHub after the evidence-only commit. |
| 2 Essential fixes | Satisfied | CLI rejects malformed inputs, missing replay dependency, and transport failures without emitting a successful report. Output files are replaced atomically. |
| 3, 4 Detection | Satisfied on measured scope | BOLA no longer suppresses third-party ownership by itself; inferred owner relationship and confidence remain in evidence. Auth methods include standard API-key/token headers and explicitly configured Cookie/custom methods; ambiguous redacted Cookie is unknown, not assumed absent. JSON field traversal has explicit depth/node bounds. Re-ran VAmPI, the labelled fixture with third-party positive/negative controls, and ShopAPI; exact metrics below. |
| 5 Integration | Satisfied | Version 2 report schema and contract tests. All **five** new follow-up reports validate against the schema; historical pre-v2 reports remain historical. |
| 6 Safety | Satisfied | CLI enforces origin/method scope, rejects unsafe overrides, disables redirects/environment proxies, and clears managed client cookies between sends. The CLI redacts explicitly designated custom auth headers from captured baselines. Evaluations use loopback targets, synthetic credentials, explicit `--scope` and `--allow-writes` for state-changing probes. |
| 7 Repository hygiene | Satisfied | Historical evaluation evidence preserved; follow-up raw runs added in a separate `review-fixes/` directory. Generated distributions are not committed. |
| 8 Documentation and release | Satisfied except external owner decision | README, evaluation setup/results, validation guidance, and license are present. `LICENSE` (MIT) is in built distributions. **Owner action before tagging:** confirm the copyright holder/attribution. Multiple repository commit authors exist; `LICENSE` remains **“Charon contributors”** rather than guessing a named holder. |
| 10 Status | Satisfied | Current evidence and limitations recorded here and in the results page. |

## Review-fix controls and classification

- A captured API key/token header or a configured custom API-key header is
  recognizable by name. An ordinary header is **not** auth; arbitrary extra
  headers require an explicit `auth_header_names` declaration. With default
  capture redaction, Cookie names are lost: explicitly declare `cookie` as an
  auth method in the credential when appropriate. Undeclared redacted Cookie
  is UNKNOWN and neither BOLA nor the internal unauthenticated rule makes a
  claim from it. Visible standard session-cookie names are recognized;
  tracking-only visible cookies are not. These cases have synthetic unit,
  pipeline, and CLI regression tests; no live cookie-authenticated API was
  evaluated in this follow-up.
- Local fixture `GET /objects/103`: Alice and Bob/Dave (all non-owners of
  Carol's object) get 200; an owner baseline on that URL yields inference
  `owner=carol`, confidence 0.85. BOLA preserves the finding and its trace.
  Negative control `GET /objects/103/private`: Carol gets 200, Bob/Dave get
  403; no BOLA finding. This does not prove a real API's sharing policy;
  public endpoints still need an explicit policy declaration.
- Bounded field traversal: depth 128, 100,000 nodes, 1 MiB body-analysis cap.
  Deep subtrees may be skipped; compare falls back to digest and ownership
  stays unknown at the separate recursive-flattener stack limit.

## Current measured results (implementation commit above)

| Target | API1 P / R | API3 P / R | API5 P / R | Internal P / R |
| --- | --- | --- | --- | --- |
| VAmPI, no policy | 1 / 1 | 1 / 1 | N/A / N/A | 0 / N/A |
| VAmPI, with policy | 1 / 1 | 1 / 1 | N/A / N/A | 0 / N/A |
| Local fixture, no policy | 1 / 1 | 1 / 1 | 1/2 / 1 | 1 / 1 |
| Local fixture, with policy | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |

Fixture API1 is **3 TP / 0 FP / 0 FN / 9 TN** (12 cases); the protected
third-party negative and vulnerable third-party positive both behave as
labelled. VAmPI API1 is `2/0/0/3`, API3 `1/0/0/4`, and API5 `0/0/0/5`.
ShopAPI's only source-labelled API1 positive is detected by **one** API1
finding, with no additional class; it supplies no negative control and no
independent precision estimate. The remaining VAmPI internal-class FP is an
API3-labelled sensitive debug endpoint that also meets Charon's internal
missing-authentication signal; it is a class-label overlap, not an OWASP
category. Fixture API5 without policy has one **legitimate** `403 -> 200`
admin-role boundary FP; the policy variant reports it as `policy-declared`.

Sequential fixture resource observations: scale 1 (13 captures, 26 replays,
15 findings) in 0.213 s at 28,216 KiB absolute child peak RSS; scale 50
(650 captures, 1,300 replays, 750 findings) in 2.260 s at 44,964 KiB.
These are local measurements, not production performance guarantees. Exact
case-level outcomes, provenance, resource caveats, and raw reports are in the
[results page](docs/evaluation/RELEASE_CANDIDATE_RESULTS.md).

## Packaging and integration contract

`python -m build` produced sdist and wheel; `python -m twine check --strict
dist/*` passed. Both distributions include `LICENSE`, and wheel metadata
includes `License-Expression: MIT`. A fresh wheel install outside this tree
passed import, version, help, and `pip check` smoke checks.

Use `--format json` and consume output only on exit 0. Validate against
[JSON Schema draft 2020-12](docs/report-v2.schema.json) with `schema_version`
equal to the string `"2"`. Ignore unknown additive fields and reject other
versions. `finding_count` counts findings after policy suppression. Inspect
optional `policy_declarations` separately. Trace identifiers reference the
captured, compared, and replayed artifacts. No JARVIS runtime is required.
Errors go to stderr (exit 1 for execution failure, exit 2 for argument parse
failure); previous output may still exist.

## Limits and owner action

- Precision/recall ratios are limited to small deliberately labelled corpora.
  VAmPI has only five conclusive metric cases and no API5 positive; the fixture
  has 12; ShopAPI has only one positive. They are not production estimates.
- Header presence cannot prove successful authentication. Default cookie
  redaction makes undeclared Cookie auth uncertain; deliberately conservative
  handling may omit a finding. Deep sensitive fields beyond traversal bounds
  may also be missed. BFLA cannot infer legitimate role policy from status
  codes. BOPLA excludes general PII such as email. See the detailed results.
- Scope is per origin, not per route; GET can have side effects. Library users
  control their own transports and scope. Raw captures and reports may contain
  sensitive URLs, bodies, and values; review before sharing.
- No SQL injection, mass assignment, enumeration, ReDoS, JWT forgery, or
  rate-limiting probes were run; deterministic replay does not mutate paths,
  payloads, tokens, or rates.
- **Before tagging:** the owner should confirm the MIT copyright holder and
  attribution text. Keep **“Charon contributors”** pending that decision.
