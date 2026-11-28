# PROJECT CONTEXT & HANDOVER — Ads Data Preflight

This handover document provides complete architectural, technical, verification, and operational context for continuing work on **Ads Data Preflight** in its dedicated Antigravity project workspace (`C:\Users\Lenovo\Projects\AdsDataPreflight`).

For setup commands, see `README.md`. For detailed verification logs and test evidence, see `DELIVERY_REPORT.md`.

---

## 1. Product Identity and Purpose

- **Working Name:** Ads Data Preflight (Portfolio Product #3)
- **Full Title:** Google Ads Conversion File Preflight
- **Tagline:** *"Catch conversion upload errors before they reach Google Ads."*
- **Purpose:** A privacy-first, client-side preflight utility for PPC freelancers, Google Ads agencies, and lead-generation teams to validate conversion upload CSV and TSV files before importing them through **Google Ads Data Manager**.
- **Positioning & Disclaimers:**
  - Independent utility; not affiliated with, endorsed by, or operated by Google LLC (uses an original geometric shield-check brand mark, never Google logos).
  - Does not connect to Google Ads APIs, submit conversions, hash/rewrite customer files, or guarantee Google Ads attribution, lookback credit, or identity match rates.

---

## 2. Technology Stack and Architecture

- **Frontend & Styling:** React `^19.0.0`, TypeScript `~5.7.3`, Tailwind CSS `^4.0.9` (`@tailwindcss/vite`), Lucide React `^0.475.0`
- **CSV/TSV Parsing:** PapaParse `^5.5.2` (`dynamicTyping: false` strict string mode)
- **Build Tool:** Vite `^6.2.0` (with custom `canonicalMetaPlugin` in `vite.config.ts` injecting `VITE_SITE_URL` / `CF_PAGES_URL` into `index.html`)
- **Automated Testing:** Vitest `^3.0.7` + JSDOM + React Testing Library, and Playwright `^1.51.0` (Chromium, running on port `4175` against static `vite preview`)
- **Architectural Separation:**
  - `src/engine/` is 100% independent of React and deterministic.
  - `src/workers/preflight.worker.ts` offloads `runPreflightValidation` to an ES module Web Worker for datasets `>= 500` rows when `Worker` is available, falling back seamlessly to inline execution in JSDOM or smaller files.
  - `src/hooks/usePreflightWorkspace.ts` holds all parsed records strictly in React memory (zero `localStorage`, zero `sessionStorage`, zero backend calls) and revokes temporary Blob URLs after downloads.

---

## 3. Current Folder Structure

```text
C:\Users\Lenovo\Projects\AdsDataPreflight
├── dist/                           # Verified production static build output (gitignored)
├── e2e/
│   └── preflight.spec.ts           # Playwright Chromium E2E, responsive & privacy suites
├── public/
│   ├── _headers                    # Cloudflare Pages security headers
│   ├── favicon.svg                 # Original shield-check icon
│   ├── robots.txt                  # Search crawler rules
│   └── sitemap.xml                 # XML sitemap
├── src/
│   ├── __tests__/
│   │   ├── App.test.tsx            # Component workflow tests
│   │   └── engine.test.ts          # Unit tests for parser, rules, redaction & 5k batch
│   ├── components/                 # Locked 14-component UI workspace
│   ├── data/
│   │   └── sampleDatasets.ts       # Synthetic Sample A (clean) & Sample B (with issues)
│   ├── engine/                     # Pure TypeScript validation, mapping, redaction & export engine
│   ├── hooks/
│   │   └── usePreflightWorkspace.ts
│   ├── styles/
│   │   └── index.css               # Locked CSS variables and Tailwind @theme tokens
│   ├── test/
│   │   └── setup.ts
│   ├── utils/
│   │   ├── download.ts
│   │   └── formatters.ts
│   ├── workers/
│   │   └── preflight.worker.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── .env.example
├── .gitignore
├── DELIVERY_REPORT.md              # Full MVP verification & QA evidence report
├── PROJECT_CONTEXT.md              # This handover document
├── README.md                       # Local run & Cloudflare Pages setup guide
├── index.html
├── package.json
├── playwright.config.ts
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
└── vite.config.ts
```

---

## 4. Implemented Features

1. **Step 1 — Workflow Selector (`WorkflowSelector.tsx`):** Switches cleanly between **Offline Conversion Import** and **Enhanced Conversions for Leads**, adapting required mappings, validation settings, and rules without mixing incompatible checks.
2. **Step 2 — File Uploader & Synthetic Samples (`FileUploader.tsx`, `sampleDatasets.tsx`):** Drag-and-drop and file-picker support for UTF-8 `.csv` and `.tsv` files, plus instant one-click synthetic fixtures (**Try clean sample** and **Try sample with issues**) using `.example` domains and `555-01xx` numbers.
3. **Step 3 — Column Mapper (`FieldMapper.tsx`, `columnMapper.ts`):** Pairs exact standard Data Manager column names automatically while keeping uncertain header hints (`occurred_at`, `deal_value`, `mobile`, etc.) unconfirmed until the user clicks to confirm or selects from dropdowns.
4. **Step 4 & 5 — Validation Settings & Execution (`ValidationSettings.tsx`):** Configures timestamp/date convention (`ISO_STRICT`, `MM_DD_YYYY`, `DD_MM_YYYY`), explicit fallback timezone (`None` default or UTC offsets), identifier encoding (`PLAIN_TEXT` vs `PRE_HASHED_SHA256`), and website user-provided data tagging status.
5. **Results & Row Inspection (`ValidationSummary.tsx`, `FindingsToolbar.tsx`, `FindingsTable.tsx`, `FindingDetailDrawer.tsx`):** Displays overall readiness banner, 5 KPI cards (`Total records`, `Errors`, `Warnings`, `Ready records`, `Duplicate candidates`), file/header/workflow checks, filterable/searchable 50-row paginated table, and a slide-over/full-screen row drawer with redacted mapped field snapshots.
6. **Step 6 — Redacted Diagnostic Exports (`ExportPanel.tsx`, `diagnosticExport.ts`, `redaction.ts`):** Exports structured **Diagnostic CSV** and **Diagnostic JSON** reports with customer PII (`email`, `phone_number`, `gclid`, `gbraid`, `wbraid`, `order_id`, `event_id`) automatically masked; never alters the uploaded conversion file.

---

## 5. Important Validation Rules and Official Sources

Rules in `src/engine/` are grounded in four official Google references:
- https://support.google.com/google-ads-data-manager/answer/18830071 (Data Manager formatting requirements)
- https://support.google.com/google-ads-data-manager/answer/14184381 (Data Manager CSV setup)
- https://support.google.com/google-ads/answer/13321563 (Enhanced Conversions for Leads)
- https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/send-events (Data Manager API offline event specification)

Key enforced behaviors:
- **Structural & Headers:**Paired quotes, uniform row column counts, non-empty dataset, non-empty unique headers `<= 256` chars starting with `[A-Za-z_]`, ASCII/UTF-8 text only (rejects binary/ZIP/UTF-16 and `.xls`/`.xlsx`/`.avro`).
- **Timestamps & Timezones:** Supports ISO 8601 (`Z` and `±HH:mm`), space-separated offsets, and named timezones; rejects date-only strings, impossible calendar dates, and invalid offsets (`<-12:00` or `>+14:00`). Never guesses ambiguous slash dates (`03/04/2026`) or missing timezones unless configured in Step 4. Warns on mixed timestamp formats across rows. Checks `conversion_date_time >= click_date_time` and `<= 90` days when `click_date_time` is mapped; shows an informational lookback advisory otherwise.
- **Workflow Fields:**
  - *Offline Conversion Import:* Requires timestamp + at least one click ID (`gclid`/`gbraid`/`wbraid`); flags Excel scientific-notation corruption (`1.84E+21`).
  - *Enhanced Conversions for Leads:* Requires timestamp + `email` and/or `phone_number`. Validates email syntax & strict E.164 (`^\+[1-9]\d{6,14}$`, no spaces/punctuation) in `PLAIN_TEXT` mode, or 64-char hex SHA-256 digests in `PRE_HASHED_SHA256` mode.
  - *Shared:* Plain decimal `conversion_value` (rejects `$` / `,`), uppercase ISO 4217 `currency_code`, case-sensitive `conversion_action` consistency, `event_source` enum (`WEB`, `APP`, `IN STORE`/`IN_STORE`, `PHONE`, `OTHER`), and non-destructive duplicate candidate warnings on `order_id`, `event_id`, or `(identifier + action + timestamp)`.

---

## 6. Design System and UI Decisions

- **Design Freeze Status:** Locked and visually verified across `1440px`, `1024px`, `768px`, `390px`, and `375px` viewports.
- **Tokens (`src/styles/index.css`):** Canvas `#F5F7FB`, Surface `#FFFFFF`, Secondary Surface `#F8FAFC`, Primary Text `#172033`, Secondary Text `#64748B`, Muted `#94A3B8`, Borders `#E2E8F0` / `#CBD5E1`, Brand `#3157D5` (hover `#2647B9`, subtle `#EEF2FF`, focus `#A5B4FC`), Success `#0F766E`, Warning `#B45309`, Danger `#B42318`.
- **Layout & Typography:** Local/system `Inter, ui-sans-serif, system-ui` font stack (zero remote font requests), `1180px` max container width, `14px` card radius, `9px` control radius, single-column/two-column responsive grids, and status badges always pairing icons + text labels alongside color.
- **Important Visual QA Decision:** Header-level blocking errors (e.g. `HEADER_INVALID_START` on an unmapped column) keep `summary.overallStatus = 'BLOCKED_BY_ERRORS'` without overriding clean row-level badges (`Ready` / `Warning`), preventing confusing `Error (0)` badges on valid rows.

---

## 7. Unit and Component Test Results

- **Command:** `npm test` (`vitest run`)
- **Result:** **2/2 test files passed, 11/11 tests passed** (`src/__tests__/engine.test.ts` and `src/__tests__/App.test.tsx`), covering all CSV/TSV edge cases, structural/header checks, timestamp/timezone/lookback rules, E.164/email/SHA-256 checks, Sample A & Sample B counts, PII redaction in exports, 5,000-row batch validation, and interactive UI flows.

---

## 8. Playwright Browser Test Results

- **Command:** `npm run test:e2e` (`playwright test` on Chromium against static `dist/` served on `http://127.0.0.1:4175`)
- **Result:** **4/4 E2E suites passed** (covering all 12 required browser scenarios: clean sample, broken sample, synthetic CSV & TSV uploads, workflow switching, uncertain column confirmation, validation settings, row detail drawer PII redaction, downloaded CSV & JSON file verification, workspace reset, network/storage/console privacy audit, static SEO assets, and zero horizontal overflow across `1440px`–`375px`).

---

## 9. Production Build and Security Audit Results

- **Build (`npm run build`):** Succeeded (`tsc -b && vite build` -> `dist/index.html`, `dist/assets/index-*.css`, `dist/assets/index-*.js`, `dist/assets/preflight.worker-*.js`, plus `favicon.svg`, `robots.txt`, `sitemap.xml`, `_headers`).
- **Dependency Audit (`npm audit --omit=dev`):** **0 vulnerabilities** in production dependencies.

---

## 10. Current Git Branch, Commit, and Remote Status

- **Active Branch:** `main`
- **Latest Commit:** `d143b39` (`d143b3915ea2120664395eab6d87e58fbc64a15d` — `Initial release: Ads Data Preflight MVP`)
- **Configured Git Remote:** None (`git remote -v` is empty; public push was intentionally withheld pending user authorization).
- **Working Tree Note:** All MVP files are committed in `d143b39`; `PROJECT_CONTEXT.md` has been added as an untracked handover file so existing Git history (`d143b39`) remains untouched.

---

## 11. Known Limitations and Unresolved Issues

- **File Formats:** `.csv` and `.tsv` (UTF-8/ASCII) are supported; `.xls`/`.xlsx` and `.avro` require exporting to UTF-8 CSV first.
- **No Source Mutation / Hashing:** Intentionally does not hash customer data or rewrite source conversion files.
- **Domain Placeholders:** `public/robots.txt`, `public/sitemap.xml`, and `.env.example` currently reference placeholder `https://ads-data-preflight.pages.dev` until a final production domain is assigned.
- **Dev-Only Transitive Advisories:** `npm audit --omit=dev` has `0` vulnerabilities; dev-only test tooling (`jsdom`/`vite` transitive packages) reports 3 npm notices that are excluded from `dist/`.

---

## 12. Exact Next Steps for Deployment

When continuing in the new **AdsDataPreflight** Antigravity project:

1. **Commit `PROJECT_CONTEXT.md` (optional):**
   ```powershell
   git add PROJECT_CONTEXT.md
   git commit -m "Add project context handover documentation"
   ```
2. **Create & Push to GitHub Repository (once authorized):**
   - Create an empty GitHub repository (e.g., `ads-data-preflight`) with no initial README/commits.
   - Verify remote is empty, set `origin`, and push `main`:
     ```powershell
     git remote add origin <GITHUB_REPO_URL>
     git ls-remote origin
     git push -u origin main
     ```
3. **Deploy on Cloudflare Pages:**
   - Connect the GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages**.
   - Set **Framework preset:** `Vite`, **Build command:** `npm run build`, **Build output directory:** `dist`.
   - Set `VITE_SITE_URL` to the production URL (and update `public/robots.txt` / `public/sitemap.xml` + add Google Search Console `<meta name="google-site-verification" ... />` in `index.html` when ready).
