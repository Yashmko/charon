import { useState } from 'react';
import { Layers, Link2, Search } from 'lucide-react';
import { PolicyBoundaryGlyph, SpecStamp } from '../components/Editorial';
import { EmptyState, Notice, PageHeading } from '../components/Ui';
import { type Finding, type Policy, type ReportRecord } from '../core/report';

/** Only an exact captured-exchange ID overlap is used to offer a related-record link. */
export function relatedPolicyFindings(policy: Policy, report: ReportRecord): Finding[] {
  const ids = new Set(policy.matched_exchange_ids.filter((id) => id && id !== '<missing>'));
  return report.data.findings.filter((f) => f.trace.captured_exchange_ids.some((id) => id !== '<missing>' && ids.has(id)));
}
export function PoliciesScreen({ report, onInspect }: { report: ReportRecord; onInspect: (finding: Finding) => void }) {
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState('all');
  const policies = report.data.policy_declarations;
  const filtered = (policies ?? []).filter((p) =>
    (method === 'all' || p.method === method) && [p.method, p.path, p.policy_path, p.access, p.description, ...p.allowed_roles]
      .some((s) => s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  return <div className="ch-enter max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6">
    <PageHeading eyebrow="03 / declared boundaries" title="Policies" description="Policy declarations bundled with the report describe intended access, not proof of enforcement. Links only indicate shared captured-exchange references."
      actions={<SpecStamp>{policies ? `${policies.length} declarations` : 'Not recorded'}</SpecStamp>} />
    {!policies ? <EmptyState icon={Layers} title="Policies not recorded" description="The optional policy_declarations field is absent from this report. This does not establish that an API has no policies." /> : <>
      <Notice>Policy status “policy-declared” means a declaration is recorded. Suppressed findings are nested summary identifiers; no suppression reason, date, or decision evidence is present in report v2.</Notice>
      {policies.length === 0 ? <EmptyState icon={Layers} title="No declarations included" description="This report includes an empty policy_declarations array." /> : <>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-2">
          <label className="flex items-center gap-2 ch-input px-3 min-h-11"><Search size={16} aria-hidden="true" /><span className="sr-only">Search policies</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search policies" placeholder="Search route, role or description" className="w-full bg-transparent text-sm outline-none" /></label>
          <label className="text-xs"><span className="sr-only">Filter by method</span><select value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Filter by method" className="ch-input w-full px-2 min-h-11"><option value="all">All methods</option>{[...new Set(policies.map((p) => p.method))].sort().map((m) => <option value={m} key={m}>{m}</option>)}</select></label>
        </div>
        {filtered.length === 0 && <EmptyState icon={Search} title="No matching declarations" description="Try a different search term or method." />}
        <div className="space-y-3">{filtered.map((policy, index) => {
          const linked = relatedPolicyFindings(policy, report);
          return <article className="ch-sheet p-4 sm:p-5 space-y-4 ch-wrap-anywhere" key={`${policy.method}-${policy.path}-${index}`}>
            <div className="flex items-start gap-3"><PolicyBoundaryGlyph policy={policy} hasSharedExchange={linked.length > 0} />
              <div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2 items-center"><b className="text-xs charon-mono" style={{ color: 'var(--ch-accent-text)' }}>{policy.method}</b><h2 className="text-base font-medium charon-mono break-all">{policy.path}</h2></div>
                <p className="text-xs charon-mono mt-1" style={{ color: 'var(--ch-text-muted)' }}>{policy.status} · access: {policy.access}</p></div>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--ch-text-secondary)' }}>{policy.description || 'No description text recorded.'}</p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-3 border" style={{ borderColor: 'var(--ch-rule-subtle)' }}><dt className="font-semibold">Policy path</dt><dd className="charon-mono break-all mt-1">{policy.policy_path}</dd></div>
              <div className="p-3 border" style={{ borderColor: 'var(--ch-rule-subtle)' }}><dt className="font-semibold">Allowed roles (declared)</dt><dd className="charon-mono break-all mt-1">{policy.allowed_roles.length ? policy.allowed_roles.join(', ') : 'None listed'}</dd></div>
            </dl>
            <details className="border-t pt-2 text-xs" style={{ borderColor: 'var(--ch-rule-subtle)' }}><summary className="cursor-pointer font-medium min-h-8">Matched exchange IDs · {policy.matched_exchange_ids.length}</summary>
              {policy.matched_exchange_ids.length ? <ol className="list-decimal pl-5 charon-mono break-all space-y-1">{policy.matched_exchange_ids.map((id, i) => <li key={i}>{id}</li>)}</ol> : <p>No matched exchanges recorded.</p>}</details>
            {linked.length > 0 && <section className="border-t pt-2 space-y-2" style={{ borderColor: 'var(--ch-rule-subtle)' }}><h3 className="ch-section-title">Findings sharing a captured exchange ID</h3><div className="flex gap-2 flex-wrap">{linked.map((f, i) => <button key={`${f.finding_id}-${i}`} type="button" onClick={() => onInspect(f)} className="ch-btn-outline min-h-10 px-2.5 py-1 text-xs inline-flex items-center gap-1.5 break-all"><Link2 size={13} aria-hidden="true" /> {f.finding_id}</button>)}</div></section>}
            {policy.suppressed_findings.length > 0 && <section className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--ch-rule-subtle)' }}><h3 className="ch-section-title">Suppressed finding summaries · {policy.suppressed_findings.length}</h3>
              <ul className="space-y-1">{policy.suppressed_findings.map((s, i) => <li key={`${s.finding_id}-${i}`} className="ch-sample-stripe p-2 border border-dashed text-xs charon-mono break-all" style={{ borderColor: 'var(--ch-der-rule)' }}>
                {s.finding_id} · {s.rule_id} · {s.classification} · {s.classification_scope}{s.owasp_class ? ` · ${s.owasp_class}` : ''}
              </li>)}</ul><p className="text-xs" style={{ color: 'var(--ch-text-muted)' }}>Summary only; not an active finding or proof that the policy was enforced.</p></section>}
          </article>;
        })}</div>
      </>}
    </>}
  </div>;
}
