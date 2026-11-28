import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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
  const siteUrl = env.VITE_SITE_URL || env.CF_PAGES_URL || '';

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
