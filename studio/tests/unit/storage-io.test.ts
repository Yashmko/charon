import { beforeEach, describe, expect, it } from 'vitest';
import { csvCell, findingsCsv, safeFilename } from '../../src/core/io';
import { parseRoute, routeHash } from '../../src/core/navigation';
import { sampleReports } from '../../src/samples';
import { DEFAULT_PREFS, LEGACY_PREFS_KEY, LEGACY_REPORTS_KEY, PREFS_KEY, REPORTS_KEY, deleteStoredReport, loadPreferences, loadReports, saveReports, verifiedRemove, verifiedWrite } from '../../src/core/storage';
import { validateReportText } from '../../src/core/report';

const fixture = sampleReports[0];
if (!fixture) throw new Error('Sample missing');
const result = validateReportText(fixture.rawText, 'import.json');
if (!result.ok) throw new Error('Sample invalid');
const imported = result.report;
beforeEach(() => localStorage.clear());

describe('opt-in and preservation of browser data', () => {
  it('defaults report persistence off even when old prototype default said true', () => {
    localStorage.setItem(LEGACY_PREFS_KEY, JSON.stringify({ theme: 'dark', density: 'compact', persistReports: true }));
    const { prefs, warning } = loadPreferences(localStorage);
    expect(prefs).toEqual({ ...DEFAULT_PREFS, theme: 'dark', density: 'compact' });
    expect(warning).toMatch(/remains off/);
    expect(localStorage.getItem(LEGACY_PREFS_KEY)).not.toBeNull();
    expect(localStorage.getItem(PREFS_KEY)).toBeNull();
  });
  it('loads compatible legacy reports without rewriting or deleting old entries', () => {
    const value = JSON.stringify([{ raw: imported.data, sourceLabel: 'older.json' }, { raw: { nope: true }, sourceLabel: 'incompatible.json' }]);
    localStorage.setItem(LEGACY_REPORTS_KEY, value);
    const loaded = loadReports(localStorage);
    expect(loaded.legacyPresent).toBe(true);
    expect(loaded.reports).toHaveLength(1);
    expect(loaded.legacyKeys.size).toBe(1);
    expect(loaded.reports[0]?.originalTextExact).toBe(false);
    expect(loaded.reports[0]?.warnings.join(' ')).toMatch(/reconstructed/);
    expect(loaded.savedKeys.size).toBe(0);
    expect(loaded.warnings.join(' ')).toMatch(/not compatible/);
    expect(localStorage.getItem(LEGACY_REPORTS_KEY)).toBe(value);
    expect(localStorage.getItem(REPORTS_KEY)).toBeNull();
  });
  it('verifies writes/removals and reports simulated failures instead of claiming success', () => {
    expect(verifiedWrite(localStorage, 'x', 'y').ok).toBe(true);
    expect(verifiedRemove(localStorage, 'x').ok).toBe(true);
    const bad = { getItem: () => 'wrong', setItem: () => undefined, removeItem: () => undefined };
    expect(verifiedWrite(bad, 'x', 'y').ok).toBe(false);
    expect(verifiedRemove(bad, 'x').ok).toBe(false);
    const blocked = { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); }, removeItem: () => { throw Error('blocked'); } };
    expect(saveReports(blocked, [imported]).ok).toBe(false);
    expect(verifiedRemove(blocked, REPORTS_KEY).ok).toBe(false);
  });
  it('saves original text only when explicitly called, then deletes one matching report without losing other legacy entries', () => {
    expect(saveReports(localStorage, [imported]).ok).toBe(true);
    expect(JSON.parse(localStorage.getItem(REPORTS_KEY) ?? '[]')[0].rawText).toBe(imported.rawText);
    const legacy = JSON.stringify([{ raw: imported.rawText, sourceLabel: 'old.json' }, { raw: { invalid: true }, sourceLabel: 'keep.json' }]);
    localStorage.setItem(LEGACY_REPORTS_KEY, legacy);
    expect(deleteStoredReport(localStorage, imported.rawText).ok).toBe(true);
    expect(localStorage.getItem(REPORTS_KEY)).toBeNull();
    expect(localStorage.getItem(LEGACY_REPORTS_KEY)).toContain('keep.json');
    expect(localStorage.getItem(LEGACY_REPORTS_KEY)).not.toContain('old.json');
  });
});

describe('local exports and navigation', () => {
  it('protects spreadsheet formulas even after whitespace, tabs, and control characters', () => {
    for (const value of ['=HYPERLINK("x")', '+1', '-2', '@SUM(1)', '\t=cmd', '\n  @cmd', '\0=cmd']) {
      expect(csvCell(value).startsWith('"\'')).toBe(true);
    }
    expect(csvCell('normal')).toBe('"normal"');
    expect(csvCell('a"b')).toBe('"a""b"');
    const altered = { ...imported, data: structuredClone(imported.data) };
    altered.data.findings[0]!.title = '=HYPERLINK("https://bad.test","click")';
    expect(findingsCsv(altered)).toContain("'=HYPERLINK");
    expect(safeFilename('../../=some name.json')).not.toMatch(/[\\/]/);
  });
  it('round-trips route parameters and handles unknown paths safely', () => {
    const route = { page: 'findings' as const, report: 'local-1', finding: 'sha256:a/b?&', findingIndex: 3 };
    expect(parseRoute(routeHash(route))).toEqual(route);
    expect(parseRoute('#/unknown?f=untrusted').page).toBe('start');
  });
});

it('preserves unreadable current records on opt-in and later imports', () => {
  for (const raw of ['invalid', '[{"unknown":true}]']) {
    localStorage.setItem(REPORTS_KEY, raw);
    expect(saveReports(localStorage, []).ok).toBe(false);
    expect(saveReports(localStorage, [imported]).ok).toBe(false);
    expect(localStorage.getItem(REPORTS_KEY)).toBe(raw);
  }
});
