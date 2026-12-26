# Release-candidate detection results

This page records the detection measurements taken on the release-candidate
branch after the BOLA/BFLA/BOPLA rule corrections. The historical Part 1 and
Part 2 reports are unchanged; this page is new evidence, not a rewrite of the
historical record. See [`RESULTS.md`](RESULTS.md),
[`POLICY_RESULTS.md`](POLICY_RESULTS.md), and
[`LIMITATIONS.md`](LIMITATIONS.md) for the original runs.

## What changed in the rules

| Rule | Correction |
| --- | --- |
| BOLA (`authz.bola.cross-account-object-exposure`) | Requires the baseline request to carry an authentication header, and suppresses the finding when a confident ownership inference names a third-party owner. Unauthenticated and intentionally public routes are no longer reported as object-owner exposures. |
| BFLA (`authz.bfla.privilege-transition`) | Restricts the baseline denial to `403 Forbidden`. A `401` baseline is an authentication boundary and an `404` is ambiguous, so neither is a function-level privilege transition. |
| BOPLA (`authz.bopla.excessive-data-exposure`) | Traverses nested objects and arrays when counting fields and requires at least one sensitive property name (credential, financial, or identity secret). It is suppressed when BOLA already explains the same cross-identity access, so object-level exposure is not double-reported. |
| Missing authorization (`authz.missing-authz.no-authorization-header`) | Requires a sensitive property in the unauthenticated response, so intentionally public non-sensitive routes are not flagged. |

All rules remain deterministic and evidence-backed. Severity, enablement, and
the BFLA denied-status set are configurable through `RuleConfig`.

## Run identity

| Item | Value |
| --- | --- |
| Evaluation date | 2026-12-26 |
| Charon version | `0.1.0` |
| Charon commit at run | `a81383e0d50a34f386ebcb337492fe4bb77db5c9` |
| Python | `3.11.2` on Linux |
| Mode | deterministic (`--mode deterministic`); no LLM |
| CLI safety | every run passes `--scope <loopback-origin>` and `--allow-writes` where a state-changing probe is captured |

Three targets were used:

1. **VAmPI** (`erev0s/VAmPI`, pinned `f16052dce83f05847133ec98f01c5193a41de7d8`,
   `vulnerable=1`), loopback only. Labels come from the target's own README and
   OpenAPI. Eight baseline exchanges, two replay identities, five
   metric-eligible cases and three inconclusive cases.
2. **Local authorization fixture** (`docs/evaluation/local_fixture_api.py`),
   a dependency-free stdlib server with ten labelled cases covering positive
   and negative controls for every built-in rule, including nested property
   exposure, legitimate role-based access, public routes, and authentication
   boundaries. The labels are authored with the fixture and are independent of
   Charon's detection logic.
3. **ShopAPI** (`rangarajusaivivek/OWASP-API-Top10-Lab`, pinned
   `4ebf2b57abdab076d1bbc092132819925573cde1`), loopback only, one
   source-labelled API1 case.

## VAmPI: no policy

Raw report: [`raw/release-candidate/vampi-no-policy/charon-report.json`](raw/release-candidate/vampi-no-policy/charon-report.json).
Summary: [`raw/release-candidate/vampi-no-policy/run-summary.json`](raw/release-candidate/vampi-no-policy/run-summary.json).

The run emitted **8 findings** (down from 27). The three previously noisy
inconclusive cases (home, user list, profile lookup) now emit nothing, and the
admin-only delete no longer emits a BFLA finding.

| Class | TP | FP | FN | TN | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| OWASP API1 BOLA | 2 | 0 | 0 | 3 | 1 | 1 |
| OWASP API3 BOPLA | 1 | 0 | 0 | 4 | 1 | 1 |
| OWASP API5 BFLA | 0 | 0 | 0 | 5 | N/A | N/A |
| Internal missing-authorization | 0 | 1 | 0 | 4 | 0 | N/A |

Compared with the historical run:

| Class | Historical TP/FP/FN/TN | Release-candidate TP/FP/FN/TN |
| --- | --- | --- |
| API1 | `2/1/0/2` | `2/0/0/3` |
| API3 | `0/1/1/3` | `1/0/0/4` |
| API5 | `0/1/0/4` | `0/0/0/5` |
| Internal | `0/1/0/4` | `0/1/0/4` |

The API3 false negative (the nested `{"users": [...]}` debug response) is fixed:
`debug-sensitive-data` now emits API3. The API3 false positive on the book case
is fixed because BOLA is the primary finding for that object-level exposure.
The API1 false positive on the debug endpoint is fixed by the authentication
requirement. The API5 false positive on the documented admin-only delete is
fixed by the `403`-only baseline.

The one remaining measured error is the internal missing-authorization signal
on `debug-sensitive-data`. That endpoint genuinely requires no authentication
and returns password fields, so the signal is real; the source labels the case
API3 only, so under the single-label class accounting it is a false positive
for the internal class. The internal heuristic is not an OWASP category.

## VAmPI: with endpoint policy

