const FAQ_ITEMS = [
  {
    question: 'Does Ads Data Preflight upload my conversion file or connect to Google Ads?',
    answer:
      'No. All CSV and TSV parsing, validation, and diagnostic report generation run locally in your browser memory. No files, rows, customer emails, phone numbers, or click IDs are ever sent to any server, nor stored in localStorage or sessionStorage. On the hosted Cloudflare Pages site, Cloudflare Web Analytics records aggregate page-load and visit metrics without accessing your conversion files.',
  },
  {
    question: 'Does passing local preflight guarantee Google Ads will credit every conversion?',
    answer:
      'No. Local preflight catches structural, header, timestamp, timezone, E.164 phone, email, SHA-256 hex, currency, event_source, and duplicate-candidate errors before you upload. Google Ads still evaluates account-level conversion action settings, click lookback windows, expired or invalid GCLIDs, consent signals, and identity match rates during server-side ingestion.',
  },
  {
    question: 'Why are duplicate conversion candidates marked as warnings rather than auto-deleted?',
    answer:
      'Preflight never silently alters or deletes your source conversion data. Duplicate candidates are highlighted with exact row references because Google Ads Data Manager may deduplicate identical transaction IDs or event signatures during downstream processing even when the initial upload status looks successful.',
  },
  {
    question: 'Can this tool hash plain-text customer emails or phone numbers for me?',
    answer:
      'No—customer-data hashing and file rewriting are intentionally excluded from this preflight validator so your source file remains untouched. If your file is plain text, Google Ads Data Manager can normalize and hash identifiers on upload; if your file is already hashed, switch Customer Identifier Encoding to Pre-hashed SHA-256 to validate 64-character hex formatting.',
  },
  {
    question: 'Which file formats are supported right now?',
    answer:
      'UTF-8 encoded CSV (.csv) and TSV (.tsv) files are supported in this MVP. XLS/XLSX spreadsheets and Avro files are not yet supported—export Excel workbooks as UTF-8 CSV first.',
  },
  {
    question: 'What event_source values does Google Ads Data Manager accept?',
    answer:
      'Documented Google Data Manager event_source values include WEB, APP, IN STORE (or IN_STORE), PHONE, and OTHER. Unrecognized channel names are flagged during preflight so you can map them to an accepted enum value.',
  },
];

export function FAQSection() {
  return (
    <section aria-labelledby="faq-heading" className="mt-12">
      <h2 id="faq-heading" className="text-[20px] font-semibold text-ink m-0">
        Frequently asked questions
      </h2>
      <p className="mt-1.5 text-[13px] text-ink-secondary m-0">
        Answers about validating Google Ads Data Manager CSV and TSV uploads locally.
      </p>

      <div className="mt-4 divide-y divide-line card-surface overflow-hidden">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group p-4 sm:p-5">
            <summary className="list-none flex items-center justify-between gap-4 cursor-pointer text-[14px] font-semibold text-ink">
              <span>{item.question}</span>
              <span
                aria-hidden="true"
                className="text-ink-secondary text-[16px] font-normal transition-transform group-open:rotate-45 shrink-0"
              >
                +
              </span>
            </summary>
            <p className="mt-2.5 text-[13px] text-ink-secondary leading-relaxed m-0 pr-6">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
