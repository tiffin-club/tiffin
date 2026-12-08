import { defineConfig } from 'vitest/config';

// A page is bundled as text by wrangler (wrangler.toml rules); the tests read it the same way.
export default defineConfig({
  plugins: [{ name: 'html-as-text', enforce: 'pre', transform: (code: string, id: string) => (id.endsWith('.html') ? { code: `export default ${JSON.stringify(code)};`, map: null } : undefined) }],
  test: { include: ['tests/**/*.test.ts'] },
});
