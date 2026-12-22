import type { Page } from '@playwright/test';
import { button, canvas, expect, sample, test } from './helpers';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

type Finger = { x: number; y: number };

async function pinch(page: Page, from: [Finger, Finger], to: [Finger, Finger]) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [from[0]]);
  await send('touchStart', from);
  for (let i = 1; i <= 8; i++) {
    const mix = (k: 0 | 1) => ({ x: from[k].x + ((to[k].x - from[k].x) * i) / 8, y: from[k].y + ((to[k].y - from[k].y) * i) / 8 });
    await send('touchMove', [mix(0), mix(1)]);
  }
  await send('touchEnd', []);
}

test('panellər aşağıdan açılır, iki barmaqla böyütmə', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  await button(page, 'Qatlar və kitabxana').click();
  await expect(button(page, 'Budaq')).toBeVisible();
  await button(page, 'Xassələr').click();
  await expect(button(page, 'Budaq')).toBeHidden();
  await button(page, 'Xassələr').click();

  const zoom = page.getByTitle('100% göstər');
  const before = parseInt(await zoom.innerText());
  await pinch(page, [{ x: 150, y: 420 }, { x: 240, y: 420 }], [{ x: 60, y: 420 }, { x: 330, y: 420 }]);
  const after = parseInt(await zoom.innerText());
  expect(after / before).toBeGreaterThan(2.3);
  expect(after / before).toBeLessThan(3.6);
  // Böyütmə seçim və ya sürüşdürmə yaratmır.
  await expect(canvas(page).locator('[data-box]')).toHaveCount(0);
});

test('toxunma sahələri ən azı 44 px-dir və səhifə yana sürüşmür', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  const small = async () =>
    page.locator('button:visible, label:has(input[type=file]):visible').evaluateAll((all) =>
      all.flatMap((e) => {
        const r = e.getBoundingClientRect();
        return r.width < 43.5 || r.height < 43.5 ? [`${e.getAttribute('aria-label') ?? e.textContent}: ${r.width}×${r.height}`] : [];
      }),
    );
  await page.waitForTimeout(400);
  expect(await small()).toEqual([]);
  await button(page, 'Xassələr').click();
  await page.waitForTimeout(400);
  expect(await small()).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
