import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Database, GitCompare, HelpCircle, Home, Info, Menu, Moon, Search, Settings, ShieldAlert, Sun, Upload, Users, FileText, AlertTriangle } from 'lucide-react';
import { CharonMark } from './components/Editorial';
import { ConfirmDialog, Dialog, EmptyState, ReportBadge } from './components/Ui';
import { MAX_IMPORT_BYTES, bytesOf, formatBytes, validateReportText, type Finding, type ReportRecord } from './core/report';
import { parseRoute, routeHash, type Page, type Route } from './core/navigation';
import { DEFAULT_PREFS, LEGACY_REPORTS_KEY, PREFS_KEY, REPORTS_KEY, deleteStoredReport, loadPreferences, loadReports, savePreferences, saveReports, verifiedRemove, type Preferences } from './core/storage';
import { sampleReports } from './samples';
import { StartScreen } from './screens/Start';
import { OverviewScreen } from './screens/Overview';
import { FindingsScreen } from './screens/Findings';
import { PoliciesScreen } from './screens/Policies';
import { OwnershipScreen } from './screens/Ownership';
import { CompareScreen } from './screens/Compare';
import { ReportsScreen } from './screens/Reports';
import { AboutScreen, HelpScreen, SettingsScreen } from './screens/Info';

const unavailableStorage: Storage = {
  getItem() { throw new Error('storage unavailable'); },
  setItem() { throw new Error('storage unavailable'); },
  removeItem() { throw new Error('storage unavailable'); },
  clear() { throw new Error('storage unavailable'); },
  key() { return null; },
  get length() { return 0; },
};
const reportPages: Page[] = ['overview', 'findings', 'policies', 'ownership'];
const navItems = [
  { page: 'overview', label: 'Overview', icon: Home }, { page: 'findings', label: 'Findings', icon: ShieldAlert },
  { page: 'policies', label: 'Policies', icon: FileText }, { page: 'ownership', label: 'Ownership', icon: Users },
  { page: 'compare', label: 'Compare', icon: GitCompare }, { page: 'reports', label: 'Reports', icon: Database },
] as const;
const utilityItems = [
  { page: 'help', label: 'Help', icon: HelpCircle },
  { page: 'settings', label: 'Settings', icon: Settings },
  { page: 'about', label: 'About', icon: Info },
] as const;
type PendingAction = { kind: 'delete'; report: ReportRecord } | { kind: 'clear' } | { kind: 'legacy' };

