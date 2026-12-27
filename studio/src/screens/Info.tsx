import { BookOpen, FileJson, Info, LockKeyhole, Settings2 } from 'lucide-react';
import { CategoryGlyph, CharonMark, EditorialPlate, SpecStamp } from '../components/Editorial';
import { Notice, PageHeading } from '../components/Ui';
import { formatBytes } from '../core/report';
import { MAX_IMPORT_BYTES } from '../core/report';
import { type Preferences } from '../core/storage';

export function HelpScreen({ onImport, onReports }: { onImport: () => void; onReports: () => void }) {
  return <div className="ch-enter max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
    <PageHeading eyebrow="07 / field guide" title="How CHARON Studio works" description="A passive, browser-local reader for CHARON report format v2. It does not scan, replay, authenticate, or generate findings." />
    <section className="ch-sheet p-5 space-y-3 text-sm leading-relaxed" style={{ color: 'var(--ch-text-secondary)' }}>
      <h2 className="ch-section-title">Getting a report</h2>
      <p>Use the CHARON CLI separately to produce a JSON v2 report; consult the repository README and <code className="charon-mono">docs/report-v2.schema.json</code>. Studio accepts <code className="charon-mono">schema_version: "2"</code> with mode, finding count, findings and ownership. Policy declarations are optional. There is no report ID, title, target or timestamp at the root.</p>
      <p>Open a local JSON file, drop one onto the start page, or paste it into the import dialog. Every path uses the same schema validator and {formatBytes(MAX_IMPORT_BYTES)} size limit. Original UTF-8 imported text can be downloaded unchanged; older browser data saved as parsed objects is explicitly marked reconstructed. CSV exports summarize recorded fields with spreadsheet formula protection.</p>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={onImport} className="ch-btn-primary px-4 py-2 min-h-11 text-xs font-semibold">Import report</button><button type="button" onClick={onReports} className="ch-btn-outline px-4 py-2 min-h-11 text-xs">Browse reports</button></div>
    </section>
    <section className="space-y-3"><h2 className="ch-section-title">Visual grammar · reported categories</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {([['BOLA', 'Object-level'], ['BOPLA', 'Property-level'], ['BFLA', 'Function-level'], ['Internal Authz', 'Internal boundary']] as const).map(([name, label]) => <div className="ch-sheet p-4 flex items-center gap-3" key={name}><CategoryGlyph classification={name} size={40} /><div><b className="text-sm">{label}</b><p className="text-xs charon-mono" style={{ color: 'var(--ch-text-muted)' }}>{name}</p></div></div>)}
    </div><div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"><div className="p-3 border-l-[3px]" style={{ borderColor: 'var(--ch-obs-fg)', backgroundColor: 'var(--ch-obs-bg)' }}><b>Observed facts</b><p>Producer-recorded facts with per-fact source strings.</p></div><div className="p-3 border-l-[3px] border-dashed" style={{ borderColor: 'var(--ch-der-fg)', backgroundColor: 'var(--ch-der-bg)' }}><b>Derived facts</b><p>Producer inferences; not direct observations.</p></div><div className="ch-sample-stripe p-3 border border-dashed" style={{ borderColor: 'var(--ch-der-rule)' }}><b>Synthetic sample</b><p>Bundled read-only evaluation data, never your results.</p></div></div></section>
    <section className="ch-sheet p-5 space-y-3 text-sm"><h2 className="ch-section-title">Evidence limits & comparison</h2>
      <p>Trace arrays contain ordered reference identifiers, not HTTP request bodies. Field differences are baseline/other values, not policy expectations. Enriched annotations are advisory and separated from recorded facts. Policy status means declared, not enforced. Root ownership mappings are inferences from response fields, not caller/owner checks.</p>
      <p>Compare matches finding IDs and detects changes to documented fields, ordered trace arrays, policies and ownership. An identifier missing in the later report is <strong>not seen</strong>, never automatically “fixed.” Different origins, modes, scopes and identifiers generate warnings.</p>
    </section>
    <section className="ch-sheet p-5 space-y-2 text-xs"><h2 className="ch-section-title">Keyboard & accessibility</h2><p>Tab and Shift+Tab reach controls; Enter/Space activate them. Escape closes dialogs; native modal focus stays inside until closed. On Findings, j/k move between findings when focus is not in a control, and Left/Right/Home/End switch inspector tabs when a tab has focus. The first link skips navigation.</p></section>
    <Notice>Handle report files as sensitive local data. Export and deletion are local actions; choose device storage only if this browser and device are appropriate for your reports.</Notice>
  </div>;
}

