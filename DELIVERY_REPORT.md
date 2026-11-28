# DELIVERY REPORT — Ads Data Preflight (Autonomous Live Product QA)

- **Product:** Ads Data Preflight — Google Ads Conversion File Preflight (Product #3)
- **Tagline:** *"Catch conversion upload errors before they reach Google Ads."*
- **Project Path:** `C:\Users\Lenovo\Projects\AdsDataPreflight`
- **GitHub Repository:** `https://github.com/tanvirsami11/ads-data-preflight` (`main`)
- **Live Production URL:** `https://ads-data-preflight.pages.dev/`
- **Delivery Status:** Live on Cloudflare Pages, autonomously QA-verified in Playwright Chromium across both workflows, 5 live defects discovered & fixed with regression tests, re-verified live with `0` remaining defects.

---

## 1. Check Status Matrix (Passed / Failed / Blocked / Unverified)

### Passed Checks
- **Official Google Ads Data Manager Rule Alignment:** Verified against official Google Ads Data Manager CSV formatting (`18830071`, `14184381`), Enhanced Conversions for Leads (`13321563`), and Data Manager API (`events:ingest` offline events) documentation. Optional fields are never falsely required; workflow-specific rules stay isolated.
- **Both Import Workflows Tested Live (`https://ads-data-preflight.pages.dev/`):**
  - **Workflow A — Offline Conversion Import:** Validated GCLID/GBRAID/WBRAID click identifiers, scientific-notation corruption (`2.9184E+22`), ISO 8601 & localized slash timestamps, missing timezones & fallback timezone overrides, click-time chronology (`conversion < click`) and 90-day lookback (`> 90` days), numeric values, ISO 4217 currencies, `event_source` enums, conversion action casing, and `order_id` / composite duplicate candidates.
  - **Workflow B — Enhanced Conversions for Leads:** Validated plain-text email syntax, email normalization advisories, strict E.164 phone numbers (`+` + country code + digits, no punctuation, no trunk zero), 64-character SHA-256 hexadecimal digests (both lowercase valid and uppercase/malformed/unhashed errors), uncertain header confirmation (`contact_mail`, `mobile`, `occurred_at`, `deal_value`, `curr`), website user-provided data tagging warnings, and `event_id` / composite duplicate candidates.
- **Structural, Invalid, Binary & Large Batch Files:** Verified 0-byte empty CSV, headers-only 0-row CSV (`DATASET_EMPTY_ROWS`), semicolon-delimited CSV rejection, `.xlsx` rejection, UTF-16LE/BE byte-level rejection (`BINARY_OR_UTF16`), UTF-8 BOM stripping & badge display, unpaired quotes, duplicate/empty/invalid-start headers, row width mismatches, and a **2,500-row** batch processed via ES module Web Worker in `397 ms` on the live site with 50-page pagination.
- **Diagnostic CSV & JSON Exports:** Downloaded through the live browser UI for both workflows and parsed independently via `Papa.parse` and `JSON.parse`. Confirmed 100% row/CSV-line accuracy, rule codes, field names, CSV quote escaping (`"$1,450.00"`), Unicode preservation, and complete redaction of all 26 sensitive canary strings.
- **Privacy, Network, Storage & Console Inspection:** Monitored all network traffic, `localStorage`, `sessionStorage`, `console`, and `pageerror` events across all 11 live file uploads and exports. Zero customer identifiers or file contents ever left the browser; storage remained `{}`; console and page errors were `0`.
- **Responsive, Visual & Keyboard Accessibility QA:** Verified on live `https://ads-data-preflight.pages.dev/` at `1440x900`, `1024x800`, `768x1024`, `390x844`, and `375x812` (`scrollWidth === innerWidth`, `0` clipped controls, slide-over/mobile drawer verified, `Tab` focus order and `2px solid` focus rings verified).
- **Automated Test Suites & Audits:**
  - `npm test` (Vitest unit & component tests): **2/2 suites passed, 15/15 tests passed**
  - `npm run build` (`tsc -b && vite build`): **Succeeded cleanly**
  - `npm run test:e2e` (Playwright Chromium against local production build): **4/4 E2E suites passed**
  - `npm audit --omit=dev`: **0 vulnerabilities**
  - `git diff --check`: **0 whitespace/formatting issues**

### Failed Checks
- **None (`0` open failures).** Five genuine defects discovered during the initial live QA pass on commit `a252a24` were reproduced locally, fixed in commit `f3ef80f`, covered with unit + E2E regression tests, deployed to Cloudflare Pages (`0b5f3cf3`), and re-verified live on `https://ads-data-preflight.pages.dev/` with `0` remaining defects.

### Blocked Checks
- **None (`0` blocked checks).** Note: Cloudflare MCP is intentionally connected with read-only `page.read` + `account.read` scopes (`page.write` withheld by design), while automatic GitHub-to-Cloudflare Pages deployments on `main` pushes are active and verified via MCP.

### Unverified / Out-of-Scope Claims
- Passing local preflight checks does **not** guarantee downstream Google Ads conversion credit, click attribution, conversion-action lookback windows (when click timestamps are absent from the file), or signed-in Google account identity match rates. No files were uploaded to any live Google Ads account.

---

## 2. Synthetic Test Files Executed & Expected vs. Actual Results

All test files were 100% synthetic (`.example` domains, `555-01xx` numbers, fictional click/order IDs) and uploaded through the visible `<input type="file">` / sample controls in Playwright Chromium on `https://ads-data-preflight.pages.dev/`:

| # | Synthetic File / Scenario | Workflow & Settings | Expected Outcome | Actual Live Result (Post-Fix) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S1** | Built-in `synthetic-clean-conversions.csv` (`Try clean sample`) | OCI & ECL (`ISO_STRICT`, Plain text) | `5` records, `0` errors, `0` warnings, `5` ready, `0` duplicates (`READY_FOR_UPLOAD`) | `5` records, `0` errors, `0` warnings, `5` ready, `0` duplicates | **PASS** |
| **S2** | Built-in `synthetic-problem-conversions.csv` (`Try sample with issues`) | OCI & ECL (`ISO_STRICT`, Plain text) | `7` records, `1` ready (Row #1), `1` warning-only duplicate (Row #6), `5` error rows, `HEADER_INVALID_START` (`1st_touch_channel`) | OCI: `8` errors, `2` warnings, `1` ready, `1` duplicate; ECL: `11` errors, `2` warnings, `1` ready, `1` duplicate | **PASS** |
| **01** | `01-oci-clean.csv` (UTF-8 BOM, GCLID/GBRAID/WBRAID, `click_date_time`, Unicode, quoted commas, leading-zero `00048291`) | OCI (`ISO_STRICT`, `None` TZ) | `UTF-8 BOM stripped` badge; `6` records, `0` errors, `0` warnings, `6` ready; `00048291` preserved & redacted as `000***291` | `UTF-8 BOM stripped` shown; `6` total, `0` errors, `0` warnings, `6` ready; drawer shows `000***291` | **PASS** |
| **02a** | `02-oci-comprehensive-issues.csv` (10 rows: valid baseline, missing click ID, scientific notation GCLID, unparseable TS, ambiguous slash date, missing TZ, empty action, `$1,450.00`, `US$`, `WEBINAR`, conversion-before-click, `TBD` value, missing currency, 132-day lookback, action casing, duplicate `order_id`, composite duplicate) | OCI (`ISO_STRICT`, `None` TZ) | `10` records, `12` blocking errors, `4` warnings, `1` ready (Row #1), `2` duplicate candidates (Rows #9, #10 marked `Warning (1)`) | `10` total, `12` errors, `4` warnings, `1` ready, `2` duplicates; filters (`All 10`, `Errors 7`, `Warnings 2`, `Duplicates 2`, `Ready 1`) & search exact match | **PASS** |
| **02b** | `02-oci-comprehensive-issues.csv` (re-run with slash convention + fallback TZ) | OCI (`MM_DD_YYYY`, `-05:00` TZ) | Rows #4 & #5 TZ/slash errors become `TIMESTAMP_USED_FALLBACK_TIMEZONE` warnings + `TIMESTAMP_INCONSISTENT_FORMATS` (`10` errors, `7` warnings) | `10` total, `10` errors, `7` warnings, `1` ready, `2` duplicates | **PASS** |
| **03** | `03-oci-malformed-structure.csv` (unpaired quote, `1bad_header`, empty col 4, duplicate `GCLID`, 7-col & 3-col rows) | OCI (`ISO_STRICT`) | `4` dataset/header errors (`STRUCTURAL_UNPAIRED_QUOTES`, `HEADER_INVALID_START`, `HEADER_EMPTY`, `HEADER_DUPLICATE`) + `2` `STRUCTURAL_ROW_WIDTH_MISMATCH` errors (`6` total errors, `2` ready rows) | `4` total, `6` errors, `0` warnings, `2` ready; row #2 drawer displays `STRUCTURAL_ROW_WIDTH_MISMATCH` | **PASS** |
| **04** | `04-ecl-plaintext-mix.csv` (uncertain headers `contact_mail,mobile,occurred_at,deal_value,curr` + exact `event_id`; email-only, phone-only, missing both, bad email, missing `+`, phone punctuation, `+044` trunk zero, date-only TS, uppercase email INFO, accidental 64-hex hash, duplicate `event_id` & composite duplicate) | ECL (`PLAIN_TEXT`, `NOT_CONFIGURED` then `CONFIGURED`) | Unmapped run: `2` mapping errors (`0` ready). Uncertain hints confirmed (`1` button per column): `10` records, `6` errors, `3` warnings, `3` ready (Rows #1–#3), `2` duplicates | Unmapped: `2` errors, `0` ready. Mapped: `10` total, `6` errors, `3` warnings, `3` ready, `2` duplicates; `UPD_TAGGING_NOT_CONFIRMED` verified when `NOT_CONFIGURED` | **PASS** |
| **05** | `05-ecl-prehashed.tsv` (tab-separated `.tsv`, valid 64-char hex email/phone, mixed `-04:00` & `Z` offsets, uppercase hex warning, 32-char & non-hex errors, raw plain-text email/phone in hashed mode, duplicate hash) | ECL (`PRE_HASHED_SHA256`), then live switch to OCI | `TSV (Tab (\t))` detected; `6` records, `4` errors, `3` warnings, `2` ready, `1` duplicate. Switching to OCI immediately flags `MISSING_REQUIRED_CLICK_ID_MAPPING` (`0` ready) | ECL: `6` total, `4` errors, `3` warnings, `2` ready, `1` duplicate. Switched to OCI: `1` error (`MISSING_REQUIRED_CLICK_ID_MAPPING`), `0` ready | **PASS** |
| **06** | `06-empty-zero-bytes.csv` (0 B) | Upload parser | Rejects with `Empty conversion file` alert; clears prior results | `Empty conversion file` alert; `0` stale results | **PASS** |
| **07** | `07-headers-only-zero-rows.csv` (headers only, 0 data rows) | OCI | Parses `0` records; preflight flags `DATASET_EMPTY_ROWS` blocking error | `0` total records; `DATASET_EMPTY_ROWS` displayed | **PASS** |
| **08** | `08-semicolon-delimiter.csv` (`;` delimiter) | Upload parser | Rejects with `Unsupported column delimiter` (`";"`) alert | `Unsupported column delimiter ";"` alert; `0` stale results | **PASS** |
| **09** | `09-unsupported-workbook.xlsx` (Excel ZIP binary) | Upload parser | Rejects with `XLS and Avro are not yet supported` alert | `XLS and Avro are not yet supported` alert | **PASS** |
| **10** | `10-utf16-binary.csv` (`0xFF 0xFE` UTF-16LE BOM + UTF-16 bytes) | Upload parser | Rejects with `Binary or UTF-16 encoding detected` alert | `Binary or UTF-16 encoding detected` alert | **PASS** |
| **11** | `11-large-realistic-2500-rows.csv` (2,500 rows: scientific notation on #500, missing TZ on #1500, duplicate on #2000) | OCI (Web Worker `>= 500` rows) | `2,500` records, `2` errors, `1` warning, `2,497` ready, `1` duplicate; 50 pages (`Page 1 of 50` → `Page 2 of 50`) | Completed in `397 ms`; `2,500` total, `2` errors (`#500`, `#1500`), `1` warning (`#2000`), `2,497` ready; pagination & filter verified | **PASS** |

---

## 3. Exported CSV & JSON Verification

Diagnostic exports were triggered via the visible **Download findings CSV** and **Download findings JSON** buttons on `https://ads-data-preflight.pages.dev/` and parsed independently:

1. **Offline Conversion Import Exports (`02-oci-comprehensive-issues-preflight-diagnostics.csv` & `.json`):**
   - `Papa.parse` errors: `0`; `16` finding rows (`12` `ERROR`, `4` `WARNING`) matching `JSON.parse` `findings.length === 16` and `summary` counts.
   - Verified exact `Row Number` and `CSV Line Number` offsets (e.g., Row `6` → CSV Line `7` for `VALUE_HAS_CURRENCY_OR_COMMA`), RFC 4180 quote escaping on `"$1,450.00"` and embedded quotes `"""$1,450.00"""`, and PII redaction (`ORD-OCI-1001` → `ORD***001`, `2.9184E+22` → `2.9***+22`, zero raw `CjwKQA02ValidBaselineClick0001`).
2. **Enhanced Conversions for Leads Exports (`04-ecl-plaintext-mix-preflight-diagnostics.csv` & `.json`):**
   - `Papa.parse` errors: `0`; `11` finding rows (`6` `ERROR`, `3` `WARNING`, `2` `INFO`) matching `JSON.parse` `findings.length === 11`.
   - Verified customer PII redaction across every field: `Sofia.Mendez@Aurora-SaaS.example` → `So***@Aurora-SaaS.example`, `+1 (415) 555-0146` → `+1 (4**) ***-**46`, `14155550145` → `14*******45`, `+0442079460147` → `+04*********47`, `EVT-5001` → `EVT***001`, and 64-char SHA-256 hex → `7a***fd [len:64]`. Zero raw customer values appeared anywhere in CSV or JSON.

---

## 4. Privacy, Network, Storage & Console Inspection

Across the full live browser session (all 11 synthetic uploads, built-in samples, workflow switches, drawer opens, and 4 file downloads):
- **Total Network Requests Observed:** `6` total requests across the entire session:
  - `4` `GET` requests to `https://ads-data-preflight.pages.dev` (HTML document, CSS bundle, JS bundle, and Web Worker JS bundle).
  - `2` initial page-load Cloudflare Web Analytics requests injected by Cloudflare Pages (`GET https://static.cloudflareinsights.com/beacon.min.js` and `1` navigation-timing `POST https://cloudflareinsights.com/cdn-cgi/rum` containing only browser paint/load timings and `"location":"https://ads-data-preflight.pages.dev/"`).
  - **Zero (`0`) network requests** were sent during file selection, parsing, validation, row inspection, or CSV/JSON export.
- **Canary Leak Scan (26 synthetic emails, phones, click IDs, and order IDs):**
  - Network URLs & POST bodies: **`0` leaks**
  - Browser `console` output: **`0` leaks** (`0` console errors, `0` uncaught `pageerror` exceptions)
  - Browser storage: `window.localStorage` = `{}` (`0` keys), `window.sessionStorage` = `{}` (`0` keys)

---

## 5. Responsive, Visual & Keyboard Accessibility QA

Tested live on `https://ads-data-preflight.pages.dev/` across all 5 required viewports with rendered screenshots inspected:

| Viewport | Dimensions | `scrollWidth <= innerWidth` | Clipped Controls | Visual & Interaction Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop** | `1440 x 900` | `1440 <= 1440` (**PASS**) | `0` | 2-column workflow/mapper/settings/export grids, 5-column KPI row, slide-over 560px detail drawer, crisp `2px solid` `:focus-visible` outlines |
| **Tablet Landscape** | `1024 x 800` | `1024 <= 1024` (**PASS**) | `0` | Clean 5-column KPI grid, balanced field mapper cards, sticky table header |
| **Tablet Portrait** | `768 x 1024` | `768 <= 768` (**PASS**) | `0` | 3-column KPI wrap, 2-column mapper & export cards, zero badge wrapping |
| **Mobile** | `390 x 844` | `390 <= 390` (**PASS**) | `0` | Single-column stacked cards, horizontally scrollable findings table container without page overflow |
| **Mobile Compact** | `375 x 812` | `375 <= 375` (**PASS**) | `0` | Single-line `Workflow A`/`Workflow B`/`Structured JSON` badges, full-width mobile detail drawer with `Escape` and close button working |

---

## 6. Defects Discovered During Live QA & Fixes Applied (`f3ef80f`)

Initial live testing against deployment `bc11a15e` (`a252a24`) uncovered **5 genuine defects**, all of which were reproduced locally, fixed in commit `f3ef80f`, covered by automated regression tests, and verified resolved on live deployment `0b5f3cf3`:

1. **UTF-16LE/BE CSV Files Bypassed Browser Encoding Rejection (`HIGH` — Data Integrity)**
   - *Root Cause:* `File.prototype.text()` in Chromium performs WHATWG BOM sniffing, silently decoding UTF-16LE (`0xFF 0xFE`) and UTF-16BE (`0xFE 0xFF`) files into clean JS strings before `parseConversionText` checked for `\u0000` or `0xFFFE`—accepting UTF-16 files that Google Ads Data Manager rejects.
   - *Fix (`src/engine/csvParser.ts`):* Added `inspectLeadingBytes` reading the first 8 KB raw `Uint8Array` bytes via `file.slice(0, 8192)` before text decoding to reject UTF-16LE/BE BOMs, ZIP (`PK\x03\x04`), Apache Avro (`Obj\x01`), and raw `0x00` NUL bytes immediately with `BINARY_OR_UTF16`.
2. **UTF-8 BOM Badge Omitted on Real Browser File Uploads (`LOW` — Parser Metadata)**
   - *Root Cause:* `File.prototype.text()` strips `0xEF 0xBB 0xBF` during UTF-8 decoding so `rawText.charCodeAt(0) === 0xfeff` evaluated `false` in real browsers.
   - *Fix (`src/engine/csvParser.ts`):* Detected `0xEF 0xBB 0xBF` in `inspectLeadingBytes` and forwarded `hadBomDetected = true` to `parseConversionText`.
3. **Uncertain Header Substring Collision (`occurred_at` Matched `currency_code` Hint `curr`) (`MEDIUM` — Mapping Logic)**
   - *Root Cause:* `suggestFieldMappings` in `src/engine/columnMapper.ts` used `norm.includes(hint)`, matching `"curr"` inside `"oc[curr]ed_at"` ahead of an actual `"curr"` column in the same file and suggesting `"occurred_at"` for two fields simultaneously.
   - *Fix (`src/engine/columnMapper.ts`):* Changed Pass 2 to prefer exact normalized hint matches first, match multi-word hints strictly on underscore token boundaries (`_${norm}_`.includes(`_${hint}_`)), and add matched uncertain columns to `usedHeaders`.
4. **Stale Table Filter & Search Query Retained Across Sample/Dataset Switches (`MEDIUM` — UI State)**
   - *Root Cause:* `FindingsTable.tsx` kept `activeFilter` and `searchQuery` mounted when switching directly from a filtered sample/dataset to another sample (`Try clean sample`), hiding valid rows behind the empty-filter state.
   - *Fix (`src/components/FindingsTable.tsx`):* Added a `useEffect` on `[result.dataset, result.config.workflow]` resetting `activeFilter` to `'ALL'`, `searchQuery` to `''`, and `currentPage` to `1`.
5. **Production Canonical & OpenGraph URL Pointed to Deployment Preview Hash Subdomain (`MINOR` — SEO)**
   - *Root Cause:* Cloudflare Pages sets `CF_PAGES_URL` to the per-deployment hash URL (`https://bc11a15e.ads-data-preflight.pages.dev`) even on production `main` builds when `VITE_SITE_URL` is unset.
   - *Fix (`src/utils/canonicalUrl.ts`, `vite.config.ts`):* Added `resolveCanonicalSiteUrl` to normalize `https://<hash>.<project>.pages.dev` to `https://<project>.pages.dev` on production (`main`/`master`) builds while preserving preview URLs on non-production branches and honoring explicit `VITE_SITE_URL` overrides. Verified live `<link rel="canonical">` now renders `https://ads-data-preflight.pages.dev/`.

---

## 7. Build, Test, Git & Cloudflare Pages Deployment Summary

- **Unit & Component Tests (`npm test`):** `2/2` test files passed, **`15/15` tests passed** (up from 11, with 4 new regression tests).
- **End-to-End Browser Tests (`npm run test:e2e`):** **`4/4` Chromium suites passed** against local static `dist/` preview server (`http://127.0.0.1:4175`).
- **Production Bundle (`npm run build`):**
  - `dist/index.html` (`1.93 kB`, `0.72 kB` gzip)
  - `dist/assets/index-*.css` (`25.44 kB`, `5.72 kB` gzip)
  - `dist/assets/index-*.js` (`378.43 kB`, `111.86 kB` gzip)
  - `dist/assets/preflight.worker-*.js` (`61.63 kB` Web Worker bundle)
  - Static files verified live (`200 OK`): `/favicon.svg`, `/robots.txt`, `/sitemap.xml`, plus `_headers` (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy`).
- **Production Security Audit (`npm audit --omit=dev`):** **`0` vulnerabilities**.
- **Application Code Fix Commit:** `f3ef80f` (`f3ef80f5ebea6e0e2ea174725db1a678ddcde10e` — *"Fix UTF-16 byte detection, header token matching, table filter reset, and canonical URL"*)
- **Cloudflare Pages Deployment Verified via Read-Only MCP:**
  - **Project:** `ads-data-preflight` (`a07db58b-d56a-478e-84c3-e70de86922c7`)
  - **GitHub Source:** `tanvirsami11/ads-data-preflight` (production branch: `main`)
  - **Production Domain:** `https://ads-data-preflight.pages.dev/`
  - **Verified Code Deployment:** `0b5f3cf3-cc7b-4c3c-8aca-fcd0e87f36bf` (`status: "success"`)

---

## 8. Remaining Limitations

- **Supported File Formats:** Supports ASCII/UTF-8 `.csv` and `.tsv` files only; `.xls`/`.xlsx` and `.avro` files are intentionally rejected with instructions to export as UTF-8 CSV first.
- **Read-Only Non-Mutating Design:** Intentionally does not hash plain-text customer PII or rewrite/auto-delete rows in the user's source conversion file.
- **Local Syntax vs. Google Ads Account State:** Validates formatting, structure, chronology (when click timestamps are present), and duplicate candidates locally; cannot verify conversion action names, lookback windows without click timestamps, or Google account match rates inside a live Google Ads account.
