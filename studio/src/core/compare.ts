import { TRACE_KEYS, observedUrl, type Finding, type ReportRecord } from './report';

export type ChangeStatus = 'new' | 'changed' | 'absent' | 'unchanged' | 'ambiguous';
export interface FindingChange {
  id: string;
  status: ChangeStatus;
  baseline?: Finding;
  current?: Finding;
  changedFields: string[];
}
export interface Comparison {
  entries: FindingChange[];
  counts: Record<ChangeStatus, number>;
  warnings: string[];
  policyChanged: boolean;
  ownershipChanged: boolean;
  baselinePoliciesPresent: boolean;
  currentPoliciesPresent: boolean;
}

// Compare the documented producer fields, not object key insertion order. Preserve array order
// (especially trace IDs); do not infer repairs from disappearance or compare unknown extensions.
function fields(f: Finding): Record<string, unknown> {
  return {
    rule_id: f.rule_id, classification: f.classification, classification_scope: f.classification_scope,
    title: f.title, severity: f.severity, summary: f.summary, confidence: f.confidence,
    owasp_class: Object.hasOwn(f, 'owasp_class') ? f.owasp_class : null,
    observed_facts: f.observed_facts.map(({ name, value, source }) => [name, value, source]),
    derived_facts: f.derived_facts.map(({ name, value, source }) => [name, value, source]),
    field_differences: f.field_differences.map(({ location, baseline_value, other_value }) => [location, baseline_value, other_value]),
    ...Object.fromEntries(TRACE_KEYS.map((key) => [`trace.${key}`, f.trace[key]])),
    annotations: Object.hasOwn(f, 'annotations')
      ? f.annotations?.map(({ target_ref, kind, content, disagrees_with_evidence }) => [target_ref, kind, content, disagrees_with_evidence])
      : null,
  };
}
export function changedFindingFields(before: Finding, after: Finding): string[] {
  const left = fields(before);
  const right = fields(after);
  return Object.keys(left).filter((key) => JSON.stringify(left[key]) !== JSON.stringify(right[key]));
}
function originSet(report: ReportRecord): Set<string> {
  const origins = new Set<string>();
  for (const finding of report.data.findings) {
    try { const url = observedUrl(finding); if (url) origins.add(new URL(url).origin); }
    catch { /* A fact may be a path or non-URL; do not guess its origin. */ }
  }
  return origins;
}
function byId(findings: Finding[]): Map<string, Finding[]> {
  const out = new Map<string, Finding[]>();
  for (const finding of findings) {
    const group = out.get(finding.finding_id);
    if (group) group.push(finding);
    else out.set(finding.finding_id, [finding]);
  }
  return out;
}
function projectedPolicies(report: ReportRecord): unknown {
  return report.data.policy_declarations?.map((p) => [p.method, p.path, p.policy_path, p.access,
    p.description, p.status, p.allowed_roles, p.matched_exchange_ids,
    p.suppressed_findings.map((s) => [s.finding_id, s.rule_id, s.classification, s.classification_scope, s.owasp_class ?? null])]);
}
function projectedOwnership(report: ReportRecord): unknown {
  return report.data.ownership.map((o) => [o.url, o.owning_account, o.source_field, o.confidence]);
}
export function compareReports(baseline: ReportRecord, current: ReportRecord): Comparison {
  const warnings = ['A report v2 has no run ID or target identifier. Match by finding_id only; absence in the current report is not proof of a fix.'];
  if (baseline.key === current.key) warnings.push('These are the same local report; select two distinct reports for a useful comparison.');
  if (baseline.data.mode !== current.data.mode) warnings.push('Report modes differ (deterministic vs enriched); advisory annotation changes may reflect mode, not access changes.');
  const originsA = originSet(baseline), originsB = originSet(current);
  if (originsA.size && originsB.size && ![...originsA].some((origin) => originsB.has(origin))) {
    warnings.push('Observed URL origins do not overlap. These reports may cover unrelated targets.');
  }
  if (!originsA.size || !originsB.size) warnings.push('At least one report has no parseable observed URL origin; target compatibility cannot be confirmed.');
  const scopesA = new Set(baseline.data.findings.map((f) => f.classification_scope));
  const scopesB = new Set(current.data.findings.map((f) => f.classification_scope));
  if (scopesA.size && scopesB.size && ![...scopesA].some((s) => scopesB.has(s))) {
    warnings.push('Classification scopes do not overlap; finding IDs may not represent the same population.');
  }
  const left = byId(baseline.data.findings), right = byId(current.data.findings);
  if (left.size && right.size && ![...left.keys()].some((id) => right.has(id))) {
    warnings.push('No finding IDs overlap. New/absent labels are identifier comparisons, not evidence of regression or remediation.');
  }
  const ids = new Set([...left.keys(), ...right.keys()]);
  const entries: FindingChange[] = [];
  const counts = { new: 0, changed: 0, absent: 0, unchanged: 0, ambiguous: 0 };
  for (const id of ids) {
    const before = left.get(id) ?? [], after = right.get(id) ?? [];
    const baselineFinding = before[0], currentFinding = after[0];
    let status: ChangeStatus;
    let changedFields: string[] = [];
    if (before.length > 1 || after.length > 1) status = 'ambiguous';
    else if (!baselineFinding) status = 'new';
    else if (!currentFinding) status = 'absent';
    else {
      changedFields = changedFindingFields(baselineFinding, currentFinding);
      status = changedFields.length ? 'changed' : 'unchanged';
      if (baselineFinding.rule_id !== currentFinding.rule_id || baselineFinding.classification_scope !== currentFinding.classification_scope) {
        warnings.push(`Identifier ${id} is reused across different rule/scope values; inspect before interpreting its change.`);
      }
    }
    counts[status] += 1;
    entries.push({ id, status, baseline: before.length === 1 ? baselineFinding : undefined, current: after.length === 1 ? currentFinding : undefined, changedFields });
  }
  if (counts.ambiguous) warnings.push('Duplicate finding IDs prevent unambiguous matching for some entries; those entries were not classified as new or absent.');
  return {
    entries, counts, warnings,
    policyChanged: JSON.stringify(projectedPolicies(baseline)) !== JSON.stringify(projectedPolicies(current)),
    ownershipChanged: JSON.stringify(projectedOwnership(baseline)) !== JSON.stringify(projectedOwnership(current)),
    baselinePoliciesPresent: Object.hasOwn(baseline.data, 'policy_declarations'),
    currentPoliciesPresent: Object.hasOwn(current.data, 'policy_declarations'),
  };
}
