import { CheckCircle2, Download, FileCode2, FileSpreadsheet } from 'lucide-react';
import type { PreflightResult } from '../engine';
import type { ExportNotice } from '../hooks/usePreflightWorkspace';
import { formatCount } from '../utils/formatters';

interface ExportPanelProps {
  result: PreflightResult;
  exportNotice: ExportNotice | null;
  onDownload: (format: 'csv' | 'json') => void;
}

export function ExportPanel({ result, exportNotice, onDownload }: ExportPanelProps) {
  const totalFindings = result.findings.length;

  return (
    <section aria-labelledby="export-panel-heading" className="mt-6 card-surface p-5 sm:p-6">
      <div>
        <span className="text-[12px] font-semibold text-brand">Step 6</span>
        <h2 id="export-panel-heading" className="text-[18px] font-semibold text-ink m-0 mt-0.5">
          Export preflight diagnostic report
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary m-0">
          Share structured fix instructions with your CRM engineer or PPC client. Sensitive customer
          identifiers (emails, phones, click IDs, and order IDs) are redacted automatically, and
          your original uploaded file is never altered.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-[12px] border border-brand/30 bg-brand-subtle/40 flex flex-col justify-between gap-3.5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                <FileSpreadsheet className="w-4 h-4 text-brand" aria-hidden="true" />
                Diagnostic report CSV
              </span>
              <span className="px-2 py-0.5 badge-radius bg-surface border border-line text-[12px] font-semibold text-ink-secondary">
                {formatCount(totalFindings)} finding{totalFindings === 1 ? '' : 's'}
              </span>
            </div>
            <p className="mt-1.5 text-[12px] text-ink-secondary m-0 leading-relaxed">
              Spreadsheet-ready CSV listing every error, warning, and advisory with exact row and
              CSV line numbers, column names, redacted previews, and recommended fixes.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onDownload('csv')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 control-radius bg-brand text-white text-[13px] font-semibold hover:bg-brand-hover active:translate-y-px transition cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download findings CSV
          </button>
        </div>

        <div className="p-4 rounded-[12px] border border-line bg-surface flex flex-col justify-between gap-3.5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                <FileCode2 className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                Diagnostic report JSON
              </span>
              <span className="px-2 py-0.5 badge-radius bg-neutral-surface border border-line text-[12px] font-semibold text-neutral-ink shrink-0 whitespace-nowrap">
                Structured JSON
              </span>
            </div>
            <p className="mt-1.5 text-[12px] text-ink-secondary m-0 leading-relaxed">
              Machine-readable JSON summary including workflow configuration, active column
              mappings, readiness counts, and full redacted diagnostic objects for QA tickets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onDownload('json')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 control-radius bg-surface border border-line-strong text-[13px] font-semibold text-ink hover:bg-neutral-surface active:translate-y-px transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
            Download findings JSON
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="diagnostic-export-banner"
          className="mt-4 p-3.5 rounded-[10px] bg-success-surface border border-success-line flex items-start gap-2.5 text-[13px] text-ink"
        >
          <CheckCircle2 className="w-4 h-4 text-success-ink shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="font-semibold text-success-ink">Report downloaded: </strong>
            <code className="font-mono text-[12px]">{exportNotice.fileName}</code> (
            {formatCount(exportNotice.findingCount)} diagnostic item
            {exportNotice.findingCount === 1 ? '' : 's'}, PII redacted).
          </div>
        </div>
      )}
    </section>
  );
}
