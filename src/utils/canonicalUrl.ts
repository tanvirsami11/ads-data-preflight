export const DEFAULT_PRODUCTION_SITE_URL = 'https://ads.danubeledger.com';

export function resolveCanonicalSiteUrl(env: Record<string, string | undefined>): string {
  const explicit = (env.VITE_SITE_URL ?? '').trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }
  const branch = (env.CF_PAGES_BRANCH ?? '').trim();
  const cfPagesUrl = (env.CF_PAGES_URL ?? '').trim().replace(/\/+$/, '');
  // Preview branch: canonical is the preview deployment itself.
  if (branch && branch !== 'main' && branch !== 'master') {
    return cfPagesUrl;
  }
  // Production (main/master or local): canonical is the custom domain,
  // never the per-deployment *.pages.dev URL Cloudflare injects.
  return DEFAULT_PRODUCTION_SITE_URL;
}
