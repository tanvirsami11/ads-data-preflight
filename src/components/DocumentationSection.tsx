import { ExternalLink } from 'lucide-react';

export function DocumentationSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="mt-14 pt-10 border-t border-line space-y-10"
    >
      {/* How it works */}
      <div>
        <h2 id="how-it-works-heading" className="text-[20px] font-semibold text-ink m-0">
          How Google Ads conversion file preflight works
        </h2>
        <p className="mt-2 text-[14px] text-ink-secondary max-w-3xl m-0 leading-relaxed">
          Failed or partially rejected conversion uploads in Google Ads Data Manager often come down
          to preventable formatting issues—missing timezone offsets, regional slash-date ambiguity,
          Excel-corrupted GCLIDs, non-E.164 phone numbers, or currency symbols inside value cells.
          Running a local preflight check lets your team fix source files before importing.
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface p-4">
            <span className="inline-flex w-6 h-6 rounded-full bg-brand-subtle text-brand text-[12px] font-semibold items-center justify-center">
              1
            </span>
            <h3 className="mt-2.5 text-[14px] font-semibold text-ink m-0">
              Select your import workflow
            </h3>
            <p className="mt-1.5 text-[13px] text-ink-secondary m-0 leading-relaxed">
              Choose Offline Conversion Import (click IDs) or Enhanced Conversions for Leads
              (first-party email and phone identifiers) so incompatible rules are never mixed.
            </p>
          </div>

          <div className="card-surface p-4">
            <span className="inline-flex w-6 h-6 rounded-full bg-brand-subtle text-brand text-[12px] font-semibold items-center justify-center">
              2
            </span>
            <h3 className="mt-2.5 text-[14px] font-semibold text-ink m-0">
              Parse CSV or TSV strictly as text
            </h3>
            <p className="mt-1.5 text-[13px] text-ink-secondary m-0 leading-relaxed">
              Every cell stays a raw string in browser memory—preserving leading zeros, long click
              identifiers, quotes, and source line numbers.
            </p>
          </div>

          <div className="card-surface p-4">
            <span className="inline-flex w-6 h-6 rounded-full bg-brand-subtle text-brand text-[12px] font-semibold items-center justify-center">
              3
            </span>
            <h3 className="mt-2.5 text-[14px] font-semibold text-ink m-0">
              Confirm mappings &amp; conventions
            </h3>
            <p className="mt-1.5 text-[13px] text-ink-secondary m-0 leading-relaxed">
              Map your CRM headers to Data Manager fields and declare whether identifiers are plain
              text or pre-hashed SHA-256 and whether a fallback timezone applies.
            </p>
          </div>

          <div className="card-surface p-4">
            <span className="inline-flex w-6 h-6 rounded-full bg-brand-subtle text-brand text-[12px] font-semibold items-center justify-center">
              4
            </span>
            <h3 className="mt-2.5 text-[14px] font-semibold text-ink m-0">
              Review &amp; export redacted diagnostics
            </h3>
            <p className="mt-1.5 text-[13px] text-ink-secondary m-0 leading-relaxed">
              Inspect exact row numbers and fixes, then export a PII-redacted CSV or JSON report for
              your CRM or analytics engineering team.
            </p>
          </div>
        </div>
      </div>

      {/* Common Data Manager upload problems & Workflow Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-surface p-5 sm:p-6">
          <h2 className="text-[18px] font-semibold text-ink m-0">
            Common Google Ads Data Manager upload problems
          </h2>
          <ul className="mt-3.5 pl-5 space-y-2 text-[13px] text-ink leading-relaxed m-0">
            <li>
              <strong>Missing timezone offsets:</strong> Timestamps like{' '}
              <code className="font-mono text-[12px]">2026-10-14 14:30:00</code> without{' '}
              <code className="font-mono text-[12px]">Z</code> or{' '}
              <code className="font-mono text-[12px]">-05:00</code> fail or shift hours unless a
              consistent timezone is configured.
            </li>
            <li>
              <strong>Ambiguous regional slash dates:</strong> Values such as{' '}
              <code className="font-mono text-[12px]">03/04/2026</code> can be read as March 4 or
              April 3. ISO 8601 (<code className="font-mono text-[12px]">YYYY-MM-DDTHH:mm:ssZ</code>)
              eliminates template ambiguity.
            </li>
            <li>
              <strong>Non-E.164 phone numbers:</strong> Phone numbers missing a leading{' '}
              <code className="font-mono text-[12px]">+</code> or containing spaces, dashes, or
              parentheses fail strict E.164 normalization.
            </li>
            <li>
              <strong>Spreadsheet-corrupted click IDs &amp; values:</strong> Re-saving CSVs in Excel
              can turn numeric-looking IDs into <code className="font-mono text-[12px]">1.84E+21</code>,
              and currency symbols (<code className="font-mono text-[12px]">$450.00</code>) break
              numeric value parsing.
            </li>
            <li>
              <strong>Invalid headers or row widths:</strong> Headers starting with numbers,
              exceeding 256 characters, or unquoted commas shifting column counts cause structural
              rejection.
            </li>
          </ul>
        </div>

        <div className="card-surface p-5 sm:p-6">
          <h2 className="text-[18px] font-semibold text-ink m-0">
            Offline Conversion Import vs. Enhanced Conversions for Leads
          </h2>
          <div className="mt-3.5 space-y-3 text-[13px] text-ink leading-relaxed">
            <div className="p-3.5 rounded-[10px] bg-surface-secondary border border-line">
              <h3 className="text-[14px] font-semibold text-ink m-0">
                Offline Conversion Import (Click-based)
              </h3>
              <p className="mt-1 text-ink-secondary m-0">
                Matches offline CRM milestones using <code className="font-mono text-[12px]">GCLID</code>{' '}
                (or <code className="font-mono text-[12px]">GBRAID</code> /{' '}
                <code className="font-mono text-[12px]">WBRAID</code>) captured from landing page
                URLs. Conversions must occur after the ad click and within your conversion action’s
                lookback window (up to 90 days).
              </p>
            </div>

            <div className="p-3.5 rounded-[10px] bg-surface-secondary border border-line">
              <h3 className="text-[14px] font-semibold text-ink m-0">
                Enhanced Conversions for Leads (User-provided data)
              </h3>
              <p className="mt-1 text-ink-secondary m-0">
                Matches offline leads using first-party customer email addresses and/or E.164 phone
                numbers (either plain text normalized &amp; hashed by Data Manager, or pre-hashed
                64-character hexadecimal SHA-256 digests), paired with website user-provided data
                tagging.
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-line text-[12px] text-ink-secondary space-y-1">
            <span className="font-semibold text-ink block">Official Google references:</span>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <a
                href="https://support.google.com/google-ads-data-manager/answer/18830071"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand hover:text-brand-hover underline"
              >
                Data Manager formatting guide
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://support.google.com/google-ads-data-manager/answer/14184381"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand hover:text-brand-hover underline"
              >
                Data Manager CSV setup
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://support.google.com/google-ads/answer/13321563"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand hover:text-brand-hover underline"
              >
                Enhanced Conversions for Leads
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href="https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/send-events"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand hover:text-brand-hover underline"
              >
                Data Manager API offline events
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
