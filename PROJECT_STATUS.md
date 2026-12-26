# CHARON release status

**Release candidate.** This branch retains version 0.1.0. No release tag or
publication has been created. The acceptance criteria are recorded in
[goal.md](goal.md).

All mandatory release gates are satisfied on this branch. Detection was
re-measured against three authorized, disposable local targets; the measured
evidence is in
[docs/evaluation/RELEASE_CANDIDATE_RESULTS.md](docs/evaluation/RELEASE_CANDIDATE_RESULTS.md).

| Gate | Status | Evidence |
| --- | --- | --- |
| 1, 9 Installation and checks | Satisfied | Python 3.11.2 on Linux. Fresh virtual environments. `pytest`: 348 passed. `ruff check .`: clean. Strict `mypy`: clean on 107 files. `python -m build` and `twine check --strict` pass. Wheel installed into a clean environment with the `replay` extra; imports, `charon version`, `python -m charon version`, `charon analyze --help` and `pip check` verified outside the checkout. |
| 2 Essential fixes | Satisfied | CLI rejects malformed inputs, missing replay dependency and transport failures without emitting a successful report. Output files are replaced atomically. |
| 3, 4 Detection | Satisfied | BOLA, BFLA and BOPLA rules corrected; nested response structures and legitimate role-based access handled. Measured against VAmPI, a labelled local fixture, and ShopAPI. VAmPI API1 and API3 precision and recall are both 1; the former API3 false negative and the API1/API5 false positives are resolved. See the results page. |
| 5 Integration | Satisfied | Version 2 report schema and positive and negative contract tests. All persisted release-candidate reports validate against the schema. |
| 6 Safety | Satisfied | CLI checks every normalized origin and method before sending, rejects unsafe overrides, disables redirects and environment proxies, and clears managed client cookies between sends. Credential values excluded from credential repr. Every evaluation run passes an explicit `--scope` and `--allow-writes` is required for state-changing probes. |
| 7 Repository hygiene | Satisfied | Removed tracked egg metadata. Historical evaluation evidence preserved; release-candidate evidence added under `docs/evaluation/raw/release-candidate/`. |
| 8 Documentation and release | Satisfied with one owner decision | README, architecture, evaluation and validation docs updated. `LICENSE` (MIT) added and included in the built distributions. **Owner action required:** confirm the MIT copyright holder and attribution. The repository has multiple commit authors; `LICENSE` currently says "Charon contributors" rather than a named holder. |
| 10 Status | Satisfied | Recorded here. |

## Detection changes in this release candidate

| Rule | Change |
| --- | --- |
| BOLA | Requires an authenticated baseline request; suppresses third-party-owned resources. |
| BFLA | Restricts the baseline denial to `403 Forbidden` (not `401`/`404`). |
| BOPLA | Recursive nested-field counting; requires a sensitive property name; suppressed when BOLA already explains the access. |
| Missing authorization | Requires a sensitive property in the unauthenticated response. |

All rules stay deterministic, evidence-backed and configurable through
`RuleConfig`.

## Measured results (summary)

| Target | API1 P / R | API3 P / R | API5 P / R | Internal P / R |
| --- | --- | --- | --- | --- |
| VAmPI, no policy | 1 / 1 | 1 / 1 | N/A / N/A | 0 / N/A |
| VAmPI, with policy | 1 / 1 | 1 / 1 | N/A / N/A | 0 / N/A |
| Local fixture, no policy | 1 / 1 | 1 / 1 | 1/2 / 1 | 1 / 1 |
| Local fixture, with policy | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |

The ShopAPI cross-check detects its single labelled API1 case with one finding
and no additional class. Exact counts, case-level observations, resource
consumption and residual limitations are in the results page.

## Packaging evidence

`python -m build` produced a source archive and wheel. `twine check --strict
dist/*` passed for both. The wheel was installed into a fresh virtual
environment with `httpx`; imports from site-packages, both version commands,
`charon analyze --help` and `pip check` succeeded outside the checkout. The
package metadata declares `License-Expression: MIT` and includes `LICENSE` in
both distributions.

## Integration contract

Use `--format json` and consume output only on exit 0. Validate against
[JSON Schema draft 2020-12](docs/report-v2.schema.json). Require schema_version
equal to the string "2". Ignore unknown additive fields. Reject other versions.
finding_count counts findings after policy suppression. Inspect optional
policy_declarations separately. Use trace identifiers for evidence references.
No JARVIS runtime is required. Errors go to stderr. Exit 1 means execution
failed, exit 2 means argument parsing failed. Previous output may still exist.

## Limits and next steps

- The measured corpora are small (VAmPI: five metric-eligible cases and no API5
  positive; local fixture: ten cases). The ratios describe these corpora only.
- BFLA cannot distinguish a real privilege gap from a legitimate `403` role
  transition without role information; declare role-restricted routes with
  `--endpoint-policy`.
- Scope is per origin, not per route. GET requests can have side effects.
  Library users control their own transports and scope.
- Treat reports and captures as sensitive: URLs, bodies, custom headers and
  echoed values can contain secrets. Review before sharing.
- No SQL injection, mass-assignment, enumeration, ReDoS, JWT-forgery or
  rate-limiting probes were run; deterministic replay does not mutate request
  bodies, paths, tokens or rates.
- **Owner decision before tagging:** confirm the MIT copyright holder and
  attribution text in `LICENSE`.
