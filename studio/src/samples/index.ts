import fixture from './local-fixture.json?raw';
import vampiNoPolicy from './vampi-no-policy.json?raw';
import vampiWithPolicy from './vampi-with-policy.json?raw';
import { validateReportText, type ReportRecord } from '../core/report';

/** Read-only, repository-generated, synthetic/disposable evaluation fixtures. Never downloaded at runtime. */
const SAMPLES = [
  ['sample-local', 'SAMPLE · Local synthetic fixture', fixture],
  ['sample-vampi-policy', 'SAMPLE · Disposable VAmPI fixture · with policy', vampiWithPolicy],
  ['sample-vampi-unpolicy', 'SAMPLE · Disposable VAmPI fixture · without policy', vampiNoPolicy],
] as const;

export const sampleReports: ReportRecord[] = SAMPLES.map(([key, label, raw]) => {
  const result = validateReportText(raw, label, 'sample', key);
  if (!result.ok) throw new Error(`Bundled sample ${key} does not satisfy report v2: ${result.errors.join('; ')}`);
  return result.report;
});
