# CHARON Studio

A **passive, local-first report reader** for the existing CHARON engine. Studio does not replay requests, scan APIs, authenticate, contact a backend, upload reports, or produce security findings. The approved archival editorial design (graph-paper ivory, matte charcoal, forest/sage/terracotta, cover plates, logo and geometric diagrams) is retained; its prototype's incompatible data model is **not**.

**Production:** [charon-studio.vercel.app](https://charon-studio.vercel.app/) (Vercel Hobby; static site).

## Run locally

From the repository root, with Node.js 22 and npm 10+:

```bash
cd studio
npm ci --no-audit --no-fund
npm run dev -- --port 4173        # http://127.0.0.1:4173; development only
# OR:
npm run build                    # checks generated schema validator and types
npm run preview -- --port 4174    # http://127.0.0.1:4174; built static site
```

Studio needs no Python server, API credentials, cloud account, external font/image, or browser extension. The production build is a static directory, `studio/dist/`, which can be served locally by any static-file server. The built HTML includes a CSP with `connect-src 'none'` and no `unsafe-eval`. Vite development mode uses its local HMR connection and therefore does **not** enforce that production CSP; evaluate the production build for deployment/security checks. The Vercel URL above is the authorized public deployment.

```bash
npm run check:validator   # generated validator must match docs/report-v2.schema.json
npm run generate:validator # only if the authoritative schema changes intentionally
npm run typecheck
npm run lint
npm run test              # Vitest unit and component tests
npm run test:browser      # builds first; Playwright/Chromium workflows, layouts, axe and performance
npm run test:all          # typecheck + lint + unit + build/browser
```

Browser tests use a pinned, npm-packaged headless Chromium and its included libraries; no browser CDN is required. CI runs the same checks in the `studio` job alongside the existing Python matrix.

## Production hosting

The Vercel Hobby project `charon-studio` is linked to `Yashmko/charon` with `main` as its production branch. Project root: `studio`; framework: **Vite**; install: `npm ci --no-audit --no-fund`; build: `npm run build`; output: `dist`. The build needs `docs/report-v2.schema.json` outside the Studio root for its authoritative validator check; Vercel's **Include source files outside the root directory** setting is enabled. No application environment variables, backend, runtime functions, analytics or report uploads are required. Routes use URL fragments, so no catch-all server rewrite is needed.

[`vercel.json`](vercel.json) applies the production HTTP security headers. Its CSP preserves the existing build-time HTML policy (including `connect-src 'none'` and no `unsafe-eval`) and adds `frame-ancestors 'none'`; it also configures nosniff, no-referrer, frame denial, a restrictive Permissions-Policy and HSTS. The production HTML retains its CSP meta tag. Vercel serves only static pages and assets; report content and hash routes stay in the browser. JSON import, search, comparison and download are local actions.

Storage is **origin-scoped**. Previously saved imports at [the prior deployment](https://charon-studio.tenacioushost512.chatgpt.site/) or on localhost are not copied to `charon-studio.vercel.app`, and their consent does not transfer. Export needed reports at the old origin before switching. The earlier site was left operational during verification.

## Screens and workflows

1. **Start** — editorial cover, local file drop/choose, explicitly synthetic sample, privacy summary.
2. **Overview** — filename-derived label, count, mode, severity/classification breakdown, finding index; no fabricated report metadata or score.
3. **Findings** — search, exact-label filters, numeric confidence threshold, sorting, keyboard-accessible list and evidence/differences/ordered trace/JSON inspector; mobile modal. Duplicated finding IDs use a local positional route index and an ambiguity warning.
4. **Policies** — optional producer declarations, access/roles, matched captured-exchange IDs, nested suppression *summaries*. Related links require an exact shared captured-exchange reference; no invented policy ID or enforcement claim.
5. **Ownership** — root-level inferred URL/account/source-field mappings, restrained diagram and text list. A related finding is linked only by an identical observed URL, not by a fabricated caller/owner match.
6. **Compare** — choose baseline/current, review changed producer fields (including ordered trace arrays), new/not-seen/unchanged/ambiguous IDs, policy and ownership changes even at equal finding counts. Origin/mode/scope/identifier warnings; **not seen is not fixed**.
7. **Reports** — imported session documents and read-only synthetic samples, JSON/CSV downloads, verified deletion with confirmation, distinct saved/legacy/temporary badges.
8. **Help, Settings, About** — producer-format guide, display and explicitly opt-in storage controls, attribution/limitations.

The top bar and mobile navigation reach the main screens. A `#/page?r=...&i=...` hash supports back/forward and a local finding position; it contains **local navigation keys**, not producer metadata. `Ctrl/⌘+K` opens quick navigation; Findings supports `j/k` outside controls, and arrow/Home/End switch focused inspector tabs. Escape closes native modal dialogs; the trigger regains focus. The skip link targets main content.

## Authoritative contract and compatibility corrections

Runtime validation is compiled **at build time** directly from [`docs/report-v2.schema.json`](../docs/report-v2.schema.json). `scripts/generate-validator.mjs` produces `src/core/generated/report-v2-validator.mjs`; the check script fails when it is stale. This avoids runtime `eval` while using the producer's schema rather than a handwritten replacement.

| Producer v2 field | Studio handling |
| --- | --- |
| Root `schema_version: "2"`, `mode`, `finding_count`, `findings`, `ownership` | Required; additionally checks count equals array length. No root report ID, title, timestamp, target, risk score or suppressed array is assumed. |
| Finding `finding_id`, `rule_id`, `classification`, `classification_scope`, `title`, `severity`, `summary`, numeric `confidence` | Preserved verbatim. Unknown severity strings are shown as recorded and counted separately; no invented confidence bands. Filename is only a UI label. |
| `observed_facts` / `derived_facts` `{name,value,source}` | Separate visual treatments with the original source strings retained. Neither is an HTTP body. |
| `field_differences` `{location,baseline_value,other_value}` | Shows both nullable values, without calling either a policy expectation. |
| `trace` five ordered arrays of reference IDs | Shows IDs in producer order, including `<missing>` markers. Does not synthesize HTTP steps. Order affects comparison. |
| Optional `annotations` | Advisory only; never conflated with deterministic facts. |
| Optional `policy_declarations` and nested `suppressed_findings` | Declaration is not enforcement. Suppression records are summary identities only; no invented reason/date/author. Absence differs from an empty array. |
| Root `ownership` `{url,owning_account,source_field,confidence}` | An inference, not a verified requesting subject or policy boundary. |

The approved TSX prototype instead required `metadata.report_id`, string confidence, fabricated per-finding policy/owner/trace/remediation fields, and default-on report saving. Those paths were replaced. The engine's renderer and schema were **not changed**. Studio never executes imported markup: it renders untrusted values as React text, does not turn observed URLs into links, and limits file/drop/paste imports to **5 MiB UTF-8** before validation. Unknown schema extensions are retained in original JSON but not interpreted or compared.

### Bundled examples (not user results)

The read-only `src/samples/*.json` files are exact bytes of existing repository-generated **synthetic/disposable local evaluation** reports:

- `local-fixture.json` ← `docs/evaluation/raw/release-candidate/review-fixes/local-fixture/charon-report.json` (15 findings; no policy field).
- `vampi-no-policy.json` ← `.../vampi-no-policy/charon-report.json` (8 findings; no policy field).
- `vampi-with-policy.json` ← `.../vampi-with-policy/charon-report.json` (8 findings; two declarations).

They are branded **SYNTHETIC SAMPLE** in navigation, covers, badges and library. The latter pair demonstrates a same-count policy-content change. Opening them sends **no** requests to VAmPI or any other API.

## Storage, export and trust boundary

Imported reports remain in memory by default; a reload loses them unless saving is explicitly enabled. Saving writes only to `charon.studio.reports.v1` after opt-in and verifies the readback. Disabling removes that key and verifies removal. Preferences (`charon.studio.prefs.v1`) are stored separately. If storage is blocked/full or a removal cannot be verified, the UI reports the failure rather than saying the data is saved/removed. Browser localStorage is **not encrypted or a backup**. A report can include sensitive facts; use a trusted device.

Older prototype keys (`charon_studio_imported_reports_v2`, `charon_studio_prefs_v3`) are read conservatively. Valid legacy display choices are honored, but the prototype's default-true report-saving flag is **not** treated as consent. Compatible old report entries are shown without rewriting the legacy key; invalid entries remain untouched with a warning. The user can explicitly remove the old key in Settings or confirm a full clear. Legacy object entries did not retain original JSON text; these are marked **reconstructed** for export. New UTF-8 file imports retain source text, including an optional BOM, and re-export it unchanged. CSV exports cover findings, policies and ownership, with spreadsheet-formula prefixes escaped after leading whitespace/control characters.

The production CSP blocks network connections and dynamic code compilation. No telemetry, remote assets, background sync, service worker or external link from report content is installed. Local session routes use the URL fragment only; no report data is sent to a server.

## Architecture / file responsibilities

| Location | Responsibility |
| --- | --- |
| `src/core/report.ts`, `src/core/generated/`, `scripts/generate-validator.mjs` | Producer-aligned types, compiled authoritative schema validation, import size/consistency checks and safe presentation helpers. |
| `src/core/compare.ts` | Finding-ID matching, producer-field and ordered-trace diff, global policy/ownership change checks, compatibility warnings. |
| `src/core/storage.ts`, `src/core/io.ts`, `src/core/navigation.ts` | Verified opt-in storage and legacy handling; local JSON/CSV downloads; hash routing. |
| `src/samples/` | Exact checked-in synthetic evaluation JSON; no runtime fetch. |
| `src/components/Editorial.tsx`, `src/design.css` | Approved cover plates, mark, category/severity art, policy and compare diagrams, paper/charcoal tokens; modest responsive/a11y adjustments only. |
| `src/components/Ui.tsx` | Semantic headings, badges, notices, exports and native modal dialogs. |
| `src/screens/` | One module per investigation surface (Help/Settings/About share `Info.tsx`). |
| `src/App.tsx`, `src/main.tsx` | Screen orchestration, routes/history, import state, verified persistence and navigation; React root. |
| `tests/unit/`, `tests/browser/`, `playwright.config.ts` | Schema, compare, IO/storage, component, end-to-end, responsive, keyboard, axe and static-build CSP checks. |

## Privacy and navigation

New finding links use the local report fingerprint and row position. Older
links containing a finding ID still work. Clearing imports does not remove
browser history or downloaded files. Closing Import discards pasted text.
If Studio cannot read saved records, it refuses to overwrite them during
opt-in or import. Clear imported reports in Settings explicitly removes
both current and legacy report data after confirmation.

The preview uses 127.0.0.1. A library previously saved under localhost
will remain at that origin. Use the original hostname and port to export
those reports before switching. Changing origins does not transfer consent.

## Verification and limits

Run `npm run test:all` for up-to-date local results. The suite checks the schema, TypeScript, lint, components, the production build and Chromium workflows. It measures responsive layouts from 320 to 1920 px and logs timings for a synthetic 4 MB report. Accessibility scans wait for transitions to finish. The local server binds to IPv4 loopback. Storage is scoped to the browser origin, including hostname and port. Use one tab for storage changes. If another tab changes reports or consent, export session copies and reload before saving again.

Automated axe results and keyboard smoke tests are **not** a WCAG certification or a full screen-reader/manual audit. Browser E2E currently covers Chromium, not Safari/Firefox. The v2 schema leaves some strings and confidence ranges unrestricted; Studio reports them without pretending a stronger contract. It cannot authenticate report provenance, infer policy enforcement, prove remediation or display absent request/response bodies. LocalStorage quotas vary by browser. Legacy object storage cannot recover original whitespace/BOM. There is no multi-version report migration guarantee.

Screenshots of synthetic samples (captured from the production preview, not a public deployment):

- [Start, 1440 px paper](../docs/studio/screenshots/start-1440-light.png)
- [Overview, 1440 px paper](../docs/studio/screenshots/overview-1440-light.png)
- [Compare, 1440 px paper](../docs/studio/screenshots/compare-1440-light.png)
- [Finding inspector, 390 px charcoal](../docs/studio/screenshots/finding-inspector-390-dark.png)

The live local preview is served by the `preview` command.

## Change history (2026-12-26 Studio follow-up)

- Introduced the standalone React/TypeScript Studio and modular screens without changing the Python engine, report renderer or v2 schema.
- Replaced prototype-only report assumptions and synthetic structures with exact producer fixtures/adapter, honest provenance labels, and explicit inferences/uncertainties.
- Corrected default-on browser persistence, lossy legacy handling, unreliable same-count comparisons, trace-order blindness, absent-as-fixed phrasing and CSV injection risk.
- Browser review found and fixed navigation scroll retention, duplicate-ID selection and a production-only CSP regression: runtime Ajv compilation required `unsafe-eval`, so validation is now generated at build time and checked against the schema.
- Added unit/component/browser/a11y/responsive tests and CI. Existing Python release-candidate work and attribution remain unchanged. The Studio changes are a follow-up to the previously merged engine review, not part of that merge.
