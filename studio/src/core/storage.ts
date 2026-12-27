import { validateReportText, type ReportRecord } from './report';

/** Older prototype keys are read-only until the user explicitly requests removal. */
export const LEGACY_REPORTS_KEY = 'charon_studio_imported_reports_v2';
export const LEGACY_PREFS_KEY = 'charon_studio_prefs_v3';
export const REPORTS_KEY = 'charon.studio.reports.v1';
export const PREFS_KEY = 'charon.studio.prefs.v1';

export interface Preferences {
  theme: 'light' | 'dark' | 'system';
  density: 'comfortable' | 'compact';
  motion: 'system' | 'reduce' | 'allow';
  defaultShowTechDetails: boolean;
  persistReports: boolean;
}
export const DEFAULT_PREFS: Preferences = {
  theme: 'light', density: 'comfortable', motion: 'system',
  defaultShowTechDetails: false, persistReports: false,
};
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function verifiedWrite(store: StoragePort, key: string, value: string): { ok: boolean; error?: string } {
  try {
    store.setItem(key, value);
    if (store.getItem(key) !== value) return { ok: false, error: 'Browser storage did not return the written data.' };
    return { ok: true };
  } catch { return { ok: false, error: 'Browser storage blocked or full; data remains available only in this session.' }; }
}
export function verifiedRemove(store: StoragePort, key: string): { ok: boolean; error?: string } {
  try {
    store.removeItem(key);
    if (store.getItem(key) !== null) return { ok: false, error: 'Browser storage did not confirm deletion. Data may still be stored.' };
    return { ok: true };
  } catch { return { ok: false, error: 'Browser storage blocked deletion. Data may still be stored.' }; }
}
export function saveReports(store: StoragePort, reports: ReportRecord[]): { ok: boolean; error?: string } {
  const imports = reports.filter((r) => r.source === 'imported');
  // Refuse to overwrite unreadable records or data absent from this workspace.
  try {
    const raw = store.getItem(REPORTS_KEY);
    if (raw !== null) {
      const existing: unknown = JSON.parse(raw);
      const texts = new Set(imports.map((report) => report.rawText));
      if (!Array.isArray(existing) || existing.some((item: unknown) =>
        !object(item) || typeof item.rawText !== 'string' || !texts.has(item.rawText))) {
        return { ok: false, error: 'Unrecognized saved data. Review storage before replacing it.' };
      }
    }
  } catch { return { ok: false, error: 'Could not read existing reports. Storage was left untouched.' }; }
  if (!imports.length) return verifiedRemove(store, REPORTS_KEY);
  return verifiedWrite(store, REPORTS_KEY, JSON.stringify(imports.map(({ label, rawText, originalTextExact }) => ({ label, rawText, originalTextExact }))));
}
export function savePreferences(store: StoragePort, prefs: Preferences): { ok: boolean; error?: string } {
  return verifiedWrite(store, PREFS_KEY, JSON.stringify(prefs));
}
export function loadPreferences(store: StoragePort): { prefs: Preferences; warning?: string } {
  try {
    const current = store.getItem(PREFS_KEY);
    const legacy = store.getItem(LEGACY_PREFS_KEY);
    const candidate: unknown = JSON.parse(current ?? legacy ?? 'null') as unknown;
    if (!object(candidate)) return { prefs: DEFAULT_PREFS };
    const theme = candidate.theme;
    const density = candidate.density;
    const motion = candidate.motion;
    const prefs: Preferences = {
      theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : DEFAULT_PREFS.theme,
      density: density === 'compact' ? 'compact' : DEFAULT_PREFS.density,
      motion: motion === 'allow' || motion === 'reduce' ? motion : DEFAULT_PREFS.motion,
      defaultShowTechDetails: candidate.defaultShowTechDetails === true,
      // Prototype defaulted to true without consent. Do not assume its setting grants new consent.
      persistReports: current !== null && candidate.persistReports === true,
    };
    return { prefs, warning: !current && legacy ? 'Older display preferences were read; report saving remains off until explicitly enabled.' : undefined };
  } catch { return { prefs: DEFAULT_PREFS, warning: 'Preferences could not be read; prior browser data was not modified.' }; }
}

