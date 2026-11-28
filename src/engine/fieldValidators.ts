import type { IdentifierEncodingMode } from './types';

export const ISO_4217_CURRENCIES = new Set([
  'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN',
  'BAM', 'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL',
  'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY',
  'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP',
  'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD',
  'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR',
  'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF',
  'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD',
  'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR',
  'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD',
  'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR', 'RON',
  'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP',
  'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SYP', 'SZL', 'THB', 'TJS', 'TMT',
  'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'UYU',
  'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XOF', 'XPF', 'YER',
  'ZAR', 'ZMW',
]);

export const VALID_EVENT_SOURCES = new Set([
  'WEB',
  'APP',
  'IN STORE',
  'IN_STORE',
  'PHONE',
  'OTHER',
]);

export interface SimpleFieldCheck {
  ok: boolean;
  severity?: 'ERROR' | 'WARNING' | 'INFO';
  code?: string;
  title?: string;
  explanation?: string;
  recommendation?: string;
}

export function validateClickIdentifier(
  rawValue: string,
  fieldLabel: 'GCLID' | 'GBRAID' | 'WBRAID'
): SimpleFieldCheck {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { ok: true };
  }

  // Scientific notation corruption from Excel (e.g. 1.2345E+21)
  if (/^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(trimmed)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'CLICK_ID_SCIENTIFIC_NOTATION',
      title: `${fieldLabel} corrupted by scientific notation`,
      explanation: `${fieldLabel} looks like spreadsheet scientific notation rather than an intact Google click identifier.`,
      recommendation:
        'Re-export the click identifier directly from your CRM/database as a plain text string without opening and re-saving in Excel.',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'CLICK_ID_CONTAINS_WHITESPACE',
      title: `${fieldLabel} contains internal whitespace`,
      explanation: `${fieldLabel} values are URL-safe tokens and must not contain spaces or line breaks.`,
      recommendation: `Remove internal whitespace or check column alignment for ${fieldLabel}.`,
    };
  }

  if (trimmed.length < 8) {
    return {
      ok: false,
      severity: 'WARNING',
      code: 'CLICK_ID_TOO_SHORT',
      title: `Unusually short ${fieldLabel}`,
      explanation: `${fieldLabel} is only ${trimmed.length} characters long, which may indicate truncation or a test placeholder.`,
      recommendation: `Confirm that your CRM stores the full ${fieldLabel} parameter (typically up to 100+ characters).`,
    };
  }

  return { ok: true };
}

export function validateConversionValue(rawValue: string): {
  parsedNumber: number | null;
  check: SimpleFieldCheck;
} {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { parsedNumber: null, check: { ok: true } };
  }

  if (/[$€£¥₹,]/.test(trimmed)) {
    return {
      parsedNumber: null,
      check: {
        ok: false,
        severity: 'ERROR',
        code: 'VALUE_HAS_CURRENCY_OR_COMMA',
        title: 'Conversion value contains currency symbols or commas',
        explanation: `"${trimmed}" includes formatting symbols instead of a plain decimal number.`,
        recommendation:
          'Provide a plain numeric value such as 149.99 and place the 3-letter currency code (e.g., USD) in the currency column.',
      },
    };
  }

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
    return {
      parsedNumber: null,
      check: {
        ok: false,
        severity: 'ERROR',
        code: 'VALUE_NOT_NUMERIC',
        title: 'Non-numeric conversion value',
        explanation: `"${trimmed}" cannot be parsed as a valid decimal conversion value.`,
        recommendation: 'Use digits and an optional decimal point only (for example, 250 or 49.95).',
      },
    };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return {
      parsedNumber: null,
      check: {
        ok: false,
        severity: 'ERROR',
        code: 'VALUE_NOT_FINITE',
        title: 'Invalid numeric conversion value',
        explanation: `"${trimmed}" is outside finite numeric bounds.`,
        recommendation: 'Provide a valid non-negative conversion amount.',
      },
    };
  }

  if (num < 0) {
    return {
      parsedNumber: num,
      check: {
        ok: false,
        severity: 'WARNING',
        code: 'VALUE_NEGATIVE',
        title: 'Negative conversion value',
        explanation: `Conversion value (${trimmed}) is negative. Standard new conversion imports expect zero or positive amounts.`,
        recommendation:
          'Verify whether this row belongs in a conversion adjustment/retraction feed rather than standard event import.',
      },
    };
  }

  return { parsedNumber: num, check: { ok: true } };
}

