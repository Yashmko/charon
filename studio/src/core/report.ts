import validateSchema from './generated/report-v2-validator.mjs';

/** The producer's docs/report-v2.schema.json is the runtime authority. These interfaces describe its fields. */
export interface Fact { name: string; value: string; source: string }
export interface FieldDifference { location: string; baseline_value: string | null; other_value: string | null }
export const TRACE_KEYS = [
  'evidence_ids', 'comparison_ids', 'replay_request_ids', 'replay_result_ids', 'captured_exchange_ids',
] as const;
export type TraceKey = typeof TRACE_KEYS[number];
export type Trace = Record<TraceKey, string[]>;
export interface Annotation { target_ref: string; kind: string; content: string; disagrees_with_evidence: boolean }
export interface Finding {
  finding_id: string; rule_id: string; classification: string; classification_scope: string;
  title: string; severity: string; summary: string; confidence: number;
  observed_facts: Fact[]; derived_facts: Fact[]; field_differences: FieldDifference[];
  trace: Trace; annotations?: Annotation[]; owasp_class?: string;
}
export interface SuppressedFinding {
  finding_id: string; rule_id: string; classification: string; classification_scope: string; owasp_class?: string;
}
export interface Policy {
  method: string; path: string; policy_path: string; access: string; description: string;
  status: 'policy-declared'; allowed_roles: string[]; matched_exchange_ids: string[];
  suppressed_findings: SuppressedFinding[];
}
export interface Ownership { url: string; owning_account: string; source_field: string; confidence: number }
export interface ReportV2 {
  schema_version: '2'; mode: 'deterministic' | 'enriched'; finding_count: number;
  findings: Finding[]; ownership: Ownership[]; policy_declarations?: Policy[];
}
export interface ReportRecord {
  /** Studio-local identifier; never presented as a producer report_id. */
  key: string;
  label: string; // Filename or explicitly synthetic sample label; not producer metadata.
  source: 'imported' | 'sample';
  rawText: string; // Preserve original UTF-8 text for exact JSON re-export.
  originalTextExact: boolean; // False for legacy entries that stored an object, not source text.
  data: ReportV2;
  sizeBytes: number;
  warnings: string[];
}
export type ValidationResult =
  | { ok: true; report: ReportRecord }
  | { ok: false; errors: string[] };

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'] as const;
export type KnownSeverity = typeof SEVERITIES[number];
export function knownSeverity(value: string): KnownSeverity | 'other' {
  return SEVERITIES.includes(value as KnownSeverity) ? value as KnownSeverity : 'other';
}
export function bytesOf(value: string): number { return new TextEncoder().encode(value).byteLength; }
export function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KiB` : `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
}

/** This key is for local navigation/deduplication only, NOT an evidence or report identifier. */
export function localKey(text: string): string {
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return `local-${hash.toString(16).padStart(16, '0')}`;
}

function schemaErrors(): string[] {
  return (validateSchema.errors ?? []).slice(0, 12).map((error) => {
    const path = error.instancePath || '/';
    return `${path}: ${error.message ?? 'Invalid value'}`;
  });
}

export function validateReportText(
  text: string, label: string, source: ReportRecord['source'] = 'imported', sampleKey?: string,
): ValidationResult {
  const sizeBytes = bytesOf(text);
  if (sizeBytes > MAX_IMPORT_BYTES) return { ok: false, errors: [`Report exceeds the ${formatBytes(MAX_IMPORT_BYTES)} limit.`] };
  let candidate: unknown;
  try { candidate = JSON.parse(text.startsWith('\uFEFF') ? text.slice(1) : text) as unknown; }
  catch { return { ok: false, errors: ['Invalid JSON. Check the file or pasted text before importing.'] }; }
  if (!validateSchema(candidate)) return { ok: false, errors: schemaErrors() };
  if (candidate.finding_count !== candidate.findings.length) {
    return { ok: false, errors: [`/finding_count: ${candidate.finding_count} does not match ${candidate.findings.length} finding records.`] };
  }
  const warnings: string[] = [];
  const ids = new Set<string>();
  for (const finding of candidate.findings) {
    if (ids.has(finding.finding_id)) {
      warnings.push('Duplicate finding_id values: selection and comparison by identifier may be ambiguous.');
      break;
    }
    ids.add(finding.finding_id);
  }
  if (candidate.findings.some((f) => !SEVERITIES.includes(f.severity as KnownSeverity))) {
    warnings.push('Some severity values are outside the usual set; their original labels are shown without inferring severity.');
  }
  if (candidate.findings.some((f) => f.confidence < 0 || f.confidence > 1) || candidate.ownership.some((o) => o.confidence < 0 || o.confidence > 1)) {
    warnings.push('Some numeric confidence values fall outside 0–1; displayed unchanged because the v2 schema does not bound them.');
  }
  return { ok: true, report: {
    key: sampleKey ?? localKey(text), label: label.slice(0, 180), source, rawText: text, originalTextExact: true,
    data: candidate, sizeBytes, warnings,
  } };
}

/** The schema's arrays hold ordered reference IDs, not HTTP request/response bodies. */
export function observedUrl(finding: Finding): string | undefined {
  return finding.observed_facts.find((fact) => fact.name === 'url')?.value;
}
export function observedMethod(finding: Finding): string | undefined {
  return finding.observed_facts.find((fact) => fact.name === 'method')?.value;
}
export function severityBreakdown(report: ReportV2): Record<KnownSeverity | 'other', number> {
  const result = { critical: 0, high: 0, medium: 0, low: 0, info: 0, other: 0 };
  for (const finding of report.findings) {
    if (SEVERITIES.includes(finding.severity as KnownSeverity)) result[knownSeverity(finding.severity)] += 1;
    else result.other += 1;
  }
  return result;
}
export function formatConfidence(value: number): string { return String(value); }
