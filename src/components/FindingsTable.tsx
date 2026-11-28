import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import type { EnrichedRowDiagnostic, PreflightResult } from '../engine';
import { formatCount } from '../utils/formatters';
import { FindingsToolbar, type RowFilterCategory } from './FindingsToolbar';

interface FindingsTableProps {
  result: PreflightResult;
  selectedRowNumber: number | null;
  onSelectRow: (rowNumber: number) => void;
}

const PAGE_SIZE = 50;

export function FindingsTable({
  result,
  selectedRowNumber,
  onSelectRow,
}: FindingsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<RowFilterCategory>('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setSearchQuery('');
    setActiveFilter('ALL');
    setCurrentPage(1);
  }, [result.dataset, result.config.workflow]);

  useEffect(() => {
    setCurrentPage(1);
  }, [result, searchQuery, activeFilter]);

  const filteredRows: EnrichedRowDiagnostic[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return result.rowDiagnostics.filter((row) => {
      if (activeFilter === 'ERROR' && row.status !== 'ERROR') return false;
      if (activeFilter === 'WARNING' && row.status !== 'WARNING') return false;
      if (activeFilter === 'READY' && row.status !== 'READY') return false;
      if (activeFilter === 'DUPLICATE' && !row.isDuplicateCandidate) return false;

      if (!q) return true;

      if (String(row.rowNumber) === q || `#${row.rowNumber}` === q) return true;
      if (`line ${row.csvLineNumber}`.includes(q)) return true;
      if (row.status.toLowerCase().includes(q)) return true;

      for (const f of row.findings) {
        if (f.code.toLowerCase().includes(q)) return true;
        if (f.title.toLowerCase().includes(q)) return true;
        if (f.columnName?.toLowerCase().includes(q)) return true;
        if (f.redactedValue?.toLowerCase().includes(q)) return true;
      }

      for (const p of row.mappedPreviews) {
        if (p.columnName.toLowerCase().includes(q)) return true;
        if (p.redactedValue.toLowerCase().includes(q)) return true;
      }

      return false;
    });
  }, [result.rowDiagnostics, activeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visibleRows = filteredRows.slice(pageStart, pageStart + PAGE_SIZE);

  return (
    <section aria-labelledby="findings-table-heading" className="mt-5 card-surface overflow-hidden">
      <h2 id="findings-table-heading" className="sr-only">
        Record-level conversion diagnostics
      </h2>

      <FindingsToolbar
        searchQuery={searchQuery}
        activeFilter={activeFilter}
        summary={result.summary}
        filteredCount={filteredRows.length}
        onSearchChange={setSearchQuery}
        onFilterChange={setActiveFilter}
      />

      {visibleRows.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-[14px] font-medium text-ink m-0">
            No conversion records match the selected filter or search query.
          </p>
          {(activeFilter !== 'ALL' || searchQuery !== '') && (
            <button
              type="button"
              onClick={() => {
                setActiveFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-3 px-3.5 py-1.5 control-radius bg-surface border border-line-strong text-[13px] font-medium text-ink hover:bg-neutral-surface transition cursor-pointer"
            >
              Show all rows
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface-secondary border-b border-line">
              <tr>
                <th scope="col" className="py-2.5 px-4 font-semibold text-ink-secondary w-24">
                  Row
                </th>
                <th scope="col" className="py-2.5 px-4 font-semibold text-ink-secondary w-36">
                  Status
                </th>
                <th scope="col" className="py-2.5 px-4 font-semibold text-ink-secondary min-w-[180px]">
                  Affected columns
                </th>
                <th scope="col" className="py-2.5 px-4 font-semibold text-ink-secondary min-w-[260px]">
                  Diagnostics summary
                </th>
                <th scope="col" className="py-2.5 px-4 font-semibold text-ink-secondary text-right w-28">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleRows.map((row) => {
                const isSelected = selectedRowNumber === row.rowNumber;
                const affectedCols = Array.from(
                  new Set(row.findings.map((f) => f.columnName).filter((c): c is string => Boolean(c)))
                );

                return (
                  <tr
                    key={row.rowNumber}
                    onClick={() => onSelectRow(row.rowNumber)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-brand-subtle/70' : 'hover:bg-surface-secondary'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[12px] font-semibold text-ink block">
                        #{row.rowNumber}
                      </span>
                      <span className="text-[11px] text-ink-muted">line {row.csvLineNumber}</span>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {row.status === 'ERROR' ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 badge-radius bg-danger-surface text-danger-ink border border-danger-line text-[12px] font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {row.errorCount > 0 ? `Error (${row.errorCount})` : 'Blocked (mapping)'}
                        </span>
                      ) : row.status === 'WARNING' ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 badge-radius bg-warning-surface text-warning-ink border border-warning-line text-[12px] font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Warning ({row.warningCount})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 badge-radius bg-success-surface text-success-ink border border-success-line text-[12px] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Ready
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {affectedCols.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-y-1">
                          {affectedCols.map((col, idx) => (
                            <span key={col} className="inline-flex items-center">
                              {idx > 0 && (
                                <span className="mx-1.5 text-ink-muted font-semibold">{' · '}</span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-neutral-surface border border-line font-mono text-[11px] text-ink">
                                {col}
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-ink-muted text-[12px]">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-ink-secondary">
                      {row.findings.length > 0 ? (
                        <div className="space-y-1">
                          <span className="text-ink font-medium block">
                            {row.findings[0].title}
                          </span>
                          {row.findings.length > 1 && (
                            <span className="text-[11px] text-ink-secondary block">
                              +{row.findings.length - 1} additional finding
                              {row.findings.length - 1 === 1 ? '' : 's'} on this row
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[12px] text-success-ink font-medium">
                          All mapped fields passed local preflight checks
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRow(row.rowNumber);
                        }}
                        aria-label={`Inspect diagnostics for row ${row.rowNumber}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 control-radius bg-surface border border-line-strong text-[12px] font-medium text-ink hover:bg-neutral-surface transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-line bg-surface-secondary flex items-center justify-between gap-3 text-[12px]">
          <span className="text-ink-secondary">
            Rows {formatCount(pageStart + 1)}–
            {formatCount(Math.min(pageStart + PAGE_SIZE, filteredRows.length))} of{' '}
            {formatCount(filteredRows.length)}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 control-radius bg-surface border border-line-strong font-medium text-ink disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous
            </button>
            <span className="text-ink font-medium">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 control-radius bg-surface border border-line-strong font-medium text-ink disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
