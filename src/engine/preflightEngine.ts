import type { ParsedConversionDataset } from './csvParser';
import {
  validateClickIdentifier,
  validateConversionValue,
  validateCurrencyCode,
  validateEmailIdentifier,
  validateEventSource,
  validatePhoneIdentifier,
} from './fieldValidators';
import { redactDiagnosticValue } from './redaction';
import {
  validateTimestampValue,
  type TimestampFormatFamily,
} from './timestampValidator';
import {
  DESTINATION_FIELDS,
  type DestinationFieldId,
  type FieldMappingMap,
  type FindingScope,
  type FindingSeverity,
  type PreflightFinding,
  type PreflightSummaryCounts,
  type RowDiagnosticSummary,
  type ValidationConfig,
} from './types';

export interface MappedRowFieldPreview {
  destinationField: DestinationFieldId;
  label: string;
  columnName: string;
  redactedValue: string;
}

export interface EnrichedRowDiagnostic extends RowDiagnosticSummary {
  mappedPreviews: MappedRowFieldPreview[];
}

export interface PreflightResult {
  dataset: ParsedConversionDataset;
  config: ValidationConfig;
  mappings: FieldMappingMap;
  findings: PreflightFinding[];
  datasetAndHeaderFindings: PreflightFinding[];
  rowDiagnostics: EnrichedRowDiagnostic[];
  summary: PreflightSummaryCounts;
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export function runPreflightValidation(
  dataset: ParsedConversionDataset,
  mappings: FieldMappingMap,
  config: ValidationConfig
): PreflightResult {
  const findings: PreflightFinding[] = [];
  let seq = 1;

  const pushFinding = (params: {
    severity: FindingSeverity;
    scope: FindingScope;
    code: string;
    rowNumber?: number | null;
    csvLineNumber?: number | null;
    columnName?: string | null;
    destinationField?: DestinationFieldId | null;
    rawValue?: string | null;
    title: string;
    explanation: string;
    recommendation: string;
  }): PreflightFinding => {
    const dest = params.destinationField ?? null;
    const item: PreflightFinding = {
      id: `F-${seq++}`,
      severity: params.severity,
      scope: params.scope,
      code: params.code,
      rowNumber: params.rowNumber ?? null,
      csvLineNumber: params.csvLineNumber ?? null,
      columnName: params.columnName ?? null,
      destinationField: dest,
      redactedValue:
        params.rawValue !== undefined && params.rawValue !== null
          ? redactDiagnosticValue(params.rawValue, dest)
          : null,
      title: params.title,
      explanation: params.explanation,
      recommendation: params.recommendation,
    };
    findings.push(item);
    return item;
  };

  // ---------------------------------------------------------------------------
  // 1. STRUCTURAL CSV & HEADER VALIDATION (Section 5.A)
  // ---------------------------------------------------------------------------
  for (const qErr of dataset.quoteIssues) {
    pushFinding({
      severity: 'ERROR',
      scope: 'DATASET',
      code: 'STRUCTURAL_UNPAIRED_QUOTES',
      csvLineNumber: qErr.csvLineNumber,
      title: 'Malformed or unpaired quotation marks',
      explanation: `${qErr.message}${qErr.csvLineNumber ? ` near CSV line ${qErr.csvLineNumber}` : ''}.`,
      recommendation:
        'Ensure every quoted field has a closing double quote and escape embedded quotes by doubling them ("").',
    });
  }

  const seenHeadersLower = new Map<string, number>();
  dataset.headers.forEach((header, idx) => {
    const colPos = idx + 1;
    const trimmed = header.trim();

    if (trimmed.length === 0) {
      pushFinding({
        severity: 'ERROR',
        scope: 'HEADER',
        code: 'HEADER_EMPTY',
        csvLineNumber: 1,
        columnName: `(Column ${colPos})`,
        title: `Empty column header at position ${colPos}`,
        explanation: `Column ${colPos} on line 1 has an empty header name.`,
        recommendation:
          'Provide an ASCII/UTF-8 header name starting with a letter or underscore, or remove blank trailing columns.',
      });
      return;
    }

    if (/[\u0000-\u001F\u007F\uFFFD]/.test(header)) {
      pushFinding({
        severity: 'ERROR',
        scope: 'HEADER',
        code: 'HEADER_UNREADABLE',
        csvLineNumber: 1,
        columnName: header,
        title: 'Header contains unreadable or replacement characters',
        explanation: `Header at column ${colPos} contains non-printable control characters or UTF-8 replacement symbols ().`,
        recommendation: 'Re-export the file using clean UTF-8 text encoding.',
      });
    }

    if (header.length > 256) {
      pushFinding({
        severity: 'ERROR',
        scope: 'HEADER',
        code: 'HEADER_TOO_LONG',
        csvLineNumber: 1,
        columnName: `${header.slice(0, 32)}…`,
        title: 'Header exceeds 256-character limit',
        explanation: `Column ${colPos} header is ${header.length} characters long (maximum 256 characters).`,
        recommendation: 'Shorten column headers to concise snake_case identifiers under 256 characters.',
      });
    }

    if (!/^[A-Za-z_]/.test(trimmed)) {
      pushFinding({
        severity: 'ERROR',
        scope: 'HEADER',
        code: 'HEADER_INVALID_START',
        csvLineNumber: 1,
        columnName: trimmed,
        title: 'Header does not begin with a letter or underscore',
        explanation: `Header "${trimmed}" starts with "${trimmed[0]}". Google Ads Data Manager headers should begin with a letter (A–Z, a–z) or underscore (_).`,
        recommendation: `Rename "${trimmed}" so it starts with a letter or underscore (for example, "_${trimmed}" or "source_${trimmed}").`,
      });
    }

    const lower = trimmed.toLowerCase();
    if (seenHeadersLower.has(lower)) {
      pushFinding({
        severity: 'ERROR',
        scope: 'HEADER',
        code: 'HEADER_DUPLICATE',
        csvLineNumber: 1,
        columnName: trimmed,
        title: 'Duplicate column header name',
        explanation: `Header "${trimmed}" duplicates column ${seenHeadersLower.get(lower)}.`,
        recommendation: 'Rename or remove duplicate columns so every header is unique.',
      });
    } else {
      seenHeadersLower.set(lower, colPos);
    }
  });

  if (dataset.rows.length === 0) {
    pushFinding({
      severity: 'ERROR',
      scope: 'DATASET',
      code: 'DATASET_EMPTY_ROWS',
      csvLineNumber: 1,
      title: 'Dataset contains headers but zero conversion records',
      explanation: `"${dataset.fileName}" has ${dataset.headers.length} header column(s) and 0 data rows.`,
      recommendation: 'Export at least one conversion event row below the header row.',
    });
  }

  // ---------------------------------------------------------------------------
  // 2. WORKFLOW-SPECIFIC REQUIRED MAPPING CHECKS (Section 5.B & 5.C)
  // ---------------------------------------------------------------------------
  const activeMappings: FieldMappingMap = {};
  const allowedFieldIds = new Set(
    DESTINATION_FIELDS.filter((f) => f.workflows.includes(config.workflow)).map((f) => f.id)
  );
  for (const [fieldId, colName] of Object.entries(mappings) as [DestinationFieldId, string | undefined][]) {
    if (colName && allowedFieldIds.has(fieldId) && dataset.headers.includes(colName)) {
      activeMappings[fieldId] = colName;
    }
  }

  const tsCol = activeMappings.conversion_date_time ?? null;
  if (!tsCol) {
    pushFinding({
      severity: 'ERROR',
      scope: 'DATASET',
      code: 'MISSING_REQUIRED_TIMESTAMP_MAPPING',
      destinationField: 'conversion_date_time',
      title: 'Conversion date and time is not mapped',
      explanation:
        'Both Offline Conversion Import and Enhanced Conversions for Leads require a conversion event timestamp column.',
      recommendation:
        'Map your conversion timestamp column in Step 3 (Field Mapping) before uploading.',
    });
  }

  const gclidCol = activeMappings.gclid ?? null;
  const gbraidCol = activeMappings.gbraid ?? null;
  const wbraidCol = activeMappings.wbraid ?? null;
  const hasAnyClickIdMapping = Boolean(gclidCol || gbraidCol || wbraidCol);

  const emailCol = activeMappings.email ?? null;
  const phoneCol = activeMappings.phone_number ?? null;
  const hasAnyUserIdMapping = Boolean(emailCol || phoneCol);

  if (config.workflow === 'OFFLINE_CONVERSION_IMPORT') {
    if (!hasAnyClickIdMapping) {
      pushFinding({
        severity: 'ERROR',
        scope: 'DATASET',
        code: 'MISSING_REQUIRED_CLICK_ID_MAPPING',
        destinationField: 'gclid',
        title: 'No click identifier (GCLID / GBRAID / WBRAID) mapped',
        explanation:
          'Offline Conversion Import requires a Google click identifier column (typically GCLID) to attribute offline conversions to ad clicks.',
        recommendation:
          'Map your GCLID (or GBRAID/WBRAID) column in Step 3, or switch to Enhanced Conversions for Leads if matching by email/phone.',
      });
    }

    if (!activeMappings.click_date_time) {
      pushFinding({
        severity: 'INFO',
        scope: 'DATASET',
        code: 'LOOKBACK_WINDOW_ADVISORY',
        title: 'Click lookback window cannot be verified without ad click timestamps',
        explanation:
          'Google Ads only credits offline click conversions that occur after the ad click and within the conversion action’s lookback window (up to 90 days). Because no ad click timestamp column is mapped, lookback eligibility was not checked locally.',
        recommendation:
          'Ensure imported conversions fall within your Google Ads conversion action lookback window and occurred after the originating click.',
      });
    }
  } else {
    // ENHANCED_CONVERSIONS_FOR_LEADS
    if (!hasAnyUserIdMapping) {
      pushFinding({
        severity: 'ERROR',
        scope: 'DATASET',
        code: 'MISSING_REQUIRED_USER_ID_MAPPING',
        destinationField: 'email',
        title: 'No user identifier (Email or Phone) mapped',
        explanation:
          'Enhanced Conversions for Leads requires at least one user-provided identifier column (email address and/or phone number).',
        recommendation: 'Map Email address and/or Phone number in Step 3 (Field Mapping).',
      });
    }

    if (config.userProvidedDataTagging !== 'CONFIGURED' && !hasAnyClickIdMapping) {
      pushFinding({
        severity: 'WARNING',
        scope: 'DATASET',
        code: 'UPD_TAGGING_NOT_CONFIRMED',
        title: 'Website user-provided data tagging is not confirmed',
        explanation:
          'Enhanced Conversions for Leads without a click ID relies on website user-provided data collection (Google tag or Google Tag Manager) to match offline leads back to ad interactions.',
        recommendation:
          'Verify that Enhanced Conversions for Leads user-provided data capture is active on your lead forms in Google Ads.',
      });
    }

    pushFinding({
      severity: 'INFO',
      scope: 'DATASET',
      code: 'IDENTITY_MATCHING_DISCLAIMER',
      title: 'Local identifier checks validate syntax only',
      explanation:
        'Preflight verifies email, E.164 phone, and 64-character SHA-256 hex formatting rules locally, but cannot verify whether identifiers match signed-in Google accounts.',
      recommendation:
        'Monitor match rates and Data Manager diagnostics inside Google Ads after uploading.',
    });
  }

  // ---------------------------------------------------------------------------
  // 3. ROW-BY-ROW VALIDATION & DUPLICATE DETECTION
  // ---------------------------------------------------------------------------
  const rowFindingsMap = new Map<number, PreflightFinding[]>();
  const duplicateRowNumbers = new Set<number>();
  const addRowFinding = (rowNum: number, finding: PreflightFinding) => {
    const list = rowFindingsMap.get(rowNum);
    if (list) list.push(finding);
    else rowFindingsMap.set(rowNum, [finding]);
  };

  const seenTimestampFamilies = new Set<TimestampFormatFamily>();
  const canonicalActionCasing = new Map<string, { original: string; firstRow: number }>();
  const seenOrderIds = new Map<string, number>();
  const seenEventIds = new Map<string, number>();
  const seenEventSignatures = new Map<string, { firstRow: number; keyDescription: string }>();

  let hasAnyNonEmptyValue = false;

  const actionCol = activeMappings.conversion_action ?? null;
  const valueCol = activeMappings.conversion_value ?? null;
  const currencyCol = activeMappings.currency_code ?? null;
  const eventSourceCol = activeMappings.event_source ?? null;
  const orderIdCol = activeMappings.order_id ?? null;
  const eventIdCol = activeMappings.event_id ?? null;
  const clickTsCol = activeMappings.click_date_time ?? null;

  const activeFieldSpecs = DESTINATION_FIELDS.filter((spec) => Boolean(activeMappings[spec.id]));

  const rowDiagnostics: EnrichedRowDiagnostic[] = [];

  for (const row of dataset.rows) {
    // Build redacted mapped previews for the detail drawer
    const mappedPreviews: MappedRowFieldPreview[] = activeFieldSpecs.map((spec) => {
      const col = activeMappings[spec.id]!;
      const raw = row.valuesByHeader[col] ?? '';
      return {
        destinationField: spec.id,
        label: spec.label,
        columnName: col,
        redactedValue: redactDiagnosticValue(raw, spec.id) ?? '[empty]',
      };
    });

    // Structural row width check first
    if (row.actualFieldCount !== dataset.headers.length) {
      const f = pushFinding({
        severity: 'ERROR',
        scope: 'ROW',
        code: 'STRUCTURAL_ROW_WIDTH_MISMATCH',
        rowNumber: row.rowNumber,
        csvLineNumber: row.csvLineNumber,
        title: 'Row field count does not match header count',
        explanation: `Row #${row.rowNumber} (CSV line ${row.csvLineNumber}) has ${row.actualFieldCount} fields, expected ${dataset.headers.length} columns.`,
        recommendation:
          'Wrap fields containing commas in double quotes and ensure every row has the exact number of header columns.',
      });
      addRowFinding(row.rowNumber, f);
      continue;
    }

    // A. Timestamp check
    let parsedConversionEpoch: number | null = null;
    let normalizedTsKey = '';

    if (tsCol) {
      const rawTs = row.valuesByHeader[tsCol] ?? '';
      const tsRes = validateTimestampValue(rawTs, config.dateConvention, config.fallbackTimezone);
      if (!tsRes.valid) {
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: 'ERROR',
            scope: 'ROW',
            code: tsRes.errorCode,
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: tsCol,
            destinationField: 'conversion_date_time',
            rawValue: rawTs,
            title: tsRes.title,
            explanation: tsRes.explanation,
            recommendation: tsRes.recommendation,
          })
        );
      } else {
        parsedConversionEpoch = tsRes.epochMs;
        normalizedTsKey = tsRes.normalizedIsoUtc;
        seenTimestampFamilies.add(tsRes.formatFamily);

        if (tsRes.warningCode && tsRes.warningMessage) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: tsRes.warningCode,
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: tsCol,
              destinationField: 'conversion_date_time',
              rawValue: rawTs,
              title:
                tsRes.warningCode === 'TIMESTAMP_USED_FALLBACK_TIMEZONE'
                  ? 'Fallback timezone applied to timestamp'
                  : 'Localized slash timestamp format',
              explanation: tsRes.warningMessage,
              recommendation:
                'Include explicit ISO 8601 timestamps with timezone offsets (e.g., 2026-10-14T14:30:00Z) in your export.',
            })
          );
        }
      }
    }

    // Optional Click Timestamp chronology & 90-day lookback check (Offline Conversion Import)
    if (clickTsCol && parsedConversionEpoch !== null) {
      const rawClickTs = row.valuesByHeader[clickTsCol] ?? '';
      if (rawClickTs.trim().length > 0) {
        const clickTsRes = validateTimestampValue(
          rawClickTs,
          config.dateConvention,
          config.fallbackTimezone
        );
        if (!clickTsRes.valid) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: 'INVALID_CLICK_TIMESTAMP',
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: clickTsCol,
              destinationField: 'click_date_time',
              rawValue: rawClickTs,
              title: 'Unparseable ad click timestamp',
              explanation: `Could not parse click timestamp "${rawClickTs}" to verify lookback chronology.`,
              recommendation: 'Format click timestamps in ISO 8601 with timezone.',
            })
          );
        } else {
          if (parsedConversionEpoch < clickTsRes.epochMs) {
            addRowFinding(
              row.rowNumber,
              pushFinding({
                severity: 'ERROR',
                scope: 'ROW',
                code: 'CONVERSION_BEFORE_CLICK',
                rowNumber: row.rowNumber,
                csvLineNumber: row.csvLineNumber,
                columnName: tsCol ?? clickTsCol,
                destinationField: 'conversion_date_time',
                rawValue: row.valuesByHeader[tsCol!] ?? '',
                title: 'Conversion timestamp precedes ad click timestamp',
                explanation:
                  'The conversion event time is earlier than the mapped ad click time. Google Ads rejects conversions occurring before the click.',
                recommendation:
                  'Check timezone offsets on both click and conversion timestamps and verify CRM event ordering.',
              })
            );
          } else if (parsedConversionEpoch - clickTsRes.epochMs > NINETY_DAYS_MS) {
            const daysDiff = Math.floor((parsedConversionEpoch - clickTsRes.epochMs) / (24 * 3600 * 1000));
            addRowFinding(
              row.rowNumber,
              pushFinding({
                severity: 'WARNING',
                scope: 'ROW',
                code: 'CONVERSION_LOOKBACK_EXCEEDED',
                rowNumber: row.rowNumber,
                csvLineNumber: row.csvLineNumber,
                columnName: tsCol ?? clickTsCol,
                destinationField: 'conversion_date_time',
                rawValue: row.valuesByHeader[tsCol!] ?? '',
                title: 'Conversion exceeds 90-day click lookback window',
                explanation: `Conversion occurred ${daysDiff} days after the ad click, exceeding standard 90-day Google Ads click conversion windows.`,
                recommendation:
                  'Filter out conversions older than your Google Ads conversion action lookback window.',
              })
            );
          }
        }
      }
    }

    // B. Click IDs (GCLID / GBRAID / WBRAID)
    const rawGclid = gclidCol ? (row.valuesByHeader[gclidCol] ?? '') : '';
    const rawGbraid = gbraidCol ? (row.valuesByHeader[gbraidCol] ?? '') : '';
    const rawWbraid = wbraidCol ? (row.valuesByHeader[wbraidCol] ?? '') : '';

    if (config.workflow === 'OFFLINE_CONVERSION_IMPORT' && hasAnyClickIdMapping) {
      if (
        rawGclid.trim() === '' &&
        rawGbraid.trim() === '' &&
        rawWbraid.trim() === ''
      ) {
        const primaryClickCol = gclidCol ?? gbraidCol ?? wbraidCol!;
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: 'ERROR',
            scope: 'ROW',
            code: 'MISSING_ROW_CLICK_ID',
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: primaryClickCol,
            destinationField: gclidCol ? 'gclid' : gbraidCol ? 'gbraid' : 'wbraid',
            rawValue: '',
            title: 'Missing click identifier on conversion row',
            explanation:
              'Offline Conversion Import requires a non-empty GCLID, GBRAID, or WBRAID value on every row.',
            recommendation:
              'Remove unattributed rows or import lead-matched rows via Enhanced Conversions for Leads.',
          })
        );
      }
    }

    for (const [col, rawVal, idField, label] of [
      [gclidCol, rawGclid, 'gclid', 'GCLID'],
      [gbraidCol, rawGbraid, 'gbraid', 'GBRAID'],
      [wbraidCol, rawWbraid, 'wbraid', 'WBRAID'],
    ] as const) {
      if (col && rawVal.trim().length > 0) {
        const check = validateClickIdentifier(rawVal, label);
        if (!check.ok && check.severity && check.code && check.title && check.explanation && check.recommendation) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: check.severity,
              scope: 'ROW',
              code: check.code,
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: col,
              destinationField: idField,
              rawValue: rawVal,
              title: check.title,
              explanation: check.explanation,
              recommendation: check.recommendation,
            })
          );
        }
      }
    }

    // C. User Identifiers (Enhanced Conversions for Leads)
    const rawEmail = emailCol ? (row.valuesByHeader[emailCol] ?? '') : '';
    const rawPhone = phoneCol ? (row.valuesByHeader[phoneCol] ?? '') : '';

    if (config.workflow === 'ENHANCED_CONVERSIONS_FOR_LEADS' && hasAnyUserIdMapping) {
      if (rawEmail.trim() === '' && rawPhone.trim() === '') {
        const primaryUserCol = emailCol ?? phoneCol!;
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: 'ERROR',
            scope: 'ROW',
            code: 'MISSING_ROW_USER_IDENTIFIER',
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: primaryUserCol,
            destinationField: emailCol ? 'email' : 'phone_number',
            rawValue: '',
            title: 'Missing user identifier (Email and Phone are both empty)',
            explanation:
              'Enhanced Conversions for Leads requires at least one user identifier (email or phone number) per conversion event.',
            recommendation:
              'Populate a valid email address or E.164 phone number, or exclude rows lacking user contact identifiers.',
          })
        );
      }

      if (emailCol && rawEmail.trim().length > 0) {
        const emailCheck = validateEmailIdentifier(rawEmail, config.identifierMode);
        if (!emailCheck.ok && emailCheck.severity && emailCheck.code && emailCheck.title && emailCheck.explanation && emailCheck.recommendation) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: emailCheck.severity,
              scope: 'ROW',
              code: emailCheck.code,
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: emailCol,
              destinationField: 'email',
              rawValue: rawEmail,
              title: emailCheck.title,
              explanation: emailCheck.explanation,
              recommendation: emailCheck.recommendation,
            })
          );
        }
      }

      if (phoneCol && rawPhone.trim().length > 0) {
        const phoneCheck = validatePhoneIdentifier(rawPhone, config.identifierMode);
        if (!phoneCheck.ok && phoneCheck.severity && phoneCheck.code && phoneCheck.title && phoneCheck.explanation && phoneCheck.recommendation) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: phoneCheck.severity,
              scope: 'ROW',
              code: phoneCheck.code,
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: phoneCol,
              destinationField: 'phone_number',
              rawValue: rawPhone,
              title: phoneCheck.title,
              explanation: phoneCheck.explanation,
              recommendation: phoneCheck.recommendation,
            })
          );
        }
      }
    }

    // D. Conversion Action consistency
    let actionKey = '__default_action__';
    if (actionCol) {
      const rawAction = row.valuesByHeader[actionCol] ?? '';
      const trimmedAction = rawAction.trim();
      if (trimmedAction === '') {
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: 'ERROR',
            scope: 'ROW',
            code: 'EMPTY_CONVERSION_ACTION',
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: actionCol,
            destinationField: 'conversion_action',
            rawValue: rawAction,
            title: 'Empty conversion action name',
            explanation:
              'When a conversion action column is mapped, every row must specify the target Google Ads conversion action name.',
            recommendation: 'Provide the exact conversion action name configured in Google Ads.',
          })
        );
      } else {
        actionKey = trimmedAction.toLowerCase();
        const prior = canonicalActionCasing.get(actionKey);
        if (!prior) {
          canonicalActionCasing.set(actionKey, {
            original: trimmedAction,
            firstRow: row.rowNumber,
          });
        } else if (prior.original !== trimmedAction) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: 'INCONSISTENT_CONVERSION_ACTION_CASING',
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: actionCol,
              destinationField: 'conversion_action',
              rawValue: rawAction,
              title: 'Inconsistent conversion action casing',
              explanation: `Conversion action "${trimmedAction}" differs in letter case from "${prior.original}" on row #${prior.firstRow}. Google Ads conversion action names are case-sensitive.`,
              recommendation: `Standardize spelling and capitalization to match Google Ads exactly ("${prior.original}").`,
            })
          );
        }
      }
    }

    // E. Conversion Value & Currency Code
    const rawValue = valueCol ? (row.valuesByHeader[valueCol] ?? '') : '';
    const rawCurrency = currencyCol ? (row.valuesByHeader[currencyCol] ?? '') : '';

    if (valueCol && rawValue.trim().length > 0) {
      hasAnyNonEmptyValue = true;
      const { check } = validateConversionValue(rawValue);
      if (!check.ok && check.severity && check.code && check.title && check.explanation && check.recommendation) {
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: check.severity,
            scope: 'ROW',
            code: check.code,
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: valueCol,
            destinationField: 'conversion_value',
            rawValue,
            title: check.title,
            explanation: check.explanation,
            recommendation: check.recommendation,
          })
        );
      }

      if (currencyCol && rawCurrency.trim() === '') {
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: 'ERROR',
            scope: 'ROW',
            code: 'MISSING_CURRENCY_FOR_VALUE',
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: currencyCol,
            destinationField: 'currency_code',
            rawValue: rawCurrency,
            title: 'Missing currency code for conversion value',
            explanation:
              'Row specifies a conversion value while the mapped currency code column is empty.',
            recommendation:
              'Populate a 3-letter ISO 4217 currency code (e.g., USD) for every valued conversion.',
          })
        );
      }
    }

    if (currencyCol && rawCurrency.trim().length > 0) {
      const currCheck = validateCurrencyCode(rawCurrency);
      if (!currCheck.ok && currCheck.severity && currCheck.code && currCheck.title && currCheck.explanation && currCheck.recommendation) {
        addRowFinding(
          row.rowNumber,
          pushFinding({
            severity: currCheck.severity,
            scope: 'ROW',
            code: currCheck.code,
            rowNumber: row.rowNumber,
            csvLineNumber: row.csvLineNumber,
            columnName: currencyCol,
            destinationField: 'currency_code',
            rawValue: rawCurrency,
            title: currCheck.title,
            explanation: currCheck.explanation,
            recommendation: currCheck.recommendation,
          })
        );
      }
    }

    // F. Event Source
    if (eventSourceCol) {
      const rawSource = row.valuesByHeader[eventSourceCol] ?? '';
      if (rawSource.trim().length > 0) {
        const srcCheck = validateEventSource(rawSource);
        if (!srcCheck.ok && srcCheck.severity && srcCheck.code && srcCheck.title && srcCheck.explanation && srcCheck.recommendation) {
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: srcCheck.severity,
              scope: 'ROW',
              code: srcCheck.code,
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: eventSourceCol,
              destinationField: 'event_source',
              rawValue: rawSource,
              title: srcCheck.title,
              explanation: srcCheck.explanation,
              recommendation: srcCheck.recommendation,
            })
          );
        }
      }
    }

    // G. Duplicate Conversion Candidate Detection (Section 5.E)
    let flaggedDuplicateOnRow = false;

    if (orderIdCol) {
      const rawOrderId = (row.valuesByHeader[orderIdCol] ?? '').trim();
      if (rawOrderId.length > 0) {
        const orderKey = `${actionKey}::${rawOrderId}`;
        const prevRow = seenOrderIds.get(orderKey);
        if (prevRow !== undefined) {
          flaggedDuplicateOnRow = true;
          duplicateRowNumbers.add(row.rowNumber);
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: 'DUPLICATE_ORDER_ID',
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: orderIdCol,
              destinationField: 'order_id',
              rawValue: rawOrderId,
              title: `Duplicate Order ID / transaction ID (matches row #${prevRow})`,
              explanation: `Row #${row.rowNumber} shares the same transaction/order identifier and conversion action as row #${prevRow}. Google Ads deduplicates conversions with identical order IDs during processing.`,
              recommendation:
                'Remove accidental duplicate exports unless intentionally sending a separate conversion action.',
            })
          );
        } else {
          seenOrderIds.set(orderKey, row.rowNumber);
        }
      }
    }

    if (!flaggedDuplicateOnRow && eventIdCol) {
      const rawEventId = (row.valuesByHeader[eventIdCol] ?? '').trim();
      if (rawEventId.length > 0) {
        const evKey = `${actionKey}::${rawEventId}`;
        const prevRow = seenEventIds.get(evKey);
        if (prevRow !== undefined) {
          flaggedDuplicateOnRow = true;
          duplicateRowNumbers.add(row.rowNumber);
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: 'DUPLICATE_EVENT_ID',
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: eventIdCol,
              destinationField: 'event_id',
              rawValue: rawEventId,
              title: `Duplicate event identifier (matches row #${prevRow})`,
              explanation: `Row #${row.rowNumber} repeats the same event_id and conversion action as row #${prevRow}.`,
              recommendation: 'Ensure each distinct conversion event has a unique event identifier.',
            })
          );
        } else {
          seenEventIds.set(evKey, row.rowNumber);
        }
      }
    }

    // Composite signature duplicate check: (Primary Identifier + Conversion Action + Timestamp)
    if (!flaggedDuplicateOnRow && normalizedTsKey !== '') {
      let idToken = '';
      let keyDesc = '';

      if (config.workflow === 'OFFLINE_CONVERSION_IMPORT') {
        const clickVal = (rawGclid || rawGbraid || rawWbraid).trim();
        if (clickVal !== '') {
          idToken = `click:${clickVal}`;
          keyDesc = 'click identifier, conversion action, and timestamp';
        }
      } else {
        const emailNorm = rawEmail.trim().toLowerCase();
        const phoneNorm = rawPhone.trim();
        if (emailNorm !== '' || phoneNorm !== '') {
          idToken = `lead:${emailNorm}|${phoneNorm}`;
          keyDesc = 'user identifier, conversion action, and timestamp';
        }
      }

      if (idToken !== '') {
        const compositeKey = `${idToken}::${actionKey}::${normalizedTsKey}`;
        const existingSig = seenEventSignatures.get(compositeKey);
        if (existingSig) {
          duplicateRowNumbers.add(row.rowNumber);
          addRowFinding(
            row.rowNumber,
            pushFinding({
              severity: 'WARNING',
              scope: 'ROW',
              code: 'DUPLICATE_CONVERSION_CANDIDATE',
              rowNumber: row.rowNumber,
              csvLineNumber: row.csvLineNumber,
              columnName: tsCol,
              destinationField: 'conversion_date_time',
              rawValue: row.valuesByHeader[tsCol!] ?? '',
              title: `Duplicate conversion candidate (matches row #${existingSig.firstRow})`,
              explanation: `Row #${row.rowNumber} has the exact same ${existingSig.keyDescription} as row #${existingSig.firstRow}. Even if Data Manager reports a successful upload, Google may deduplicate repeated events during downstream processing.`,
              recommendation:
                'Inspect rows #' +
                existingSig.firstRow +
                ' and #' +
                row.rowNumber +
                ' and remove unintentional duplicate CRM exports.',
            })
          );
        } else {
          seenEventSignatures.set(compositeKey, {
            firstRow: row.rowNumber,
            keyDescription: keyDesc,
          });
        }
      }
    }

    rowDiagnostics.push({
      rowNumber: row.rowNumber,
      csvLineNumber: row.csvLineNumber,
      status: 'READY', // computed below after dataset checks
      errorCount: 0,
      warningCount: 0,
      infoCount: 0,
      isDuplicateCandidate: duplicateRowNumbers.has(row.rowNumber),
      findings: [],
      mappedPreviews,
    });
  }

  // Also ensure width-mismatched rows appear in rowDiagnostics!
  for (const row of dataset.rows) {
    if (!rowDiagnostics.some((d) => d.rowNumber === row.rowNumber)) {
      rowDiagnostics.push({
        rowNumber: row.rowNumber,
        csvLineNumber: row.csvLineNumber,
        status: 'ERROR',
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
        isDuplicateCandidate: false,
        findings: [],
        mappedPreviews: [],
      });
    }
  }
  rowDiagnostics.sort((a, b) => a.rowNumber - b.rowNumber);

  // Dataset-level post-pass checks
  if (seenTimestampFamilies.size > 1) {
    pushFinding({
      severity: 'WARNING',
      scope: 'DATASET',
      code: 'TIMESTAMP_INCONSISTENT_FORMATS',
      columnName: tsCol,
      destinationField: 'conversion_date_time',
      title: 'Mixed timestamp formats within the same file',
      explanation: `Detected ${seenTimestampFamilies.size} different timestamp formats across rows (for example, mixing ISO 8601 Z strings with offset or localized timestamps).`,
      recommendation:
        'Standardize every row to a single ISO 8601 timestamp format so Data Manager parsing templates apply uniformly.',
    });
  }

  if (hasAnyNonEmptyValue && !currencyCol) {
    pushFinding({
      severity: 'WARNING',
      scope: 'DATASET',
      code: 'UNMAPPED_CURRENCY_WITH_VALUE',
      columnName: valueCol,
      destinationField: 'currency_code',
      title: 'Conversion values provided without a mapped currency column',
      explanation:
        'Monetary conversion values are present, but no ISO 4217 currency_code column is mapped. Google Ads will apply the target account’s default currency to every row.',
      recommendation:
        'Map an explicit 3-letter ISO 4217 currency_code column (e.g., USD, EUR, GBP) if conversions span multiple currencies.',
    });
  }

  // Only missing required workflow mappings prevent individual rows from being evaluated
  const datasetAndHeaderFindings = findings.filter((f) => f.scope !== 'ROW');
  const hasMissingRequiredMapping = datasetAndHeaderFindings.some((f) =>
    [
      'MISSING_REQUIRED_TIMESTAMP_MAPPING',
      'MISSING_REQUIRED_CLICK_ID_MAPPING',
      'MISSING_REQUIRED_USER_ID_MAPPING',
    ].includes(f.code)
  );

  let readyRecords = 0;
  let errorRecords = 0;
  let warningOnlyRecords = 0;

  for (const diag of rowDiagnostics) {
    const rowFindings = rowFindingsMap.get(diag.rowNumber) ?? [];
    diag.findings = rowFindings;
    diag.errorCount = rowFindings.filter((f) => f.severity === 'ERROR').length;
    diag.warningCount = rowFindings.filter((f) => f.severity === 'WARNING').length;
    diag.infoCount = rowFindings.filter((f) => f.severity === 'INFO').length;

    if (diag.errorCount > 0 || hasMissingRequiredMapping) {
      diag.status = 'ERROR';
      errorRecords++;
    } else if (diag.warningCount > 0) {
      diag.status = 'WARNING';
      warningOnlyRecords++;
    } else {
      diag.status = 'READY';
      readyRecords++;
    }
  }

  const blockingErrors = findings.filter((f) => f.severity === 'ERROR').length;
  const warnings = findings.filter((f) => f.severity === 'WARNING').length;
  const infoCount = findings.filter((f) => f.severity === 'INFO').length;

  const overallStatus: PreflightSummaryCounts['overallStatus'] =
    blockingErrors > 0 || dataset.rows.length === 0
      ? 'BLOCKED_BY_ERRORS'
      : warnings > 0
        ? 'NEEDS_REVIEW'
        : 'READY_FOR_UPLOAD';

  return {
    dataset,
    config: { ...config },
    mappings: { ...activeMappings },
    findings,
    datasetAndHeaderFindings,
    rowDiagnostics,
    summary: {
      totalRecords: dataset.rows.length,
      blockingErrors,
      warnings,
      infoCount,
      readyRecords,
      errorRecords,
      warningOnlyRecords,
      duplicateCandidates: duplicateRowNumbers.size,
      overallStatus,
    },
  };
}
