import { useMemo, useState } from 'react';
import { ArrowRight, GitCompare, Info } from 'lucide-react';
import { CompareFlowDiagram } from '../components/Editorial';
import { EmptyState, Notice, PageHeading, ReportBadge, SeverityTag } from '../components/Ui';
import { compareReports, type ChangeStatus } from '../core/compare';
import { type Finding, type ReportRecord } from '../core/report';

const statusLabels: Record<ChangeStatus, string> = {
  new: 'New identifier', changed: 'Content changed', absent: 'Not seen in current',
  unchanged: 'Unchanged', ambiguous: 'Ambiguous identifier',
};
export function CompareScreen({ reports, baselineKey, currentKey, onSetBaseline, onSetCurrent, onInspect, getSaveState }: {
  reports: ReportRecord[]; baselineKey?: string; currentKey?: string;
  onSetBaseline: (key: string) => void; onSetCurrent: (key: string) => void;
  onInspect: (finding: Finding, key: string) => void;
  getSaveState: (report: ReportRecord) => 'saved' | 'temporary' | 'legacy';
}) {
  const [filter, setFilter] = useState<ChangeStatus | 'all'>('all');
  const baseline = reports.find((r) => r.key === baselineKey);
  const current = reports.find((r) => r.key === currentKey);
  const comparison = useMemo(() => baseline && current ? compareReports(baseline, current) : null, [baseline, current]);
  const visible = comparison?.entries.filter((entry) => filter === 'all' || entry.status === filter) ?? [];
  return <div className="ch-enter max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6">
    <PageHeading eyebrow="05 / local comparison" title="Compare reports" description="Match producer findings by finding_id and inspect content changes. This is not a remediation or risk-score calculation." />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {([['Baseline', baselineKey, onSetBaseline, baseline], ['Current', currentKey, onSetCurrent, current]] as const).map(([label, key, setKey, report]) => <div key={label} className="ch-sheet p-4 space-y-2 min-w-0">
        <label className="block text-[11px] charon-mono font-semibold uppercase tracking-widest" htmlFor={`compare-${label}`}>{label} report</label>
        <select id={`compare-${label}`} value={key ?? ''} onChange={(e) => setKey(e.target.value)} className="ch-input w-full px-2 py-2 min-h-11 text-sm">
          <option value="">Select report</option>{reports.map((r) => <option key={r.key} value={r.key}>{r.label}{r.source === 'sample' ? ' [SAMPLE]' : ''}</option>)}
        </select>
        {report && <div className="flex flex-wrap items-center gap-2"><ReportBadge report={report} state={getSaveState(report)} /><span className="text-xs charon-mono" style={{ color: 'var(--ch-text-muted)' }}>{report.data.finding_count} findings · {report.data.mode}</span></div>}
      </div>)}
    </div>
    {!comparison || !baseline || !current ? <EmptyState icon={GitCompare} title="Choose two reports" description="Import reports or select built-in synthetic examples to compare locally." /> : <>
      {comparison.warnings.map((warning) => <Notice kind="warning" key={warning}>{warning}</Notice>)}
      <CompareFlowDiagram baselineCount={baseline.data.finding_count} currentCount={current.data.finding_count}
        newCount={comparison.counts.new} changedCount={comparison.counts.changed}
        notObservedCount={comparison.counts.absent} unchangedCount={comparison.counts.unchanged} />
      {comparison.counts.ambiguous > 0 && <Notice kind="warning">{comparison.counts.ambiguous} identifier(s) could not be matched unambiguously. The flow bar excludes these records; root totals still include all records.</Notice>}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="ch-sheet p-4 space-y-1"><h2 className="ch-section-title">Policy declarations</h2><p>{comparison.baselinePoliciesPresent ? `${baseline.data.policy_declarations?.length ?? 0} in baseline` : 'Not recorded in baseline'} → {comparison.currentPoliciesPresent ? `${current.data.policy_declarations?.length ?? 0} in current` : 'Not recorded in current'}</p>
          <p className="font-medium" style={{ color: comparison.policyChanged ? 'var(--ch-accent-text)' : 'var(--ch-obs-fg)' }}>{comparison.policyChanged ? 'Recorded policy content changed' : 'Recorded policy content unchanged'}</p></div>
        <div className="ch-sheet p-4 space-y-1"><h2 className="ch-section-title">Ownership inferences</h2><p>{baseline.data.ownership.length} in baseline → {current.data.ownership.length} in current</p>
          <p className="font-medium" style={{ color: comparison.ownershipChanged ? 'var(--ch-accent-text)' : 'var(--ch-obs-fg)' }}>{comparison.ownershipChanged ? 'Recorded mapping content changed' : 'Recorded mapping content unchanged'}</p></div>
      </section>
      <section className="space-y-3" aria-label="Finding changes">
        <div className="flex items-end justify-between gap-2 flex-wrap"><div><h2 className="text-xl font-medium">Finding-by-finding</h2><p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>A missing identifier may reflect scope, filters, or input differences; do not interpret it as fixed.</p></div>
          <label className="text-xs space-y-1"><span className="font-medium">Show status</span><select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="ch-input px-3 py-2 min-h-10 block">
            <option value="all">All statuses</option>{(Object.keys(statusLabels) as ChangeStatus[]).map((s) => <option key={s} value={s}>{statusLabels[s]} ({comparison.counts[s]})</option>)}
          </select></label></div>
        {visible.length ? <div className="space-y-2">{visible.map((entry) => <article key={entry.id} className="ch-sheet p-4 space-y-2 ch-wrap-anywhere">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium text-sm">{entry.current?.title ?? entry.baseline?.title ?? entry.id}</h3><span className="text-xs font-semibold border px-2 py-1" style={{ color: entry.status === 'new' || entry.status === 'changed' ? 'var(--ch-accent-text)' : 'var(--ch-text-secondary)', borderColor: 'var(--ch-rule-default)' }}>{statusLabels[entry.status]}</span></div>
          <p className="charon-mono text-[11px] break-all" style={{ color: 'var(--ch-text-muted)' }}>finding_id: {entry.id}</p>
          {entry.changedFields.length > 0 && <p className="text-xs" style={{ color: 'var(--ch-text-secondary)' }}><b>Changed producer fields:</b> {entry.changedFields.join(', ')}</p>}
          {entry.current && <div className="flex items-center gap-2"><SeverityTag severity={entry.current.severity} /><span className="text-xs">Current: {entry.current.classification} · confidence {entry.current.confidence}</span></div>}
          {entry.baseline && entry.current && entry.changedFields.length > 0 && <details className="text-xs border-t pt-2" style={{ borderColor: 'var(--ch-rule-subtle)' }}><summary className="cursor-pointer min-h-8 font-medium">Read baseline and current summaries</summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2"><p className="p-2 border whitespace-pre-wrap" style={{ borderColor: 'var(--ch-rule-subtle)' }}><b>Baseline</b><br />{entry.baseline.summary}</p><p className="p-2 border whitespace-pre-wrap" style={{ borderColor: 'var(--ch-rule-subtle)' }}><b>Current</b><br />{entry.current.summary}</p></div></details>}
          <div className="flex gap-2 flex-wrap pt-1">{entry.baseline && <button type="button" onClick={() => onInspect(entry.baseline as Finding, baseline.key)} className="ch-btn-outline px-2.5 py-2 min-h-10 text-xs inline-flex items-center gap-1">Inspect baseline <ArrowRight size={13} aria-hidden="true" /></button>}
            {entry.current && <button type="button" onClick={() => onInspect(entry.current as Finding, current.key)} className="ch-btn-outline px-2.5 py-2 min-h-10 text-xs inline-flex items-center gap-1">Inspect current <ArrowRight size={13} aria-hidden="true" /></button>}</div>
        </article>)}</div> : <EmptyState icon={Info} title="No matching changes" description="Choose another status filter to see entries." />}
      </section>
    </>}
  </div>;
}