export function SettingsScreen({ prefs, onUpdate, onPersistence, onClear, onRemoveLegacy, onReset, importedCount, savedCount, legacyPresent, storageBytes, storageError }: {
  prefs: Preferences; onUpdate: (patch: Partial<Preferences>) => void; onPersistence: (enabled: boolean) => void;
  onClear: () => void; onRemoveLegacy: () => void; onReset: () => void;
  importedCount: number; savedCount: number; legacyPresent: boolean; storageBytes: number; storageError?: string;
}) {
  return <div className="ch-enter max-w-[850px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
    <PageHeading eyebrow="08 / local controls" title="Settings" description="Display preferences and verified browser storage. Report saving is off until you explicitly opt in." />
    <section className="ch-sheet divide-y" style={{ borderColor: 'var(--ch-rule-subtle)' }} aria-label="Display preferences">
      <label htmlFor="pref-theme" className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"><span>Appearance<small className="block" style={{ color: 'var(--ch-text-muted)' }}>Warm archival paper or matte charcoal.</small></span>
        <select id="pref-theme" value={prefs.theme} onChange={(e) => onUpdate({ theme: e.target.value as Preferences['theme'] })} className="ch-input px-3 py-2 min-h-11"><option value="light">Paper</option><option value="dark">Dark</option><option value="system">Follow system</option></select></label>
      <label htmlFor="pref-density" className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"><span>Row density<small className="block" style={{ color: 'var(--ch-text-muted)' }}>Adjust list spacing.</small></span>
        <select id="pref-density" value={prefs.density} onChange={(e) => onUpdate({ density: e.target.value as Preferences['density'] })} className="ch-input px-3 py-2 min-h-11"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
      <label htmlFor="pref-motion" className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"><span>Motion<small className="block" style={{ color: 'var(--ch-text-muted)' }}>Respect system reduced-motion or override.</small></span>
        <select id="pref-motion" value={prefs.motion} onChange={(e) => onUpdate({ motion: e.target.value as Preferences['motion'] })} className="ch-input px-3 py-2 min-h-11"><option value="system">Follow system</option><option value="reduce">Reduced</option><option value="allow">On</option></select></label>
      <label htmlFor="pref-tech" className="p-4 sm:p-5 flex items-center justify-between gap-4 text-sm"><span>Show technical details by default<small className="block" style={{ color: 'var(--ch-text-muted)' }}>Expand IDs, observed method and URL in the inspector.</small></span>
        <input id="pref-tech" type="checkbox" checked={prefs.defaultShowTechDetails} onChange={(e) => onUpdate({ defaultShowTechDetails: e.target.checked })} className="w-5 h-5 shrink-0" /></label>
    </section>
    <section className="ch-sheet p-4 sm:p-5 space-y-4"><div className="flex items-center justify-between gap-4"><label htmlFor="save-reports" className="text-sm"><b>Save imported reports on this device</b><small className="block" style={{ color: 'var(--ch-text-muted)' }}>Opt in to localStorage. Writes and removals are read back to verify. Disabling removes the new storage copy, but never silently deletes older prototype data.</small></label>
      <input id="save-reports" type="checkbox" checked={prefs.persistReports} onChange={(e) => onPersistence(e.target.checked)} className="w-5 h-5 shrink-0" /></div>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs border-t pt-4" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
        {([['Imported in session', importedCount], ['Verified saved (new key)', savedCount], ['Stored bytes (new key)', formatBytes(storageBytes)]] as const).map(([name, value]) => <div key={name} className="p-3 border" style={{ borderColor: 'var(--ch-rule-subtle)', backgroundColor: 'var(--ch-bg-subtle)' }}><dt>{name}</dt><dd className="text-lg font-medium charon-num">{value}</dd></div>)}
      </dl>
      {storageError && <Notice kind="error">{storageError}</Notice>}
      {legacyPresent && <Notice kind="warning">Older report data is still in browser storage. Compatible entries are shown in Reports, but not overwritten or removed automatically. Invalid entries remain untouched.</Notice>}
      <div className="flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
        <button type="button" onClick={onClear} disabled={importedCount === 0 && savedCount === 0} className="ch-btn-danger px-3 py-2 min-h-11 text-xs">Clear imported reports</button>
        {legacyPresent && <button type="button" onClick={onRemoveLegacy} className="ch-btn-danger px-3 py-2 min-h-11 text-xs">Remove legacy stored data</button>}
        <button type="button" onClick={onReset} className="ch-btn-outline px-3 py-2 min-h-11 text-xs">Reset display preferences</button>
      </div>
    </section>
    <Notice kind="warning">LocalStorage is not encrypted and can be cleared by the browser. Saving does not back up reports. If removal verification fails, check browser storage manually.</Notice>
  </div>;
}
export function AboutScreen() {
  return <div className="ch-enter max-w-[950px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-7">
    <PageHeading eyebrow="09 / about this viewer" title="About CHARON Studio" description="An archival editorial reading room for deterministic API authorization reports." />
    <div className="grid grid-cols-1 md:grid-cols-[minmax(200px,270px)_1fr] gap-7 items-start"><div className="max-w-[270px] mx-auto md:mx-0 ch-crop-frame"><EditorialPlate variant="cover" size="hero" labelTop="CHARON STUDIO" title="Evidence, clearly." sublabel="Passive · Local-first · v2" /></div>
      <div className="space-y-5"><div className="flex items-center gap-2"><CharonMark size={25} /><b className="tracking-widest">CHARON</b><SpecStamp size="sm">STUDIO</SpecStamp></div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--ch-text-secondary)' }}>CHARON's engine produces reports. Studio reads existing JSON reports in your browser. There is no connection to a scanning engine, no accounts, no telemetry, no cloud report storage, and no remote fonts, images, or processing.</p>
        <section className="ch-sheet p-4 space-y-2 text-xs"><h2 className="ch-section-title inline-flex items-center gap-1"><BookOpen size={14} aria-hidden="true" /> Provenance</h2><p>Visual geometry and design tokens adapted from the approved CHARON Studio prototype. Sample reports are bundled copies of repo-generated synthetic/disposable evaluations under <code>docs/evaluation/raw/release-candidate/review-fixes/</code>. Source fields and trace IDs are not fabricated for display.</p></section>
        <section className="ch-sheet p-4 space-y-2 text-xs"><h2 className="ch-section-title inline-flex items-center gap-1"><LockKeyhole size={14} aria-hidden="true" /> Data handling</h2><p>Imported reports are session-only by default. Device storage requires explicit consent; export uses local browser downloads. Never paste a report into an untrusted website. The viewer cannot attest to the report's origin or prove a finding is exploitable.</p></section>
        <section className="ch-sheet p-4 space-y-2 text-xs"><h2 className="ch-section-title inline-flex items-center gap-1"><FileJson size={14} aria-hidden="true" /> License & project</h2><p>CHARON is MIT-licensed. Attribution: <strong>Charon contributors</strong>. See the repository LICENSE for the full terms. Studio is not a separate account service.</p></section>
        <p className="text-xs inline-flex items-center gap-2" style={{ color: 'var(--ch-text-muted)' }}><Settings2 size={14} aria-hidden="true" /> View settings to change theme, density, and motion.</p>
      </div></div>
    <div className="ch-sheet p-3 text-xs flex gap-2 items-center" style={{ color: 'var(--ch-text-muted)' }}><Info size={16} aria-hidden="true" /> v2 is a report schema identifier, not a release claim or a guarantee of future migrations.</div>
  </div>;
}
