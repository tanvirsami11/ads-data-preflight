import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolveCanonicalSiteUrl } from './src/utils/canonicalUrl';

function canonicalMetaPlugin(siteUrl: string): Plugin {
  const normalizedUrl = siteUrl.trim().replace(/\/+$/, '');
  return {
    name: 'ads-preflight-canonical-meta',
    transformIndexHtml(html) {
      const canonicalHref = normalizedUrl ? `${normalizedUrl}/` : '/';
      let updated = html.replace('__CANONICAL_HREF__', canonicalHref);
      if (normalizedUrl) {
        updated = updated.replace(
          '<!-- __OG_URL_TAG__ -->',
          `<meta property="og:url" content="${canonicalHref}" />`
        );
      } else {
        updated = updated.replace('<!-- __OG_URL_TAG__ -->', '');
      }
      return updated;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const siteUrl = resolveCanonicalSiteUrl({
    VITE_SITE_URL: env.VITE_SITE_URL || process.env.VITE_SITE_URL,
    CF_PAGES_URL: env.CF_PAGES_URL || process.env.CF_PAGES_URL,
    CF_PAGES_BRANCH: env.CF_PAGES_BRANCH || process.env.CF_PAGES_BRANCH,
  });

  return {
    plugins: [react(), tailwindcss(), canonicalMetaPlugin(siteUrl)],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
