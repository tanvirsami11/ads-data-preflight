import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('Ads Data Preflight UI Workflows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:http://localhost/mock-report');
    globalThis.URL.revokeObjectURL = vi.fn();
  });

  it('runs clean sample, broken sample, mode switching, row drawer inspection, exports, and reset', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Validate Google Ads conversion files before uploading/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Run preflight/i })).toBeDisabled();

    // Load Clean Sample
    await user.click(screen.getByRole('button', { name: /Try clean sample/i }));
    expect(within(screen.getByTestId('kpi-total-records')).getByText('5')).toBeInTheDocument();
    expect(within(screen.getByTestId('kpi-errors')).getByText('0')).toBeInTheDocument();
    expect(within(screen.getByTestId('kpi-ready')).getByText('5')).toBeInTheDocument();

    // Load Broken Sample
    await user.click(screen.getByRole('button', { name: /Try sample with issues/i }));
    expect(within(screen.getByTestId('kpi-total-records')).getByText('7')).toBeInTheDocument();
    expect(within(screen.getByTestId('kpi-duplicates')).getByText('1')).toBeInTheDocument();

    // Switch workflow to Enhanced Conversions for Leads
    await user.click(screen.getByTestId('workflow-option-ENHANCED_CONVERSIONS_FOR_LEADS'));
    expect(
      screen.getByLabelText(/Customer identifier encoding/i)
    ).toBeInTheDocument();

    // Open Row #2 detail drawer and inspect redacted diagnostics
    await user.click(screen.getByRole('button', { name: /Inspect diagnostics for row 2/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Ambiguous numeric slash date/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Phone number missing leading "\+" for E\.164/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Close row details/i }));

    // Trigger CSV & JSON diagnostic exports
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: /Download findings CSV/i }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /Download findings JSON/i }));
    expect(clickSpy).toHaveBeenCalledTimes(2);

    // Reset workspace
    await user.click(screen.getAllByRole('button', { name: /^Reset/i })[0]);
    expect(screen.queryByTestId('kpi-total-records')).not.toBeInTheDocument();
  });

  it('validates uploaded custom CSV with fallback timezone selection', async () => {
    const user = userEvent.setup();
    render(<App />);

    const file = new File(
      ['gclid,conversion_event_time\nCjwKCustomUploadClick0001,2026-10-20T15:00:00'],
      'missing-tz.csv',
      { type: 'text/csv' }
    );
    await user.upload(screen.getByTestId('conversion-file-input'), file);
    expect(await screen.findByText('missing-tz.csv')).toBeInTheDocument();

    // Run without fallback timezone -> 1 blocking error
    await user.click(screen.getByRole('button', { name: /Run preflight/i }));
    expect(await screen.findByTestId('kpi-errors')).toHaveTextContent('1');

    // Select UTC-05:00 fallback timezone and re-run -> 0 blocking errors, 1 warning
    await user.selectOptions(
      screen.getByLabelText(/Fallback timezone/i),
      '-05:00'
    );
    await user.click(screen.getByRole('button', { name: /Run preflight/i }));
    expect(await screen.findByTestId('kpi-errors')).toHaveTextContent('0');
    expect(screen.getByTestId('kpi-warnings')).toHaveTextContent('1');
  });

  it('clears stale table filter and search query when switching between datasets or samples', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Try sample with issues/i }));
    await user.click(screen.getByRole('button', { name: /With errors/i }));
    await user.type(
      screen.getByLabelText(/Search row diagnostics/i),
      'CLICK_ID_SCIENTIFIC_NOTATION'
    );
    expect(screen.getAllByRole('row')).toHaveLength(2); // 1 header + 1 matching error row

    // Switch directly to Clean sample without clicking Reset
    await user.click(screen.getByRole('button', { name: /Try clean sample/i }));
    expect(
      screen.queryByText(/No conversion records match the selected filter or search query/i)
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Search row diagnostics/i)).toHaveValue('');
    expect(screen.getAllByRole('row')).toHaveLength(6); // 1 header + all 5 clean rows
  });
});
