# Ads Data Preflight — Google Ads Conversion File Preflight

**Catch conversion upload errors before they reach Google Ads.**

Ads Data Preflight is a privacy-first, client-side utility that validates conversion CSV and TSV files before importing them through Google Ads Data Manager. It supports both **Offline Conversion Import** (click-attributed conversions) and **Enhanced Conversions for Leads** (first-party user-provided identifier matching).

> **Disclaimer:** Ads Data Preflight is an independent preflight utility. It is not affiliated with, endorsed by, or operated by Google LLC, does not connect to Google Ads, and does not submit conversions or guarantee attribution.

---

## Key Capabilities

- **Two Distinct Import Workflows:**
  1. **Offline Conversion Import:** Validates `GCLID` / `GBRAID` / `WBRAID` mapping and integrity (detecting scientific-notation Excel corruption), conversion event timestamps, optional click-time chronology and 90-day lookback windows, ISO 4217 currency codes, numeric values, `event_source` values, and duplicate conversion candidates.
  2. **Enhanced Conversions for Leads:** Validates plain-text email syntax and strict E.164 phone numbers (`+countrycode` + digits, no punctuation) or pre-hashed 64-character hexadecimal SHA-256 digests, conversion event timestamps, website user-provided data tagging status, optional click IDs, and duplicate candidates.
- **100% Local Processing & Automatic PII Redaction:** Files are parsed strictly as strings (`dynamicTyping: false`) in browser memory (with Web Worker offloading for large files >= 500 rows). Sensitive customer values (`email`, `phone_number`, `gclid`, `order_id`, `event_id`) are redacted in UI diagnostic previews and exported CSV/JSON reports. On the hosted Cloudflare Pages deployment, Cloudflare Web Analytics (`static.cloudflareinsights.com/beacon.min.js`) collects aggregate page-load and visit metrics without reading or transmitting uploaded conversion files or customer identifiers.
- **Supported Formats:** UTF-8 `.csv` and `.tsv` files (XLS/XLSX and Avro are not yet supported in this MVP).

---

## Local Setup & Verification

### Prerequisites

- Node.js 20+ (tested on Node.js v24.14.0)
- npm 10+

### Commands

```powershell
cd C:\Users\Lenovo\Projects\AdsDataPreflight

# Install dependencies
npm install

# Start development server
npm run dev

# Run unit and component tests (Vitest + React Testing Library)
npm test

# Build static production bundle into dist/
npm run build

# Run end-to-end Chromium browser tests against production build
npm run test:e2e

# Preview production bundle locally
npm run preview
```

---

## Cloudflare Pages Deployment

1. Push the repository to GitHub or GitLab when ready to deploy.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the repository.
3. Configure build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Optional environment variable:
   - `VITE_SITE_URL` = `https://<your-production-domain>` (falls back to `CF_PAGES_URL` automatically if unset).
5. Update `public/robots.txt` and `public/sitemap.xml` when assigning a custom domain.

---

## For AI agents — free MCP + REST endpoint

AI agents can validate a conversion CSV before Data Manager import without a browser:

- **MCP endpoint** (Streamable HTTP, no auth): `https://ads.danubeledger.com/mcp`
  Tools: `validate_google_ads_conversions_csv` (offline click-id import + enhanced
  conversions for leads; max 500 rows / 100 KB per call, masked diagnostics),
  `get_google_ads_conversion_requirements`.
- **REST twin:** `POST https://ads.danubeledger.com/api/validate` with the same JSON arguments.
- **Docs:** https://ads.danubeledger.com/agent.html

```json
{ "mcpServers": { "ads-data-preflight": { "url": "https://ads.danubeledger.com/mcp" } } }
```

Stateless: input is processed in memory only, never stored or logged, and identifier
values are masked in diagnostics. For larger files, or if your policy forbids sending
customer data to a third party, use the browser-local web tool at
https://ads.danubeledger.com.
