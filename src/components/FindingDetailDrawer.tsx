import { useEffect, useRef } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, ShieldCheck, X } from 'lucide-react';
import type { EnrichedRowDiagnostic } from '../engine';

interface FindingDetailDrawerProps {
  row: EnrichedRowDiagnostic | null;
  onClose: () => void;
}

export function FindingDetailDrawer({ row, onClose }: FindingDetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!row) return;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [row, onClose]);

  if (!row) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/35"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="finding-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-[560px] h-full bg-surface border-l border-line flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3 bg-surface">
          <div>
            <p className="text-[12px] font-medium text-ink-secondary m-0">
              Conversion record #{row.rowNumber} (Source CSV line {row.csvLineNumber})
            </p>
            <h3 id="finding-drawer-title" className="mt-1 text-[17px] font-semibold text-ink m-0">
              Row preflight details
            </h3>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close row details"
            className="p-1.5 control-radius border border-line text-ink-secondary hover:text-ink hover:bg-neutral-surface transition cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Status summary card */}
          <div className="p-4 rounded-[10px] bg-surface-secondary border border-line flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-ink-secondary">Row preflight status</span>
            {row.status === 'ERROR' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 badge-radius bg-danger-surface text-danger-ink border border-danger-line text-[12px] font-semibold">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Blocked ({row.errorCount} error{row.errorCount === 1 ? '' : 's'})
              </span>
            ) : row.status === 'WARNING' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 badge-radius bg-warning-surface text-warning-ink border border-warning-line text-[12px] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Needs review ({row.warningCount} warning{row.warningCount === 1 ? '' : 's'})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 badge-radius bg-success-surface text-success-ink border border-success-line text-[12px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Ready for upload
              </span>
            )}
          </div>

          {/* Row Findings */}
          <div>
            <h4 className="text-[13px] font-semibold text-ink m-0 mb-2.5">
              Diagnostic findings on this row ({row.findings.length})
            </h4>

            {row.findings.length === 0 ? (
              <div className="p-4 rounded-[10px] bg-success-surface border border-success-line text-[13px] text-success-ink font-medium">
                No row-level errors, warnings, or informational notices were triggered on this record.
              </div>
            ) : (
              <div className="space-y-3">
                {row.findings.map((f) => {
                  const isErr = f.severity === 'ERROR';
                  const isWarn = f.severity === 'WARNING';
                  const Icon = isErr ? AlertCircle : isWarn ? AlertTriangle : Info;
                  const boxClass = isErr
                    ? 'bg-danger-surface border-danger-line'
                    : isWarn
                      ? 'bg-warning-surface border-warning-line'
                      : 'bg-surface-secondary border-line';

                  return (
                    <div key={f.id} className={`p-3.5 rounded-[10px] border text-[12px] ${boxClass}`}>
                      <div className="flex items-start gap-2">
                        <Icon
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isErr ? 'text-danger-ink' : isWarn ? 'text-warning-ink' : 'text-brand'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-semibold text-[13px] ${
                                isErr ? 'text-danger-ink' : isWarn ? 'text-warning-ink' : 'text-ink'
                              }`}
                            >
                              {f.title}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-surface border border-line font-mono text-[11px] text-ink-secondary">
                              {f.code}
                            </span>
                          </div>

                          {(f.columnName || f.redactedValue) && (
                            <div className="p-2 rounded bg-surface border border-line font-mono text-[11px] text-ink space-y-0.5">
                              {f.columnName && (
                                <div>
                                  <span className="text-ink-muted font-sans">Column: </span>
                                  {f.columnName}
                                </div>
                              )}
                              {f.redactedValue && (
                                <div>
                                  <span className="text-ink-muted font-sans">Value (redacted if PII): </span>
                                  {f.redactedValue}
                                </div>
                              )}
                            </div>
                          )}

                          <p className="text-ink m-0 leading-relaxed">{f.explanation}</p>
                          <p className="text-ink-secondary m-0">
                            <strong className="text-ink font-semibold">Recommended fix: </strong>
                            {f.recommendation}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Redacted Mapped Field Snapshot */}
          {row.mappedPreviews.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h4 className="text-[13px] font-semibold text-ink m-0">
                  Mapped field snapshot
                </h4>
                <span className="inline-flex items-center gap-1 text-[11px] text-success-ink font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Identifiers redacted
                </span>
              </div>
              <div className="border border-line rounded-[10px] overflow-hidden divide-y divide-line">
                {row.mappedPreviews.map((item) => (
                  <div
                    key={item.destinationField}
                    className="p-2.5 bg-surface flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[12px]"
                  >
                    <div>
                      <span className="font-medium text-ink">{item.label}</span>
                      <span className="text-ink-muted ml-1.5 font-mono text-[11px]">
                        ({item.columnName})
                      </span>
                    </div>
                    <span className="font-mono text-[12px] text-ink break-all">
                      {item.redactedValue}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
