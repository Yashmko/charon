import { describe, expect, it } from 'vitest';
import { changedFindingFields, compareReports } from '../../src/core/compare';
import { validateReportText, type ReportRecord, type ReportV2 } from '../../src/core/report';
import { sampleReports } from '../../src/samples';

const sample = sampleReports[0];
if (!sample) throw new Error('Sample missing');
function make(data: ReportV2, label: string): ReportRecord {
  const result = validateReportText(JSON.stringify(data), label);
  if (!result.ok) throw new Error(result.errors.join(', '));
  return result.report;
}
const cloned = () => structuredClone(sample.data);

describe('local comparison without remediation claims', () => {
  it('marks same-count title/fact/trace order changes as content changed', () => {
    const before = make(cloned(), 'before.json');
    const afterData = cloned();
    afterData.findings[0]!.title += ' · changed';
    afterData.findings[0]!.observed_facts[0]!.source = 'replayed';
    afterData.findings[0]!.trace.evidence_ids.reverse();
    if (afterData.findings[0]!.trace.evidence_ids.length < 2) afterData.findings[0]!.trace.evidence_ids.push('synthetic-second-id');
    const after = make(afterData, 'after.json');
    const compared = compareReports(before, after);
    expect(before.data.finding_count).toBe(after.data.finding_count);
    expect(compared.counts.changed).toBe(1);
    expect(compared.counts.new).toBe(0);
    expect(compared.entries[0]?.changedFields).toContain('title');
    expect(compared.entries[0]?.changedFields).toContain('observed_facts');
    expect(compared.entries[0]?.changedFields).toContain('trace.evidence_ids');
  });
  it('detects trace ordering alone rather than comparing ID sets', () => {
    const before = cloned();
    const after = cloned();
    before.findings[0]!.trace.replay_request_ids = ['a', 'b'];
    after.findings[0]!.trace.replay_request_ids = ['b', 'a'];
    expect(changedFindingFields(before.findings[0]!, after.findings[0]!)).toEqual(['trace.replay_request_ids']);
  });
  it('says absent, never fixed, for missing IDs; warns about scope and mode', () => {
    const prior = make(cloned(), 'prior.json');
    const next = cloned();
    next.findings.splice(0, 1);
    next.finding_count -= 1;
    next.mode = 'enriched';
    for (const finding of next.findings) {
      finding.classification_scope = 'different-scope';
      const url = finding.observed_facts.find((f) => f.name === 'url');
      if (url) url.value = 'https://different.example.test/resource';
    }
    const compared = compareReports(prior, make(next, 'next.json'));
    expect(compared.counts.absent).toBe(1);
    expect(compared.entries.some((e) => e.status === 'absent')).toBe(true);
    expect(compared.warnings.join(' ')).toMatch(/not proof of a fix/i);
    expect(compared.warnings.join(' ')).toMatch(/origins do not overlap/i);
    expect(compared.warnings.join(' ')).toMatch(/modes differ/i);
    expect(compared.warnings.join(' ')).toMatch(/scopes do not overlap/i);
  });
  it('detects policy content changes with an unchanged finding count', () => {
    const noPolicy = sampleReports[2];
    const withPolicy = sampleReports[1];
    if (!noPolicy || !withPolicy) throw new Error('Policy samples missing');
    const compared = compareReports(noPolicy, withPolicy);
    expect(noPolicy.data.finding_count).toBe(withPolicy.data.finding_count);
    expect(compared.baselinePoliciesPresent).toBe(false);
    expect(compared.currentPoliciesPresent).toBe(true);
    expect(compared.policyChanged).toBe(true);
  });
  it('detects same-count ownership changes and flags duplicate identifiers as ambiguous', () => {
    const before = make(cloned(), 'before.json');
    const afterData = cloned();
    afterData.ownership[0]!.owning_account = 'different synthetic owner';
    const after = make(afterData, 'after.json');
    expect(compareReports(before, after).ownershipChanged).toBe(true);
    const duplicates = cloned();
    duplicates.findings[1]!.finding_id = duplicates.findings[0]!.finding_id;
    const ambiguous = compareReports(before, make(duplicates, 'duplicates.json'));
    expect(ambiguous.counts.ambiguous).toBe(1);
    expect(ambiguous.entries.find((entry) => entry.status === 'ambiguous')?.current).toBeUndefined();
    expect(ambiguous.warnings.join(' ')).toMatch(/duplicate finding IDs/i);
  });
});
