import type { DateConvention } from './types';

export type TimestampFormatFamily =
  | 'ISO_8601_UTC'
  | 'ISO_8601_OFFSET'
  | 'SPACE_ISO_OFFSET'
  | 'ISO_NO_TZ_WITH_FALLBACK'
  | 'SLASH_DATE_WITH_TZ'
  | 'SLASH_DATE_WITH_FALLBACK';

export type TimestampValidationResult =
  | {
      valid: true;
      epochMs: number;
      normalizedIsoUtc: string;
      formatFamily: TimestampFormatFamily;
      warningCode?: 'TIMESTAMP_USED_FALLBACK_TIMEZONE' | 'TIMESTAMP_NON_ISO_CONVENTION';
      warningMessage?: string;
    }
  | {
      valid: false;
      errorCode:
        | 'TIMESTAMP_EMPTY'
        | 'TIMESTAMP_MISSING_TIME'
        | 'TIMESTAMP_AMBIGUOUS_DATE'
        | 'TIMESTAMP_CONVENTION_MISMATCH'
        | 'TIMESTAMP_MISSING_TIMEZONE'
        | 'TIMESTAMP_INVALID_TIMEZONE_OFFSET'
        | 'TIMESTAMP_INVALID';
      title: string;
      explanation: string;
      recommendation: string;
    };

export const SUPPORTED_FALLBACK_TIMEZONES: readonly { value: string; label: string; offsetMinutes: number }[] = [
  { value: 'UTC', label: 'UTC (+00:00)', offsetMinutes: 0 },
  { value: '-08:00', label: 'UTC-08:00 (US Pacific Standard)', offsetMinutes: -480 },
  { value: '-07:00', label: 'UTC-07:00 (US Mountain / Pacific Daylight)', offsetMinutes: -420 },
  { value: '-06:00', label: 'UTC-06:00 (US Central)', offsetMinutes: -360 },
  { value: '-05:00', label: 'UTC-05:00 (US Eastern)', offsetMinutes: -300 },
  { value: '-04:00', label: 'UTC-04:00 (US Eastern Daylight / Atlantic)', offsetMinutes: -240 },
  { value: '-03:00', label: 'UTC-03:00 (Brasília / Buenos Aires)', offsetMinutes: -180 },
  { value: '+01:00', label: 'UTC+01:00 (Central European)', offsetMinutes: 60 },
  { value: '+02:00', label: 'UTC+02:00 (Eastern European)', offsetMinutes: 120 },
  { value: '+05:30', label: 'UTC+05:30 (India Standard)', offsetMinutes: 330 },
  { value: '+08:00', label: 'UTC+08:00 (Singapore / Hong Kong)', offsetMinutes: 480 },
  { value: '+09:00', label: 'UTC+09:00 (Japan / Korea)', offsetMinutes: 540 },
  { value: '+10:00', label: 'UTC+10:00 (Australia Eastern)', offsetMinutes: 600 },
] as const;