export function validateCurrencyCode(rawValue: string): SimpleFieldCheck {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { ok: true };
  }

  const upper = trimmed.toUpperCase();
  if (!ISO_4217_CURRENCIES.has(upper)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'INVALID_ISO_CURRENCY',
      title: 'Invalid ISO 4217 currency code',
      explanation: `"${trimmed}" is not a recognized 3-letter ISO 4217 currency code.`,
      recommendation: 'Use a standard 3-letter ISO 4217 code such as USD, EUR, GBP, CAD, or AUD.',
    };
  }

  if (trimmed !== upper || rawValue !== trimmed) {
    return {
      ok: false,
      severity: 'WARNING',
      code: 'CURRENCY_NEEDS_UPPERCASE',
      title: 'Currency code should be trimmed uppercase',
      explanation: `"${rawValue}" is recognizable as ${upper} but has lowercase letters or surrounding spaces.`,
      recommendation: `Format the currency code as exact uppercase "${upper}".`,
    };
  }

  return { ok: true };
}

export function validateEventSource(rawValue: string): SimpleFieldCheck {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { ok: true };
  }

  const upper = trimmed.toUpperCase();
  if (!VALID_EVENT_SOURCES.has(upper)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'INVALID_EVENT_SOURCE',
      title: 'Unrecognized event_source value',
      explanation: `"${trimmed}" is not among Google Ads Data Manager’s documented event_source values.`,
      recommendation:
        'Use one of Google’s documented event_source values: WEB, APP, IN STORE (or IN_STORE), PHONE, or OTHER.',
    };
  }

  if (trimmed !== upper) {
    return {
      ok: false,
      severity: 'WARNING',
      code: 'EVENT_SOURCE_CASING',
      title: 'Event source casing should be uppercase',
      explanation: `"${trimmed}" matches ${upper} case-insensitively, but Google APIs and templates expect uppercase enum strings.`,
      recommendation: `Change "${trimmed}" to "${upper}".`,
    };
  }

  return { ok: true };
}

export function validateEmailIdentifier(
  rawValue: string,
  mode: IdentifierEncodingMode
): SimpleFieldCheck {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { ok: true };
  }

  if (mode === 'PRE_HASHED_SHA256') {
    if (trimmed.includes('@')) {
      return {
        ok: false,
        severity: 'ERROR',
        code: 'PLAINTEXT_EMAIL_IN_HASHED_MODE',
        title: 'Plain-text email found while Pre-hashed SHA-256 mode is selected',
        explanation:
          'This row contains an unhashed email address, whereas Validation Settings specify pre-hashed SHA-256 identifiers.',
        recommendation:
          'Normalize and SHA-256 hash all emails consistently, or switch Identifier Mode to Plain text if Data Manager will hash the file.',
      };
    }

    if (!/^[a-fA-F0-9]{64}$/.test(trimmed)) {
      return {
        ok: false,
        severity: 'ERROR',
        code: 'INVALID_SHA256_EMAIL',
        title: 'Invalid SHA-256 hex digest for email',
        explanation: `Expected a 64-character hexadecimal SHA-256 string (found length ${trimmed.length}).`,
        recommendation:
          'Ensure emails are trimmed, lowercased, and encoded as 64-character hexadecimal SHA-256 digests.',
      };
    }

    if (/[A-F]/.test(trimmed)) {
      return {
        ok: false,
        severity: 'WARNING',
        code: 'UPPERCASE_SHA256_EMAIL',
        title: 'Uppercase characters in SHA-256 email digest',
        explanation:
          'Digest contains uppercase hexadecimal letters (A–F). Lowercase hex encoding is standard across Google Ads examples.',
        recommendation: 'Encode SHA-256 digests in lowercase hexadecimal (a–f, 0–9).',
      };
    }

    return { ok: true };
  }

  // PLAIN_TEXT mode
  if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
    return {
      ok: false,
      severity: 'WARNING',
      code: 'HASHED_EMAIL_IN_PLAINTEXT_MODE',
      title: 'Value resembles a SHA-256 hash while Plain-text mode is selected',
      explanation:
        'Found a 64-character hex string in the email column while Plain-text identifier mode is active. Hashing an already-hashed value in Data Manager will prevent matching.',
      recommendation:
        'Switch Identifier Mode to Pre-hashed SHA-256 if your identifiers are already hashed, and avoid mixing hashed and unhashed rows.',
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'INVALID_EMAIL_FORMAT',
      title: 'Invalid plain-text email format',
      explanation: 'Email value is missing a valid local-part@domain.tld structure or contains spaces.',
      recommendation: 'Supply a valid email address or clear malformed placeholder text.',
    };
  }

  if (rawValue !== trimmed || /[A-Z]/.test(trimmed)) {
    return {
      ok: false,
      severity: 'INFO',
      code: 'EMAIL_NORMALIZATION_NOTE',
      title: 'Email contains uppercase letters or surrounding spaces',
      explanation:
        'Google Data Manager normalizes plain-text emails (trimming whitespace and lowercasing) before hashing, but pre-cleaning reduces pipeline discrepancies.',
      recommendation: 'Trim whitespace and lowercase email addresses before export when practical.',
    };
  }

  return { ok: true };
}

