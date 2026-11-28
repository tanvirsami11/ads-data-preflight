import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Papa from 'papaparse';

const SCREENSHOT_DIR =
  process.env.ADS_QA_SCREENSHOT_DIR ||
  path.join(os.tmpdir(), 'ads-data-preflight-e2e-screenshots');

async function readDownloadedFile(download: import('@playwright/test').Download): Promise<string> {
  const filePath = await download.path();
  if (!filePath) throw new Error('Missing download path');
  const raw = await fs.readFile(filePath, 'utf-8');
  return raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
}

test.describe('Ads Data Preflight — Complete Chromium E2E Verification', () => {
  test('1, 2, 5, 8, 9, 12: Clean sample, broken sample, workflow switching, drawer inspection, CSV/JSON downloads, and reset', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Validate Google Ads conversion files before uploading.',
      })
    ).toBeVisible();

    await expect(page.getByRole('button', { name: 'Run preflight' })).toBeDisabled();

    // 1. Clean sample workflow
    await page.getByRole('button', { name: 'Try clean sample' }).click();
    await expect(page.getByTestId('kpi-total-records')).toContainText('5');
    await expect(page.getByTestId('kpi-errors')).toContainText('0');
    await expect(page.getByTestId('kpi-warnings')).toContainText('0');
    await expect(page.getByTestId('kpi-ready')).toContainText('5');
    await expect(page.getByTestId('kpi-duplicates')).toContainText('0');

    // 2. Broken sample workflow
    await page.getByRole('button', { name: 'Try sample with issues' }).click();
    await expect(page.getByTestId('kpi-total-records')).toContainText('7');
    await expect(page.getByTestId('kpi-duplicates')).toContainText('1');
    await expect(page.getByTestId('overall-readiness-banner')).toContainText(
      'Preflight blocked'
    );

    // 5. Switch import mode to Enhanced Conversions for Leads
    await page.getByTestId('workflow-option-ENHANCED_CONVERSIONS_FOR_LEADS').click();
    await expect(page.getByLabel('Customer identifier encoding')).toBeVisible();

    // 8. Detailed row inspection on Row #2 (slash date + non-E.164 phone)
    await page.getByRole('button', { name: 'Inspect diagnostics for row 2' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Ambiguous numeric slash date');
    await expect(drawer).toContainText('Phone number missing leading "+" for E.164');
    // Confirm customer email is redacted inside the drawer
    await expect(drawer).toContainText('ta***@fictional-b2b.example');
    await expect(drawer).not.toContainText('taylor.kim@fictional-b2b.example');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // 9. Diagnostic downloads (CSV & JSON)
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download findings CSV' }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toBe(
      'synthetic-problem-conversions-preflight-diagnostics.csv'
    );
    const csvText = await readDownloadedFile(csvDownload);
    const parsedCsv = Papa.parse<string[]>(csvText.trimEnd(), { header: false });
    expect(parsedCsv.data[0]).toContain('Rule Code');
    expect(parsedCsv.data.length).toBeGreaterThan(8);
    expect(csvText).not.toContain('taylor.kim@fictional-b2b.example');

    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download findings JSON' }).click(),
    ]);
    expect(jsonDownload.suggestedFilename()).toBe(
      'synthetic-problem-conversions-preflight-diagnostics.json'
    );
    const jsonText = await readDownloadedFile(jsonDownload);
    const parsedJson = JSON.parse(jsonText);
    expect(parsedJson.tool).toBe('Ads Data Preflight');
    expect(parsedJson.workflow).toBe('ENHANCED_CONVERSIONS_FOR_LEADS');
    expect(parsedJson.summary.totalRecords).toBe(7);
    expect(jsonText).not.toContain('taylor.kim@fictional-b2b.example');

    // 12. Stale filter/search cleared on sample switch, followed by Reset workspace
    await page.getByRole('button', { name: /With errors/i }).click();
    await page.getByLabel('Search row diagnostics').fill('CLICK_ID_SCIENTIFIC_NOTATION');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByRole('button', { name: 'Try clean sample' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await expect(page.getByLabel('Search row diagnostics')).toHaveValue('');

    await page.getByRole('button', { name: 'Reset workspace' }).click();
    await expect(page.getByTestId('kpi-total-records')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Run preflight' })).toBeDisabled();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('3, 4, 6, 7: Real synthetic CSV & TSV uploads, uncertain column mapping confirmation, and validation settings', async ({
    page,
  }) => {
    await page.goto('/');

    // 3. Synthetic CSV upload with UTF-8 BOM in Offline Conversion Import with uncertain column hints ("occurred_at", "deal_value", "curr")
    const syntheticCsv =
      '\uFEFF' +
      [
        'gclid,occurred_at,deal_value,curr',
        'CjwKSyntheticUploadRow0001,04/05/2026 13:45:00,299.95,USD',
        'CjwKSyntheticUploadRow0002,04/06/2026 09:10:00,150.00,USD',
      ].join('\r\n');

    await page.getByTestId('conversion-file-input').setInputFiles({
      name: 'agency-offline-batch.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(syntheticCsv, 'utf-8'),
    });

    await expect(page.getByText('agency-offline-batch.csv')).toBeVisible();
    await expect(page.getByTestId('uploaded-file-summary')).toContainText('CSV (Comma (,))');
    await expect(page.getByTestId('uploaded-file-summary')).toContainText('UTF-8 BOM stripped');

    // 6. Uncertain column hints ("occurred_at", "deal_value", "curr") require explicit confirmation and never collide on substrings
    await expect(page.getByRole('button', { name: 'Use "occurred_at"' })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Use "curr"' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Use "occurred_at"' }).click();
    await page.getByRole('button', { name: 'Use "deal_value"' }).click();
    await page.getByRole('button', { name: 'Use "curr"' }).click();

    // 7. Configure US slash dates + UTC-05:00 fallback timezone and run preflight
    await page
      .getByLabel('Expected timestamp / date convention')
      .selectOption('MM_DD_YYYY');
    await page
      .getByLabel('Fallback timezone (when rows omit timezone offset)')
      .selectOption('-05:00');
    await page.getByRole('button', { name: 'Run preflight' }).click();

    await expect(page.getByTestId('kpi-total-records')).toContainText('2');
    await expect(page.getByTestId('kpi-errors')).toContainText('0');
    await expect(page.getByTestId('kpi-warnings')).toContainText('2');

    // 4. Synthetic TSV upload in Enhanced Conversions for Leads (Pre-hashed SHA-256 mode)
    await page.getByTestId('workflow-option-ENHANCED_CONVERSIONS_FOR_LEADS').click();
    const shaA = 'a1b2c3d4'.repeat(8);
    const shaB = 'f0e1d2c3'.repeat(8);
    const syntheticTsv = [
      'hashed_email\tevent_timestamp\tevent_source',
      `${shaA}\t2026-10-21T10:00:00Z\tWEB`,
      `${shaB}\t2026-10-21T11:30:00Z\tPHONE`,
    ].join('\n');

    await page.getByTestId('conversion-file-input').setInputFiles({
      name: 'hashed-leads.tsv',
      mimeType: 'text/tab-separated-values',
      buffer: Buffer.from(syntheticTsv, 'utf-8'),
    });

    await expect(page.getByTestId('uploaded-file-summary')).toContainText('TSV (Tab (\\t))');
    await page.getByLabel('Customer identifier encoding').selectOption('PRE_HASHED_SHA256');
    await page.getByRole('button', { name: 'Run preflight' }).click();

    await expect(page.getByTestId('kpi-errors')).toContainText('0');
    await expect(page.getByTestId('kpi-ready')).toContainText('2');

    // UTF-16LE CSV upload must be rejected even though browser Blob.text() BOM-sniffs UTF-16
    await page.getByTestId('conversion-file-input').setInputFiles({
      name: 'excel-unicode-utf16le.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from([0xff, 0xfe, 0x67, 0x00, 0x63, 0x00, 0x6c, 0x00, 0x69, 0x00, 0x64, 0x00]),
    });
    await expect(page.getByRole('alert')).toContainText('Binary or UTF-16 encoding detected');
  });

  test('11: Privacy & network inspection — zero outbound leaks, zero storage writes, zero console PII', async ({
    page,
  }) => {
    const EMAIL_CANARY = 'canary.secret.lead991@synthetic-privacy.example';
    const PHONE_CANARY = '+14155550199';
    const GCLID_CANARY = 'CjwKCanarySecretClickToken99887766';

    const requests: { url: string; method: string; body: string }[] = [];
    const logs: string[] = [];

    page.on('request', (req) => {
      requests.push({
        url: req.url(),
        method: req.method(),
        body: req.postData() ?? '',
      });
    });
    page.on('console', (msg) => logs.push(msg.text()));

    await page.goto('/');
    await page.getByTestId('workflow-option-ENHANCED_CONVERSIONS_FOR_LEADS').click();

    const csv = [
      'email,phone_number,gclid,conversion_event_time',
      `${EMAIL_CANARY},${PHONE_CANARY},${GCLID_CANARY},2026-10-14T10:00:00Z`,
    ].join('\n');

    await page.getByTestId('conversion-file-input').setInputFiles({
      name: 'privacy-canary.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf-8'),
    });
    await page.getByRole('button', { name: 'Run preflight' }).click();
    await expect(page.getByTestId('kpi-ready')).toContainText('1');

    for (const r of requests) {
      const isLocal =
        r.url.startsWith('http://127.0.0.1:4175') ||
        r.url.startsWith('http://localhost:4175') ||
        r.url.startsWith('blob:') ||
        r.url.startsWith('data:');
      expect(isLocal).toBe(true);
      expect(r.method).toBe('GET');
      expect(r.url).not.toContain(EMAIL_CANARY);
      expect(r.body).not.toContain(EMAIL_CANARY);
    }

    const storage = await page.evaluate(() => ({
      local: JSON.stringify(window.localStorage),
      session: JSON.stringify(window.sessionStorage),
    }));
    expect(storage.local).toBe('{}');
    expect(storage.session).toBe('{}');

    const combinedLogs = logs.join('\n');
    expect(combinedLogs).not.toContain(EMAIL_CANARY);
    expect(combinedLogs).not.toContain(PHONE_CANARY);
    expect(combinedLogs).not.toContain(GCLID_CANARY);
  });

  test('10 & Production SEO/Assets: Responsive viewports (1440, 1024, 768, 390, 375), screenshots, and static assets', async ({
    page,
    request,
  }) => {
    await fs.mkdir(SCREENSHOT_DIR, { recursive: true });

    const assertNoOverflow = async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
    };

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await assertNoOverflow();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'desktop-1440-initial.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Try sample with issues' }).click();
    await expect(page.getByTestId('kpi-total-records')).toContainText('7');
    await assertNoOverflow();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'desktop-1440-results.png'),
      fullPage: true,
    });

    await page.getByRole('button', { name: 'Inspect diagnostics for row 3' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'desktop-1440-drawer.png'),
    });
    await page.keyboard.press('Escape');

    for (const vp of [
      { width: 1024, height: 800, file: 'tablet-1024-results.png' },
      { width: 768, height: 1024, file: 'tablet-768-results.png' },
      { width: 390, height: 844, file: 'mobile-390-results.png' },
      { width: 375, height: 812, file: 'mobile-375-results.png' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await assertNoOverflow();
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, vp.file),
        fullPage: true,
      });
    }

    // Mobile 375px drawer check
    await page.getByRole('button', { name: 'Inspect diagnostics for row 3' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'mobile-375-drawer.png'),
    });
    await page.getByRole('button', { name: 'Close row details' }).click();

    // Production SEO & static assets verification
    await expect(page.locator('h1')).toHaveCount(1);
    expect((await request.get('/favicon.svg')).status()).toBe(200);
    expect((await request.get('/robots.txt')).status()).toBe(200);
    expect((await request.get('/sitemap.xml')).status()).toBe(200);
  });
});
