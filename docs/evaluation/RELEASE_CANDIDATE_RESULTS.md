# Release-candidate detection results

This is the **current independent-review follow-up**, measured on the
implementation commit `bc07c47371f58ba2c6b35a828753a5d4064b0558` on
2026-12-26. A subsequent documentation/evidence-only commit may change the PR
head SHA without changing the evaluated implementation; the five raw summaries
record the exact code commit used for each run. Final-head CI is checked on
PR #4 separately. No release tag or publication has been made.

Earlier release-candidate raw runs remain intact under
[`raw/release-candidate/`](raw/release-candidate/) (the four directories outside
`review-fixes/`, recorded at `a81383e0d50a34f386ebcb337492fe4bb77db5c9`).
The original Part 1 and Part 2 reports remain unchanged; see
[`RESULTS.md`](RESULTS.md), [`POLICY_RESULTS.md`](POLICY_RESULTS.md), and
[`LIMITATIONS.md`](LIMITATIONS.md). This follow-up does not overwrite or
retroactively relabel those runs.

## Three review corrections

| Finding | Correction and control |
| --- | --- |
| Baseline authentication | Recognize nonempty `Authorization`, `Proxy-Authorization`, `X-API-Key`, and `X-Auth-Token`; recognize a *visible* known session-cookie name or an explicitly declared Cookie auth method. A configured `api_key_header` counts; custom `extra_headers` count only when explicitly listed in `auth_header_names` on the credential (or `RuleConfig` for library callers). A redacted Cookie of undeclared purpose is **unknown**, not authenticated or unauthenticated; tracking cookies and arbitrary headers are not auth evidence. The missing-authz rule does not assert unauthenticated access on an unknown Cookie. Synthetic unit/CLI/pipeline controls cover positive, negative, case, and redaction paths. |
| Third-party ownership | BOLA no longer discards a finding merely because an inferred owner is neither the baseline nor replay identity. Findings retain the two observed granted responses, the captured/replay trace, and derived `inferred_owner`, `owner_inference_confidence`, and `ownership_relationship` context. The fixture adds a positive where Alice and Bob read Carol's object and a negative where non-owners receive 403; an owner baseline on the *same URL* gives the positive a direct 0.85 ownership inference. Legitimately public resources still require explicit endpoint policy when status/body alone cannot establish intent. |
| Nested JSON | Leaf traversal is iterative with a maximum depth of **128**, **100,000** visited nodes, and the existing **1 MiB** body-analysis limit. Over-limit subtrees are omitted, not misreported as leaves. Comparison falls back to a digest and ownership remains unknown if their separate recursive JSON flatteners hit Python's stack limit. Tests cover the exact depth/node boundaries, successfully parsed deep JSON, and the pipeline. Deep sensitive properties may be missed; this is a bounded-analysis limitation, not a claim of complete coverage. |

These changes are confined to the three review findings and their regression
controls. The rule set remains deterministic; this is not an LLM judgement of
object ownership, authentication validity, or role policy.

## Run identity and reproducibility

| Item | Value |
| --- | --- |
| Charon version / evaluated code | `0.1.0` / `bc07c47371f58ba2c6b35a828753a5d4064b0558` |
| Date / Python / mode | 2026-12-26 / 3.11.2 on Linux / deterministic |
| VAmPI | `erev0s/VAmPI` at `f16052dce83f05847133ec98f01c5193a41de7d8`, `vulnerable=1`, loopback `127.0.0.1:5000`; README/OpenAPI source labels |
| Local fixture | [`local_fixture_api.py`](local_fixture_api.py), stdlib loopback server; 12 source-labelled cases (independent of detection), 13 captured baselines and two replay identities; includes positives and negatives |
| ShopAPI | `rangarajusaivivek/OWASP-API-Top10-Lab` at `4ebf2b57abdab076d1bbc092132819925573cde1`, loopback `127.0.0.1:5001`; one source-labelled API1 positive |
| Safety | Explicit `--scope` on every run, `--allow-writes` for state-changing captures, synthetic credentials and disposable targets. Runners check pinned revisions, target identity, and output emptiness; no off-origin redirects. |

Metric unit for VAmPI and the fixture: one (labelled case, class) pair, with
multiple replay findings of the same class on a case counted once. A class not
in a case's `expected_classes` is a negative control for that class. VAmPI
counts only its five conclusive metric cases; three tested cases remain
inconclusive. The fixture has 12 conclusive cases. The shop cross-check has no
negative case, so it does not support a precision estimate. Raw reports use
report schema version `2`; summaries use their runner-specific summary schema.

Commands (run from the repository root with the dev environment):