Raw report: [`raw/release-candidate/vampi-with-policy/charon-report.json`](raw/release-candidate/vampi-with-policy/charon-report.json).
Summary: [`raw/release-candidate/vampi-with-policy/run-summary.json`](raw/release-candidate/vampi-with-policy/run-summary.json).

`docs/evaluation/vampi-endpoint-policy.json` declares `GET /users/v1` public and
`DELETE /users/v1/{username}` role-restricted. The run reports both as
`policy-declared`; class-level metrics are unchanged from the no-policy run.
This confirms policy suppression still works after the rule changes.

## Local fixture: positive and negative controls

Raw reports and summaries:
[`raw/release-candidate/local-fixture/`](raw/release-candidate/local-fixture/).

| Case | Expected | No policy | With policy |
| --- | --- | --- | --- |
| `bola-object-read` | API1 | API1 | API1 |
| `bola-foreign-object` | API1 | API1 | API1 |
| `bola-owner-only` | — | — | — |
| `bopla-nested-exposure` | API3, internal | API3, internal | API3, internal |
| `bopla-redacted` | — | — | — |
| `bfla-privilege-gap` | API5 | API5 | API5 |
| `bfla-role-boundary-401` | — | — | — |
| `bfla-role-boundary-403` | — | API5 | `policy-declared` |
| `public-status` | — | — | `policy-declared` |
| `authn-required` | — | — | — |

| Class | No policy TP/FP/FN/TN | No policy P / R | With policy TP/FP/FN/TN | With policy P / R |
| --- | ---: | ---: | ---: | ---: |
| API1 | `2/0/0/8` | 1 / 1 | `2/0/0/8` | 1 / 1 |
| API3 | `1/0/0/9` | 1 / 1 | `1/0/0/9` | 1 / 1 |
| API5 | `1/1/0/8` | 1/2 / 1 | `1/0/0/9` | 1 / 1 |
| Internal | `1/0/0/9` | 1 / 1 | `1/0/0/9` | 1 / 1 |

The single no-policy error is the expected limitation of status-code-only
BFLA: `bfla-role-boundary-403` is a legitimate admin-only route that answers
`403` to an authenticated non-admin, which is indistinguishable from a real
privilege gap without role information. Declaring the route role-restricted
suppresses the finding and records it as `policy-declared`. The `401` variant
of the same boundary needs no policy.

## ShopAPI cross-check

Raw report: [`raw/release-candidate/shopapi/charon-report.json`](raw/release-candidate/shopapi/charon-report.json).
Summary: [`raw/release-candidate/shopapi/run-summary.json`](raw/release-candidate/shopapi/run-summary.json).

The single source-labelled API1 case is detected with **1 finding** (API1). The
historical run emitted an additional API3 finding on the same order response;
the order body contains no sensitive property, so the corrected BOPLA rule no
longer emits it. The cross-check still has no labelled negative control, so no
precision or recall is calculated from it.

## Resource consumption

Measured with `docs/evaluation/measure_resources.py` on the same machine:

| Workload | Replay requests | Findings | Wall clock | Peak child RSS |
| --- | ---: | ---: | ---: | ---: |
| Labelled fixture (`--scale 1`) | 20 | 11 | 0.225 s | 27 MB |
| Scaled fixture (`--scale 50`) | 1000 | 550 | 1.553 s | 40 MB |

Runtime and memory scale approximately linearly with the number of
`(exchange, credential)` pairs and remain modest for a laptop-scale capture.

## Integration and packaging checks

Verified on the release-candidate source:

- `pytest`: **348 passed**.
- `ruff check .`: clean.
- `mypy` (strict, 107 files): clean.
- `python -m build`: source archive and wheel built; `twine check --strict`
  passes for both.
- Wheel installed into a fresh virtual environment with the `replay` extra;
  `import charon`, `charon version`, `python -m charon version`, and
  `charon analyze --help` all succeed outside the checkout; `pip check`
  reports no broken requirements.
- Every persisted JSON report validates against
  [`docs/report-v2.schema.json`](../report-v2.schema.json).
- `license = "MIT"` with `license-files = ["LICENSE"]`; the license file is
  present in both the source archive and the wheel.

## Residual limitations

- The corpus is small. The VAmPI set has five metric-eligible cases and no
  API5 positive; the local fixture has ten cases. These ratios describe these
  corpora only and are not production precision or recall estimates.
- BFLA cannot distinguish a real privilege gap from a legitimate role
  transition that answers `403`. Operators must declare role-restricted routes
  with `--endpoint-policy`.
- BOPLA targets credential, financial, and identity-secret property names. It
  does not flag general PII (for example an email address) unless another
  sensitive field is present.
- The internal missing-authorization heuristic overlaps with BOPLA on
  unauthenticated sensitive endpoints and is expected to show false positives
  under single-label class accounting. It is not an OWASP category.
- The VAmPI targets ran with `vulnerable=1` only; no secure instance was
  tested. The fixture is deterministic and includes both vulnerable and
  correctly-enforced routes.
- No SQL injection, mass assignment, enumeration, ReDoS, JWT forgery, or rate
  limiting probes were run; the deterministic replay does not mutate request
  bodies, paths, tokens, or rates.