function isSmallScreen(): boolean {
  return typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 1023px)').matches : window.innerWidth < 1024;
}
export default function App() {
  const store = useMemo(() => { try { return window.localStorage; } catch { return unavailableStorage; } }, []);
  const [initialPrefs] = useState(() => loadPreferences(store));
  const [initialReports, releaseInitial] = useState(() => loadReports(store));
  // Avoid retaining a second copy of deleted documents in the initializer state.
  useEffect(() => { releaseInitial((initial) => ({ ...initial, reports: [] })); }, []);
  const readGeneration = useRef(0);
  const stale = useRef(false);
  const [prefs, setPrefs] = useState<Preferences>(initialPrefs.prefs);
  const [reports, setReports] = useState<ReportRecord[]>(initialReports.reports);
  const [savedKeys, setSavedKeys] = useState(initialReports.savedKeys);
  const [legacyKeys, setLegacyKeys] = useState(initialReports.legacyKeys);
  const [legacyPresent, setLegacyPresent] = useState(initialReports.legacyPresent);
  const [readWarnings, setReadWarnings] = useState<string[]>([
    ...(initialPrefs.warning ? [initialPrefs.warning] : []), ...initialReports.warnings,
  ]);
  const [storageError, setStorageError] = useState<string>();
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [lastKey, setLastKey] = useState(initialReports.reports[0]?.key ?? sampleReports[0]?.key ?? '');
  const [systemDark, setSystemDark] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction>();
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number>();
  const fileInput = useRef<HTMLInputElement>(null);
  const paletteInput = useRef<HTMLInputElement>(null);
  const allReports = useMemo(() => [...reports, ...sampleReports], [reports]);
  const activeKey = route.report ?? lastKey;
  const activeReport = allReports.find((r) => r.key === activeKey);
  const baselineKey = route.baseline ?? 'sample-vampi-unpolicy';
  const currentKey = route.current ?? 'sample-vampi-policy';
  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', '#/start');
    const sync = () => {
      const next = parseRoute(window.location.hash);
      setRoute(next);
      if (next.report) setLastKey(next.report);
      setMobileInspectorOpen(false); setMenuOpen(false); setPaletteOpen(false);
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync); };
  }, []);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const media = matchMedia('(prefers-color-scheme: dark)');
    const change = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);
  useEffect(() => {
    if (!paletteOpen) return;
    const timer = window.setTimeout(() => paletteInput.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [paletteOpen]);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 6000);
  }, []);
  const go = useCallback((page: Page, options: Partial<Route> = {}) => {
    const next: Route = { page };
    if (reportPages.includes(page)) next.report = options.report ?? activeKey;
    if (page === 'findings') next.findingIndex = options.findingIndex;
    if (page === 'compare') { next.baseline = options.baseline ?? baselineKey; next.current = options.current ?? currentKey; }
    if (options.report) setLastKey(options.report);
    const hash = routeHash(next);
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    setRoute(next); setMenuOpen(false); setPaletteOpen(false);
    if (page !== 'findings') setMobileInspectorOpen(false);
    if (page !== route.page || (options.report && options.report !== activeKey)) {
      window.requestAnimationFrame(() => window.scrollTo(0, 0));
    }
  }, [activeKey, baselineKey, currentKey, route.page]);
  const inspect = useCallback((finding: Finding, key = activeKey, mobile = true) => {
    const matchingReport = allReports.find((r) => r.key === key);
    const findingIndex = matchingReport?.data.findings.indexOf(finding);
    go('findings', { report: key, findingIndex: findingIndex !== undefined && findingIndex >= 0 ? findingIndex : undefined });
    setMobileInspectorOpen(mobile && isSmallScreen());
  }, [activeKey, allReports, go]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setPaletteOpen((value) => !value); setPaletteQuery('');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  const getSaveState = useCallback((report: ReportRecord): 'saved' | 'legacy' | 'temporary' =>
    savedKeys.has(report.key) ? 'saved' : legacyKeys.has(report.key) ? 'legacy' : 'temporary', [savedKeys, legacyKeys]);
  // Never replay a stale opt-in or recreate reports another tab removed.
  useEffect(() => {
    const invalidate = (event: StorageEvent) => {
      if (event.key !== null && ![REPORTS_KEY, LEGACY_REPORTS_KEY, PREFS_KEY].includes(event.key)) return;
      if (event.key === PREFS_KEY && loadPreferences(store).prefs.persistReports === prefs.persistReports) return;
      stale.current = true;
      readGeneration.current++;
      setPrefs((previous) => ({ ...previous, persistReports: false }));
      setSavedKeys(new Set()); setLegacyKeys(new Set());
      setStorageError('Storage changed in another tab. Saving is paused. Export session reports and reload before changing storage.');
    };
    window.addEventListener('storage', invalidate);
    return () => window.removeEventListener('storage', invalidate);
  }, [store, prefs.persistReports]);
  const updatePrefs = (patch: Partial<Preferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    if (stale.current) return;
    const result = savePreferences(store, next);
    if (!result.ok) { setStorageError('Display preference changed for this session but could not be saved. ' + result.error); notify('Preference not saved; see Settings.'); }
    else setStorageError(undefined);
  };
  const setPersistence = (enabled: boolean) => {
    if (stale.current || enabled === prefs.persistReports) return;
    readGeneration.current++;
    if (enabled) {
      const result = saveReports(store, reports);
      if (!result.ok) { setStorageError('Opt-in failed. ' + result.error); notify('Reports remain temporary; opt-in failed.'); return; }
      setSavedKeys(new Set(reports.map((r) => r.key)));
      const next = { ...prefs, persistReports: true };
      const preferenceResult = savePreferences(store, next);
      setPrefs(next);
      if (!preferenceResult.ok) setStorageError('Reports were verified as saved, but the opt-in preference could not be saved. It may not survive a reload.');
      else setStorageError(undefined);
      notify('Imported reports saved on this device; old prototype data was not deleted.');
    } else {
      const result = verifiedRemove(store, REPORTS_KEY);
      if (!result.ok) { setStorageError('Could not disable saving: ' + result.error); notify('Stored reports could not be removed.'); return; }
      setSavedKeys(new Set());
      const next = { ...prefs, persistReports: false };
      const preferenceResult = savePreferences(store, next);
      setPrefs(next);
      if (!preferenceResult.ok) setStorageError('New storage copy removed, but the preference could not be saved. On reload an older opt-in may reappear. Check Settings.');
      else setStorageError(undefined);
      notify('New saved reports removed; current session and older prototype storage remain.');
    }
  };
  const importText = (text: string, label: string) => {
    readGeneration.current++;
    const result = validateReportText(text, label);
    if (!result.ok) { setImportErrors(result.errors); setImportOpen(true); notify('Import rejected; check validation errors.'); return; }
    const existing = allReports.find((r) => r.key === result.report.key);
    if (existing && existing.rawText !== text) {
      setImportErrors(['Local identifier collision; import cannot safely distinguish these documents. Neither document was changed.']); setImportOpen(true); return;
    }
    if (existing) { notify('This exact report is already in the workspace.'); setPaste(''); setImportOpen(false); go('overview', { report: existing.key }); return; }
    const next = [result.report, ...reports];
    setReports(next); setImportErrors([]); setImportOpen(false); setPaste('');
    if (prefs.persistReports && !stale.current) {
      const saved = saveReports(store, next);
      if (saved.ok) { setSavedKeys(new Set(next.map((r) => r.key))); setStorageError(undefined); }
      else { setStorageError('Imported report is in this session only: ' + saved.error); notify('Import opened, but storage write failed.'); }
    } else notify('Import opened for this session; report was not saved.');
    go('overview', { report: result.report.key });
  };
  const importFile = async (file: File) => {
    const generation = ++readGeneration.current;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportErrors([`File exceeds the ${formatBytes(MAX_IMPORT_BYTES)} limit.`]); setImportOpen(true); return;
    }
    try {
      const bytes = await file.arrayBuffer();
      if (generation !== readGeneration.current) return;
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
      importText(text, file.name || 'Local JSON file');
    }
    catch { if (generation !== readGeneration.current) return; setImportErrors(['Could not read the file as UTF-8 JSON. It was not imported.']); setImportOpen(true); }
  };
  const refreshSaved = () => {
    const loaded = loadReports(store);
    setSavedKeys(loaded.savedKeys); setLegacyKeys(loaded.legacyKeys);
    setLegacyPresent(loaded.legacyPresent); setReadWarnings(loaded.warnings);
  };
  const confirmPending = () => {
    if (!pending) return;
    if (stale.current) { setPending(undefined); return; }
    readGeneration.current++;
    setPaste(''); setPaletteQuery(''); setImportErrors([]);
    if (pending.kind === 'delete') {
      const result = deleteStoredReport(store, pending.report.rawText);
      if (!result.ok) { setStorageError('Deletion not fully verified: ' + result.error); notify('Could not confirm removal; report remains in workspace.'); refreshSaved(); setPending(undefined); return; }
      setReports((prev) => prev.filter((r) => r.key !== pending.report.key));
      refreshSaved();
      if (activeKey === pending.report.key) {
        setLastKey(reports.find((r) => r.key !== activeKey)?.key ?? sampleReports[0]?.key ?? '');
        go('reports');
      }
      notify('Report removed from workspace and matching stored entries verified removed.');
    } else if (pending.kind === 'legacy') {
      const result = verifiedRemove(store, LEGACY_REPORTS_KEY);
      if (!result.ok) { setStorageError('Legacy data removal failed: ' + result.error); notify('Legacy data may still be stored.'); }
      else { setLegacyKeys(new Set()); setLegacyPresent(false); setReadWarnings((before) => before.filter((w) => !w.includes('Older browser report data'))); notify('Legacy browser report storage verified removed; session copies remain.'); }
    } else {
      const saved = verifiedRemove(store, REPORTS_KEY);
      const legacy = verifiedRemove(store, LEGACY_REPORTS_KEY);
      if (!saved.ok || !legacy.ok) {
        setStorageError('Clear was not fully verified. One or more browser storage keys may remain. ' + (saved.error ?? legacy.error ?? ''));
        notify('Could not confirm full removal; check Settings.'); refreshSaved();
      } else {
        setReports([]); setSavedKeys(new Set()); setLegacyKeys(new Set()); setLegacyPresent(false);
        setReadWarnings([]); setStorageError(undefined);
        setLastKey(sampleReports[0]?.key ?? '');
        if (activeReport?.source === 'imported') go('reports');
        notify('Imported reports and both Studio report storage keys verified removed.');
      }
    }
    setPending(undefined);
  };
  const storedBytes = route.page !== 'settings' ? 0 : (() => { try { return bytesOf(store.getItem(REPORTS_KEY) ?? ''); } catch { return 0; } })();
  const openImport = () => { setImportErrors([]); setImportOpen(true); setMenuOpen(false); setPaletteOpen(false); };
  const menuLinks = [...navItems, ...utilityItems];
  const paletteMatches = menuLinks.filter((item) => item.label.toLowerCase().includes(paletteQuery.toLowerCase()));
  const findingMatches = paletteOpen && paletteQuery.trim().length > 1 && activeReport
    ? activeReport.data.findings.filter((f) => `${f.title} ${f.finding_id}`.toLowerCase().includes(paletteQuery.toLowerCase())).slice(0, 8) : [];

  return <div className="charon-root min-h-screen flex flex-col" data-theme={resolvedTheme} data-density={prefs.density} data-motion={prefs.motion}>
    <a href="#main-content" className="ch-skip-link" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to main content</a>
    <input ref={fileInput} type="file" accept=".json,application/json" aria-label="Select report JSON file" className="sr-only" tabIndex={-1}
      onChange={(e) => { const file = e.currentTarget.files?.[0]; if (file) void importFile(file); e.currentTarget.value = ''; }} />
    <header className="sticky top-0 z-30 min-h-14 border-b flex items-center justify-between gap-2 px-3 sm:px-5"
      style={{ backgroundColor: 'var(--ch-bg-surface)', borderColor: 'var(--ch-rule-default)', backdropFilter: 'blur(8px)' }}>
      <div className="flex items-center gap-2 min-w-0">
        <button type="button" onClick={() => setMenuOpen(true)} className="md:hidden ch-btn-ghost p-2 min-w-10 min-h-10" aria-label="Open navigation menu"><Menu size={19} aria-hidden="true" /></button>
        <button type="button" onClick={() => go('start')} className="flex items-center gap-2 text-left shrink-0 min-h-10" aria-label="CHARON Studio home"><CharonMark size={23} /><span className="font-semibold tracking-[0.06em] text-sm">CHARON</span></button>
        <nav aria-label="Primary" className="hidden md:flex items-center gap-0.5 ml-2 pl-2 border-l" style={{ borderColor: 'var(--ch-rule-subtle)' }}>
          {navItems.map(({ page, label }) => <button key={page} type="button" onClick={() => go(page)} aria-current={route.page === page ? 'page' : undefined}
            className="px-2.5 lg:px-3 py-2 text-[11px] lg:text-xs font-medium relative min-h-10"
            style={{ color: route.page === page ? 'var(--ch-forest)' : 'var(--ch-text-secondary)' }}>{label}{route.page === page && <span className="absolute bottom-0 left-2 right-2 h-[2px]" style={{ backgroundColor: 'var(--ch-forest)' }} aria-hidden="true" />}</button>)}
        </nav>
      </div>
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button type="button" onClick={() => { setPaletteQuery(''); setPaletteOpen(true); }} className="hidden lg:inline-flex items-center gap-1 px-2 py-1.5 ch-btn-outline min-h-9 text-xs" aria-label="Open quick navigation"><Search size={14} aria-hidden="true" /> Search <span className="charon-mono text-[10px]">⌘K</span></button>
        <button type="button" onClick={openImport} className="ch-btn-ghost p-2 min-w-10 min-h-10" aria-label="Import report" title="Import report"><Upload size={17} aria-hidden="true" /></button>
        <button type="button" onClick={() => updatePrefs({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })} className="ch-btn-ghost p-2 min-w-10 min-h-10" aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {resolvedTheme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}</button>
        <button type="button" onClick={() => go('help')} className="hidden sm:block ch-btn-ghost p-2 min-w-10 min-h-10" aria-label="Help"><HelpCircle size={17} aria-hidden="true" /></button>
        <button type="button" onClick={() => go('settings')} className="hidden sm:block ch-btn-ghost p-2 min-w-10 min-h-10" aria-label="Settings"><Settings size={17} aria-hidden="true" /></button>
      </div>
    </header>
    {reportPages.includes(route.page) && activeReport && <div className={`border-b px-4 sm:px-6 py-2 flex items-center gap-2 sm:gap-3 flex-wrap ${activeReport.source === 'sample' ? 'ch-sample-stripe' : ''}`}
      style={{ backgroundColor: 'var(--ch-bg-subtle)', borderColor: 'var(--ch-rule-subtle)' }}>
      <label htmlFor="active-report" className="text-xs font-medium">Active report</label>
      <select id="active-report" value={activeReport.key} onChange={(e) => go(route.page, { report: e.target.value })} className="ch-input px-2.5 py-1.5 text-xs max-w-[min(100%,350px)] min-h-9">
        {allReports.map((r) => <option key={r.key} value={r.key}>{r.label}{r.source === 'sample' ? ' [SAMPLE]' : ''}</option>)}
      </select><ReportBadge report={activeReport} state={getSaveState(activeReport)} />
    </div>}
    {storageError && <div className="px-4 py-2 text-xs border-b" role="alert" style={{ color: 'var(--ch-sev-high)', borderColor: 'var(--ch-sev-high-rule)', backgroundColor: 'var(--ch-sev-high-bg)' }}>
      <AlertTriangle size={14} className="inline mr-1" aria-hidden="true" /> {storageError}
    </div>}
    <main id="main-content" tabIndex={-1} className="flex-1 min-w-0">
      {reportPages.includes(route.page) && !activeReport ? <div className="max-w-[900px] mx-auto px-4 py-12"><EmptyState icon={FileText} title="Report not available" description={`The link points to a report not loaded in this browser: ${activeKey}. Nothing has been substituted for it.`}><button type="button" onClick={() => go('reports')} className="ch-btn-primary px-3 py-2 min-h-11">Open Reports</button></EmptyState></div>
        : route.page === 'start' ? <StartScreen onSample={() => go('overview', { report: sampleReports[0]?.key })} onImport={openImport} onFile={(file) => void importFile(file)} onHelp={() => go('help')} savedCount={savedKeys.size} onResume={() => go('overview', { report: reports.find((r) => savedKeys.has(r.key))?.key })} />
          : route.page === 'overview' && activeReport ? <OverviewScreen report={activeReport} saveState={getSaveState(activeReport)} onFindings={() => go('findings')} onInspect={(f) => inspect(f)} onPolicies={() => go('policies')} onOwnership={() => go('ownership')} onNotify={notify} />
            : route.page === 'findings' && activeReport ? <FindingsScreen key={activeReport.key} report={activeReport} selectedId={route.finding} selectedIndex={route.findingIndex} onSelect={(f, mobile) => inspect(f, activeReport.key, mobile)} onNotify={notify} mobileOpen={mobileInspectorOpen} onCloseMobile={() => setMobileInspectorOpen(false)} defaultTech={prefs.defaultShowTechDetails} modalActive={importOpen || menuOpen || paletteOpen || Boolean(pending) || mobileInspectorOpen} />
              : route.page === 'policies' && activeReport ? <PoliciesScreen key={activeReport.key} report={activeReport} onInspect={(f) => inspect(f)} />
                : route.page === 'ownership' && activeReport ? <OwnershipScreen key={activeReport.key} report={activeReport} onInspect={(f) => inspect(f)} />
                  : route.page === 'compare' ? <CompareScreen reports={allReports} baselineKey={baselineKey} currentKey={currentKey} onSetBaseline={(key) => go('compare', { baseline: key })} onSetCurrent={(key) => go('compare', { current: key })} onInspect={(f, key) => inspect(f, key)} getSaveState={getSaveState} />
                    : route.page === 'reports' ? <ReportsScreen reports={allReports} activeKey={activeKey} getSaveState={getSaveState} onOpen={(key) => go('overview', { report: key })} onImport={openImport} onDelete={(report) => setPending({ kind: 'delete', report })} onClear={() => setPending({ kind: 'clear' })} onNotify={notify} warnings={readWarnings} legacyPresent={legacyPresent} />
                      : route.page === 'help' ? <HelpScreen onImport={openImport} onReports={() => go('reports')} />
                        : route.page === 'settings' ? <SettingsScreen prefs={prefs} onUpdate={updatePrefs} onPersistence={setPersistence} onClear={() => setPending({ kind: 'clear' })} onRemoveLegacy={() => setPending({ kind: 'legacy' })}
                          onReset={() => { updatePrefs({ ...DEFAULT_PREFS, persistReports: prefs.persistReports }); notify('Display preferences reset; report-saving choice retained.'); }}
                          importedCount={reports.length} savedCount={savedKeys.size} legacyPresent={legacyPresent} storageBytes={storedBytes} storageError={storageError} />
                          : <AboutScreen />}
    </main>
    <footer className="border-t px-4 sm:px-6 py-3 text-[11px] charon-mono flex flex-wrap justify-between gap-2" style={{ borderColor: 'var(--ch-rule-default)', color: 'var(--ch-text-muted)', backgroundColor: 'var(--ch-bg-solid)' }}>
      <span>CHARON Studio · passive report reader · local only</span><span className="inline-flex items-center gap-3"><span>{reports.length} imported in session · report saving {prefs.persistReports ? 'opted in' : 'off'}</span><button type="button" onClick={() => go('about')} className="underline min-h-7">About</button></span>
    </footer>
    <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Navigate CHARON Studio"><nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-2">
      {menuLinks.map(({ page, label, icon: Icon }) => <button key={page} type="button" onClick={() => go(page)} aria-current={route.page === page ? 'page' : undefined} className="ch-btn-outline px-3 py-3 text-xs min-h-11 inline-flex items-center gap-2 text-left"><Icon size={16} aria-hidden="true" /> {label}</button>)}
      <button type="button" onClick={openImport} className="ch-btn-primary px-3 py-3 text-xs min-h-11 inline-flex items-center gap-2"><Upload size={16} aria-hidden="true" /> Import report</button>
    </nav></Dialog>
    <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Quick navigation">
      <label className="block text-xs space-y-1">Search screens and active findings<input ref={paletteInput} value={paletteQuery} onChange={(e) => setPaletteQuery(e.target.value)} className="ch-input w-full px-3 py-2 min-h-11 block" placeholder="Type a screen or finding…" /></label>
      <div className="space-y-1 max-h-72 overflow-y-auto">{paletteMatches.map(({ page, label, icon: Icon }) => <button key={page} type="button" onClick={() => go(page)} className="ch-btn-ghost px-3 py-2 min-h-10 w-full text-left inline-flex items-center gap-2"><Icon size={15} aria-hidden="true" />{label}</button>)}
        {findingMatches.map((f, i) => <button key={`${f.finding_id}-${i}`} type="button" onClick={() => inspect(f)} className="ch-btn-ghost px-3 py-2 min-h-10 w-full text-left break-all"><Search size={14} className="inline mr-2" aria-hidden="true" />{f.title} · {f.finding_id}</button>)}
        {!paletteMatches.length && !findingMatches.length && <p className="text-xs">No matching destinations.</p>}</div>
    </Dialog>
    <Dialog open={importOpen} onClose={() => { readGeneration.current++; setImportOpen(false); setPaste(''); setImportErrors([]); }} title="Import a CHARON v2 report">
      <p className="text-xs" style={{ color: 'var(--ch-text-secondary)' }}>Local only. JSON up to {formatBytes(MAX_IMPORT_BYTES)}; imported reports are session-only unless saving is explicitly enabled in Settings. Source text is preserved for original JSON export.</p>
      <button type="button" onClick={() => fileInput.current?.click()} className="ch-btn-primary px-4 py-2 min-h-11 inline-flex items-center gap-2 text-xs font-semibold"><Upload size={16} aria-hidden="true" /> Choose JSON file</button>
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ch-text-muted)' }}><span className="h-px flex-1" style={{ backgroundColor: 'var(--ch-rule-subtle)' }} /> OR PASTE JSON <span className="h-px flex-1" style={{ backgroundColor: 'var(--ch-rule-subtle)' }} /></div>
      <label className="block text-xs space-y-1">Report JSON<textarea value={paste} onChange={(e) => setPaste(e.target.value)} className="ch-input w-full px-3 py-2 min-h-[130px] charon-mono text-xs block" placeholder="{ &quot;schema_version&quot;: &quot;2&quot;, ... }" spellCheck={false} /></label>
      <button type="button" onClick={() => importText(paste, 'Pasted JSON')} className="ch-btn-outline px-4 py-2 min-h-11 text-xs font-semibold" disabled={!paste.trim()}>Validate & import pasted JSON</button>
      {importErrors.length > 0 && <div role="alert" className="p-3 border text-xs" style={{ backgroundColor: 'var(--ch-sev-high-bg)', borderColor: 'var(--ch-sev-high-rule)' }}><p className="font-semibold">Import rejected · {importErrors.length} validation {importErrors.length === 1 ? 'issue' : 'issues'}</p><ul className="list-disc pl-5 mt-1 space-y-1 break-all">{importErrors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
    </Dialog>
    <ConfirmDialog open={Boolean(pending)} onClose={() => setPending(undefined)} onConfirm={confirmPending}
      title={pending?.kind === 'delete' ? 'Remove this report?' : pending?.kind === 'legacy' ? 'Remove older browser data?' : 'Clear all imported reports?'}
      description={pending?.kind === 'delete'
        ? `Remove ${pending.report.label} from this session and any matching saved/legacy records? This is permanent; export the original JSON first.`
        : pending?.kind === 'legacy' ? 'Permanently remove the old prototype report storage key, including any incompatible entries. Compatible reports already in memory stay for this session; new storage is not affected.'
          : 'Permanently remove all imported reports from this session and both Studio report storage keys, including older incompatible entries. Samples and display preferences remain. Export originals first.'}
      action={pending?.kind === 'delete' ? 'Remove report' : pending?.kind === 'legacy' ? 'Remove legacy data' : 'Clear all imports'} />
    {toast && <div role="status" className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-40 border p-3 text-xs" style={{ color: 'var(--ch-text-primary)', backgroundColor: 'var(--ch-bg-elevated)', borderColor: 'var(--ch-rule-strong)', boxShadow: 'var(--ch-overlay-shadow)' }}>{toast}</div>}
  </div>;
}
