import { describe, expect, it } from 'vitest';
import {
  CLEAN_SAMPLE_CSV,
  CLEAN_SAMPLE_FILENAME,
  ISSUES_SAMPLE_CSV,
  ISSUES_SAMPLE_FILENAME,
} from '../data/sampleDatasets';
import {
  buildDiagnosticCsv,
  buildDiagnosticJson,
  DEFAULT_VALIDATION_CONFIG,
  parseConversionFile,
  parseConversionText,
  redactDiagnosticValue,
  runPreflightValidation,
  suggestFieldMappings,
  validateEmailIdentifier,
  validatePhoneIdentifier,
  validateTimestampValue,
} from '../engine';
import { resolveCanonicalSiteUrl } from '../utils/canonicalUrl';

describe('CSV & TSV Parser + Structural Header/Row Checks', () => {
  it('parses CSV and TSV with UTF-8 BOM, quoted commas, embedded quotes, newlines, Unicode, and leading zeros', () => {
    const csv = [
      '\uFEFFgclid,conversion_event_time,order_id,conversion_action',
      '0009876543210,2026-10-14T10:00:00Z,0042,"Lead, ""Enterprise""\nZürich 東京"',
    ].join('\r\n');

    const res = parseConversionText(csv, 'offline.csv');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.dataset.hadBom).toBe(true);
    expect(res.dataset.formatLabel).toBe('CSV');
    expect(res.dataset.headers[0]).toBe('gclid');
    expect(res.dataset.rows[0].valuesByHeader['gclid']).toBe('0009876543210');
    expect(res.dataset.rows[0].valuesByHeader['order_id']).toBe('0042');
    expect(res.dataset.rows[0].valuesByHeader['conversion_action']).toBe(
      'Lead, "Enterprise"\nZürich 東京'
    );

    const tsv = 'gclid\tconversion_event_time\tconversion_value\tcurrency_code\nCjwKTestId1234\t2026-10-14T10:00:00Z\t99.50\tUSD';
    const tsvRes = parseConversionText(tsv, 'offline.tsv');
    expect(tsvRes.ok).toBe(true);
    if (tsvRes.ok) {
      expect(tsvRes.dataset.formatLabel).toBe('TSV');
      expect(tsvRes.dataset.delimiter).toBe('\t');
    }
  });

  it('clearly rejects XLS/Avro, empty files, binary/UTF-16, and unsupported delimiters', () => {
    const xls = parseConversionText('dummy', 'conversions.xlsx', 100);
    expect(xls.ok).toBe(false);
    if (!xls.ok) {
      expect(xls.error.code).toBe('UNSUPPORTED_FORMAT');
      expect(xls.error.hint).toMatch(/XLS\/XLSX and Avro are not yet supported/i);
    }

    const avro = parseConversionText('dummy', 'events.avro', 100);
    expect(avro.ok).toBe(false);

    const empty = parseConversionText('   \r\n ', 'empty.csv');
    expect(empty.ok).toBe(false);

    const binary = parseConversionText('PK\u0003\u0004\u0000', 'archive.csv');
    expect(binary.ok).toBe(false);

    const semi = parseConversionText('gclid;conversion_event_time\nabc;2026-10-14T10:00:00Z', 'semi.csv');
    expect(semi.ok).toBe(false);
    if (!semi.ok) {
      expect(semi.error.code).toBe('UNRECOGNIZED_DELIMITER');
    }
  });

  it('flags unpaired quotes, inconsistent row widths, invalid header start, >256-char headers, empty headers, and duplicate headers', () => {
    const longHeader = 'a'.repeat(260);
    const badCsv = [
      `gclid,conversion_event_time,9bad_header,,GCLID,${longHeader}`,
      'CjwKValidClick12345,2026-10-14T10:00:00Z,x,y,z,w,extra_unexpected_cell',
      'CjwKValidClick99999,"2026-10-14T10:00:00Z,x,y,z,w',
    ].join('\n');

    const parsed = parseConversionText(badCsv, 'structural.csv');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const preflight = runPreflightValidation(
      parsed.dataset,
      { gclid: 'gclid', conversion_date_time: 'conversion_event_time' },
      DEFAULT_VALIDATION_CONFIG
    );

    const codes = preflight.findings.map((f) => f.code);
    expect(codes).toContain('STRUCTURAL_UNPAIRED_QUOTES');
    expect(codes).toContain('HEADER_INVALID_START');
    expect(codes).toContain('HEADER_EMPTY');
    expect(codes).toContain('HEADER_DUPLICATE');
    expect(codes).toContain('HEADER_TOO_LONG');
    expect(codes).toContain('STRUCTURAL_ROW_WIDTH_MISMATCH');
  });
});

