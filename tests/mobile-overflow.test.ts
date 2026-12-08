import { test, expect } from '@playwright/test';

const pages = [
  '/',
  '/shop',
  '/categories',
  '/cart',
  '/checkout',
];

const widths = [320, 360, 390, 412, 768];

test.describe('Mobile Viewport Overflow Check', () => {
  for (const pageUrl of pages) {
    for (const width of widths) {
      test(`Page ${pageUrl} at ${width}px should not have horizontal overflow`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(pageUrl, { waitUntil: 'networkidle' });

        // Wait a bit for any dynamic layout adjustments
        await page.waitForTimeout(1000);

        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        const innerWidth = await page.evaluate(() => window.innerWidth);

        console.log(`Page: ${pageUrl} | Width: ${width} | scrollWidth: ${scrollWidth} | innerWidth: ${innerWidth}`);
        
        // The core requirement: scrollWidth must not exceed innerWidth
        expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
      });
    }
  }
});
