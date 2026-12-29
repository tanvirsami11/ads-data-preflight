// Ads Data Preflight — agent endpoint core (stateless, no storage).
// Issue: AI agents preparing Google Ads conversion imports had no way to
// validate a CSV before Data Manager import; the web tool needs a human.
// Use case: an ads/CRM agent calls validate_google_ads_conversions_csv
// (MCP) or POST /api/validate and gets masked, row-level diagnostics.
// What changed: new shared validation core mirroring the Meta endpoint,
// with Google Ads offline + enhanced-conversions-for-leads rules.
// Privacy: input is processed in memory only, never stored or logged, and
// diagnostics never echo identifier values (click ids, emails, phones).

export const LIMITS = {
  maxCsvBytes: 100_000,
  maxRows: 500,
  maxDiagnostics: 100,
};

export const MODES = ['offline', 'enhanced_leads'];
export const CLICK_ID_FIELDS = ['gclid', 'gbraid', 'wbraid'];

// Header aliases -> Google Ads field. Token-normalised (lowercase, _).
const ALIASES = {
  gclid: ['gclid', 'google_click_id', 'click_id'],
  gbraid: ['gbraid'],
  wbraid: ['wbraid'],
  conversion_time: ['conversion_time', 'conversion_date_time', 'conversion_datetime', 'timestamp', 'event_time', 'date', 'datetime', 'time', 'occurred_at', 'created_at'],
  conversion_name: ['conversion_name', 'conversion_action', 'conversion', 'event_name', 'event'],
  value: ['value', 'conversion_value', 'amount', 'revenue', 'total', 'price'],
  currency: ['currency', 'currency_code', 'conversion_currency'],
  order_id: ['order_id', 'order_number', 'transaction_id'],
  email: ['email', 'email_address', 'customer_email', 'user_email', 'em'],
  phone_number: ['phone_number', 'phone', 'customer_phone', 'mobile', 'telephone', 'ph'],
  event_source: ['event_source', 'source'],
};

const KNOWN_FIELDS = new Set(Object.keys(ALIASES));

