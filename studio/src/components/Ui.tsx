import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, FileJson, Info, type LucideIcon } from 'lucide-react';
import { knownSeverity, severityBreakdown, type ReportRecord } from '../core/report';
import { exportReport } from '../core/io';
import { EditorialPlate } from './Editorial';

export function PageHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: string; actions?: ReactNode }) {
  return <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--ch-rule-default)' }}>
    <div className="min-w-0 space-y-1.5">
      <p className="text-[11px] charon-mono font-semibold uppercase tracking-[0.15em]" style={{ color: 'var(--ch-forest)' }}>{eyebrow}</p>
      <h1 className="text-[26px] sm:text-[30px] font-medium tracking-[-0.025em] ch-wrap-anywhere">{title}</h1>
      {description && <p className="text-sm leading-relaxed max-w-3xl" style={{ color: 'var(--ch-text-secondary)' }}>{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
  </div>;
}
export function ReportBadge({ report, state }: { report: ReportRecord; state?: 'saved' | 'temporary' | 'legacy' }) {
  if (report.source === 'sample') return <span className="ch-sample-stripe inline-flex items-center gap-1.5 border border-dashed px-2 py-1 text-xs font-medium" style={{ color: 'var(--ch-der-fg)', borderColor: 'var(--ch-der-rule)', backgroundColor: 'var(--ch-der-bg)' }}><Info size={14} aria-hidden="true" /> SYNTHETIC SAMPLE</span>;
  const saved = state === 'saved', legacy = state === 'legacy';
  return <span className="inline-flex items-center gap-1.5 border px-2 py-1 text-xs font-medium" style={{ color: saved ? 'var(--ch-obs-fg)' : 'var(--ch-text-secondary)', borderColor: saved ? 'var(--ch-obs-rule)' : 'var(--ch-rule-default)' }}>
    {saved ? <CheckCircle2 size={14} aria-hidden="true" /> : <FileJson size={14} aria-hidden="true" />}
    {saved ? 'Saved on device' : legacy ? 'Legacy browser storage' : 'Temporary · not saved'}
  </span>;
}
export function SeverityTag({ severity }: { severity: string }) {
  const tone = knownSeverity(severity);
  return <span className="inline-flex items-center border px-2 py-0.5 text-xs font-medium max-w-[160px] whitespace-nowrap truncate" title={severity}
    style={tone === 'other'
      ? { color: 'var(--ch-text-secondary)', borderColor: 'var(--ch-rule-default)', backgroundColor: 'var(--ch-bg-subtle)' }
      : { color: `var(--ch-sev-${tone})`, borderColor: `var(--ch-sev-${tone}-rule)`, backgroundColor: `var(--ch-sev-${tone}-bg)` }}>
    {severity || 'Unspecified'}
  </span>;
}
export function Notice({ children, kind = 'info' }: { children: ReactNode; kind?: 'info' | 'warning' | 'error' }) {
  const color = kind === 'info' ? 'var(--ch-forest)' : 'var(--ch-sev-high)';
  return <div role={kind === 'error' ? 'alert' : 'note'} className="flex items-start gap-2 border-l-[3px] p-3 text-xs leading-relaxed ch-wrap-anywhere"
    style={{ color: 'var(--ch-text-secondary)', borderColor: color, backgroundColor: kind === 'info' ? 'var(--ch-forest-soft)' : 'var(--ch-sev-high-bg)' }}>
    {kind === 'info' ? <Info size={16} className="shrink-0" aria-hidden="true" /> : <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />}
    <span>{children}</span>
  </div>;
}
export function EmptyState({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children?: ReactNode }) {
  return <div className="ch-sheet flex flex-col items-center text-center gap-3 py-12 px-5">
    <div className="p-3 border" style={{ borderColor: 'var(--ch-rule-default)', backgroundColor: 'var(--ch-bg-subtle)' }}><Icon size={24} aria-hidden="true" /></div>
    <h2 className="text-lg font-medium">{title}</h2>
    <p className="text-sm max-w-md" style={{ color: 'var(--ch-text-secondary)' }}>{description}</p>
    {children && <div className="flex flex-wrap justify-center gap-2 pt-2">{children}</div>}
  </div>;
}
export function ReportCover({ report, compact = false }: { report: ReportRecord; compact?: boolean }) {
  const counts = severityBreakdown(report.data);
  return <EditorialPlate variant="report" size={compact ? 'compact' : 'hero'}
    labelTop={report.source === 'sample' ? 'SYNTHETIC SAMPLE' : 'CHARON REPORT'}
    title={report.label} sublabel={`v2 · ${report.data.mode}`} metricValue={report.data.finding_count}
    sevBreakdown={counts} isSample={report.source === 'sample'} />;
}

/** Native modal dialog gives focus confinement and background inertness; restore the trigger on close. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', ''); // jsdom test environment
    }
    return () => {
      if (dialog?.open && typeof dialog.close === 'function') dialog.close();
      else dialog?.removeAttribute('open');
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  if (!open) return null;
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}
    className="ch-dialog max-h-[min(85dvh,750px)] overflow-y-auto border p-0"
    style={{ backgroundColor: 'var(--ch-bg-elevated)', color: 'var(--ch-text-primary)', borderColor: 'var(--ch-rule-strong)', boxShadow: 'var(--ch-overlay-shadow)' }}>
    <div className="p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
        <h2 id={titleId} className="text-lg font-medium">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog" className="ch-btn-ghost px-2 py-1 min-h-10 min-w-10">✕</button>
      </div>
      {children}
    </div>
  </dialog>;
}
export function ConfirmDialog({ open, title, description, action, onConfirm, onClose }: {
  open: boolean; title: string; description: string; action: string; onConfirm: () => void; onClose: () => void;
}) {
  return <Dialog open={open} title={title} onClose={onClose}>
    <p className="text-sm" style={{ color: 'var(--ch-text-secondary)' }}>{description}</p>
    <div className="flex flex-wrap justify-end gap-2 pt-2">
      <button type="button" onClick={onClose} className="ch-btn-outline px-4 py-2 min-h-11">Cancel</button>
      <button type="button" onClick={onConfirm} className="ch-btn-danger px-4 py-2 min-h-11 font-semibold">{action}</button>
    </div>
  </Dialog>;
}
export function ExportActions({ report, onNotify }: { report: ReportRecord; onNotify: (message: string) => void }) {
  return <details className="relative group">
    <summary className="ch-btn-outline px-3 py-2 min-h-10 cursor-pointer text-xs font-medium inline-flex items-center">Export locally ▾</summary>
    <div className="z-10 sm:absolute sm:right-0 mt-1 min-w-[180px] border p-1 flex flex-col gap-0.5 shadow-lg"
      style={{ backgroundColor: 'var(--ch-bg-elevated)', borderColor: 'var(--ch-rule-default)' }}>
      {([['json', report.originalTextExact ? 'Original JSON' : 'Reconstructed JSON'], ['findings', 'Findings CSV'], ['policies', 'Policies CSV'], ['ownership', 'Ownership CSV']] as const).map(([format, label]) =>
        <button type="button" key={format} className="ch-btn-ghost text-left px-2 py-2 text-xs min-h-10"
          onClick={() => { try { exportReport(report, format); onNotify(`${label} downloaded to this device.`); }
            catch { onNotify('Download could not start; browser permission may be blocked.'); } }}>{label}</button>)}
    </div>
  </details>;
}