describe('Timestamp, Timezone, Ambiguous Date & Click Chronology Rules', () => {
  it('validates ISO 8601 Z, offsets, ambiguous slash dates, missing timezones, fallback timezones, and invalid offsets', () => {
    expect(validateTimestampValue('2026-10-14T14:30:00Z', 'ISO_STRICT', '').valid).toBe(true);
    expect(validateTimestampValue('2026-10-14T14:30:00-05:00', 'ISO_STRICT', '').valid).toBe(true);
    expect(validateTimestampValue('2026-10-14 14:30:00 +01:00', 'ISO_STRICT', '').valid).toBe(true);

    // Date without time
    const dateOnly = validateTimestampValue('2026-10-14', 'ISO_STRICT', '');
    expect(dateOnly.valid).toBe(false);
    if (!dateOnly.valid) expect(dateOnly.errorCode).toBe('TIMESTAMP_MISSING_TIME');

    // Missing timezone without fallback -> ERROR; with fallback -> valid with warning
    const noTz = validateTimestampValue('2026-10-14T14:30:00', 'ISO_STRICT', '');
    expect(noTz.valid).toBe(false);
    if (!noTz.valid) expect(noTz.errorCode).toBe('TIMESTAMP_MISSING_TIMEZONE');

    const withFallback = validateTimestampValue('2026-10-14T14:30:00', 'ISO_STRICT', '-05:00');
    expect(withFallback.valid).toBe(true);
    if (withFallback.valid) {
      expect(withFallback.warningCode).toBe('TIMESTAMP_USED_FALLBACK_TIMEZONE');
    }

    // Ambiguous slash date rejected in ISO_STRICT, resolved when explicit convention + TZ provided
    const ambig = validateTimestampValue('03/04/2026 09:15:00-05:00', 'ISO_STRICT', '');
    expect(ambig.valid).toBe(false);
    if (!ambig.valid) expect(ambig.errorCode).toBe('TIMESTAMP_AMBIGUOUS_DATE');

    const usResolved = validateTimestampValue('03/04/2026 09:15:00-05:00', 'MM_DD_YYYY', '');
    expect(usResolved.valid).toBe(true);

    // Invalid calendar date & invalid offset
    const feb30 = validateTimestampValue('2026-02-30T10:00:00Z', 'ISO_STRICT', '');
    expect(feb30.valid).toBe(false);

    const badOffset = validateTimestampValue('2026-10-14T10:00:00+25:00', 'ISO_STRICT', '');
    expect(badOffset.valid).toBe(false);
    if (!badOffset.valid) expect(badOffset.errorCode).toBe('TIMESTAMP_INVALID_TIMEZONE_OFFSET');
  });

  it('checks conversion-before-click and >90-day click lookback when click_date_time is mapped', () => {
    const csv = [
      'gclid,click_date_time,conversion_event_time',
      'CjwKClickBeforeConv01,2026-10-15T12:00:00Z,2026-10-14T12:00:00Z',
      'CjwKClickOld95Days002,2026-06-01T12:00:00Z,2026-10-01T12:00:00Z',
    ].join('\n');
    const parsed = parseConversionText(csv, 'lookback.csv');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { initialMappings } = suggestFieldMappings(
      parsed.dataset.headers,
      'OFFLINE_CONVERSION_IMPORT'
    );
    const res = runPreflightValidation(parsed.dataset, initialMappings, DEFAULT_VALIDATION_CONFIG);
    const codes = res.findings.map((f) => f.code);
    expect(codes).toContain('CONVERSION_BEFORE_CLICK');
    expect(codes).toContain('CONVERSION_LOOKBACK_EXCEEDED');
  });
});