```bash
python docs/evaluation/run_local_fixture_eval.py --output-dir NEW_EMPTY_DIR
python docs/evaluation/run_eval.py --vampi-dir /tmp/charon-eval-vampi --output-dir NEW_EMPTY_DIR
python docs/evaluation/run_eval.py --vampi-dir /tmp/charon-eval-vampi \
  --endpoint-policy docs/evaluation/vampi-endpoint-policy.json --output-dir NEW_EMPTY_DIR
python docs/evaluation/run_second_api_eval.py --target-dir /tmp/charon-eval-shopapi \
  --output-dir NEW_EMPTY_DIR
```

The VAmPI runner resets **only its disposable local test database** for each
run. The scripts' nonempty-directory and modified-implementation checks keep
these evidence sets distinct from historical runs. The provenance SHA and
case-level observations are in the linked summaries.

## VAmPI (no policy and policy variant)

- No policy: [report](raw/release-candidate/review-fixes/vampi-no-policy/charon-report.json),
  [summary](raw/release-candidate/review-fixes/vampi-no-policy/run-summary.json).
- With policy: [report](raw/release-candidate/review-fixes/vampi-with-policy/charon-report.json),
  [summary](raw/release-candidate/review-fixes/vampi-with-policy/run-summary.json).

Both runs emitted **8 findings**. `book-cross-account` and
`password-change-cross-user` each produced API1 findings, and
`debug-sensitive-data` produced API3 plus Charon's internal
missing-authorization signal. The home, public user list, and profile lookup
cases remained unreported; `admin-only-delete` produced no BFLA finding.
The endpoint-policy run marked `users-list-public` and `admin-only-delete`
`policy-declared`; class counts were unchanged.

| Class | TP | FP | FN | TN | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| API1 BOLA | 2 | 0 | 0 | 3 | 1 | 1 |
| API3 BOPLA | 1 | 0 | 0 | 4 | 1 | 1 |
| API5 BFLA | 0 | 0 | 0 | 5 | N/A | N/A |
| Internal missing-authorization | 0 | 1 | 0 | 4 | 0 | N/A |

The internal FP is an **accounting/classification overlap**, not evidence the
route is secure: the debug endpoint really returns password fields without
authentication, but its source label is API3 only. The internal heuristic is
not an OWASP category. The historical run's API3 false negative and its API1,
API3, and API5 false positives remain resolved on this evaluated corpus.

## Labelled local fixture: positive and negative controls

- No policy: [report](raw/release-candidate/review-fixes/local-fixture/charon-report.json),
  [summary](raw/release-candidate/review-fixes/local-fixture/run-summary.json)
  (**15** findings).
- With [endpoint policy](local_fixture_policy.json):
  [report](raw/release-candidate/review-fixes/local-fixture/charon-report-with-policy.json),
  [summary](raw/release-candidate/review-fixes/local-fixture/run-summary-with-policy.json)
  (**14** findings).
- Labels and rationales: [ground truth](local_fixture_ground_truth.json).

| Case | Label | No policy | With policy |
| --- | --- | --- | --- |
| `bola-object-read` | API1 positive | API1 | API1 |
| `bola-foreign-object` | API1 positive | API1 | API1 |
| `bola-third-party-object` | API1 positive | API1 | API1 |
| `bola-third-party-owner-only` | negative | none | none |
| `bola-owner-only` | negative | none | none |
| `bopla-nested-exposure` | API3 + internal positive | API3 + internal | API3 + internal |
| `bopla-redacted` | negative | none | none |
| `bfla-privilege-gap` | API5 positive | API5 | API5 |
| `bfla-role-boundary-401` | negative | none | none |
| `bfla-role-boundary-403` | negative | API5 (FP) | policy-declared |
| `public-status` | negative | none | policy-declared |
| `authn-required` | negative | none | none |

In the third-party positive, the extra Carol baseline produces an ownership
inference at confidence **0.85** on `/objects/103`; Alice's baseline and Bob's
replay both get HTTP 200 for the *same* Carol-owned object. The raw finding
includes `inferred_owner=carol` and
`ownership_relationship=third-party-inferred-owner`, with captured/replay
trace IDs. On `/objects/103/private`, Carol gets 200 and Bob and Dave each get
403; no BOLA finding. These are **local synthetic controls**, not proof that
all real-world public/role-sharing policies are inferable from bytes.

| Class | No policy TP/FP/FN/TN | Precision / recall | With policy TP/FP/FN/TN | Precision / recall |
| --- | ---: | ---: | ---: | ---: |
| API1 | `3/0/0/9` | 1 / 1 | `3/0/0/9` | 1 / 1 |
| API3 | `1/0/0/11` | 1 / 1 | `1/0/0/11` | 1 / 1 |
| API5 | `1/1/0/10` | 1/2 / 1 | `1/0/0/11` | 1 / 1 |
| Internal | `1/0/0/11` | 1 / 1 | `1/0/0/11` | 1 / 1 |