export function validatePhoneIdentifier(
  rawValue: string,
  mode: IdentifierEncodingMode
): SimpleFieldCheck {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { ok: true };
  }

  if (mode === 'PRE_HASHED_SHA256') {
    if (/^[+\d()\s.-]+$/.test(trimmed)) {
      return {
        ok: false,
        severity: 'ERROR',
        code: 'PLAINTEXT_PHONE_IN_HASHED_MODE',
        title: 'Plain-text phone number found while Pre-hashed SHA-256 mode is selected',
        explanation:
          'Found digits/phone symbols in the phone column while Pre-hashed SHA-256 mode is selected.',
        recommendation:
          'Format phone numbers in E.164 and SHA-256 hash every row, or switch Identifier Mode to Plain text.',
      };
    }

    if (!/^[a-fA-F0-9]{64}$/.test(trimmed)) {
      return {
        ok: false,
        severity: 'ERROR',
        code: 'INVALID_SHA256_PHONE',
        title: 'Invalid SHA-256 hex digest for phone number',
        explanation: `Expected a 64-character hexadecimal SHA-256 string (found length ${trimmed.length}).`,
        recommendation:
          'Format the phone number in strict E.164 (+countrycode + digits) before generating a 64-character lowercase SHA-256 hex digest.',
      };
    }

    if (/[A-F]/.test(trimmed)) {
      return {
        ok: false,
        severity: 'WARNING',
        code: 'UPPERCASE_SHA256_PHONE',
        title: 'Uppercase characters in SHA-256 phone digest',
        explanation: 'Lowercase hexadecimal characters (0–9, a–f) are recommended for SHA-256 digests.',
        recommendation: 'Output SHA-256 hex strings in lowercase.',
      };
    }

    return { ok: true };
  }

  // PLAIN_TEXT mode -> strict E.164 check (+[1-9]\d{6,14})
  if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
    return {
      ok: false,
      severity: 'WARNING',
      code: 'HASHED_PHONE_IN_PLAINTEXT_MODE',
      title: 'Value resembles a SHA-256 hash while Plain-text mode is selected',
      explanation:
        'Found a 64-character hex string in the phone column while Plain-text mode is selected.',
      recommendation:
        'Switch Identifier Mode to Pre-hashed SHA-256 if your phone numbers are already hashed.',
    };
  }

  if (!trimmed.startsWith('+')) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'PHONE_MISSING_PLUS_E164',
      title: 'Phone number missing leading "+" for E.164',
      explanation:
        'Google Ads Data Manager requires phone numbers in strict E.164 format starting with "+" and country calling code.',
      recommendation: 'Prefix with "+" and country code with no spaces or dashes (for example, +14155552671).',
    };
  }

  if (/[\s().-]/.test(trimmed.slice(1))) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'PHONE_CONTAINS_PUNCTUATION_E164',
      title: 'Phone number contains spaces, dashes, or parentheses',
      explanation:
        'E.164 phone numbers must contain only "+" followed immediately by digits, with no spaces, hyphens, or parentheses.',
      recommendation: 'Strip all spaces, parentheses, and hyphens (for example, +14155552671).',
    };
  }

  if (!/^\+[1-9]\d{6,14}$/.test(trimmed)) {
    return {
      ok: false,
      severity: 'ERROR',
      code: 'INVALID_PHONE_E164',
      title: 'Invalid E.164 phone number structure',
      explanation:
        'E.164 requires "+" followed by a non-zero country code digit and 7 to 15 total digits without local trunk zeros.',
      recommendation:
        'Remove leading trunk zeros after the country code and verify total digit length (7–15 digits).',
    };
  }

  return { ok: true };
}
