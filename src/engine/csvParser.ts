import Papa from 'papaparse';

export type SupportedDelimiter = ',' | '\t';

export interface QuoteParseIssue {
  csvLineNumber: number | null;
  code: string;
  message: string;
}

export interface ParsedConversionRow {
  /** 1-based index among non-blank data records */
  rowNumber: number;
  /** Exact 1-based line/row index in source CSV (row 1 is header) */
  csvLineNumber: number;
  /** Raw unmodified cell strings */
  cells: string[];
  /** Actual number of parsed cells on this row before width normalization */
  actualFieldCount: number;
  /** Lookup by exact source header (populated when actualFieldCount === headers.length) */
  valuesByHeader: Record<string, string>;
}

export interface ParsedConversionDataset {
  fileName: string;
  fileSize: number;
  delimiter: SupportedDelimiter;
  formatLabel: 'CSV' | 'TSV';
  delimiterLabel: string;
  hadBom: boolean;
  headers: string[];
  rows: ParsedConversionRow[];
  quoteIssues: QuoteParseIssue[];
  skippedBlankLines: number;
}

export interface FileLoadError {
  code:
    | 'UNSUPPORTED_FORMAT'
    | 'EMPTY_FILE'
    | 'BINARY_OR_UTF16'
    | 'UNRECOGNIZED_DELIMITER'
    | 'MISSING_HEADER_ROW';
  title: string;
  message: string;
  hint: string;
}

export type ParseConversionResult =
  | { ok: true; dataset: ParsedConversionDataset }
  | { ok: false; error: FileLoadError };

const SUPPORTED_EXTENSIONS = ['.csv', '.tsv'];

function detectUnsupportedDelimiter(firstLine: string): string | null {
  let inQuotes = false;
  let semicolons = 0;
  let pipes = 0;
  let commas = 0;
  let tabs = 0;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      if (inQuotes && firstLine[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes) {
      if (ch === ';') semicolons++;
      else if (ch === '|') pipes++;
      else if (ch === ',') commas++;
      else if (ch === '\t') tabs++;
    }
  }

  if (commas === 0 && tabs === 0) {
    if (semicolons > 0) return ';';
    if (pipes > 0) return '|';
  }
  return null;
}

function isBlankRow(row: string[]): boolean {
  if (row.length === 0) return true;
  if (row.length === 1 && row[0] === '') return true;
  return row.every((cell) => cell === '');
}

export function parseConversionText(
  rawText: string,
  fileName = 'conversions.csv',
  fileSize?: number,
  hadBomDetected = false
): ParseConversionResult {
  const trimmedName = fileName.trim();
  const lowerName = trimmedName.toLowerCase();
  const computedSize = fileSize ?? new TextEncoder().encode(rawText).byteLength;

  if (!SUPPORTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    const extMatch = /\.([a-z0-9]+)$/i.exec(trimmedName);
    const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : 'this file extension';
    const isXlsOrAvro = ['.xls', '.xlsx', '.avro'].includes(ext);

    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_FORMAT',
        title: isXlsOrAvro ? 'XLS and Avro are not yet supported' : 'Unsupported file format',
        message: `"${trimmedName}" (${ext}) cannot be validated directly in this MVP.`,
        hint: 'CSV (.csv) and TSV (.tsv) encoded in UTF-8 are supported in this release. XLS/XLSX and Avro are not yet supported—export your sheet as UTF-8 CSV first.',
      },
    };
  }

  if (computedSize === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_FILE',
        title: 'Empty conversion file',
        message: `"${trimmedName}" contains 0 bytes.`,
        hint: 'Export a UTF-8 CSV or TSV file with a header row and conversion event rows.',
      },
    };
  }

  if (
    rawText.includes('\u0000') ||
    rawText.startsWith('PK\u0003\u0004') ||
    rawText.charCodeAt(0) === 0xfffe
  ) {
    return {
      ok: false,
      error: {
        code: 'BINARY_OR_UTF16',
        title: 'Binary or UTF-16 encoding detected',
        message: `"${trimmedName}" is not plain ASCII or UTF-8 text.`,
        hint: 'Google Ads Data Manager requires ASCII or UTF-8 CSV files (UTF-16 and binary workbooks are unsupported). Save as UTF-8 CSV and upload again.',
      },
    };
  }

  const hadStringBom = rawText.charCodeAt(0) === 0xfeff;
  const hadBom = hadBomDetected || hadStringBom;
  const cleanText = hadStringBom ? rawText.slice(1) : rawText;

  if (cleanText.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_FILE',
        title: 'Empty conversion file',
        message: `"${trimmedName}" contains only whitespace.`,
        hint: 'Provide a CSV or TSV file with column headers on row 1 and at least one conversion row.',
      },
    };
  }

  const firstNonEmptyLine =
    cleanText.split(/\r\n|\n|\r/).find((line) => line.trim().length > 0) ?? '';
  const unsupportedDelim = detectUnsupportedDelimiter(firstNonEmptyLine);
  if (unsupportedDelim) {
    return {
      ok: false,
      error: {
        code: 'UNRECOGNIZED_DELIMITER',
        title: 'Unsupported column delimiter',
        message: `Detected "${unsupportedDelim}" delimiter in "${trimmedName}".`,
        hint: 'Export the file using standard comma-separated (.csv) or tab-separated (.tsv) formatting.',
      },
    };
  }

  const parsed = Papa.parse<string[]>(cleanText, {
    header: false,
    dynamicTyping: false,
    skipEmptyLines: false,
    delimitersToGuess: [',', '\t'],
  });

  const hasUndetectable = parsed.errors.some((e) => e.code === 'UndetectableDelimiter');
  let delimiter: SupportedDelimiter = ',';
  if (!hasUndetectable && (parsed.meta.delimiter === ',' || parsed.meta.delimiter === '\t')) {
    delimiter = parsed.meta.delimiter;
  } else if (lowerName.endsWith('.tsv')) {
    delimiter = '\t';
  }

  const quoteIssues: QuoteParseIssue[] = parsed.errors
    .filter((e) => e.type === 'Quotes')
    .map((e) => ({
      csvLineNumber: typeof e.row === 'number' ? e.row + 1 : null,
      code: e.code,
      message: e.message,
    }));

  const rawRows = parsed.data;
  if (!rawRows || rawRows.length === 0 || !rawRows[0] || isBlankRow(rawRows[0])) {
    return {
      ok: false,
      error: {
        code: 'MISSING_HEADER_ROW',
        title: 'Missing header row on line 1',
        message: `Row 1 of "${trimmedName}" is blank instead of containing column headers.`,
        hint: 'Google Ads Data Manager requires column headers on the very first line of the file.',
      },
    };
  }

  const headers = rawRows[0].map((h) => String(h ?? ''));
  const rows: ParsedConversionRow[] = [];
  let skippedBlankLines = 0;

  for (let i = 1; i < rawRows.length; i++) {
    const rawRow = rawRows[i];
    if (!rawRow || isBlankRow(rawRow)) {
      skippedBlankLines++;
      continue;
    }

    const cells = rawRow.map((c) => String(c ?? ''));
    const valuesByHeader: Record<string, string> = {};
    const limit = Math.min(headers.length, cells.length);
    for (let colIdx = 0; colIdx < limit; colIdx++) {
      const headerName = headers[colIdx];
      if (headerName !== '' && !(headerName in valuesByHeader)) {
        valuesByHeader[headerName] = cells[colIdx];
      }
    }

    rows.push({
      rowNumber: rows.length + 1,
      csvLineNumber: i + 1,
      cells,
      actualFieldCount: cells.length,
      valuesByHeader,
    });
  }

  return {
    ok: true,
    dataset: {
      fileName: trimmedName,
      fileSize: computedSize,
      delimiter,
      formatLabel: delimiter === '\t' ? 'TSV' : 'CSV',
      delimiterLabel: delimiter === '\t' ? 'Tab (\\t)' : 'Comma (,)',
      hadBom,
      headers,
      rows,
      quoteIssues,
      skippedBlankLines,
    },
  };
}