function normaliseHeader(header) {
  return String(header).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

// Minimal RFC-4180-style parser: quoted fields, escaped quotes, CRLF, TSV.
export function parseDelimited(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/\t/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? '\t' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else { inQuotes = false; }
      } else { field += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else { field += ch; }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function suggestMappings(headers) {
  const mapping = {};
  const used = new Set();
  for (const header of headers) {
    const norm = normaliseHeader(header);
    for (const [field, aliases] of Object.entries(ALIASES)) {
      if (!used.has(field) && aliases.includes(norm)) {
        mapping[header] = field;
        used.add(field);
        break;
      }
    }
  }
  return mapping;
}

// Offset (ms) of an IANA timezone at a given UTC instant, via Intl.
function tzOffsetMs(timeZone, utcMs) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

// Parse a conversion timestamp to unix seconds. Returns {unix} or {error}.
export function parseConversionTime(raw, timeZone) {
  const value = String(raw ?? '').trim();
  if (!value) return { error: 'missing' };
  if (/^\d{10}$/.test(value)) return { unix: Number(value) };
  if (/^\d{13}$/.test(value)) return { unix: Math.floor(Number(value) / 1000) };
  const iso = value.replace(' ', 'T');
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(iso)) {
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? { error: 'unparseable' } : { unix: Math.floor(ms / 1000) };
  }
  const naive = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (naive) {
    if (!timeZone) return { error: 'timezone_required' };
    try {
      const guessUtc = Date.UTC(+naive[1], +naive[2] - 1, +naive[3], +naive[4], +naive[5], +(naive[6] ?? 0));
      const offset = tzOffsetMs(timeZone, guessUtc);
      return { unix: Math.floor((guessUtc - offset) / 1000) };
    } catch {
      return { error: 'invalid_timezone' };
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { error: 'date_only' };
  return { error: 'unparseable' };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASH_RE = /^[a-f0-9]{64}$/i;
const E164_RE = /^\+[1-9]\d{6,14}$/;
const SCI_NOTATION_RE = /^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/;

export function validateCsv(input = {}) {
  const csv = typeof input.csv_text === 'string' ? input.csv_text : '';
  const diagnostics = [];
  const add = (severity, code, message, fix, row, field) => {
    if (diagnostics.length < LIMITS.maxDiagnostics) {
      diagnostics.push({ severity, code, ...(row ? { row } : {}), ...(field ? { field } : {}), message, fix });
    }
  };

  if (!csv.trim()) {
    return { ok: false, error: { code: 'EMPTY_CSV', message: 'csv_text is empty. Send CSV or TSV text with a header row and at least one data row.' } };
  }
  if (new TextEncoder().encode(csv).length > LIMITS.maxCsvBytes) {
    return { ok: false, error: { code: 'CSV_TOO_LARGE', message: `Free agent endpoint limit is ${LIMITS.maxCsvBytes} bytes / ${LIMITS.maxRows} rows per call. Split the file or use the web tool at https://ads.danubeledger.com for larger files.` } };
  }

  const matrix = parseDelimited(csv.replace(/^\uFEFF/, ''));
  if (matrix.length < 2) {
    return { ok: false, error: { code: 'NO_DATA_ROWS', message: 'CSV needs a header row plus at least one data row.' } };
  }
  const headers = matrix[0].map((h) => h.trim());
  const dataRows = matrix.slice(1);
  if (dataRows.length > LIMITS.maxRows) {
    return { ok: false, error: { code: 'TOO_MANY_ROWS', message: `Free agent endpoint limit is ${LIMITS.maxRows} rows per call (got ${dataRows.length}). Split the file or use the web tool.` } };
  }

  // Column mapping: explicit override wins, otherwise alias suggestion.
  const mapping = suggestMappings(headers);
  if (input.column_mappings && typeof input.column_mappings === 'object') {
    for (const [header, field] of Object.entries(input.column_mappings)) {
      if (!headers.includes(header)) {
        add('error', 'UNKNOWN_HEADER', `column_mappings names a header that is not in the CSV: "${header}".`, 'Use exact header names from row 1.', null, null);
      } else if (field === '' || field === null) {
        delete mapping[header];
      } else if (!KNOWN_FIELDS.has(field)) {
        add('error', 'UNKNOWN_FIELD', `Unknown Google Ads field "${field}" for header "${header}".`, `Use one of: ${[...KNOWN_FIELDS].join(', ')}.`, null, null);
      } else {
        mapping[header] = field;
      }
    }
  }
  const headerFor = {};
  for (const [header, field] of Object.entries(mapping)) {
    if (headerFor[field]) {
      add('error', 'DUPLICATE_FIELD_MAPPING', `Field ${field} is mapped from two columns ("${headerFor[field]}" and "${header}").`, 'Map each field from at most one column.', null, field);
    } else {
      headerFor[field] = header;
    }
  }

  // Mode: explicit override wins; otherwise infer from identifier columns.
  const hasClickId = CLICK_ID_FIELDS.some((f) => headerFor[f]);
  const hasUserId = Boolean(headerFor.email || headerFor.phone_number);
  let mode = String(input.mode ?? '').trim();
  if (mode && !MODES.includes(mode)) {
    add('error', 'UNKNOWN_MODE', `mode "${mode}" is not supported.`, `Use one of: ${MODES.join(', ')}, or omit mode to infer it.`, null, null);
    mode = '';
  }
  if (!mode) {
    if (hasUserId) mode = 'enhanced_leads';
    else if (hasClickId) mode = 'offline';
    else {
      add('error', 'MISSING_IDENTIFIER', 'No click-id column (gclid/gbraid/wbraid) and no email/phone column found, so the workflow cannot be inferred. Google cannot attribute these conversions.', 'Add a click-id column for offline import, or email/phone for enhanced conversions for leads, or pass mode explicitly.', null, null);
      mode = 'offline';
    }
  }

  if (!headerFor.conversion_time) {
    add('error', 'MISSING_CONVERSION_TIME', 'No conversion_time column found.', 'Add a conversion_time column (unix seconds or ISO 8601), or map one via column_mappings.', null, 'conversion_time');
  }
  if (mode === 'offline' && !hasClickId) {
    add('error', 'MISSING_CLICK_ID', 'Offline conversion import needs a click-id column (gclid, gbraid or wbraid); none found.', 'Add the click-id column captured from the ad click, or use mode "enhanced_leads" with email/phone.', null, null);
  }
  if (mode === 'enhanced_leads' && !hasUserId) {
    add('error', 'MISSING_USER_IDENTIFIER', 'Enhanced conversions for leads needs an email or phone_number column; none found.', 'Add email and/or phone_number (plain or SHA-256 hashed), or use mode "offline" with a click id.', null, null);
  }

  const nowUnix = Math.floor(Date.now() / 1000);
  const cell = (row, field) => {
    const header = headerFor[field];
    if (!header) return '';
    return String(row[headers.indexOf(header)] ?? '').trim();
  };
  const orderIdRows = new Map();
  const comboRows = new Map();
  let errorRows = 0;
  let warningRows = 0;

  dataRows.forEach((row, idx) => {
    const rowNumber = idx + 1;
    let rowError = false;
    let rowWarning = false;
    const err = (code, message, fix, field) => { rowError = true; add('error', code, message, fix, rowNumber, field); };
    const warn = (code, message, fix, field) => { rowWarning = true; add('warning', code, message, fix, rowNumber, field); };

    if (row.length !== headers.length) {
      err('INCONSISTENT_COLUMN_COUNT', `Row has ${row.length} columns, expected ${headers.length}.`, 'Check for unquoted commas or extra delimiters.', null);
    }

    // Click ids: required per row in offline mode, integrity-checked always.
    const clickIds = CLICK_ID_FIELDS.map((f) => [f, cell(row, f)]).filter(([, v]) => v);
    for (const [field, value] of clickIds) {
      if (SCI_NOTATION_RE.test(value)) {
        err('CLICK_ID_SCIENTIFIC_NOTATION', `${field} looks like scientific notation (value masked) — Excel corrupted the click id and Google will not match it.`, 'Re-export the click ids as text from the source system; never open them in Excel as numbers. The original value cannot be recovered from the corrupted one.', field);
      } else if (/\s/.test(value)) {
        err('CLICK_ID_WHITESPACE', `${field} contains whitespace (value masked).`, 'Trim the click id; it must be one unbroken token.', field);
      }
    }
    if (mode === 'offline' && hasClickId && clickIds.length === 0) {
      err('ROW_WITHOUT_CLICK_ID', 'Row has no gclid, gbraid or wbraid. Google cannot attribute this conversion.', 'Add the click id captured at ad click, or exclude the row.', null);
    }

    let conversionUnix = null;
    if (headerFor.conversion_time) {
      const parsed = parseConversionTime(cell(row, 'conversion_time'), input.timezone);
      if (parsed.error === 'missing') err('MISSING_CONVERSION_TIME_VALUE', 'conversion_time is empty.', 'Every conversion needs a timestamp.', 'conversion_time');
      else if (parsed.error === 'timezone_required') err('TIMEZONE_REQUIRED', 'conversion_time has no timezone offset and no timezone was given. The timezone is never guessed.', 'Use unix seconds, ISO 8601 with offset (e.g. 2026-12-29T14:30:00+01:00), or pass timezone (IANA name).', 'conversion_time');
      else if (parsed.error === 'invalid_timezone') err('INVALID_TIMEZONE', `timezone "${input.timezone}" is not a valid IANA timezone.`, 'Pass e.g. Europe/Budapest or America/New_York.', 'conversion_time');
      else if (parsed.error === 'date_only') err('DATE_ONLY_TIMESTAMP', 'conversion_time is a date with no time of day.', 'Add the time of day and timezone, or use unix seconds.', 'conversion_time');
      else if (parsed.error) err('UNPARSEABLE_TIMESTAMP', 'conversion_time could not be parsed.', 'Use unix seconds/milliseconds or ISO 8601.', 'conversion_time');
      else if (parsed.unix > nowUnix + 300) err('FUTURE_CONVERSION_TIME', 'conversion_time is in the future. Google rejects future-dated conversions.', 'Check the clock/timezone of the source system.', 'conversion_time');
      else if (parsed.unix < nowUnix - 90 * 24 * 3600) err('CONVERSION_TOO_OLD', 'conversion_time is more than 90 days old, outside the Google Ads click lookback window. It will not be attributed.', 'Import conversions within 90 days of the click; exclude older rows.', 'conversion_time');
      else conversionUnix = parsed.unix;
    }

    // User identifiers: required per row in enhanced-leads mode.
    const email = cell(row, 'email');
    if (email && !HASH_RE.test(email) && !EMAIL_RE.test(email)) {
      err('INVALID_EMAIL', 'Email value is not a valid email address or 64-hex SHA-256 hash (value masked).', 'Send the plain address (Google hashes it) or a lowercase SHA-256 hash of the normalised address.', 'email');
    }
    const phone = cell(row, 'phone_number');
    if (phone && !HASH_RE.test(phone) && !E164_RE.test(phone)) {
      err('INVALID_PHONE_E164', 'Phone value is not strict E.164 or a 64-hex SHA-256 hash (value masked).', 'Use +countrycode followed by digits only, no spaces, dashes or parentheses, e.g. +14155550123 — or send the SHA-256 hash.', 'phone_number');
    }
    if (mode === 'enhanced_leads' && hasUserId && !email && !phone) {
      err('ROW_WITHOUT_IDENTIFIER', 'Row has neither email nor phone_number. Google cannot match this lead.', 'Add an identifier or exclude the row.', null);
    }

    const value = cell(row, 'value');
    const currency = cell(row, 'currency');
    if (value) {
      const numeric = Number(value.replace(/^[$€£¥]\s*/, '').replace(/,/g, ''));
      if (!Number.isFinite(numeric) || numeric < 0) {
        err('INVALID_VALUE', 'value is not a non-negative number.', 'Send a plain number, e.g. 49.99.', 'value');
      }
      if (!currency) err('VALUE_WITHOUT_CURRENCY', 'value is set but currency is empty.', 'Add an ISO 4217 currency code, e.g. USD or EUR.', 'currency');
    }
    if (currency && !/^[A-Za-z]{3}$/.test(currency)) {
      err('INVALID_CURRENCY', `currency "${currency}" is not a 3-letter ISO 4217 code.`, 'Use e.g. USD, EUR, HUF.', 'currency');
    }

    const orderId = cell(row, 'order_id');
    if (orderId) {
      const list = orderIdRows.get(orderId) ?? [];
      list.push(rowNumber);
      orderIdRows.set(orderId, list);
    }
    if (clickIds.length > 0 && conversionUnix !== null) {
      const key = `${clickIds.map(([, v]) => v).join('|')}@${conversionUnix}@${cell(row, 'conversion_name')}`;
      const list = comboRows.get(key) ?? [];
      list.push(rowNumber);
      comboRows.set(key, list);
    }

    if (rowError) errorRows += 1;
    else if (rowWarning) warningRows += 1;
  });

  for (const rows of orderIdRows.values()) {
    if (rows.length > 1) {
      add('warning', 'DUPLICATE_ORDER_ID', `order_id repeats on rows ${rows.join(', ')} (value masked). Google deduplicates conversions on order_id where set.`, 'Keep one row per order_id, or confirm the duplicates are the same conversion sent twice on purpose.', null, 'order_id');
    }
  }
  for (const rows of comboRows.values()) {
    if (rows.length > 1) {
      add('warning', 'DUPLICATE_CONVERSION_CANDIDATE', `Same click id + conversion_time + conversion_name repeats on rows ${rows.join(', ')} (values masked).`, 'Check these are not the same conversion imported twice; set a unique order_id per conversion to deduplicate safely.', null, null);
    }
  }

  const structuralErrors = diagnostics.filter((d) => d.severity === 'error' && !d.row).length;
  const totalRows = dataRows.length;
  return {
    ok: true,
    mode,
    export_ready: errorRows === 0 && structuralErrors === 0,
    summary: {
      total_rows: totalRows,
      clean_rows: totalRows - errorRows - warningRows,
      warning_rows: warningRows,
      error_rows: errorRows,
      structural_errors: structuralErrors,
    },
    column_mapping_used: mapping,
    unmapped_headers: headers.filter((h) => !mapping[h]),
    diagnostics,
    diagnostics_truncated: diagnostics.length >= LIMITS.maxDiagnostics,
    privacy: 'Processed in memory only. Input was not stored or logged, and identifier values are masked in diagnostics.',
    next_step: errorRows === 0 && structuralErrors === 0
      ? 'No blocking errors. Import via Google Ads Data Manager, or prepare the file with the web tool at https://ads.danubeledger.com (runs locally in the browser).'
      : 'Fix the error diagnostics and re-run validation before importing into Google Ads.',
  };
}

export function requirements() {
  return {
    tool: 'Ads Data Preflight',
    purpose: 'Validate Google Ads conversion CSVs before Data Manager import (offline conversion import and enhanced conversions for leads).',
    modes: {
      offline: 'Click-attributed import. Each row needs a gclid, gbraid or wbraid plus conversion_time. Click ids corrupted into scientific notation by Excel never match.',
      enhanced_leads: 'First-party matching. Each row needs email and/or phone_number (plain, or SHA-256 hashed as 64 hex) plus conversion_time. Phone must be strict E.164: +countrycode, digits only, no punctuation.',
    },
    required_per_conversion: [
      'conversion_time (unix seconds, or ISO 8601; naive datetimes need an explicit timezone — never guessed)',
      'offline: a click id (gclid/gbraid/wbraid); enhanced_leads: email and/or phone_number',
      'conversion_name should match the conversion action name in Google Ads',
    ],
    freshness_rule: 'Conversions older than the 90-day click lookback window are not attributed. Import well within 90 days of the click.',
    value_rule: 'value must be a non-negative number and always needs a 3-letter ISO 4217 currency code.',
    deduplication: 'order_id deduplicates conversions where set; identical click id + time + name rows are duplicate candidates.',
    free_agent_limits: `${LIMITS.maxRows} rows / ${LIMITS.maxCsvBytes} bytes per call. Larger files: web tool at https://ads.danubeledger.com (browser-local, nothing uploaded).`,
    privacy: 'Agent endpoint processes input in memory only; nothing is stored or logged; identifier values are masked in diagnostics. If your policy forbids sending customer data to a third party, use the browser-local web tool instead.',
    disclaimer: 'Independent utility, not affiliated with Google LLC.',
  };
}
