import { ShieldCheck } from 'lucide-react';

export function HeroSection() {
  return (
    <section className="pt-8 pb-6">
      <div className="max-w-3xl">
        <p className="text-[12px] font-semibold uppercase tracking-wider text-brand m-0">
          Google Ads Conversion File Preflight
        </p>
        <h1 className="mt-1.5 text-[30px] sm:text-[34px] font-bold tracking-tight text-ink leading-[1.2] m-0">
          Validate Google Ads conversion files before uploading.
        </h1>
        <p className="mt-3 text-[15px] text-ink-secondary leading-[1.6] m-0">
          Catch conversion upload errors before they reach Google Ads. Check CSV and TSV structure,
          ISO 8601 timestamps, timezones, click IDs, E.164 phone numbers, SHA-256 hashes, ISO 4217
          currencies, and duplicate events for Google Ads Data Manager.
        </p>

        <div className="mt-3.5 space-y-1 text-[13px] text-ink-secondary">
          <p className="inline-flex items-center gap-1.5 font-medium text-ink m-0">
            <ShieldCheck className="w-4 h-4 text-success-ink shrink-0" aria-hidden="true" />
            <span>
              Your conversion files are processed locally in your browser. We do not upload or store your customer data.
            </span>
          </p>
          <p className="m-0 text-[12px] sm:text-[13px] text-ink-secondary">
            No account required • Sensitive customer identifiers are automatically redacted in diagnostic previews and exports.
          </p>
        </div>
      </div>
    </section>
  );
}
