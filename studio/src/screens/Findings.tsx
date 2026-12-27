import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Copy, FileSearch, Filter, Search } from 'lucide-react';
import { CategoryGlyph, EditorialPlate, SeverityPips } from '../components/Editorial';
import { Dialog, EmptyState, Notice, PageHeading, SeverityTag } from '../components/Ui';
import { SEVERITIES, TRACE_KEYS, formatConfidence, knownSeverity, observedMethod, observedUrl, type Fact, type Finding, type ReportRecord } from '../core/report';

const tabs = ['Evidence', 'Differences', 'Trace IDs', 'JSON'] as const;
type Tab = typeof tabs[number];
function FactList({ facts, kind }: { facts: Fact[]; kind: 'observed' | 'derived' }) {
  if (!facts.length) return <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>No {kind} facts recorded for this finding.</p>;
  return <dl className="space-y-2">{facts.map((fact, index) =>
    <div key={`${fact.name}-${index}`} className="border-l-[3px] p-2.5 ch-wrap-anywhere"
      style={{ borderColor: kind === 'observed' ? 'var(--ch-obs-fg)' : 'var(--ch-der-fg)', backgroundColor: kind === 'observed' ? 'var(--ch-obs-bg)' : 'var(--ch-der-bg)' }}>
      <dt className="text-xs font-semibold">{fact.name} <span className="font-normal" style={{ color: 'var(--ch-text-muted)' }}>· source: {fact.source}</span></dt>
      <dd className="text-xs charon-mono mt-1 whitespace-pre-wrap break-all">{fact.value}</dd>
    </div>)}</dl>;
}
function Inspector({ finding, defaultTech, onNotify }: { finding: Finding; defaultTech: boolean; onNotify: (msg: string) => void }) {
  const [tab, setTab] = useState<Tab>('Evidence');
  const ids = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const target = tabs[next];
    if (target) setTab(target);
    tabRefs.current[next]?.focus();
  };
  const copyId = async () => {
    try { await navigator.clipboard.writeText(finding.finding_id); onNotify('Finding ID copied to clipboard.'); }
    catch { onNotify('Clipboard unavailable; select the ID text to copy it.'); }
  };
  return <article className="min-w-0 space-y-4" aria-label={`Finding inspector: ${finding.title}`}>
    <div className="flex flex-col sm:flex-row gap-4 items-start">
      <div className="w-[128px] shrink-0"><EditorialPlate variant="finding" size="inspector" title={finding.title} classification={finding.classification} severity={finding.severity} /></div>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2"><SeverityTag severity={finding.severity} /><span className="text-xs charon-mono" style={{ color: 'var(--ch-text-muted)' }}>{finding.classification}</span></div>
        <h2 className="text-lg font-medium leading-snug ch-wrap-anywhere">{finding.title}</h2>
        <p className="text-xs leading-relaxed whitespace-pre-wrap ch-wrap-anywhere" style={{ color: 'var(--ch-text-secondary)' }}>{finding.summary}</p>
        <div className="flex items-start gap-1 text-[11px] charon-mono ch-wrap-anywhere" style={{ color: 'var(--ch-text-muted)' }}>
          <span className="select-all break-all">{finding.finding_id}</span>
          <button type="button" onClick={() => void copyId()} className="ch-btn-ghost px-2 py-1 min-w-9 min-h-9 shrink-0" aria-label="Copy finding ID"><Copy size={14} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
    <dl className="grid grid-cols-2 gap-2 text-xs">
      <div className="border p-2.5 ch-wrap-anywhere" style={{ borderColor: 'var(--ch-rule-subtle)' }}><dt style={{ color: 'var(--ch-text-muted)' }}>Rule</dt><dd className="charon-mono break-all">{finding.rule_id}</dd></div>
      <div className="border p-2.5 ch-wrap-anywhere" style={{ borderColor: 'var(--ch-rule-subtle)' }}><dt style={{ color: 'var(--ch-text-muted)' }}>Numeric confidence</dt><dd className="charon-mono">{formatConfidence(finding.confidence)} <span className="text-[10px]" style={{ color: 'var(--ch-text-muted)' }}>(producer value)</span></dd></div>
    </dl>
    <div role="tablist" aria-label="Finding details" className="flex overflow-x-auto border-b" style={{ borderColor: 'var(--ch-rule-default)' }}>
      {tabs.map((label, index) => <button key={label} type="button" role="tab" id={`${ids}-tab-${index}`} ref={(node) => { tabRefs.current[index] = node; }}
        aria-selected={tab === label} aria-controls={`${ids}-panel-${index}`} tabIndex={tab === label ? 0 : -1}
        onKeyDown={(event) => onTabKey(event, index)} onClick={() => setTab(label)}
        className="whitespace-nowrap px-3 py-2.5 text-xs font-medium min-h-11 border-b-2"
        style={{ color: tab === label ? 'var(--ch-forest)' : 'var(--ch-text-secondary)', borderColor: tab === label ? 'var(--ch-forest)' : 'transparent' }}>{label}</button>)}
    </div>
    {tabs.map((label, index) => <div key={label} role="tabpanel" id={`${ids}-panel-${index}`} aria-labelledby={`${ids}-tab-${index}`} hidden={tab !== label} tabIndex={0} className="space-y-4 min-w-0">
      {label === 'Evidence' && <>
        <Notice>Observed and derived facts are producer-labeled summaries. The report does not include full captured exchanges, HTTP bodies, or independently verifiable authorization decisions.</Notice>
        <section className="space-y-2"><h3 className="ch-section-title">Observed facts · source retained</h3><FactList facts={finding.observed_facts} kind="observed" /></section>
        <section className="space-y-2"><h3 className="ch-section-title">Derived facts · inference</h3><FactList facts={finding.derived_facts} kind="derived" /></section>
        {finding.annotations?.length ? <section className="space-y-2"><h3 className="ch-section-title">Advisory annotations · not evidence</h3>
          {finding.annotations.map((a, i) => <div key={i} className="border border-dashed p-3 text-xs space-y-1 ch-wrap-anywhere" style={{ borderColor: 'var(--ch-der-rule)', backgroundColor: 'var(--ch-der-bg)' }}>
            <p className="font-semibold">{a.kind} · target {a.target_ref}</p><p className="whitespace-pre-wrap">{a.content}</p>
            {a.disagrees_with_evidence && <p className="font-semibold" style={{ color: 'var(--ch-sev-critical)' }}>Flagged as disagreeing with evidence by producer.</p>}
          </div>)}</section> : null}</>}
      {label === 'Differences' && <>
        <Notice>Producer field differences compare baseline_value with other_value. Neither side is automatically a policy expectation.</Notice>
        {finding.field_differences.length ? <div className="space-y-2">{finding.field_differences.map((d, i) => <div key={i} className="ch-sheet p-3 space-y-2 text-xs ch-wrap-anywhere">
          <h3 className="charon-mono font-semibold break-all">{d.location}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><div className="p-2 border" style={{ borderColor: 'var(--ch-obs-rule)', backgroundColor: 'var(--ch-obs-bg)' }}><b>Baseline value</b><pre className="charon-mono mt-1">{d.baseline_value === null ? '(null)' : d.baseline_value}</pre></div>
            <div className="p-2 border" style={{ borderColor: 'var(--ch-sev-high-rule)', backgroundColor: 'var(--ch-sev-high-bg)' }}><b>Other value</b><pre className="charon-mono mt-1">{d.other_value === null ? '(null)' : d.other_value}</pre></div></div>
        </div>)}</div> : <p className="text-xs">No field differences recorded.</p>}</>}
      {label === 'Trace IDs' && <>
        <Notice>Ordered references to pipeline artifacts, not reconstructed request steps. A &lt;missing&gt; marker means the referenced artifact was unavailable to the producer.</Notice>
        {TRACE_KEYS.map((key) => <section key={key} className="ch-sheet p-3 space-y-1.5"><h3 className="ch-section-title ch-wrap-anywhere">{key.replaceAll('_', ' ')} · {finding.trace[key].length}</h3>
          {finding.trace[key].length ? <ol className="space-y-1 list-decimal pl-5">{finding.trace[key].map((id, i) => <li key={i} className="text-xs charon-mono break-all select-all">{id}</li>)}</ol> : <p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>No references recorded.</p>}
        </section>)}</>}
      {label === 'JSON' && <><Notice>Structured JSON for this finding (reformatted for reading). Use Reports to export stored JSON; older browser entries that stored parsed objects cannot reproduce original source bytes.</Notice><pre className="ch-sheet p-3 text-[11px] charon-mono overflow-auto max-h-[560px]" aria-label="Finding JSON">{JSON.stringify(finding, null, 2)}</pre></>}
    </div>)}
    <details open={defaultTech} className="ch-sheet p-3 text-xs"><summary className="font-medium cursor-pointer min-h-7">Technical identifiers and scope</summary>
      <dl className="pt-2 space-y-1.5 charon-mono break-all"><div><dt className="inline font-semibold">Classification scope: </dt><dd className="inline">{finding.classification_scope}</dd></div>
        {finding.owasp_class && <div><dt className="inline font-semibold">OWASP class: </dt><dd className="inline">{finding.owasp_class}</dd></div>}
        <div><dt className="inline font-semibold">Observed method: </dt><dd className="inline">{observedMethod(finding) ?? 'Not recorded'}</dd></div>
        <div><dt className="inline font-semibold">Observed URL: </dt><dd className="inline">{observedUrl(finding) ?? 'Not recorded'}</dd></div></dl></details>
  </article>;
}