const NAMED_TZ_OFFSETS: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  'AMERICA/NEW_YORK': -300,
  'AMERICA/CHICAGO': -360,
  'AMERICA/DENVER': -420,
  'AMERICA/LOS_ANGELES': -480,
  'EUROPE/LONDON': 0,
  'EUROPE/BERLIN': 60,
  'EUROPE/PARIS': 60,
  'ASIA/KOLKATA': 330,
  'ASIA/SINGAPORE': 480,
  'ASIA/TOKYO': 540,
  'AUSTRALIA/SYDNEY': 600,
};

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1990 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function isValidClockTime(hour: number, minute: number, second: number): boolean {
  return (
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function parseTimezoneOffsetToken(rawTz: string): { ok: true; offsetMinutes: number; isZulu: boolean } | { ok: false } {
  const tz = rawTz.trim();
  if (tz === 'Z' || tz === 'z') {
    return { ok: true, offsetMinutes: 0, isZulu: true };
  }

  const upper = tz.toUpperCase();
  if (upper in NAMED_TZ_OFFSETS) {
    return { ok: true, offsetMinutes: NAMED_TZ_OFFSETS[upper], isZulu: upper === 'UTC' || upper === 'GMT' };
  }

  const offsetMatch = /^([+-])(\d{2}):?(\d{2})$/.exec(tz);
  if (!offsetMatch) {
    return { ok: false };
  }

  const sign = offsetMatch[1] === '-' ? -1 : 1;
  const hours = Number(offsetMatch[2]);
  const minutes = Number(offsetMatch[3]);

  // Valid IANA/ISO offsets range from -12:00 to +14:00 with minutes 00..59
  if (minutes > 59 || hours > 14 || (sign === -1 && hours > 12) || (hours === 14 && minutes > 0)) {
    return { ok: false };
  }

  return {
    ok: true,
    offsetMinutes: sign * (hours * 60 + minutes),
    isZulu: false,
  };
}

function computeUtcEpoch(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  offsetMinutes: number
): number {
  const utcWallMs = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  return utcWallMs - offsetMinutes * 60_000;
}

export function validateTimestampValue(
  rawInput: string,
  dateConvention: DateConvention,
  fallbackTimezone: string
): TimestampValidationResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      errorCode: 'TIMESTAMP_EMPTY',
      title: 'Missing conversion timestamp',
      explanation: 'Conversion timestamp cell is empty.',
      recommendation:
        'Provide an explicit ISO 8601 timestamp with timezone, such as 2026-10-14T14:30:00Z or 2026-10-14T14:30:00-05:00.',
    };
  }

  // Detect date-only values (YYYY-MM-DD or MM/DD/YYYY without time)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    return {
      valid: false,
      errorCode: 'TIMESTAMP_MISSING_TIME',
      title: 'Date is missing time-of-day and timezone',
      explanation: `"${trimmed}" includes a calendar date without hours, minutes, seconds, or a timezone offset.`,
      recommendation:
        'Include full event time and timezone (for example, 2026-10-14T14:30:00-05:00).',
    };
  }

  // Pattern 1: YYYY-MM-DD[T or space]HH:mm(:ss)(.sss)(optional timezone)
  const isoMatch =
    /^(\d{4})-(\d{2})-(\d{2})([T ])(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(?:\s*(.+))?$/.exec(
      trimmed
    );

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const separator = isoMatch[4];
    const hour = Number(isoMatch[5]);
    const minute = Number(isoMatch[6]);
    const second = isoMatch[7] !== undefined ? Number(isoMatch[7]) : 0;
    const msStr = isoMatch[8] ? isoMatch[8].slice(0, 3).padEnd(3, '0') : '000';
    const ms = Number(msStr);
    const tzPart = isoMatch[9]?.trim() ?? '';

    if (!isValidCalendarDate(year, month, day) || !isValidClockTime(hour, minute, second)) {
      return {
        valid: false,
        errorCode: 'TIMESTAMP_INVALID',
        title: 'Impossible calendar date or clock time',
        explanation: `"${trimmed}" contains out-of-range date or time components.`,
        recommendation: 'Correct the month, day, or 24-hour clock fields before uploading.',
      };
    }

    if (tzPart.length === 0) {
      if (!fallbackTimezone) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_MISSING_TIMEZONE',
          title: 'Missing timezone offset',
          explanation: `"${trimmed}" has no timezone suffix (such as Z or -05:00), and no fallback timezone is selected.`,
          recommendation:
            'Append an explicit timezone offset in the CSV (e.g., 2026-10-14T14:30:00-05:00) or select a fallback timezone in Validation Settings.',
        };
      }

      const parsedFallback = parseTimezoneOffsetToken(fallbackTimezone);
      if (!parsedFallback.ok) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_INVALID_TIMEZONE_OFFSET',
          title: 'Invalid fallback timezone',
          explanation: `Configured fallback timezone "${fallbackTimezone}" is not a valid offset.`,
          recommendation: 'Select a valid UTC offset in Validation Settings.',
        };
      }

      const epochMs = computeUtcEpoch(
        year,
        month,
        day,
        hour,
        minute,
        second,
        ms,
        parsedFallback.offsetMinutes
      );
      return {
        valid: true,
        epochMs,
        normalizedIsoUtc: new Date(epochMs).toISOString(),
        formatFamily: 'ISO_NO_TZ_WITH_FALLBACK',
        warningCode: 'TIMESTAMP_USED_FALLBACK_TIMEZONE',
        warningMessage: `Timestamp omitted timezone; evaluated using fallback timezone (${fallbackTimezone}). Adding explicit timezone offsets directly in the CSV is safer for Google Ads Data Manager.`,
      };
    }

    const parsedTz = parseTimezoneOffsetToken(tzPart);
    if (!parsedTz.ok) {
      return {
        valid: false,
        errorCode: 'TIMESTAMP_INVALID_TIMEZONE_OFFSET',
        title: 'Invalid timezone offset',
        explanation: `Timezone suffix "${tzPart}" in "${trimmed}" is outside valid UTC bounds (-12:00 to +14:00) or unrecognized.`,
        recommendation:
          'Use Z for UTC or a standard ±HH:mm offset such as -05:00 or +01:00.',
      };
    }

    const epochMs = computeUtcEpoch(
      year,
      month,
      day,
      hour,
      minute,
      second,
      ms,
      parsedTz.offsetMinutes
    );
    const formatFamily: TimestampFormatFamily =
      separator === 'T'
        ? parsedTz.isZulu
          ? 'ISO_8601_UTC'
          : 'ISO_8601_OFFSET'
        : 'SPACE_ISO_OFFSET';

    return {
      valid: true,
      epochMs,
      normalizedIsoUtc: new Date(epochMs).toISOString(),
      formatFamily,
    };
  }

  // Pattern 2: Slash date M/D/YYYY or D/M/YYYY + HH:mm(:ss) (AM/PM optional) + optional TZ
  const slashMatch =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM|am|pm))?(?:\s*(.+))?$/.exec(
      trimmed
    );

  if (slashMatch) {
    const firstNum = Number(slashMatch[1]);
    const secondNum = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    let hour = Number(slashMatch[4]);
    const minute = Number(slashMatch[5]);
    const second = slashMatch[6] !== undefined ? Number(slashMatch[6]) : 0;
    const meridiem = slashMatch[7]?.toUpperCase() ?? null;
    const tzPart = slashMatch[8]?.trim() ?? '';

    if (meridiem) {
      if (hour < 1 || hour > 12) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_INVALID',
          title: 'Invalid 12-hour clock value',
          explanation: `"${trimmed}" uses ${meridiem} with hour ${hour} (expected 1–12).`,
          recommendation: 'Convert timestamps to 24-hour ISO 8601 format (YYYY-MM-DDTHH:mm:ssZ).',
        };
      }
      if (meridiem === 'AM' && hour === 12) hour = 0;
      else if (meridiem === 'PM' && hour !== 12) hour += 12;
    }

    const isAmbiguousPair = firstNum <= 12 && secondNum <= 12 && firstNum !== secondNum;

    if (dateConvention === 'ISO_STRICT') {
      if (isAmbiguousPair) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_AMBIGUOUS_DATE',
          title: 'Ambiguous numeric slash date',
          explanation: `"${trimmed}" could mean month ${firstNum} / day ${secondNum} or day ${firstNum} / month ${secondNum}. Preflight never guesses ambiguous dates.`,
          recommendation:
            'Reformat timestamps as ISO 8601 (YYYY-MM-DDTHH:mm:ssZ) or explicitly choose MM/DD/YYYY or DD/MM/YYYY in Validation Settings.',
        };
      }
      return {
        valid: false,
        errorCode: 'TIMESTAMP_CONVENTION_MISMATCH',
        title: 'Slash date does not match ISO 8601 convention',
        explanation: `"${trimmed}" uses slash-separated date formatting while ISO 8601 strict convention is selected.`,
        recommendation:
          'Convert timestamps to ISO 8601 (YYYY-MM-DDTHH:mm:ssZ) or select the matching slash-date convention in Validation Settings.',
      };
    }

    const month = dateConvention === 'MM_DD_YYYY' ? firstNum : secondNum;
    const day = dateConvention === 'MM_DD_YYYY' ? secondNum : firstNum;

    if (!isValidCalendarDate(year, month, day) || !isValidClockTime(hour, minute, second)) {
      return {
        valid: false,
        errorCode: 'TIMESTAMP_CONVENTION_MISMATCH',
        title: `Invalid date for ${dateConvention === 'MM_DD_YYYY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'} convention`,
        explanation: `"${trimmed}" produces month=${month}, day=${day}, which is not a valid calendar date under the selected convention.`,
        recommendation:
          'Verify whether the file uses MM/DD/YYYY or DD/MM/YYYY, or convert all dates to ISO 8601.',
      };
    }

    if (tzPart.length === 0) {
      if (!fallbackTimezone) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_MISSING_TIMEZONE',
          title: 'Missing timezone offset on slash timestamp',
          explanation: `"${trimmed}" omits timezone information and no fallback timezone is configured.`,
          recommendation:
            'Include a timezone offset on every row or select a fallback timezone in Validation Settings.',
        };
      }
      const parsedFallback = parseTimezoneOffsetToken(fallbackTimezone);
      if (!parsedFallback.ok) {
        return {
          valid: false,
          errorCode: 'TIMESTAMP_INVALID_TIMEZONE_OFFSET',
          title: 'Invalid fallback timezone',
          explanation: `Configured fallback timezone "${fallbackTimezone}" could not be parsed.`,
          recommendation: 'Choose a supported UTC offset in Validation Settings.',
        };
      }
      const epochMs = computeUtcEpoch(
        year,
        month,
        day,
        hour,
        minute,
        second,
        0,
        parsedFallback.offsetMinutes
      );
      return {
        valid: true,
        epochMs,
        normalizedIsoUtc: new Date(epochMs).toISOString(),
        formatFamily: 'SLASH_DATE_WITH_FALLBACK',
        warningCode: 'TIMESTAMP_USED_FALLBACK_TIMEZONE',
        warningMessage: `Localized date parsed as ${dateConvention === 'MM_DD_YYYY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'} using fallback timezone (${fallbackTimezone}). ISO 8601 with explicit offsets is recommended.`,
      };
    }

    const parsedTz = parseTimezoneOffsetToken(tzPart);
    if (!parsedTz.ok) {
      return {
        valid: false,
        errorCode: 'TIMESTAMP_INVALID_TIMEZONE_OFFSET',
        title: 'Invalid timezone offset',
        explanation: `Timezone token "${tzPart}" in "${trimmed}" is invalid or unrecognized.`,
        recommendation: 'Use ISO 8601 with Z or ±HH:mm timezone offsets.',
      };
    }

    const epochMs = computeUtcEpoch(
      year,
      month,
      day,
      hour,
      minute,
      second,
      0,
      parsedTz.offsetMinutes
    );
    return {
      valid: true,
      epochMs,
      normalizedIsoUtc: new Date(epochMs).toISOString(),
      formatFamily: 'SLASH_DATE_WITH_TZ',
      warningCode: 'TIMESTAMP_NON_ISO_CONVENTION',
      warningMessage: `Slash-formatted timestamp accepted under ${dateConvention === 'MM_DD_YYYY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}. Converting to ISO 8601 (YYYY-MM-DDTHH:mm:ssZ) reduces template-mismatch risk in Data Manager.`,
    };
  }

  return {
    valid: false,
    errorCode: 'TIMESTAMP_INVALID',
    title: 'Unparseable timestamp format',
    explanation: `"${trimmed}" does not match documented Google Ads Data Manager timestamp patterns.`,
    recommendation:
      'Format timestamps as ISO 8601 strings with explicit timezone (for example, 2026-10-14T14:30:00Z).',
  };
}
