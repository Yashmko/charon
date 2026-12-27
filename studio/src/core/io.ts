import { TRACE_KEYS, type ReportRecord } from './report';

/** Spreadsheet formula protection applies after leading whitespace/control characters. */
export function csvCell(value: unknown): string {
  let text = typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value);
  let start = 0;
  while (start < text.length && (text.charCodeAt(start) <= 32 || text.charCodeAt(start) === 0xFEFF)) start += 1;
  if ('=+@-'.includes(text[start] ?? '?')) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
function csv(rows: unknown[][]): string { return `${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`; }
export function findingsCsv(report: ReportRecord): string {
  const headers = [
    'finding_id', 'rule_id', 'classification', 'classification_scope', 'owasp_class',
    'title', 'severity', 'summary', 'confidence', 'observed_facts', 'derived_facts',
    'field_differences', ...TRACE_KEYS, 'annotations',
  ];
  return csv([headers, ...report.data.findings.map((f) => [
    f.finding_id, f.rule_id, f.classification, f.classification_scope, f.owasp_class ?? '',
    f.title, f.severity, f.summary, f.confidence, f.observed_facts, f.derived_facts,
    f.field_differences, ...TRACE_KEYS.map((key) => f.trace[key]), f.annotations ?? [],
  ])]);
}
export function ownershipCsv(report: ReportRecord): string {
  return csv([['url', 'owning_account', 'source_field', 'confidence'],
    ...report.data.ownership.map((o) => [o.url, o.owning_account, o.source_field, o.confidence])]);
}
export function policiesCsv(report: ReportRecord): string {
  return csv([['method', 'path', 'policy_path', 'access', 'description', 'status', 'allowed_roles', 'matched_exchange_ids', 'suppressed_findings'],
    ...(report.data.policy_declarations ?? []).map((p) => [p.method, p.path, p.policy_path, p.access, p.description, p.status,
      p.allowed_roles, p.matched_exchange_ids, p.suppressed_findings])]);
}
export function safeFilename(label: string): string {
  return label.replace(/\.json$/i, '').replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'charon-report';
}
/** Download is entirely browser-local; never send report data to a service. */
export function downloadText(text: string, mime: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function exportReport(report: ReportRecord, format: 'json' | 'findings' | 'policies' | 'ownership'): void {
  const name = safeFilename(report.label);
  if (format === 'json') downloadText(report.rawText, 'application/json;charset=utf-8', `${name}.json`);
  else {
    const content = format === 'findings' ? findingsCsv(report) : format === 'policies' ? policiesCsv(report) : ownershipCsv(report);
    downloadText(content, 'text/csv;charset=utf-8', `${name}-${format}.csv`);
  }
}
