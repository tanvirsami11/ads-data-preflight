import { Loader2, Play, RotateCcw } from 'lucide-react';
import {
  SUPPORTED_FALLBACK_TIMEZONES,
  type DateConvention,
  type IdentifierEncodingMode,
  type UpdTaggingStatus,
  type ValidationConfig,
} from '../engine';

interface ValidationSettingsProps {
  config: ValidationConfig;
  hasDataset: boolean;
  isRunning: boolean;
  hasResults: boolean;
  hasUnappliedChanges: boolean;
  onUpdateSetting: <K extends keyof Omit<ValidationConfig, 'workflow'>>(
    key: K,
    value: ValidationConfig[K]
  ) => void;
  onRunPreflight: () => void;
  onReset: () => void;
}

export function ValidationSettings({
  config,
  hasDataset,
  isRunning,
  hasResults,
  hasUnappliedChanges,
  onUpdateSetting,
  onRunPreflight,
  onReset,
}: ValidationSettingsProps) {
  const isEnhancedLeads = config.workflow === 'ENHANCED_CONVERSIONS_FOR_LEADS';

  return (
    <section aria-labelledby="validation-settings-heading" className="mt-5 card-surface p-5 sm:p-6">
      <div>
        <span className="text-[12px] font-semibold text-brand">Step 4 &amp; Step 5</span>
        <h2
          id="validation-settings-heading"
          className="text-[18px] font-semibold text-ink m-0 mt-0.5"
        >
          Configure validation rules &amp; run preflight
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary m-0">
          Preflight never guesses ambiguous slash dates or missing timezones unless you explicitly specify your file’s convention below.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Timestamp Convention */}
        <div>
          <label
            htmlFor="date-convention-select"
            className="block text-[13px] font-semibold text-ink mb-1"
          >
            Expected timestamp / date convention
          </label>
          <select
            id="date-convention-select"
            value={config.dateConvention}
            onChange={(e) => onUpdateSetting('dateConvention', e.target.value as DateConvention)}
            className="w-full h-10 px-3 control-radius bg-surface border border-line-strong text-[13px] text-ink"
          >
            <option value="ISO_STRICT">
              ISO 8601 strict (YYYY-MM-DD — Recommended, flags slash dates)
            </option>
            <option value="MM_DD_YYYY">
              Allow US slash dates (MM/DD/YYYY HH:mm:ss)
            </option>
            <option value="DD_MM_YYYY">
              Allow international slash dates (DD/MM/YYYY HH:mm:ss)
            </option>
          </select>
          <p className="mt-1 text-[12px] text-ink-muted m-0">
            ISO 8601 (<code className="font-mono">2026-10-14T14:30:00Z</code>) avoids regional month/day ambiguity.
          </p>
        </div>

        {/* Fallback Timezone */}
        <div>
          <label
            htmlFor="fallback-tz-select"
            className="block text-[13px] font-semibold text-ink mb-1"
          >
            Fallback timezone (when rows omit timezone offset)
          </label>
          <select
            id="fallback-tz-select"
            value={config.fallbackTimezone}
            onChange={(e) => onUpdateSetting('fallbackTimezone', e.target.value)}
            className="w-full h-10 px-3 control-radius bg-surface border border-line-strong text-[13px] text-ink"
          >
            <option value="">
              None — require explicit timezone offset on every row (Recommended)
            </option>
            {SUPPORTED_FALLBACK_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[12px] text-ink-muted m-0">
            Rows without a timezone offset are flagged as errors unless a fallback timezone is chosen here.
          </p>
        </div>

        {/* Enhanced Conversions for Leads specific controls */}
        {isEnhancedLeads && (
          <>
            <div>
              <label
                htmlFor="identifier-mode-select"
                className="block text-[13px] font-semibold text-ink mb-1"
              >
                Customer identifier encoding
              </label>
              <select
                id="identifier-mode-select"
                value={config.identifierMode}
                onChange={(e) =>
                  onUpdateSetting('identifierMode', e.target.value as IdentifierEncodingMode)
                }
                className="w-full h-10 px-3 control-radius bg-surface border border-line-strong text-[13px] text-ink"
              >
                <option value="PLAIN_TEXT">
                  Plain text (Data Manager normalizes &amp; hashes on upload)
                </option>
                <option value="PRE_HASHED_SHA256">
                  Pre-hashed SHA-256 (64-character hexadecimal digests)
                </option>
              </select>
              <p className="mt-1 text-[12px] text-ink-muted m-0">
                Checks E.164 phone and email syntax in Plain-text mode, or 64-char hex structure in Pre-hashed mode.
              </p>
            </div>

            <div>
              <label
                htmlFor="upd-tagging-select"
                className="block text-[13px] font-semibold text-ink mb-1"
              >
                Website user-provided data tagging status
              </label>
              <select
                id="upd-tagging-select"
                value={config.userProvidedDataTagging}
                onChange={(e) =>
                  onUpdateSetting('userProvidedDataTagging', e.target.value as UpdTaggingStatus)
                }
                className="w-full h-10 px-3 control-radius bg-surface border border-line-strong text-[13px] text-ink"
              >
                <option value="CONFIGURED">
                  Configured on website lead forms (Google tag / GTM)
                </option>
                <option value="NOT_CONFIGURED">Not configured yet</option>
                <option value="UNSURE">Unsure</option>
              </select>
              <p className="mt-1 text-[12px] text-ink-muted m-0">
                Required when matching offline leads by email/phone without a Google Click ID.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Primary Action Bar */}
      <div className="mt-5 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!hasDataset || isRunning}
            onClick={onRunPreflight}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 control-radius bg-brand text-white text-[14px] font-semibold hover:bg-brand-hover active:translate-y-px disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Running preflight…
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                Run preflight
              </>
            )}
          </button>

          {!hasDataset && (
            <span className="text-[12px] text-ink-muted">
              Upload a CSV/TSV file or click a sample button in Step 2 to enable preflight.
            </span>
          )}
          {hasResults && hasUnappliedChanges && hasDataset && (
            <span className="text-[12px] text-brand font-medium">
              Mappings or settings changed — click Run preflight to refresh diagnostics.
            </span>
          )}
        </div>

        {hasDataset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2 control-radius bg-surface border border-line text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-neutral-surface transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset workspace
          </button>
        )}
      </div>
    </section>
  );
}