function readFileAsUtf8(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsText(file, 'UTF-8');
  });
}

function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer().then((buf) => new Uint8Array(buf));
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(reader.result instanceof ArrayBuffer ? new Uint8Array(reader.result) : new Uint8Array(0));
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsArrayBuffer(blob);
  });
}

function inspectLeadingBytes(bytes: Uint8Array): {
  isBinaryOrUtf16: boolean;
  hasUtf8Bom: boolean;
} {
  if (bytes.length >= 2) {
    // UTF-16LE (FF FE) or UTF-16BE (FE FF) BOM — Blob.text() would otherwise BOM-sniff and silently decode UTF-16!
    if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
      return { isBinaryOrUtf16: true, hasUtf8Bom: false };
    }
  }
  if (bytes.length >= 4) {
    // ZIP/XLSX (PK\x03\x04) or Apache Avro container (Obj\x01)
    const isPkZip =
      bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    const isAvro =
      bytes[0] === 0x4f && bytes[1] === 0x62 && bytes[2] === 0x6a && bytes[3] === 0x01;
    if (isPkZip || isAvro) {
      return { isBinaryOrUtf16: true, hasUtf8Bom: false };
    }
  }
  const hasUtf8Bom =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  // Check sample window for raw NUL (0x00) bytes indicating UTF-16 without BOM or binary payload
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0x00) {
      return { isBinaryOrUtf16: true, hasUtf8Bom: false };
    }
  }

  return { isBinaryOrUtf16: false, hasUtf8Bom };
}

export async function parseConversionFile(file: File): Promise<ParseConversionResult> {
  const trimmedName = file.name.trim();
  const lower = trimmedName.toLowerCase();
  if (!SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return parseConversionText('', file.name, file.size);
  }
  if (file.size === 0) {
    return parseConversionText('', file.name, 0);
  }
  try {
    let hasUtf8Bom = false;
    if (typeof file.slice === 'function') {
      const sampleBytes = await readBlobBytes(file.slice(0, 8192));
      const byteCheck = inspectLeadingBytes(sampleBytes);
      if (byteCheck.isBinaryOrUtf16) {
        return {
          ok: false,
          error: {
            code: 'BINARY_OR_UTF16',
            title: 'Binary or UTF-16 encoding detected',
            message: `"${trimmedName}" is not plain ASCII or UTF-8 text.`,
            hint: 'Google Ads Data Manager requires ASCII or UTF-8 CSV files (UTF-16 and binary workbooks are unsupported). Save as UTF-8 CSV and upload again.',
          },
        };
      }
      hasUtf8Bom = byteCheck.hasUtf8Bom;
    }

    const text = await readFileAsUtf8(file);
    return parseConversionText(text, file.name, file.size, hasUtf8Bom);
  } catch {
    return {
      ok: false,
      error: {
        code: 'BINARY_OR_UTF16',
        title: 'Unable to read file',
        message: `Could not read "${file.name}" as UTF-8 text.`,
        hint: 'Check that the file is saved as a plain UTF-8 CSV or TSV file.',
      },
    };
  }
}
