import { readFile } from 'node:fs/promises';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

export const fixture = (name: string) => `design/fixtures/${name}`;

/** Hər testdə konsol xətası olmamalıdır. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      // Fayl brauzerdən çıxmamalıdır: yalnız öz ünvanımıza sorğu ola bilər.
      page.on('request', (r) => /^https?:\/\/(?!localhost)/.test(r.url()) && errors.push(`kənar sorğu: ${r.url()}`));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const canvas = (page: Page) => page.getByRole('application');
export const shapes = (page: Page) => canvas(page).locator('[data-id]');
export const layers = (page: Page) => page.getByRole('complementary', { name: 'Qatlar və kitabxana' }).getByRole('listitem');
/** Qatlar panelindəki sətrin düyməsi (zaman xəttində də eyni ad ola bilər). */
export const layer = (page: Page, name: string) => layers(page).getByRole('button', { name, exact: true });
export const status = (page: Page) => page.locator('[role=status]');

export async function openFile(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto('/');
  const header = page.locator('header input[type=file]');
  await header.waitFor({ state: 'attached' });
  const start = page.getByLabel('Fayl seç');
  await ((await start.count()) ? start : header).setInputFiles(file);
}

export async function blank(page: Page, size = 'Loqo') {
  await page.goto('/');
  await page.getByRole('main', { name: 'Başlanğıc' }).getByRole('button', { name: size }).click();
}

export async function sample(page: Page, name: 'SVG nümunəsi' | 'Lottie nümunəsi') {
  await page.goto('/');
  await button(page, name).click();
}

/** Lövhə koordinatını ekran nöqtəsinə çevirir. */
export async function at(page: Page, x: number, y: number) {
  return canvas(page).evaluate(
    (svg, [px, py]) => {
      const world = [...svg.children].find((c) => c.getAttribute('transform')?.startsWith('scale(')) as SVGGElement;
      const p = new DOMPoint(px, py).matrixTransform(world.getScreenCTM()!);
      return { x: p.x, y: p.y };
    },
    [x, y],
  );
}

export async function drag(page: Page, from: [number, number], to: [number, number], steps = 6) {
  const a = await at(page, ...from);
  const b = await at(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps });
  await page.mouse.up();
}

export async function click(page: Page, x: number, y: number) {
  const p = await at(page, x, y);
  await page.mouse.click(p.x, p.y);
}

export async function downloadAs(page: Page, format: string) {
  const dialog = page.getByRole('dialog');
  if (!(await dialog.isVisible())) await button(page, 'Endir').click();
  await dialog.getByRole('group', { name: 'Format' }).getByRole('button', { name: format, exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.locator('button', { hasText: /^Endir(ilir)?$/ }).click()]);
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}

export const field = (page: Page, name: string): Locator => page.getByRole('spinbutton', { name, exact: true });

/** İki PNG-də gözlə görünən qədər fərqlənən piksellərin payı. */
export const pixelDifference = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (images) => {
      const [x, y] = await Promise.all(
        images.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const g = c.getContext('2d')!;
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, c.width, c.height).data;
        }),
      );
      if (x.length !== y.length) return 1;
      let different = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(x[i + k] - y[i + k]))) > 24) different++;
      return different / (x.length / 4);
    },
    [a, b].map((i) => `data:image/png;base64,${i.toString('base64')}`),
  );
