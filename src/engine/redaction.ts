import type { DestinationFieldId } from './types';

const SENSITIVE_FIELDS = new Set<DestinationFieldId>([
  'email',
  'phone_number',
  'gclid',
  'gbraid',
  'wbraid',
  'order_id',
  'event_id',
]);

function maskMiddle(value: string, keepStart: number, keepEnd: number): string {
  if (value.length <= keepStart + keepEnd) {
    return `${value.slice(0, 1)}***`;
  }
  return `${value.slice(0, keepStart)}***${value.slice(value.length - keepEnd)}`;
}

/**
 * Redacts customer identifiers and click/order IDs before including examples
 * in UI diagnostics or exported CSV/JSON diagnostic reports (Section 6).
 */
export function redactDiagnosticValue(
  rawValue: string | null | undefined,
  destinationField: DestinationFieldId | null
): string | null {
  if (rawValue === null || rawValue === undefined) return null;
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return rawValue.length > 0 ? '[whitespace only]' : '[empty]';
  }

  if (destinationField === 'email' || (!destinationField && trimmed.includes('@'))) {
    const atIndex = trimmed.indexOf('@');
    if (atIndex > 0 && atIndex < trimmed.length - 1) {
      const local = trimmed.slice(0, atIndex);
      const domain = trimmed.slice(atIndex + 1);
      const visiblePrefix = local.slice(0, Math.min(2, local.length));
      return `${visiblePrefix}***@${domain}`;
    }
    return `${maskMiddle(trimmed, 2, 2)} [len:${trimmed.length}]`;
  }

  if (destinationField === 'phone_number') {
    // Preserve leading '+' or punctuation indicator while masking subscriber digits
    let digitCount = 0;
    const totalDigits = (trimmed.match(/\d/g) ?? []).length;
    if (totalDigits === 0) {
      return `${maskMiddle(trimmed, 2, 1)} [len:${trimmed.length}]`;
    }
    let out = '';
    for (const ch of trimmed) {
      if (/\d/.test(ch)) {
        digitCount++;
        if (digitCount <= 2 || digitCount > totalDigits - 2) {
          out += ch;
        } else {
          out += '*';
        }
      } else {
        out += ch;
      }
    }
    return out;
  }

  if (destinationField && SENSITIVE_FIELDS.has(destinationField)) {
    if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
      return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)} [sha256:64]`;
    }
    return maskMiddle(trimmed, 3, 3);
  }

  // Also guard any unmapped raw string that looks like an email or phone number
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(trimmed)) {
    return '[redacted-email]';
  }
  if (/^\+?\d[\d\s().-]{7,}\d$/.test(trimmed) && !/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return '[redacted-phone]';
  }

  if (rawValue.length > 100) {
    return `${rawValue.slice(0, 96)}…`;
  }
  return rawValue;
}
