import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Files,
  Info,
  ShieldAlert,
} from 'lucide-react';
import type { PreflightFinding, PreflightSummaryCounts } from '../engine';
import { formatCount } from '../utils/formatters';

interface ValidationSummaryProps {
  summary: PreflightSummaryCounts;
  datasetAndHeaderFindings: PreflightFinding[];
}

export function ValidationSummary({
  summary,
  datasetAndHeaderFindings,
}: ValidationSummaryProps) {
  const bannerConfig =
    summary.overallStatus === 'READY_FOR_UPLOAD'
      ? {
          Icon: CheckCircle2,
          title: 'Preflight passed — no blocking errors or warnings detected',
          subtitle:
            'Structural, timestamp, currency, and identifier syntax checks passed locally. Passing local preflight checks does not guarantee Google Ads attribution, lookback eligibility, or identity matching.',
          classes: 'bg-success-surface border-success-line text-success-ink',
        }
      : summary.overallStatus === 'NEEDS_REVIEW'
        ? {
            Icon: AlertTriangle,
            title: 'Preflight completed with warnings — review before uploading',
            subtitle:
              'No blocking errors were found, but warnings or duplicate conversion candidates may cause rows to be deduplicated or rejected during Google Ads Data Manager processing.',
            classes: 'bg-warning-surface border-warning-line text-warning-ink',
          }
        : {
            Icon: ShieldAlert,
            title: 'Preflight blocked — fix errors before importing into Google Ads',
            subtitle:
              'Blocking structural, mapping, timestamp, currency, or identifier errors were detected. Correct these in your source pipeline or spreadsheet before uploading.',
            classes: 'bg-danger-surface border-danger-line text-danger-ink',
          };

  const BannerIcon = bannerConfig.Icon;

  return (
    <section aria-labelledby="validation-summary-heading" className="mt-8 space-y-4">
      <h2 id="validation-summary-heading" className="text-[18px] font-semibold text-ink m-0">
        Preflight readiness summary
      </h2>

      {/* Overall Readiness Banner */}
      <div
        data-testid="overall-readiness-banner"
        className={`p-4 rounded-[12px] border flex items-start gap-3 ${bannerConfig.classes}`}
      >
        <BannerIcon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-[14px] font-semibold m-0">{bannerConfig.title}</p>
          <p className="mt-1 text-[12px] text-ink leading-relaxed m-0">
            {bannerConfig.subtitle}
          </p>
        </div>
      </div>

      {/* 5 KPI Cards (Section 7) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div data-testid="kpi-total-records" className="card-surface p-3.5">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-[12px] font-medium">Total records</span>
            <Files className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold text-ink leading-none m-0">
            {formatCount(summary.totalRecords)}
          </p>
          <p className="mt-1.5 text-[11px] text-ink-muted m-0">Conversion rows parsed</p>
        </div>

        <div
          data-testid="kpi-errors"
          className={`rounded-[14px] border p-3.5 ${
            summary.blockingErrors > 0
              ? 'bg-danger-surface border-danger-line'
              : 'bg-surface border-line'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[12px] font-semibold ${
                summary.blockingErrors > 0 ? 'text-danger-ink' : 'text-ink-secondary'
              }`}
            >
              Errors
            </span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${
                summary.blockingErrors > 0 ? 'text-danger-ink' : 'text-ink-muted'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-[22px] font-bold leading-none m-0 ${
              summary.blockingErrors > 0 ? 'text-danger-ink' : 'text-ink'
            }`}
          >
            {formatCount(summary.blockingErrors)}
          </p>
          <p
            className={`mt-1.5 text-[11px] m-0 ${
              summary.blockingErrors > 0 ? 'text-danger-ink' : 'text-ink-muted'
            }`}
          >
            Blocking findings
          </p>
        </div>

        <div
          data-testid="kpi-warnings"
          className={`rounded-[14px] border p-3.5 ${
            summary.warnings > 0
              ? 'bg-warning-surface border-warning-line'
              : 'bg-surface border-line'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[12px] font-semibold ${
                summary.warnings > 0 ? 'text-warning-ink' : 'text-ink-secondary'
              }`}
            >
              Warnings
            </span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                summary.warnings > 0 ? 'text-warning-ink' : 'text-ink-muted'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-[22px] font-bold leading-none m-0 ${
              summary.warnings > 0 ? 'text-warning-ink' : 'text-ink'
            }`}
          >
            {formatCount(summary.warnings)}
          </p>
          <p
            className={`mt-1.5 text-[11px] m-0 ${
              summary.warnings > 0 ? 'text-warning-ink' : 'text-ink-muted'
            }`}
          >
            Review before upload
          </p>
        </div>

        <div
          data-testid="kpi-ready"
          className="rounded-[14px] border border-success-line bg-success-surface p-3.5"
        >
          <div className="flex items-center justify-between text-success-ink">
            <span className="text-[12px] font-semibold">Ready records</span>
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold text-success-ink leading-none m-0">
            {formatCount(summary.readyRecords)}
          </p>
          <p className="mt-1.5 text-[11px] text-success-ink font-medium m-0">
            Zero errors or warnings
          </p>
        </div>

        <div
          data-testid="kpi-duplicates"
          className={`rounded-[14px] border p-3.5 col-span-2 sm:col-span-1 ${
            summary.duplicateCandidates > 0
              ? 'bg-warning-surface border-warning-line'
              : 'bg-surface border-line'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-[12px] font-medium ${
                summary.duplicateCandidates > 0 ? 'text-warning-ink' : 'text-ink-secondary'
              }`}
            >
              Duplicate candidates
            </span>
            <Copy
              className={`w-4 h-4 shrink-0 ${
                summary.duplicateCandidates > 0 ? 'text-warning-ink' : 'text-ink-muted'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-[22px] font-bold leading-none m-0 ${
              summary.duplicateCandidates > 0 ? 'text-warning-ink' : 'text-ink'
            }`}
          >
            {formatCount(summary.duplicateCandidates)}
          </p>
          <p
            className={`mt-1.5 text-[11px] m-0 ${
              summary.duplicateCandidates > 0 ? 'text-warning-ink' : 'text-ink-muted'
            }`}
          >
            Repeated events in file
          </p>
        </div>
      </div>

      {/* File, Header & Workflow-Level Findings */}
      {datasetAndHeaderFindings.length > 0 && (
        <div className="card-surface p-4 sm:p-5 space-y-2.5">
          <h3 className="text-[14px] font-semibold text-ink m-0">
            File, header &amp; workflow checks ({datasetAndHeaderFindings.length})
          </h3>
          <div className="space-y-2">
            {datasetAndHeaderFindings.map((finding) => {
              const isErr = finding.severity === 'ERROR';
              const isWarn = finding.severity === 'WARNING';
              const ItemIcon = isErr ? AlertCircle : isWarn ? AlertTriangle : Info;
              const boxClass = isErr
                ? 'bg-danger-surface border-danger-line'
                : isWarn
                  ? 'bg-warning-surface border-warning-line'
                  : 'bg-surface-secondary border-line';
              const badgeClass = isErr
                ? 'text-danger-ink'
                : isWarn
                  ? 'text-warning-ink'
                  : 'text-brand';

              return (
                <div
                  key={finding.id}
                  className={`p-3 rounded-[10px] border flex items-start gap-2.5 text-[12px] ${boxClass}`}
                >
                  <ItemIcon className={`w-4 h-4 shrink-0 mt-0.5 ${badgeClass}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-semibold text-[13px] ${isErr ? 'text-danger-ink' : isWarn ? 'text-warning-ink' : 'text-ink'}`}>
                        {finding.title}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-surface border border-line font-mono text-[11px] text-ink-secondary">
                        {finding.code}
                      </span>
                      {finding.columnName && (
                        <span className="font-mono text-[11px] text-ink-secondary">
                          Column: {finding.columnName}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-ink m-0 leading-relaxed">{finding.explanation}</p>
                    <p className="mt-1 text-ink-secondary m-0">
                      <strong className="font-semibold text-ink">Fix: </strong>
                      {finding.recommendation}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
