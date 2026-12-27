import { Lock } from 'lucide-react';

export function AppHeader() {
  return (
    <header className="min-h-16 bg-surface border-b border-line flex items-center py-2">
      <div className="workspace-container flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <a
          href="#"
          className="inline-flex items-center gap-2 text-ink no-underline rounded-lg py-0.5 whitespace-nowrap"
          aria-label="Ads Data Preflight home"
        >
          <span
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-[8px] bg-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3.2L19.2 6.2V11.8C19.2 16.3 16.1 20.1 12 21.3C7.9 20.1 4.8 16.3 4.8 11.8V6.2L12 3.2Z"
                fill="#0E7C6B"
                fillOpacity="0.95"
              />
              <path
                d="M8.8 12.2L11 14.4L15.5 9.6"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-semibold text-[14px] sm:text-[15px] tracking-tight text-ink">
            Ads Data Preflight
          </span>
        </a>

        <div className="flex items-center gap-2.5 sm:gap-5 whitespace-nowrap">
          <div
            className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-surface-secondary border border-line text-[11px] sm:text-[12px] font-medium text-ink-secondary"
            title="Your conversion files are processed locally in your browser. We do not upload or store your customer data."
          >
            <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-success-ink shrink-0" aria-hidden="true" />
            <span>Local processing</span>
          </div>

          <a
            href="#how-it-works"
            className="text-[12px] sm:text-[13px] font-medium text-ink-secondary hover:text-ink transition-colors py-1"
          >
            How it works
          </a>
        </div>
      </div>
    </header>
  );
}
