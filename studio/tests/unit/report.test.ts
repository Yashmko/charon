import { describe, expect, it } from 'vitest';
import { bytesOf, knownSeverity, localKey, MAX_IMPORT_BYTES, severityBreakdown, validateReportText } from '../../src/core/report';
import { sampleReports } from '../../src/samples';

const fixture = sampleReports[0];
if (!fixture) throw new Error('Missing checked-in sample');

describe('repository report v2 compatibility', () => {
  it('accepts the actual producer output without fabricated root metadata', () => {
    const result = validateReportText(fixture.rawText, 'local-fixture.json');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.report.data.finding_count).toBe(result.report.data.findings.length);
    expect(result.report.data.findings[0]?.observed_facts[0]).toEqual(expect.objectContaining({ name: expect.any(String), value: expect.any(String), source: expect.any(String) }));
    expect(result.report.data.findings[0]?.trace).toHaveProperty('captured_exchange_ids');
    expect(result.report.data.ownership[0]).toEqual(expect.objectContaining({ source_field: expect.any(String), confidence: expect.any(Number) }));
    expect(result.report.data).not.toHaveProperty('metadata');
    expect(result.report.rawText).toBe(fixture.rawText);
    expect(result.report.label).toBe('local-fixture.json');
    expect(result.report.source).toBe('imported');
    expect(localKey(result.report.rawText)).toBe(localKey(fixture.rawText));
    expect(severityBreakdown(result.report.data).high).toBeGreaterThan(0);
  });
  it('validates policies and optional suppression summaries in actual producer output', () => {
    const policy = sampleReports[1];
    expect(policy?.data.policy_declarations?.length).toBeGreaterThan(0);
    expect(policy?.data.policy_declarations?.[0]).toHaveProperty('matched_exchange_ids');
    expect(policy?.data.policy_declarations?.[0]).not.toHaveProperty('policy_id');
  });
  it('counts unknown severity values separately instead of interpreting them as info', () => {
    const candidate = structuredClone(fixture.data);
    candidate.findings[0]!.severity = 'unmapped-producer-value';
    const result = validateReportText(JSON.stringify(candidate), 'unmapped.json');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(knownSeverity(candidate.findings[0]!.severity)).toBe('other');
    expect(severityBreakdown(result.report.data).other).toBe(1);
    expect(severityBreakdown(result.report.data).info).toBe(0);
    expect(result.report.warnings).toEqual(expect.arrayContaining([expect.stringContaining('outside the usual set')]));
  });
  it('preserves an optional UTF-8 BOM while validating the parsed document', () => {
    const text = `\uFEFF${fixture.rawText}`;
    const result = validateReportText(text, 'bom.json');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.rawText).toBe(text);
  });
  it('rejects the prototype data model rather than pretending it is producer v2', () => {
    const candidate = { schema_version: '2', metadata: { report_id: 'x' }, findings: [], policies: [] };
    const result = validateReportText(JSON.stringify(candidate), 'old.json');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(' ')).toMatch(/mode|finding_count|ownership/);
  });
  it('rejects wrong nested types, malformed JSON and inconsistent count', () => {
    const broken = structuredClone(fixture.data);
    broken.findings[0]!.observed_facts[0]!.value = 5 as unknown as string;
    expect(validateReportText(JSON.stringify(broken), 'bad.json').ok).toBe(false);
    expect(validateReportText('{broken', 'bad.json').ok).toBe(false);
    expect(validateReportText(JSON.stringify({ ...fixture.data, finding_count: 100 }), 'bad.json').ok).toBe(false);
  });
  it('enforces the shared UTF-8 size limit, including multibyte text', () => {
    const oversized = `"${'é'.repeat(MAX_IMPORT_BYTES / 2 + 1)}"`;
    expect(bytesOf(oversized)).toBeGreaterThan(MAX_IMPORT_BYTES);
    const result = validateReportText(oversized, 'big.json');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('limit');
  });
  it('does not mutate or execute untrusted extra properties', () => {
    const raw = fixture.rawText.replace('"schema_version"', '"__proto__": {"polluted":true}, "script": "<img src=x onerror=alert(1)>", "schema_version"');
    const result = validateReportText(raw, '<img src=x>.json');
    expect(result.ok).toBe(true);
    expect((Object.prototype as unknown as Record<string, unknown>).polluted).toBeUndefined();
    if (result.ok) expect(result.report.rawText).toBe(raw);
  });
});