The no-policy BFLA FP is real: a moderator's 403 versus an admin's 200 is a
**legitimate** role boundary the rule cannot infer from status codes. An
explicit role-restricted policy records it separately instead of silently
erasing the observation. No policy means no automatic role exemption.

## ShopAPI cross-check

[Report](raw/release-candidate/review-fixes/shopapi/charon-report.json),
[summary](raw/release-candidate/review-fixes/shopapi/run-summary.json), and
[sanitized capture](raw/release-candidate/review-fixes/shopapi/capture.json).
Alice's GET `/api/orders/2` (Bob owns order 2) returned HTTP 200 and produced
**one API1** finding; no API3 was emitted. The capture SHA-256 is
`3be556aad333f51e9d7df0cb25fa62d297235fb65e79ad91a8c4ba88f09ec11e`.
There is only one labelled positive here and **no negative control**; do not
infer precision/recall from it.

## Resource, integration, and release verification

`measure_resources.py` (sequential CLI runs on this machine, same source):

| Workload | Captures | Replay requests | Findings | Wall clock | Absolute child peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixture `--scale 1` | 13 | 26 | 15 | 0.213 s | 28,216 KiB |
| Fixture `--scale 50` | 650 | 1,300 | 750 | 2.260 s | 44,964 KiB |

`RUSAGE_CHILDREN` peak values are cumulative across child processes in each
measurement; the script also reports the delta (28,216 and 16,748 KiB
respectively for these runs). These are local observations, not a production
throughput or worst-case memory guarantee. The scaled workload repeats the
same 13 captures with distinct query strings, not independent new labels.

- Full suite: **365 passed** on Python 3.11.2.
- `ruff check .`: clean. Strict `mypy charon tests`: clean on **107 files**.
- `python -m build` built both wheel and source archive; `python -m twine
  check --strict dist/*` passed both. Both archives include `LICENSE`, and
  wheel metadata declares `License-Expression: MIT`.
- Fresh-venv wheel install with the `replay` extra: import from
  `site-packages`, `charon version`, `python -m charon version`,
  `charon analyze --help`, and `pip check` all succeeded outside the checkout.
- All **five new** persisted JSON reports validated against
  [`report-v2.schema.json`](../report-v2.schema.json). Old pre-v2 reports
  are deliberately not subjected to the v2 schema. The historical Part 1
  report still hashes to
  `907442d378c5aa4d6928a5a76fc299d0d87661585a62f2e5ac0ad5df4c9d3de0`.
- The new raw evidence was checked for bearer/JWT and non-redacted password
  patterns; no matches. Reports and captures are still security-sensitive
  because URLs, response bodies, and other fields can contain data.

## Residual limitations and owner action

- Ratios cover small, intentionally chosen disposable corpora only: VAmPI
  has five conclusive metric cases and no API5 positive; the fixture has
  12; ShopAPI has one positive and no negative. They are **not** real-world
  performance estimates.
- Auth header presence is not proof of server-side validation. A redacted
  Cookie with no explicit auth declaration remains UNKNOWN; this avoids
  pretending arbitrary cookies authenticate, but can omit BOLA or internal
  missing-authz findings. Visible session names are recognized from a small
  allowlist; custom methods require operator configuration. The new
  cookie/API-key/custom-header regressions are synthetic, not live target
  measurements with those auth methods.
- A shared or intentionally public object can return identical 200 responses
  to multiple identities; BOLA cannot infer the intended policy or whether
  an owner-field inference describes a single protected object. Declare
  intentionally public routes with `--endpoint-policy` and review the
  finding's inference/trace before treating it as confirmed vulnerability.
- BFLA cannot distinguish a real `403 -> 200` privilege gap from an intended
  role boundary without role policy. BOPLA targets credential, financial,
  and identity-secret property names, not general PII such as email.
- Bodies beyond 1 MiB or field traversal bounds may hide deep sensitive
  fields; comparison/ownership use digest or unknown-owner fallbacks near
  Python's recursion limit. This is explicitly incomplete analysis, not
  evidence that those responses are safe.
- VAmPI was tested with `vulnerable=1` only; a secure VAmPI instance was
  not tested. No SQL injection, mass assignment, enumeration, ReDoS, JWT
  forgery, or rate-limiting probes were run. Replays do not mutate paths,
  tokens, payloads, or rates.
- **Owner decision before tagging:** the intended license is MIT, but the
  named copyright holder has not been confirmed. `LICENSE` remains
  **“Charon contributors”** pending owner confirmation.
