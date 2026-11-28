import { Search, X } from 'lucide-react';
import type { PreflightSummaryCounts } from '../engine';
import { formatCount } from '../utils/formatters';

export type RowFilterCategory = 'ALL' | 'ERROR' | 'WARNING' | 'DUPLICATE' | 'READY';

interface FindingsToolbarProps {
  searchQuery: string;
  activeFilter: RowFilterCategory;
  summary: PreflightSummaryCounts;
  filteredCount: number;
  onSearchChange: (q: string) => void;
  onFilterChange: (filter: RowFilterCategory) => void;
}

export function FindingsToolbar({
  searchQuery,
  activeFilter,
  summary,
  filteredCount,
  onSearchChange,
  onFilterChange,
}: FindingsToolbarProps) {
  const tabs: { id: RowFilterCategory; label: string; count: number }[] = [
    { id: 'ALL', label: 'All rows', count: summary.totalRecords },
    { id: 'ERROR', label: 'With errors', count: summary.errorRecords },
    { id: 'WARNING', label: 'Warnings only', count: summary.warningOnlyRecords },
    { id: 'DUPLICATE', label: 'Duplicates', count: summary.duplicateCandidates },
    { id: 'READY', label: 'Ready', count: summary.readyRecords },
  ];

  return (
    <div className="p-4 sm:p-5 border-b border-line flex flex-col gap-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by row #, column, rule code, or issue…"
            aria-label="Search row diagnostics"
            className="w-full h-9 pl-9 pr-8 control-radius bg-surface border border-line-strong text-[13px] text-ink placeholder:text-ink-muted"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <span className="text-[12px] text-ink-secondary" aria-live="polite">
          Showing <strong className="font-semibold text-ink">{formatCount(filteredCount)}</strong> of{' '}
          {formatCount(summary.totalRecords)} record{summary.totalRecords === 1 ? '' : 's'}
        </span>
      </div>

      <div
        role="group"
        aria-label="Filter conversion records by status"
        className="flex flex-wrap items-center gap-1.5"
      >
        {tabs.map((tab) => {
          const isSelected = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 badge-radius text-[12px] font-medium border transition cursor-pointer ${
                isSelected
                  ? 'bg-brand text-white border-brand'
                  : 'bg-surface-secondary text-ink-secondary border-line hover:text-ink hover:border-line-strong'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-semibold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-surface text-ink-secondary border border-line'
                }`}
              >
                {formatCount(tab.count)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
