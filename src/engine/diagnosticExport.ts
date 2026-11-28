import Papa from 'papaparse';
import type { PreflightResult } from './preflightEngine';

export interface DiagnosticExportArtifact {
  format: 'csv' | 'json';
  fileName: string;
  content: string;
  findingCount: number;
}

function sanitizeBaseName(fileName: string): string {
  const withoutExt = fileName.replace(/\.(csv|tsv)$/i, '').trim();
  const safe = withoutExt.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return safe || 'conversion-file';
}

/**
 * Generates a redacted diagnostic CSV report.
 * Never exports raw unredacted customer PII or rewrites the user's source conversion file.
 */
export function buildDiagnosticCsv(result: PreflightResult): DiagnosticExportArtifact {
  const headers = [
    'Finding ID',
    'Severity',
    'Scope',
    'Rule Code',
    'Row Number',
    'CSV Line Number',
    'Source Column',
    'Destination Field',
    'Redacted Value Preview',
    'Issue Title',
    'Explanation',
    'Recommended Correction',
  ];

  const rows = result.findings.map((f) => [
    f.id,
    f.severity,
    f.scope,
    f.code,
    f.rowNumber !== null ? String(f.rowNumber) : '',
    f.csvLineNumber !== null ? String(f.csvLineNumber) : '',
    f.columnName ?? '',
    f.destinationField ?? '',
    f.redactedValue ?? '',
    f.title,
    f.explanation,
    f.recommendation,
  ]);

  const rawBody = Papa.unparse(
    { fields: headers, data: rows },
    { delimiter: ',', newline: '\r\n', quotes: false }
  );
  const normalized = rawBody.replace(/(\r\n|\n|\r)+$/, '');

  return {
    format: 'csv',
    fileName: `${sanitizeBaseName(result.dataset.fileName)}-preflight-diagnostics.csv`,
    content: `${normalized}\r\n`,
    findingCount: result.findings.length,
  };
}

/**
 * Generates a structured, redacted JSON preflight diagnostic report.
 */
export function buildDiagnosticJson(result: PreflightResult): DiagnosticExportArtifact {
  const payload = {
    tool: 'Ads Data Preflight',
    disclaimer:
      'Independent preflight diagnostic report. Sensitive identifiers are redacted. Passing local checks does not guarantee Google Ads attribution or acceptance.',
    generatedAt: new Date().toISOString(),
    sourceFile: {
      fileName: result.dataset.fileName,
      format: result.dataset.formatLabel,
      totalRecords: result.dataset.rows.length,
      columnCount: result.dataset.headers.length,
    },
    workflow: result.config.workflow,
    validationSettings: {
      dateConvention: result.config.dateConvention,
      fallbackTimezone: result.config.fallbackTimezone || 'None (explicit offset required)',
      identifierMode: result.config.identifierMode,
      userProvidedDataTagging: result.config.userProvidedDataTagging,
    },
    activeFieldMappings: result.mappings,
    summary: result.summary,
    findings: result.findings,
  };

  return {
    format: 'json',
    fileName: `${sanitizeBaseName(result.dataset.fileName)}-preflight-diagnostics.json`,
    content: `${JSON.stringify(payload, null, 2)}\n`,
    findingCount: result.findings.length,
  };
}
