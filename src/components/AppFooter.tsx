import { ExternalLink, Lock } from 'lucide-react';

export function AppFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface py-8">
      <div className="workspace-container flex flex-col md:flex-row md:items-start md:justify-between gap-6 text-[12px] text-ink-secondary">
        <div className="space-y-1.5 max-w-xl">
          <p className="font-semibold text-[13px] text-ink m-0">
            Ads Data Preflight — Google Ads Conversion File Preflight
          </p>
          <p className="flex items-center gap-1.5 m-0 text-ink-secondary">
            <Lock className="w-3.5 h-3.5 text-success-ink shrink-0" aria-hidden="true" />
            <span>
              Your conversion files are processed locally in your browser. We do not upload or store your customer data.
            </span>
          </p>
          <p className="text-ink-muted m-0">
            Hosted on Cloudflare Pages with Cloudflare Web Analytics for aggregate page-load and visit metrics (conversion file contents are never accessed).
          </p>
          <p className="text-ink-muted m-0">
            Independent preflight utility. Not affiliated with, endorsed by, or operated by Google LLC. Does not submit conversions or guarantee attribution.
          </p>
        </div>

        <div className="flex flex-col md:items-end gap-1.5">
          <a href="/google-ads-offline-conversion-import-csv.html" className="text-ink-secondary hover:text-ink transition-colors">Offline conversion import CSV guide</a>
          <a href="/enhanced-conversions-for-leads-csv.html" className="text-ink-secondary hover:text-ink transition-colors">Enhanced Conversions for Leads CSV guide</a>
          <a href="/gclid-scientific-notation-fix.html" className="text-ink-secondary hover:text-ink transition-colors">Fix GCLID scientific notation</a>
          <a href="/privacy.html" className="text-ink-secondary hover:text-ink transition-colors">Privacy</a>
          <a href="/terms.html" className="text-ink-secondary hover:text-ink transition-colors">Terms</a>
          <a
            href="https://support.google.com/google-ads-data-manager/answer/18830071"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-ink hover:text-brand transition-colors"
          >
            Google Ads Data Manager documentation
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          <a
            href="https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/send-events"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink transition-colors"
          >
            Data Manager API event specification
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
