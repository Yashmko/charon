import { Database, FileJson, Plus, Trash2 } from 'lucide-react';
import { EditorialPlate } from '../components/Editorial';
import { EmptyState, ExportActions, Notice, PageHeading, ReportBadge } from '../components/Ui';
import { formatBytes, type ReportRecord } from '../core/report';

export function ReportsScreen({ reports, activeKey, getSaveState, onOpen, onImport, onDelete, onClear, onNotify, warnings, legacyPresent }: {
  reports: ReportRecord[]; activeKey?: string; getSaveState: (report: ReportRecord) => 'saved' | 'temporary' | 'legacy';
  onOpen: (key: string) => void; onImport: () => void; onDelete: (report: ReportRecord) => void;
  onClear: () => void; onNotify: (message: string) => void; warnings: string[]; legacyPresent: boolean;
}) {
  const imports = reports.filter((r) => r.source === 'imported');
  const samples = reports.filter((r) => r.source === 'sample');
  const renderRow = (report: ReportRecord) => <article key={report.key} className="ch-sheet-editorial p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
    <div className="w-[50px] h-[62px] shrink-0"><EditorialPlate variant="report" size="compact" metricValue={report.data.finding_count} isSample={report.source === 'sample'} /></div>
    <div className="flex-1 min-w-0 space-y-1"><h3 className="text-sm font-medium ch-wrap-anywhere">{report.label}{activeKey === report.key && <span className="ml-2 charon-mono text-[10px]" style={{ color: 'var(--ch-forest)' }}>(open)</span>}</h3>
      <div className="flex flex-wrap items-center gap-2"><ReportBadge report={report} state={getSaveState(report)} /><span className="text-[11px] charon-mono" style={{ color: 'var(--ch-text-muted)' }}>v2 · {report.data.mode} · {report.data.finding_count} findings · {formatBytes(report.sizeBytes)}</span></div>
      {report.warnings.length > 0 && <p className="text-xs" style={{ color: 'var(--ch-sev-high)' }}>{report.warnings.join(' ')}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      <button type="button" onClick={() => onOpen(report.key)} className="ch-btn-primary px-3 py-2 min-h-10 text-xs font-semibold">Open report</button>
      <ExportActions report={report} onNotify={onNotify} />
      {report.source === 'imported' && <button type="button" onClick={() => onDelete(report)} className="ch-btn-ghost px-2 py-2 min-h-10 text-xs inline-flex items-center gap-1" aria-label={`Remove ${report.label}`}><Trash2 size={14} aria-hidden="true" /> Remove</button>}
    </div>
  </article>;
  return <div className="ch-enter max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
    <PageHeading eyebrow="06 / local library" title="Reports" description="Original imported JSON is held in memory unless you opt in to browser storage. Synthetic examples are read-only and bundled with the app."
      actions={<button type="button" onClick={onImport} className="ch-btn-primary px-4 py-2 min-h-11 text-xs font-semibold inline-flex items-center gap-2"><Plus size={16} aria-hidden="true" /> Import file or paste JSON</button>} />
    {warnings.map((warning) => <Notice kind="warning" key={warning}>{warning}</Notice>)}
    <section className="space-y-3"><div className="flex items-center justify-between gap-3 flex-wrap"><h2 className="ch-section-title">Imported in this workspace · {imports.length}</h2>
      {imports.length > 0 && <button type="button" onClick={onClear} className="ch-btn-danger px-3 py-2 min-h-10 text-xs">Clear imported reports</button>}</div>
      {imports.length ? <div className="space-y-2">{imports.map(renderRow)}</div> : <EmptyState icon={FileJson} title="No imported reports" description="Choose a local v2 JSON file or paste its contents. Importing never sends it to a server."><button type="button" onClick={onImport} className="ch-btn-primary px-4 py-2 min-h-11 text-xs font-medium">Import report</button></EmptyState>}
      {legacyPresent && <Notice kind="warning">Old browser storage remains on this device even if you clear this session. In Settings you can explicitly remove the legacy storage key, with a verified removal.</Notice>}
    </section>
    <section className="space-y-3"><h2 className="ch-section-title">Bundled synthetic evaluations · {samples.length}</h2>
      <Notice>These reports were generated from disposable local evaluation fixtures already in the CHARON repository. Names, URLs and trace IDs belong to those synthetic runs; they are not results from your environment. Nothing is scanned when you open them.</Notice>
      <div className="space-y-2">{samples.map(renderRow)}</div>
    </section>
    <div className="ch-sheet p-4 text-xs flex items-center gap-2" style={{ color: 'var(--ch-text-secondary)' }}><Database size={16} aria-hidden="true" /> No cloud storage, remote report processing, or live API requests.</div>
  </div>;
}