export function FindingsScreen({ report, selectedId, selectedIndex, onSelect, onNotify, mobileOpen, onCloseMobile, defaultTech, modalActive }: {
  report: ReportRecord; selectedId?: string; selectedIndex?: number; onSelect: (finding: Finding, mobile: boolean) => void;
  onNotify: (msg: string) => void; mobileOpen: boolean; onCloseMobile: () => void;
  defaultTech: boolean; modalActive: boolean;
}) {
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');
  const [classification, setClassification] = useState('all');
  const [threshold, setThreshold] = useState('all');
  const [order, setOrder] = useState('report');
  const [limit, setLimit] = useState(80);
  const classes = [...new Set(report.data.findings.map((f) => f.classification))].sort();
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const results = report.data.findings.filter((f) =>
      (severity === 'all' || f.severity === severity) && (classification === 'all' || f.classification === classification)
      && (threshold === 'all' || f.confidence >= Number(threshold))
      && (!q || [f.finding_id, f.title, f.rule_id, f.summary, f.classification, observedUrl(f) ?? ''].some((s) => s.toLocaleLowerCase().includes(q))));
    if (order === 'severity') results.sort((a, b) => {
      const aIndex = SEVERITIES.indexOf(a.severity as typeof SEVERITIES[number]);
      const bIndex = SEVERITIES.indexOf(b.severity as typeof SEVERITIES[number]);
      return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
    });
    if (order === 'confidence') results.sort((a, b) => b.confidence - a.confidence);
    return results;
  }, [report, query, severity, classification, threshold, order]);
  const byIndex = selectedIndex !== undefined ? report.data.findings[selectedIndex] : undefined;
  // Index-only routes keep arbitrary report identifiers out of browser history.
  // Continue to honor older links that supplied an identifier.
  const selected = selectedIndex !== undefined
    ? filtered.find((f) => f === byIndex && (selectedId === undefined || f.finding_id === selectedId))
    : selectedId !== undefined ? filtered.find((f) => f.finding_id === selectedId) : filtered[0];
  const visibleCount = Math.max(limit, selected ? filtered.indexOf(selected) + 1 : 0);
  useEffect(() => { setLimit(80); }, [report.key, query, severity, classification, threshold, order]);
  useEffect(() => {
    if (!selected || modalActive) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!['j', 'k'].includes(event.key) || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, button, a, dialog, [role="tablist"]'))) return;
      const index = filtered.indexOf(selected);
      const next = filtered[index + (event.key === 'j' ? 1 : -1)];
      if (next) { event.preventDefault(); onSelect(next, false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [filtered, selected, onSelect, modalActive]);
  const reset = () => { setQuery(''); setSeverity('all'); setClassification('all'); setThreshold('all'); setOrder('report'); };
  const inspector = selected ? <Inspector key={`${selected.finding_id}-${report.data.findings.indexOf(selected)}`} finding={selected} defaultTech={defaultTech} onNotify={onNotify} /> :
    <EmptyState icon={FileSearch} title="No finding selected" description={filtered.length ? 'The selected finding is hidden by filters or no longer in this report. Clear filters or choose another.' : 'No findings match these filters.'}><button type="button" onClick={reset} className="ch-btn-outline px-3 py-2 min-h-10 text-xs">Clear filters</button></EmptyState>;
  return <div className="ch-enter max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-5">
    <PageHeading eyebrow="02 / findings" title="Finding index & evidence" description="Inspect the producer's facts, differences, advisory annotations, and ordered trace references. No live requests are made." />
    {report.warnings.map((warning) => <Notice key={warning} kind="warning">{warning}</Notice>)}
    <div className="ch-sheet p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(170px,1fr)_repeat(4,minmax(110px,auto))] gap-2.5 items-end">
      <label className="space-y-1.5 text-xs"><span className="inline-flex items-center gap-1.5 font-medium"><Search size={14} aria-hidden="true" /> Search findings</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title, ID, URL, rule…" className="ch-input w-full px-3 py-2 min-h-11" /></label>
      <label className="space-y-1.5 text-xs"><span className="font-medium">Severity</span><select value={severity} onChange={(e) => setSeverity(e.target.value)} className="ch-input w-full px-2 py-2 min-h-11"><option value="all">All severities</option>{[...new Set(report.data.findings.map((f) => f.severity))].sort().map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
      <label className="space-y-1.5 text-xs"><span className="font-medium">Classification</span><select value={classification} onChange={(e) => setClassification(e.target.value)} className="ch-input w-full px-2 py-2 min-h-11"><option value="all">All classes</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
      <label className="space-y-1.5 text-xs"><span className="font-medium">Numeric confidence</span><select value={threshold} onChange={(e) => setThreshold(e.target.value)} className="ch-input w-full px-2 py-2 min-h-11"><option value="all">Any value</option><option value="0.5">At least 0.5</option><option value="0.8">At least 0.8</option></select></label>
      <label className="space-y-1.5 text-xs"><span className="font-medium">Sort</span><select value={order} onChange={(e) => setOrder(e.target.value)} className="ch-input w-full px-2 py-2 min-h-11"><option value="report">Report order</option><option value="severity">Severity</option><option value="confidence">Confidence</option></select></label>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,390px)_minmax(0,1fr)] gap-4 lg:gap-6 items-start">
      <section aria-label="Filtered finding list" className="min-w-0 space-y-2">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--ch-text-muted)' }}><span className="inline-flex items-center gap-1"><Filter size={14} aria-hidden="true" /> {filtered.length} of {report.data.finding_count} findings</span><button type="button" onClick={reset} className="ch-btn-ghost px-2 py-1 min-h-9 underline">Reset filters</button></div>
        {filtered.length === 0 && <EmptyState icon={FileSearch} title="No matches" description="Adjust search or filters to see findings."><button type="button" onClick={reset} className="ch-btn-outline px-3 py-2 min-h-10">Clear filters</button></EmptyState>}
        <div className="space-y-1.5">{filtered.slice(0, visibleCount).map((finding, index) => <button key={`${finding.finding_id}-${index}`} type="button"
          aria-current={selected === finding ? 'true' : undefined} onClick={() => onSelect(finding, true)}
          className="ch-sheet-editorial w-full text-left flex gap-3 items-start px-3 min-h-[90px]"
          style={{ paddingTop: 'var(--ch-row-py)', paddingBottom: 'var(--ch-row-py)', borderLeft: selected === finding ? '3px solid var(--ch-forest)' : '3px solid transparent' }}>
          <CategoryGlyph classification={finding.classification} size={36} />
          <span className="min-w-0 flex-1 space-y-1"><span className="flex items-center gap-2 justify-between"><span className="text-[10px] charon-mono font-semibold truncate" style={{ color: 'var(--ch-forest)' }}>{finding.classification}</span><SeverityPips severity={knownSeverity(finding.severity)} spine={`var(--ch-sev-${knownSeverity(finding.severity)}-bar, var(--ch-text-muted))`} /></span>
            <span className="block text-[13px] font-medium ch-clamp-2 ch-wrap-anywhere">{finding.title}</span>
            <span className="block text-[10px] charon-mono truncate" style={{ color: 'var(--ch-text-muted)' }}>{finding.finding_id}</span></span>
        </button>)}</div>
        {filtered.length > visibleCount && <button type="button" onClick={() => setLimit(visibleCount + 80)} className="ch-btn-outline px-4 py-2 min-h-11 w-full text-xs">Show next 80 findings</button>}
      </section>
      <div className="hidden lg:block ch-sheet p-4 xl:p-6 min-w-0 sticky top-[112px] max-h-[calc(100dvh-130px)] overflow-y-auto" aria-live="polite">{inspector}</div>
    </div>
    <Dialog open={mobileOpen && Boolean(selected)} onClose={onCloseMobile} title="Finding evidence">
      <div className="flex justify-between gap-2 border-b pb-2 text-xs" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
        <button type="button" onClick={() => { const i = filtered.indexOf(selected as Finding); const prior = filtered[i - 1]; if (prior) onSelect(prior, true); }} className="ch-btn-ghost min-h-10 px-2 inline-flex items-center gap-1"><ArrowLeft size={14} aria-hidden="true" /> Previous</button>
        <button type="button" onClick={() => { const i = filtered.indexOf(selected as Finding); const next = filtered[i + 1]; if (next) onSelect(next, true); }} className="ch-btn-ghost min-h-10 px-2 inline-flex items-center gap-1">Next <ArrowRight size={14} aria-hidden="true" /></button>
      </div>
      {selected && <Inspector key={`mobile-${selected.finding_id}-${report.data.findings.indexOf(selected)}`} finding={selected} defaultTech={defaultTech} onNotify={onNotify} />}
    </Dialog>
  </div>;
}
