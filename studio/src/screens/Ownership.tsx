import { useState } from 'react';
import { LayoutGrid, List, Search, Users } from 'lucide-react';
import { SpecStamp } from '../components/Editorial';
import { EmptyState, Notice, PageHeading } from '../components/Ui';
import { formatConfidence, observedUrl, type Finding, type Ownership, type ReportRecord } from '../core/report';

/** Match only identical observed URL strings; ownership is inferred separately by the producer. */
export function relatedOwnershipFindings(record: Ownership, report: ReportRecord): Finding[] {
  return report.data.findings.filter((f) => observedUrl(f) === record.url);
}
function OwnershipDiagram({ records }: { records: Ownership[] }) {
  const shown = records.slice(0, 8);
  return <div className="ch-sheet ch-plate-frame-sm p-4 sm:p-5 space-y-3">
    <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>Inferred resource → account mappings · response field shown per entry. No caller identity or mismatch is established by this chart.</p>
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users need focus to scroll this wide diagram. */}
    <div className="overflow-x-auto" role="region" tabIndex={0} aria-label="Scrollable ownership diagram">
      <svg viewBox={`0 0 660 ${shown.length * 60 + 50}`} role="img" aria-label={`Diagram of ${shown.length} resource to inferred owner mappings`} className="min-w-[600px] w-full h-auto">
        <text x="14" y="22" fontSize="10" fontWeight="700" fill="var(--ch-forest)" fontFamily="ui-monospace, monospace">RESOURCE URL (OBSERVED)</text>
        <text x="390" y="22" fontSize="10" fontWeight="700" fill="var(--ch-forest)" fontFamily="ui-monospace, monospace">INFERRED OWNER</text>
        {shown.map((r, index) => {
          const y = 52 + index * 60;
          return <g key={`${r.url}-${index}`}>
            <rect x="12" y={y - 15} width="270" height="36" fill="var(--ch-plate-paper)" stroke="var(--ch-plate-ink)" />
            <rect x="12" y={y - 15} width="5" height="36" fill="#e05632" />
            <title>{r.url} · inferred owner {r.owning_account} from {r.source_field}</title>
            <text x="24" y={y + 6} fontSize="11" fill="var(--ch-plate-ink)" fontFamily="ui-monospace, monospace">{r.url.length > 36 ? `${r.url.slice(0, 35)}…` : r.url}</text>
            <path d={`M282 ${y + 3} L390 ${y + 3}`} stroke="var(--ch-der-fg)" strokeWidth="2" strokeDasharray="6 4" />
            <rect x="390" y={y - 15} width="258" height="36" fill="var(--ch-bg-solid)" stroke="var(--ch-rule-strong)" />
            <text x="401" y={y + 6} fontSize="11" fill="var(--ch-text-primary)" fontFamily="ui-monospace, monospace">{r.owning_account.length > 28 ? `${r.owning_account.slice(0, 27)}…` : r.owning_account}</text>
          </g>;
        })}
      </svg>
    </div>
    {records.length > shown.length && <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>First {shown.length} mappings shown; all {records.length} are in the list below.</p>}
  </div>;
}
export function OwnershipScreen({ report, onInspect }: { report: ReportRecord; onInspect: (finding: Finding) => void }) {
  const [view, setView] = useState<'diagram' | 'list'>('diagram');
  const [query, setQuery] = useState('');
  const records = report.data.ownership;
  const filtered = records.filter((r) => [r.url, r.owning_account, r.source_field].some((s) => s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  return <div className="ch-enter max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6">
    <PageHeading eyebrow="04 / inferred relationships" title="Ownership" description="Root-level ownership inferences derived by the producer from response fields. They do not verify a requesting account, role, or access decision."
      actions={<SpecStamp>{records.length} inferred</SpecStamp>} />
    <Notice>These mappings do not link directly to a finding. A finding link below means only that its observed URL equals the ownership URL exactly; it does not assert an ownership violation.</Notice>
    {records.length === 0 ? <EmptyState icon={Users} title="No ownership inferences" description="The report includes an empty ownership array. That does not show that resources have no owners." /> : <>
      <div className="flex flex-wrap items-end gap-2 justify-between">
        <label className="space-y-1.5 text-xs flex-1 min-w-[180px]"><span className="inline-flex items-center gap-1 font-medium"><Search size={14} aria-hidden="true" /> Search URL, account or source field</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="ch-input px-3 py-2 w-full min-h-11" /></label>
        <div className="flex border" style={{ borderColor: 'var(--ch-rule-default)' }} role="group" aria-label="Ownership view">
          {([['diagram', LayoutGrid], ['list', List]] as const).map(([value, Icon]) => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className="px-3 py-2 min-h-11 inline-flex items-center gap-1 text-xs capitalize" style={{ backgroundColor: view === value ? 'var(--ch-sage-bg)' : 'var(--ch-bg-solid)', color: view === value ? 'var(--ch-sage-fg)' : 'var(--ch-text-secondary)' }}><Icon size={14} aria-hidden="true" /> {value}</button>)}
        </div>
      </div>
      {view === 'diagram' && !query && <OwnershipDiagram records={records} />}
      {filtered.length ? <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{filtered.map((r, index) => {
        const related = relatedOwnershipFindings(r, report);
        return <article key={`${r.url}-${index}`} className="ch-sheet p-4 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2"><span className="ch-section-title">Inferred mapping {index + 1}</span><span className="charon-mono text-xs" style={{ color: 'var(--ch-der-fg)' }}>confidence {formatConfidence(r.confidence)}</span></div>
          <dl className="text-xs space-y-2 ch-wrap-anywhere"><div><dt className="font-semibold">Resource URL</dt><dd className="charon-mono break-all select-all">{r.url}</dd></div>
            <div><dt className="font-semibold">Inferred owning account</dt><dd className="charon-mono break-all select-all">{r.owning_account}</dd></div>
            <div><dt className="font-semibold">Response source field</dt><dd className="charon-mono break-all">{r.source_field}</dd></div></dl>
          {related.length > 0 && <div className="border-t pt-2 space-y-1" style={{ borderColor: 'var(--ch-rule-subtle)' }}><p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>Findings with the same observed URL:</p><div className="flex gap-2 flex-wrap">{related.map((f, i) => <button key={`${f.finding_id}-${i}`} type="button" onClick={() => onInspect(f)} className="ch-btn-outline px-2 py-1 text-xs charon-mono break-all min-h-10">{f.finding_id} →</button>)}</div></div>}
        </article>;
      })}</div> : <EmptyState icon={Search} title="No matching mappings" description="Try a different search term." />}
    </>}
  </div>;
}
