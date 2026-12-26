# CHARON release status

**Hold release.** This branch retains 0.1.0. No release tag or publication.
The acceptance criteria are recorded in [goal.md](goal.md).

| Gate | Evidence or remaining work |
| --- | --- |
| 1, 9 Installation and checks | Python 3.12 on Linux. Fresh virtual environment with dev dependencies. All 321 tests passed in 4.73 seconds. Ruff passed. Strict mypy passed on 104 files. Both environments passed pip check. |
| 2 Essential fixes | CLI rejects malformed inputs, missing replay dependency and transport failures without emitting a successful report. Output files are replaced atomically. |
| 3, 4 Detection | Open. No new BOLA, BFLA or BOPLA target evaluation or precision and recall measurements. Detection rules unchanged. Existing suite results cannot certify accuracy. Added regression coverage for CLI failures and safety. |
| 5 Integration | Version 2 report schema and positive and negative contract tests. See below. |
| 6 Safety | CLI checks every normalized origin and method before sending, rejects unsafe overrides, disables redirects and environment proxies, and clears managed client cookies between sends. Credential values excluded from credential repr. |
| 7 Repository hygiene | Removed tracked egg metadata. Preserved historical evaluation evidence. |
| 8 Documentation and release | README includes architecture diagram and verified offline demo. Release remains blocked by outstanding detection gates. Owner must confirm the existing MIT declaration and approve license text. Setuptools warns that table-form license metadata is deprecated. |
| 10 Status | Recorded here. |

## Packaging evidence

Ran `python -m build` and `twine check --strict dist/*`. Both the source
archive and wheel passed. Installed the wheel with the replay extra into
a second empty virtual environment. Outside the checkout, verified imports
from site-packages, `charon analyze --help`, and version 0.1.0 via both
`charon version` and `python -m charon version`.

## Integration contract

Use `--format json` and consume output only on exit 0. Validate against
[JSON Schema draft 2020-12](docs/report-v2.schema.json). Require schema_version
equal to the string "2". Ignore unknown additive fields. Reject other versions.
finding_count counts findings after policy suppression. Inspect optional
policy_declarations separately. Use trace identifiers for evidence references.
No JARVIS runtime is required. Errors go to stderr. Exit 1 means execution
failed, exit 2 means argument parsing failed. Previous output may still exist.

## Limits and next steps

Scope is per origin, not per route. GET requests can have side effects.
Library users control their own transports and scope. Treat reports and
captures as sensitive because URLs, bodies, custom headers and echoed values
can contain secrets. Review before sharing. Historical evaluation runners
predate the scope requirement. Their recorded measurements apply only to
their original revisions. Resolve the open gates and licensing before tagging.
