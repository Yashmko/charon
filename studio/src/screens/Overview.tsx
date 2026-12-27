import { ArrowRight, Download, FileJson, Layers, ShieldAlert, Users } from 'lucide-react';
import { CategoryGlyph } from '../components/Editorial';
import { EmptyState, Notice, PageHeading, ReportBadge, ReportCover, SeverityTag } from '../components/Ui';
import { severityBreakdown, type Finding, type ReportRecord } from '../core/report';
import { exportReport } from '../core/io';

export function OverviewScreen({ report, saveState, onFindings, onInspect, onPolicies, onOwnership, onNotify }: {
  report: ReportRecord; saveState: 'saved' | 'temporary' | 'legacy'; onFindings: () => void;
  onInspect: (finding: Finding) => void; onPolicies: () => void; onOwnership: () => void;
  onNotify: (msg: string) => void;
}) {
  const breakdown = severityBreakdown(report.data);
  const classifications = new Map<string, number>();
  for (const finding of report.data.findings) classifications.set(finding.classification, (classifications.get(finding.classification) ?? 0) + 1);
  const policies = report.data.policy_declarations;
  return <div className="ch-enter max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
    <PageHeading eyebrow="01 / report overview" title={report.label}
      description="A local reading of the producer's recorded report v2 fields. The label comes from the filename or the sample catalog, not report metadata."
      actions={<button type="button" onClick={() => { try { exportReport(report, 'json'); onNotify('Original JSON downloaded.'); } catch { onNotify('Download could not start.'); } }} className="ch-btn-outline px-3 py-2 min-h-10 inline-flex items-center gap-2 text-xs"><Download size={15} aria-hidden="true" /> {report.originalTextExact ? 'Original JSON' : 'Reconstructed JSON'}</button>} />
    <div className="flex flex-wrap gap-2 items-center"><ReportBadge report={report} state={saveState} /><span className="text-xs charon-mono" style={{ color: 'var(--ch-text-muted)' }}>Schema v{report.data.schema_version} · {report.data.mode} mode · {report.data.finding_count} recorded findings</span></div>
    {report.warnings.map((warning) => <Notice key={warning} kind="warning">{warning}</Notice>)}
    <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,300px)_minmax(0,1fr)] gap-7 lg:gap-10 items-start">
      <div className="w-[min(100%,300px)] mx-auto md:mx-0 ch-crop-frame"><ReportCover report={report} /></div>
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            ['Findings', report.data.finding_count, onFindings, ShieldAlert],
            ['Policy declarations', policies?.length ?? 'Not recorded', onPolicies, Layers],
            ['Ownership inferences', report.data.ownership.length, onOwnership, Users],
          ].map(([label, count, action, Icon]) => {
            const IconComponent = Icon as typeof ShieldAlert;
            return <button key={String(label)} type="button" onClick={action as () => void} className="ch-sheet-editorial text-left p-3 sm:p-4 min-h-[100px] flex flex-col justify-between">
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--ch-text-secondary)' }}><IconComponent size={14} aria-hidden="true" /> {String(label)}</span>
              <span className="text-xl sm:text-2xl font-medium charon-num ch-wrap-anywhere">{count as string | number}</span>
            </button>;
          })}
        </div>
        <section className="ch-sheet p-4 sm:p-5 space-y-4" aria-label="Severity breakdown">
          <h2 className="ch-section-title">Recorded severity</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(['critical', 'high', 'medium', 'low', 'info', 'other'] as const).map((name) =>
              <div key={name} className="border p-2.5 flex items-center justify-between gap-2" style={{ borderColor: 'var(--ch-rule-subtle)', backgroundColor: 'var(--ch-bg-subtle)' }}>
                <span className="text-xs capitalize">{name === 'other' ? 'Other values' : name}</span><strong className="charon-mono text-base">{breakdown[name]}</strong>
              </div>)}
          </div>
          <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>Counts describe report labels, not a risk score. Unknown severity strings are counted separately.</p>
        </section>
        <section className="ch-sheet p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2"><h2 className="ch-section-title">Classifications in this report</h2><button type="button" onClick={onFindings} className="ch-btn-ghost px-2 py-1.5 text-xs min-h-10">All findings →</button></div>
          {classifications.size === 0 ? <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>No findings recorded.</p> :
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{[...classifications].map(([name, count]) => <div key={name} className="flex items-center gap-3 border p-2.5" style={{ borderColor: 'var(--ch-rule-subtle)' }}><CategoryGlyph classification={name} /><span className="text-xs flex-1 ch-wrap-anywhere">{name}</span><strong className="charon-mono">{count}</strong></div>)}</div>}
        </section>
      </div>
    </div>
    <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="ch-section-title">Finding index</h2><button type="button" onClick={onFindings} className="ch-btn-outline px-3 py-2 min-h-10 text-xs inline-flex items-center gap-2">Open inspector <ArrowRight size={14} aria-hidden="true" /></button></div>
      {report.data.findings.length ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{report.data.findings.slice(0, 6).map((finding, index) => <button key={`${finding.finding_id}-${index}`} type="button" onClick={() => onInspect(finding)} className="ch-sheet-editorial p-4 text-left min-h-[130px] flex flex-col gap-3">
        <span className="flex items-center gap-2"><CategoryGlyph classification={finding.classification} size={30} /><span className="text-[11px] charon-mono" style={{ color: 'var(--ch-text-muted)' }}>{finding.classification}</span></span>
        <span className="text-sm font-medium ch-clamp-2 ch-wrap-anywhere">{finding.title}</span>
        <span className="flex items-center justify-between gap-2"><SeverityTag severity={finding.severity} /><span className="text-[10px] charon-mono truncate" style={{ color: 'var(--ch-text-muted)' }}>{finding.finding_id}</span></span>
      </button>)}</div> : <EmptyState icon={FileJson} title="No findings recorded" description="This report contains no finding records. That alone is not evidence that an API has no authorization problems." />}
    </section>
    <Notice>Reports contain trace reference IDs and selected facts, not the complete request/response bodies or independent proof of policy enforcement.</Notice>
  </div>;
}
