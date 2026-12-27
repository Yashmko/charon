import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App';
import { sampleReports } from '../../src/samples';

beforeEach(() => { localStorage.clear(); window.history.replaceState(null, '', '/#/start'); });

describe('application workflows', () => {
  it('opens samples with conspicuous labeling and real producer evidence tabs', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Explore sample report' }));
    expect(screen.getByRole('heading', { name: /SAMPLE · Local synthetic fixture/i })).toBeInTheDocument();
    expect(screen.getAllByText('SYNTHETIC SAMPLE').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Findings' }));
    expect(screen.getByRole('heading', { name: 'Finding index & evidence' })).toBeInTheDocument();
    const inspector = screen.getByRole('article', { name: /Finding inspector/ });
    expect(within(inspector).getByRole('tab', { name: 'Evidence' })).toHaveAttribute('aria-selected', 'true');
    await user.click(within(inspector).getByRole('tab', { name: 'Trace IDs' }));
    expect(within(inspector).getByText(/Ordered references to pipeline artifacts/i)).toBeInTheDocument();
    await user.click(within(inspector).getByRole('tab', { name: 'Differences' }));
    expect(within(inspector).getByText(/Neither side is automatically a policy expectation/i)).toBeInTheDocument();
  });
  it('rejects incompatible pasted JSON and opens valid input without saving by default', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByRole('button', { name: 'Import report' })[0]!);
    const dialog = screen.getByRole('dialog', { name: 'Import a CHARON v2 report' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Report JSON' }), { target: { value: '{"schema_version":"2"}' } });
    await user.click(within(dialog).getByRole('button', { name: 'Validate & import pasted JSON' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/mode|finding_count|ownership/);
    const raw = sampleReports[0]?.rawText;
    if (!raw) throw Error('Sample absent');
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Report JSON' }), { target: { value: raw } });
    await user.click(within(dialog).getByRole('button', { name: 'Validate & import pasted JSON' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Pasted JSON' })).toBeInTheDocument());
    expect(localStorage.getItem('charon.studio.reports.v1')).toBeNull();
    expect(screen.getAllByText('Temporary · not saved').length).toBeGreaterThan(0);
  });
  it('renders hostile text as text, not HTML', async () => {
    const user = userEvent.setup();
    const raw = structuredClone(sampleReports[0]?.data);
    if (!raw) throw Error('Sample absent');
    raw.findings[0]!.title = '<img src=x onerror=alert(1)> + malicious title';
    render(<App />);
    await user.click(screen.getAllByRole('button', { name: 'Import report' })[0]!);
    fireEvent.change(screen.getByRole('textbox', { name: 'Report JSON' }), { target: { value: JSON.stringify(raw) } });
    await user.click(screen.getByRole('button', { name: 'Validate & import pasted JSON' }));
    expect(screen.getAllByText(/<img src=x onerror=alert\(1\)>/).length).toBeGreaterThan(0);
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
  it('requires explicit storage opt-in and confirms destructive actions', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const saving = screen.getByRole('checkbox', { name: /Save imported reports on this device/i });
    expect(saving).not.toBeChecked();
    await user.click(saving);
    expect(saving).toBeChecked();
    expect(localStorage.getItem('charon.studio.prefs.v1')).toContain('"persistReports":true');
    await user.click(saving);
    expect(saving).not.toBeChecked();
    expect(localStorage.getItem('charon.studio.reports.v1')).toBeNull();
    expect(screen.getByText(/report saving off/i)).toBeInTheDocument();
  });
  it('separates enriched advisory annotations and nested suppression summaries from evidence', async () => {
    const user = userEvent.setup();
    const data = structuredClone(sampleReports[1]?.data);
    if (!data?.policy_declarations?.[0] || !data.findings[0]) throw Error('Sample absent');
    data.mode = 'enriched';
    data.findings[0].annotations = [{ target_ref: 'sample-ref', kind: 'review', content: 'Synthetic advisory only', disagrees_with_evidence: true }];
    data.policy_declarations[0].suppressed_findings = [{ finding_id: 'sample-suppressed', rule_id: 'sample-rule', classification: 'API1', classification_scope: 'owasp-api-security-top-10-2023' }];
    render(<App />);
    await user.click(screen.getAllByRole('button', { name: 'Import report' })[0]!);
    fireEvent.change(screen.getByRole('textbox', { name: 'Report JSON' }), { target: { value: JSON.stringify(data) } });
    await user.click(screen.getByRole('button', { name: 'Validate & import pasted JSON' }));
    await user.click(screen.getByRole('button', { name: 'Findings' }));
    expect(screen.getByText('Synthetic advisory only')).toBeInTheDocument();
    expect(screen.getByText(/Flagged as disagreeing with evidence/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Policies' }));
    expect(screen.getByText(/sample-suppressed/)).toBeInTheDocument();
    expect(screen.getByText(/Summary only; not an active finding/)).toBeInTheDocument();
  });
  it('shows same-count policy changes on compare without claiming fixed', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Compare' }));
    expect(screen.getByText(/Recorded policy content changed/)).toBeInTheDocument();
    expect(screen.getByText(/not proof of a fix/i)).toBeInTheDocument();
  });
});
