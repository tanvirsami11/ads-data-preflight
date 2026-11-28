import {
  DESTINATION_FIELDS,
  type DestinationFieldId,
  type FieldMappingMap,
  type ImportWorkflow,
} from './types';

function normalizeToken(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

const EXACT_ALIASES: Record<DestinationFieldId, string[]> = {
  conversion_date_time: [
    'conversion_date_time',
    'conversion_time',
    'conversion_event_time',
    'event_timestamp',
    'event_time',
    'conversion_timestamp',
  ],
  conversion_action: [
    'conversion_action',
    'conversion_name',
    'conversion_action_name',
  ],
  gclid: ['gclid', 'google_click_id'],
  gbraid: ['gbraid'],
  wbraid: ['wbraid'],
  click_date_time: ['click_date_time', 'click_time', 'click_timestamp', 'ad_click_time'],
  email: ['email', 'email_address', 'user_email', 'hashed_email', 'sha256_email_address'],
  phone_number: [
    'phone',
    'phone_number',
    'user_phone',
    'hashed_phone_number',
    'sha256_phone_number',
  ],
  conversion_value: ['conversion_value', 'value', 'amount', 'revenue'],
  currency_code: ['currency_code', 'currency', 'conversion_currency'],
  event_source: ['event_source'],
  order_id: ['order_id', 'transaction_id'],
  event_id: ['event_id', 'event_identifier'],
};

const UNCERTAIN_HINTS: Record<DestinationFieldId, string[]> = {
  conversion_date_time: ['timestamp', 'date_time', 'datetime', 'created_at', 'occurred_at'],
  conversion_action: ['action', 'goal_name'],
  gclid: ['click_id'],
  gbraid: [],
  wbraid: [],
  click_date_time: ['ad_click'],
  email: ['e_mail', 'contact_mail', 'mail'],
  phone_number: ['mobile', 'telephone', 'tel', 'cell'],
  conversion_value: ['price', 'deal_value', 'total'],
  currency_code: ['curr', 'iso_currency'],
  event_source: ['source_channel', 'channel'],
  order_id: ['invoice_id', 'receipt_id'],
  event_id: ['record_id'],
};

export interface FieldSuggestionInfo {
  destinationField: DestinationFieldId;
  suggestedColumn: string | null;
  confidence: 'exact' | 'uncertain' | 'none';
}

/**
 * Suggests mappings for headers allowed in the selected workflow.
 * Exact Data Manager column names pre-populate as mapped; uncertain hints are surfaced
 * as unconfirmed suggestions so the tool never silently claims an uncertain match is confirmed.
 */
export function suggestFieldMappings(
  headers: string[],
  workflow: ImportWorkflow
): {
  initialMappings: FieldMappingMap;
  suggestions: FieldSuggestionInfo[];
} {
  const allowedFields = DESTINATION_FIELDS.filter((f) => f.workflows.includes(workflow));
  const usedHeaders = new Set<string>();
  const initialMappings: FieldMappingMap = {};
  const suggestions: FieldSuggestionInfo[] = [];

  const validHeaders = headers.filter((h) => h.trim() !== '');

  // Pass 1: exact documented header aliases
  for (const spec of allowedFields) {
    const exactList = EXACT_ALIASES[spec.id] ?? [];
    const match = validHeaders.find(
      (h) => !usedHeaders.has(h) && exactList.includes(normalizeToken(h))
    );

    if (match) {
      usedHeaders.add(match);
      initialMappings[spec.id] = match;
      suggestions.push({
        destinationField: spec.id,
        suggestedColumn: match,
        confidence: 'exact',
      });
    } else {
      suggestions.push({
        destinationField: spec.id,
        suggestedColumn: null,
        confidence: 'none',
      });
    }
  }

  // Pass 2: uncertain hints — surfaced for one-click user confirmation, NOT auto-confirmed!
  // Match on whole underscore-delimited tokens (`_${norm}_` contains `_${hint}_`) rather than raw
  // character substrings so "occurred_at" never collides with "curr" or "hotel" with "tel".
  for (const item of suggestions) {
    if (item.confidence === 'exact') continue;
    const hints = UNCERTAIN_HINTS[item.destinationField] ?? [];
    if (hints.length === 0) continue;

    // Prefer an exact normalized header match first, then a whole-token boundary match
    const exactHintCandidate = validHeaders.find((h) => {
      if (usedHeaders.has(h)) return false;
      const norm = normalizeToken(h);
      return hints.includes(norm);
    });

    const tokenBoundaryCandidate =
      exactHintCandidate ??
      validHeaders.find((h) => {
        if (usedHeaders.has(h)) return false;
        const boundedNorm = `_${normalizeToken(h)}_`;
        return hints.some((hint) => boundedNorm.includes(`_${hint}_`));
      });

    if (tokenBoundaryCandidate) {
      usedHeaders.add(tokenBoundaryCandidate);
      item.suggestedColumn = tokenBoundaryCandidate;
      item.confidence = 'uncertain';
    }
  }

  return { initialMappings, suggestions };
}
