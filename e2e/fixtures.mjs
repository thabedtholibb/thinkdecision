import { test as base, expect } from '@playwright/test';

// Custom fixture following playwright-best-practices/debugging/console-errors.md:
// fails any test if uncaught pageerror or unexpected console.error occurs.
export const test = base.extend({
  pageErrors: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore expected 401/network probe errors when backend isn't running
        if (txt.includes('Failed to load resource') || txt.includes('ERR_CONNECTION_REFUSED') || txt.includes('[API]')) return;
        errors.push(`console.error: ${txt}`);
      }
    });
    await use(errors);
    expect(errors, `Unexpected runtime/console errors:\n${errors.join('\n')}`).toEqual([]);
  },
});

export { expect };
