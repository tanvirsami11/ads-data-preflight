export type ImportWorkflow =
  | 'OFFLINE_CONVERSION_IMPORT'
  | 'ENHANCED_CONVERSIONS_FOR_LEADS';

export type DestinationFieldId =
  | 'conversion_date_time'
  | 'conversion_action'
  | 'gclid'
  | 'gbraid'
  | 'wbraid'
  | 'click_date_time'
  | 'email'
  | 'phone_number'
  | 'conversion_value'
  | 'currency_code'
  | 'event_source'
  | 'order_id'
  | 'event_id';

export interface DestinationFieldSpec {
  id: DestinationFieldId;
  label: string;
  description: string;
  workflows: ImportWorkflow[];
  requirementByWorkflow: Partial<
    Record<ImportWorkflow, 'required' | 'conditional' | 'optional'>
  >;
  sensitive: boolean;
}

export const DESTINATION_FIELDS: readonly DestinationFieldSpec[] = [
  {
    id: 'conversion_date_time',
    label: 'Conversion date and time',
    description:
      'Exact timestamp when the conversion or lead event occurred (ISO 8601 with timezone recommended).',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'required',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'required',
    },
    sensitive: false,
  },
  {
    id: 'gclid',
    label: 'GCLID (Google Click ID)',
    description:
      'Primary click identifier captured from the landing page URL for click-attributed conversions.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'conditional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: true,
  },
  {
    id: 'gbraid',
    label: 'GBRAID',
    description: 'Privacy-preserving iOS app-to-web click identifier.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'conditional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: true,
  },
  {
    id: 'wbraid',
    label: 'WBRAID',
    description: 'Privacy-preserving iOS web-to-app click identifier.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'conditional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: true,
  },
  {
    id: 'email',
    label: 'Email address',
    description:
      'User-provided email identifier (plain text for Data Manager normalization/hashing, or pre-hashed SHA-256 hex).',
    workflows: ['ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      ENHANCED_CONVERSIONS_FOR_LEADS: 'conditional',
    },
    sensitive: true,
  },
  {
    id: 'phone_number',
    label: 'Phone number',
    description:
      'User-provided phone number formatted in strict E.164 (+countrycode + subscriber digits) or pre-hashed SHA-256 hex.',
    workflows: ['ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      ENHANCED_CONVERSIONS_FOR_LEADS: 'conditional',
    },
    sensitive: true,
  },
  {
    id: 'conversion_action',
    label: 'Conversion action',
    description:
      'Exact Google Ads conversion action name when a single file uploads to multiple conversion actions.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: false,
  },
  {
    id: 'conversion_value',
    label: 'Conversion value',
    description: 'Plain numeric monetary value without currency symbols or thousands separators.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: false,
  },
  {
    id: 'currency_code',
    label: 'Currency code',
    description: 'Three-letter uppercase ISO 4217 currency code (such as USD, EUR, GBP).',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: false,
  },
  {
    id: 'event_source',
    label: 'Event source',
    description:
      'Origin channel documented by Google Data Manager (WEB, APP, IN STORE / IN_STORE, PHONE, OTHER).',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: false,
  },
  {
    id: 'order_id',
    label: 'Order ID / transaction ID',
    description: 'Unique transaction identifier used by Google Ads to deduplicate conversion events.',
    workflows: ['OFFLINE_CONVERSION_IMPORT', 'ENHANCED_CONVERSIONS_FOR_LEADS'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
    },
    sensitive: true,
  },
  {
    id: 'event_id',
    label: 'Event identifier',
    description: 'Optional event-level identifier for cross-channel event deduplication.',
    workflows: ['ENHANCED_CONVERSIONS_FOR_LEADS', 'OFFLINE_CONVERSION_IMPORT'],
    requirementByWorkflow: {
      ENHANCED_CONVERSIONS_FOR_LEADS: 'optional',
      OFFLINE_CONVERSION_IMPORT: 'optional',
    },
    sensitive: true,
  },
  {
    id: 'click_date_time',
    label: 'Ad click timestamp (optional)',
    description:
      'Optional click timestamp column used locally to check conversion-after-click chronology and 90-day lookback.',
    workflows: ['OFFLINE_CONVERSION_IMPORT'],
    requirementByWorkflow: {
      OFFLINE_CONVERSION_IMPORT: 'optional',
    },
    sensitive: false,
  },
] as const;

export type DateConvention = 'ISO_STRICT' | 'MM_DD_YYYY' | 'DD_MM_YYYY';

export type IdentifierEncodingMode = 'PLAIN_TEXT' | 'PRE_HASHED_SHA256';

export type UpdTaggingStatus = 'CONFIGURED' | 'NOT_CONFIGURED' | 'UNSURE';

export interface ValidationConfig {
  workflow: ImportWorkflow;
  dateConvention: DateConvention;
  /** Empty string means no fallback timezone is inferred */
  fallbackTimezone: string;
  identifierMode: IdentifierEncodingMode;
  userProvidedDataTagging: UpdTaggingStatus;
}

export const DEFAULT_VALIDATION_CONFIG: ValidationConfig = {
  workflow: 'OFFLINE_CONVERSION_IMPORT',
  dateConvention: 'ISO_STRICT',
  fallbackTimezone: '',
  identifierMode: 'PLAIN_TEXT',
  userProvidedDataTagging: 'CONFIGURED',
};

export type FieldMappingMap = Partial<Record<DestinationFieldId, string>>;

export type FindingSeverity = 'ERROR' | 'WARNING' | 'INFO';
export type FindingScope = 'DATASET' | 'HEADER' | 'ROW';

export interface PreflightFinding {
  id: string;
  severity: FindingSeverity;
  scope: FindingScope;
  code: string;
  rowNumber: number | null;
  csvLineNumber: number | null;
  columnName: string | null;
  destinationField: DestinationFieldId | null;
  /** Safe, redacted preview of offending value (never exposes raw customer PII) */
  redactedValue: string | null;
  title: string;
  explanation: string;
  recommendation: string;
}

export type RowHealthStatus = 'READY' | 'WARNING' | 'ERROR';

export interface RowDiagnosticSummary {
  rowNumber: number;
  csvLineNumber: number;
  status: RowHealthStatus;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  isDuplicateCandidate: boolean;
  findings: PreflightFinding[];
}

export interface PreflightSummaryCounts {
  totalRecords: number;
  blockingErrors: number;
  warnings: number;
  infoCount: number;
  readyRecords: number;
  errorRecords: number;
  warningOnlyRecords: number;
  duplicateCandidates: number;
  overallStatus: 'READY_FOR_UPLOAD' | 'NEEDS_REVIEW' | 'BLOCKED_BY_ERRORS';
}