describe('Identifier, Currency, Event Source, Sample Scenarios & Privacy Redaction', () => {
  it('validates E.164 phones, plain-text emails, and 64-char SHA-256 hex digests', () => {
    expect(validatePhoneIdentifier('+14155550101', 'PLAIN_TEXT').ok).toBe(true);
    expect(validatePhoneIdentifier('14155550101', 'PLAIN_TEXT').code).toBe('PHONE_MISSING_PLUS_E164');
    expect(validatePhoneIdentifier('+1 (415) 555-0101', 'PLAIN_TEXT').code).toBe(
      'PHONE_CONTAINS_PUNCTUATION_E164'
    );
    expect(validatePhoneIdentifier('+0442079460000', 'PLAIN_TEXT').code).toBe('INVALID_PHONE_E164');

    expect(validateEmailIdentifier('lead@company.example', 'PLAIN_TEXT').ok).toBe(true);
    expect(validateEmailIdentifier('bad-email', 'PLAIN_TEXT').code).toBe('INVALID_EMAIL_FORMAT');

    const validSha = 'a'.repeat(64);
    expect(validateEmailIdentifier(validSha, 'PRE_HASHED_SHA256').ok).toBe(true);
    expect(validatePhoneIdentifier(validSha, 'PRE_HASHED_SHA256').ok).toBe(true);
    expect(validateEmailIdentifier('lead@company.example', 'PRE_HASHED_SHA256').code).toBe(
      'PLAINTEXT_EMAIL_IN_HASHED_MODE'
    );
    expect(validateEmailIdentifier('abcd1234', 'PRE_HASHED_SHA256').code).toBe(
      'INVALID_SHA256_EMAIL'
    );
  });

  it('keeps uncertain column suggestions unconfirmed until selected by the user', () => {
    const { initialMappings, suggestions } = suggestFieldMappings(
      ['created_at', 'mobile', 'deal_value'],
      'ENHANCED_CONVERSIONS_FOR_LEADS'
    );
    expect(initialMappings).toEqual({});
    const tsSug = suggestions.find((s) => s.destinationField === 'conversion_date_time');
    expect(tsSug?.confidence).toBe('uncertain');
    expect(tsSug?.suggestedColumn).toBe('created_at');
  });

  it('produces exact deterministic counts on Clean Sample A and Broken Sample B across both workflows and redacts PII in exports', () => {
    const cleanParsed = parseConversionText(CLEAN_SAMPLE_CSV, CLEAN_SAMPLE_FILENAME);
    const issuesParsed = parseConversionText(ISSUES_SAMPLE_CSV, ISSUES_SAMPLE_FILENAME);
    expect(cleanParsed.ok && issuesParsed.ok).toBe(true);
    if (!cleanParsed.ok || !issuesParsed.ok) return;

    // Sample A in Offline Conversion Import
    const cleanOciMap = suggestFieldMappings(
      cleanParsed.dataset.headers,
      'OFFLINE_CONVERSION_IMPORT'
    ).initialMappings;
    const cleanOci = runPreflightValidation(
      cleanParsed.dataset,
      cleanOciMap,
      DEFAULT_VALIDATION_CONFIG
    );
    expect(cleanOci.summary.totalRecords).toBe(5);
    expect(cleanOci.summary.blockingErrors).toBe(0);
    expect(cleanOci.summary.warnings).toBe(0);
    expect(cleanOci.summary.readyRecords).toBe(5);
    expect(cleanOci.summary.duplicateCandidates).toBe(0);
    expect(cleanOci.summary.overallStatus).toBe('READY_FOR_UPLOAD');

    // Sample A in Enhanced Conversions for Leads
    const cleanEclMap = suggestFieldMappings(
      cleanParsed.dataset.headers,
      'ENHANCED_CONVERSIONS_FOR_LEADS'
    ).initialMappings;
    const cleanEcl = runPreflightValidation(cleanParsed.dataset, cleanEclMap, {
      ...DEFAULT_VALIDATION_CONFIG,
      workflow: 'ENHANCED_CONVERSIONS_FOR_LEADS',
    });
    expect(cleanEcl.summary.blockingErrors).toBe(0);
    expect(cleanEcl.summary.warnings).toBe(0);
    expect(cleanEcl.summary.readyRecords).toBe(5);

    // Sample B in Enhanced Conversions for Leads
    const issuesEclMap = suggestFieldMappings(
      issuesParsed.dataset.headers,
      'ENHANCED_CONVERSIONS_FOR_LEADS'
    ).initialMappings;
    const issuesEcl = runPreflightValidation(issuesParsed.dataset, issuesEclMap, {
      ...DEFAULT_VALIDATION_CONFIG,
      workflow: 'ENHANCED_CONVERSIONS_FOR_LEADS',
    });
    expect(issuesEcl.summary.totalRecords).toBe(7);
    expect(issuesEcl.summary.overallStatus).toBe('BLOCKED_BY_ERRORS');
    expect(issuesEcl.summary.duplicateCandidates).toBe(1);
    expect(issuesEcl.summary.readyRecords).toBe(1);
    expect(issuesEcl.summary.warningOnlyRecords).toBe(1);
    expect(issuesEcl.summary.errorRecords).toBe(5);
    expect(issuesEcl.rowDiagnostics[0].status).toBe('READY');
    expect(issuesEcl.rowDiagnostics[5].status).toBe('WARNING');
    expect(issuesEcl.summary.blockingErrors).toBeGreaterThanOrEqual(8);

    // Verify redaction of sensitive customer values in diagnostic CSV & JSON exports
    expect(redactDiagnosticValue('alex.rivera@acme-corp.example', 'email')).toBe(
      'al***@acme-corp.example'
    );
    const csvExport = buildDiagnosticCsv(issuesEcl);
    const jsonExport = buildDiagnosticJson(issuesEcl);
    expect(csvExport.content).not.toContain('jordan.lee@fictional-b2b.example');
    expect(csvExport.content).not.toContain('4155550112');
    expect(jsonExport.content).not.toContain('jordan.lee@fictional-b2b.example');
    expect(jsonExport.content).not.toContain('SYN-DUP-9001');
  });

  it('processes a 5,000-row synthetic conversion file accurately', () => {
    const rows = ['gclid,conversion_event_time,conversion_value,currency_code'];
    for (let i = 1; i <= 5000; i++) {
      rows.push(
        `CjwKSyntheticLargeBatchClick${String(i).padStart(5, '0')},2026-10-14T12:00:00Z,125.00,USD`
      );
    }
    const parsed = parseConversionText(rows.join('\n'), 'large-5k.csv');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { initialMappings } = suggestFieldMappings(
      parsed.dataset.headers,
      'OFFLINE_CONVERSION_IMPORT'
    );
    const result = runPreflightValidation(
      parsed.dataset,
      initialMappings,
      DEFAULT_VALIDATION_CONFIG
    );
    expect(result.summary.totalRecords).toBe(5000);
    expect(result.summary.readyRecords).toBe(5000);
    expect(result.summary.blockingErrors).toBe(0);
  });

  it('rejects UTF-16LE, UTF-16BE, ZIP, Avro, and NUL-byte File uploads while detecting UTF-8 BOM bytes', async () => {
    // UTF-16LE BOM (FF FE) + "gclid" in UTF-16LE
    const utf16LeBytes = new Uint8Array([0xff, 0xfe, 0x67, 0x00, 0x63, 0x00, 0x6c, 0x00, 0x69, 0x00, 0x64, 0x00]);
    const utf16LeFile = new File([utf16LeBytes], 'utf16le.csv', { type: 'text/csv' });
    const utf16LeRes = await parseConversionFile(utf16LeFile);
    expect(utf16LeRes.ok).toBe(false);
    if (!utf16LeRes.ok) expect(utf16LeRes.error.code).toBe('BINARY_OR_UTF16');

    // UTF-16BE BOM (FE FF)
    const utf16BeBytes = new Uint8Array([0xfe, 0xff, 0x00, 0x67, 0x00, 0x63]);
    const utf16BeFile = new File([utf16BeBytes], 'utf16be.csv', { type: 'text/csv' });
    const utf16BeRes = await parseConversionFile(utf16BeFile);
    expect(utf16BeRes.ok).toBe(false);
    if (!utf16BeRes.ok) expect(utf16BeRes.error.code).toBe('BINARY_OR_UTF16');

    // Apache Avro magic bytes (Obj\x01) renamed to .csv
    const avroBytes = new Uint8Array([0x4f, 0x62, 0x6a, 0x01, 0x02, 0x16]);
    const avroDisguised = new File([avroBytes], 'disguised.csv', { type: 'text/csv' });
    const avroRes = await parseConversionFile(avroDisguised);
    expect(avroRes.ok).toBe(false);
    if (!avroRes.ok) expect(avroRes.error.code).toBe('BINARY_OR_UTF16');

    // Real UTF-8 BOM bytes (EF BB BF) on File upload preserves hadBom = true even after Blob.text() strips BOM
    const utf8Body = new TextEncoder().encode('gclid,conversion_event_time\nCjwKTest0001,2026-10-20T10:00:00Z\n');
    const utf8WithBom = new Uint8Array(3 + utf8Body.length);
    utf8WithBom.set([0xef, 0xbb, 0xbf], 0);
    utf8WithBom.set(utf8Body, 3);
    const bomFile = new File([utf8WithBom], 'bom-utf8.csv', { type: 'text/csv' });
    const bomRes = await parseConversionFile(bomFile);
    expect(bomRes.ok).toBe(true);
    if (bomRes.ok) {
      expect(bomRes.dataset.hadBom).toBe(true);
      expect(bomRes.dataset.headers[0]).toBe('gclid');
    }
  });

  it('matches uncertain header hints strictly on whole token boundaries without substring collisions', () => {
    const { initialMappings, suggestions } = suggestFieldMappings(
      ['contact_mail', 'mobile', 'occurred_at', 'deal_value', 'curr', 'event_id', 'hotel_name', 'voicemail_opt_in', 'interaction_type'],
      'ENHANCED_CONVERSIONS_FOR_LEADS'
    );
    expect(initialMappings).toEqual({ event_id: 'event_id' });

    const byField = Object.fromEntries(
      suggestions.map((s) => [s.destinationField, s.suggestedColumn])
    );
    expect(byField.conversion_date_time).toBe('occurred_at');
    expect(byField.currency_code).toBe('curr');
    expect(byField.email).toBe('contact_mail');
    expect(byField.phone_number).toBe('mobile');
    expect(byField.conversion_value).toBe('deal_value');
    // Ensure unrelated words containing "action", "tel", or "mail" substrings are NOT matched
    expect(byField.conversion_action).toBeNull();
  });

  it('normalizes Cloudflare Pages production deployment hash URLs to canonical project domain', () => {
    expect(
      resolveCanonicalSiteUrl({
        VITE_SITE_URL: '',
        CF_PAGES_URL: 'https://bc11a15e.ads-data-preflight.pages.dev',
        CF_PAGES_BRANCH: 'main',
      })
    ).toBe('https://ads-data-preflight.pages.dev');

    expect(
      resolveCanonicalSiteUrl({
        VITE_SITE_URL: '',
        CF_PAGES_URL: 'https://bc11a15e.ads-data-preflight.pages.dev',
        CF_PAGES_BRANCH: 'preview-branch',
      })
    ).toBe('https://bc11a15e.ads-data-preflight.pages.dev');

    expect(
      resolveCanonicalSiteUrl({
        VITE_SITE_URL: 'https://custom.example.com/',
        CF_PAGES_URL: 'https://bc11a15e.ads-data-preflight.pages.dev',
        CF_PAGES_BRANCH: 'main',
      })
    ).toBe('https://custom.example.com');
  });
});