export interface LoadedReports {
  reports: ReportRecord[];
  savedKeys: Set<string>;
  legacyKeys: Set<string>;
  legacyPresent: boolean;
  warnings: string[];
}
export function loadReports(store: StoragePort): LoadedReports {
  const reports: ReportRecord[] = [];
  const savedKeys = new Set<string>();
  const legacyKeys = new Set<string>();
  const warnings: string[] = [];
  let legacyPresent = false;
  for (const [key, legacy] of [[REPORTS_KEY, false], [LEGACY_REPORTS_KEY, true]] as const) {
    try {
      const raw = store.getItem(key);
      if (raw === null) continue;
      if (legacy) legacyPresent = true;
      const items: unknown = JSON.parse(raw) as unknown;
      if (!Array.isArray(items)) throw new Error('not an array');
      for (const item of items as unknown[]) {
        if (!object(item)) { warnings.push(`A ${legacy ? 'legacy' : 'saved'} entry is unreadable; browser data was left untouched.`); continue; }
        const input = legacy ? item.raw : item.rawText;
        const text = typeof input === 'string' ? input : input === undefined ? '' : JSON.stringify(input);
        const label = typeof (legacy ? item.sourceLabel : item.label) === 'string'
          ? String(legacy ? item.sourceLabel : item.label) : 'Saved on this device';
        const result = validateReportText(text, label);
        if (!result.ok) { warnings.push(`A ${legacy ? 'legacy' : 'saved'} entry is not compatible with producer report v2; it was not deleted.`); continue; }
        if (typeof input !== 'string' || item.originalTextExact === false) {
          result.report.originalTextExact = false;
          result.report.warnings.push('Source text was not retained by older browser storage; JSON export is reconstructed from stored data.');
        }
        const existing = reports.find((r) => r.key === result.report.key);
        if (existing) {
          if (existing.rawText !== text) warnings.push('Two stored reports have the same local fingerprint; one could not be shown. Data was not deleted.');
          if (existing.rawText === text) (legacy ? legacyKeys : savedKeys).add(existing.key);
          continue;
        }
        reports.push(result.report);
        (legacy ? legacyKeys : savedKeys).add(result.report.key);
      }
    } catch { warnings.push(`Could not read ${legacy ? 'legacy' : 'saved'} report data; it was not modified.`); }
  }
  if (legacyPresent) warnings.push('Older browser report data was found. Compatible entries are shown; the old storage key remains until you explicitly remove its reports in Settings.');
  return { reports, savedKeys, legacyKeys, legacyPresent, warnings };
}

/** Explicit single-report deletion removes matching records from both storage versions, verifying each step. */
export function deleteStoredReport(store: StoragePort, text: string): { ok: boolean; error?: string } {
  for (const [key, legacy] of [[REPORTS_KEY, false], [LEGACY_REPORTS_KEY, true]] as const) {
    let current: string | null;
    try { current = store.getItem(key); }
    catch { return { ok: false, error: 'Could not check browser storage before deletion. Nothing else was removed.' }; }
    if (current === null) continue;
    let items: unknown;
    try { items = JSON.parse(current) as unknown; }
    catch { return { ok: false, error: 'Stored report data is unreadable; no deletion was performed.' }; }
    if (!Array.isArray(items)) return { ok: false, error: 'Stored report data is not a list; no deletion was performed.' };
    const rest = (items as unknown[]).filter((item) => {
      if (!object(item)) return true;
      const value = legacy ? item.raw : item.rawText;
      return (typeof value === 'string' ? value : JSON.stringify(value)) !== text;
    });
    if (rest.length === items.length) continue;
    const result = rest.length ? verifiedWrite(store, key, JSON.stringify(rest)) : verifiedRemove(store, key);
    if (!result.ok) return result;
  }
  return { ok: true };
}
