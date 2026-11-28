export function resolveCanonicalSiteUrl(env: Record<string, string | undefined>): string {
  const explicit = (env.VITE_SITE_URL ?? '').trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  const cfPagesUrl = (env.CF_PAGES_URL ?? '').trim().replace(/\/+$/, '');
  if (!cfPagesUrl) {
    return '';
  }

  // On Cloudflare Pages, CF_PAGES_URL is the per-deployment hash preview URL
  // (e.g. https://bc11a15e.ads-data-preflight.pages.dev) even on production builds.
  // For main/master production builds, normalize to https://<project>.pages.dev.
  const branch = (env.CF_PAGES_BRANCH ?? '').trim();
  if (!branch || branch === 'main' || branch === 'master') {
    return cfPagesUrl.replace(
      /^https:\/\/[a-z0-9]+\.([a-z0-9-]+\.pages\.dev)$/i,
      'https://$1'
    );
  }

  return cfPagesUrl;
}
