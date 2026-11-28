import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FlaskConical,
  Loader2,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { SampleScenarioKind } from '../data/sampleDatasets';
import type { UploadState } from '../hooks/usePreflightWorkspace';
import { formatCount, formatFileSize } from '../utils/formatters';

interface FileUploaderProps {
  uploadState: UploadState;
  activeSample: SampleScenarioKind | null;
  onSelectFile: (file: File) => void;
  onLoadSample: (scenario: SampleScenarioKind) => void;
  onReset: () => void;
}

export function FileUploader({
  uploadState,
  activeSample,
  onSelectFile,
  onLoadSample,
  onReset,
}: FileUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  const openPicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <section aria-labelledby="file-uploader-heading" className="mt-5 card-surface p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <span className="text-[12px] font-semibold text-brand">Step 2</span>
          <h2 id="file-uploader-heading" className="text-[18px] font-semibold text-ink m-0 mt-0.5">
            Upload conversion CSV or TSV file
          </h2>
          <p className="mt-1 text-[13px] text-ink-secondary m-0">
            Supports UTF-8 <code className="font-mono text-[12px]">.csv</code> and{' '}
            <code className="font-mono text-[12px]">.tsv</code> files. XLS/XLSX and Avro are not yet supported in this MVP.
          </p>
        </div>

        {activeSample && (
          <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 badge-radius bg-brand-subtle text-brand text-[12px] font-medium">
            Fictional synthetic sample ({activeSample === 'clean' ? 'Clean' : 'With issues'})
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept=".csv,.tsv,text/csv,text/tab-separated-values"
        onChange={handleFileChange}
        className="sr-only"
        data-testid="conversion-file-input"
        aria-label="Upload conversion CSV or TSV file"
      />

      {uploadState.status === 'idle' && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-4 border border-dashed rounded-[10px] p-6 text-center transition-colors ${
            isDragOver
              ? 'border-brand bg-brand-subtle'
              : 'border-line-strong bg-surface-secondary hover:border-brand/60'
          }`}
        >
          <div className="w-9 h-9 mx-auto rounded-lg bg-surface border border-line flex items-center justify-center text-ink-secondary">
            <Upload className="w-4 h-4" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-[14px] font-medium text-ink m-0">
            Drag and drop your Google Ads conversion CSV or TSV file
          </p>
          <p className="mt-1 text-[12px] text-ink-muted m-0">
            Every cell is parsed as an exact string (leading zeros and long click IDs are never altered)
          </p>
          <button
            type="button"
            onClick={openPicker}
            className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-2 control-radius bg-surface border border-line-strong text-[13px] font-semibold text-ink hover:bg-neutral-surface active:translate-y-px transition cursor-pointer"
          >
            Browse files
          </button>
        </div>
      )}

      {uploadState.status === 'parsing' && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 border border-line rounded-[10px] p-5 bg-surface-secondary flex items-center gap-3"
        >
          <Loader2 className="w-5 h-5 text-brand animate-spin shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[13px] font-medium text-ink m-0">
              Parsing {uploadState.fileName ?? 'conversion file'}…
            </p>
            <p className="text-[12px] text-ink-secondary m-0">
              Checking delimiter, quotes, headers, and row widths in browser memory.
            </p>
          </div>
        </div>
      )}

      {uploadState.status === 'ready' && uploadState.dataset && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          data-testid="uploaded-file-summary"
          className={`mt-4 border rounded-[10px] p-4 transition-colors ${
            isDragOver ? 'border-brand bg-brand-subtle' : 'border-line bg-surface-secondary'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-surface border border-line flex items-center justify-center text-brand shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold text-ink truncate m-0">
                    {uploadState.dataset.fileName}
                  </p>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 badge-radius bg-success-surface text-success-ink border border-success-line text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Parsed
                  </span>
                </div>
                <dl className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-secondary m-0">
                  <div>
                    <dt className="inline text-ink-muted">Size: </dt>
                    <dd className="inline font-medium m-0">
                      {formatFileSize(uploadState.dataset.fileSize)}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-muted">Format: </dt>
                    <dd className="inline font-medium m-0">
                      {uploadState.dataset.formatLabel} ({uploadState.dataset.delimiterLabel})
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-muted">Records: </dt>
                    <dd className="inline font-semibold text-ink m-0">
                      {formatCount(uploadState.dataset.rows.length)}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-muted">Columns: </dt>
                    <dd className="inline font-medium m-0">
                      {formatCount(uploadState.dataset.headers.length)}
                    </dd>
                  </div>
                  {uploadState.dataset.hadBom && (
                    <div className="text-ink-muted">UTF-8 BOM stripped</div>
                  )}
                </dl>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openPicker}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 control-radius bg-surface border border-line-strong text-[12px] font-medium text-ink hover:bg-neutral-surface transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
                Replace file
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 control-radius bg-surface border border-line text-[12px] font-medium text-danger-ink hover:bg-danger-surface hover:border-danger-line transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>

          {activeSample && (
            <p className="mt-3 pt-2.5 border-t border-line text-[12px] text-ink-secondary m-0">
              <strong>Synthetic sample notice:</strong> All rows in this example file are fictional
              test fixtures (<code className="font-mono text-[11px]">.example</code> domains and{' '}
              <code className="font-mono text-[11px]">555-01xx</code> numbers) and must not be
              uploaded to a live Google Ads account.
            </p>
          )}
        </div>
      )}

      {uploadState.status === 'error' && uploadState.error && (
        <div
          role="alert"
          className="mt-4 border border-danger-line bg-danger-surface rounded-[10px] p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-danger-ink shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-[13px] font-semibold text-danger-ink m-0">
                {uploadState.error.title}
              </p>
              <p className="mt-1 text-[13px] text-ink m-0">{uploadState.error.message}</p>
              <p className="mt-1 text-[12px] text-ink-secondary m-0">{uploadState.error.hint}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPicker}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 control-radius bg-surface border border-line-strong text-[12px] font-medium text-ink hover:bg-neutral-surface transition cursor-pointer"
            >
              Choose another file
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 control-radius bg-surface border border-line text-[12px] font-medium text-ink-secondary hover:text-ink transition cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Synthetic Sample Scenarios Bar */}
      <div className="mt-4 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <span className="text-[12px] text-ink-secondary">
          Test instantly with 100% synthetic sample files (not for live ad uploads):
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLoadSample('clean')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 control-radius border text-[12px] font-medium transition cursor-pointer ${
              activeSample === 'clean'
                ? 'bg-brand-subtle text-brand border-brand/30 font-semibold'
                : 'bg-surface border-line-strong text-ink hover:bg-neutral-surface'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-success-ink" aria-hidden="true" />
            Try clean sample
          </button>
          <button
            type="button"
            onClick={() => onLoadSample('issues')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 control-radius border text-[12px] font-medium transition cursor-pointer ${
              activeSample === 'issues'
                ? 'bg-brand-subtle text-brand border-brand/30 font-semibold'
                : 'bg-surface border-line-strong text-ink hover:bg-neutral-surface'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-warning-ink" aria-hidden="true" />
            Try sample with issues
          </button>
        </div>
      </div>
    </section>
  );
}
