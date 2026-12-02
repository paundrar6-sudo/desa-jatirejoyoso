import { expect, test as base } from '@playwright/test';

// Aset pihak ketiga (Google Fonts, Font Awesome) bisa menggantung saat tes
// paralel dan menahan event `load`. Diblokir agar tes deterministik/offline.
const EXTERNAL_ASSETS =
  /https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)\//;

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(EXTERNAL_ASSETS, (route) => route.abort());
    await use(page);
  },
});

export { expect };
