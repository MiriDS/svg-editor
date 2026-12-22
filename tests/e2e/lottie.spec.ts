import { button, canvas, downloadAs, expect, field, fixture, layer, layers, openFile, sample, shapes, status, test } from './helpers';

const svg = (page: Parameters<typeof canvas>[0]) => canvas(page).locator('svg');

test('mürəkkəb fayl: qat ekranda düz 50 px sürüşür, ifadə və effekt qalır', async ({ page }) => {
  await openFile(page, fixture('lottie-complex.json'));
  await expect(status(page)).toContainText('5 qat açıldı, 2 qatda');
  await expect(svg(page)).toHaveCount(1);
  await expect(page.getByRole('img', { name: /Redaktə olunmayan/ })).toHaveCount(2);
  await layer(page, 'Uşaq').click();
  const box = canvas(page).locator('[data-box]');
  await expect(box).toBeVisible();
  const a = (await box.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 50, a.y + a.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.round(((await box.boundingBox())!.x - a.x) * 10) / 10).toBeCloseTo(50, 0);
  expect(Math.abs((await box.boundingBox())!.y - a.y)).toBeLessThan(0.6);

  const out = await downloadAs(page, 'Lottie JSON');
  const d = JSON.parse(out.data.toString());
  expect(JSON.stringify(d)).toContain('$bm_rt = 50;');
  expect(d.layers[4].ef).toHaveLength(1);
});

test('zədəli fayl donmur, xəta göstərir', async ({ page, errors }) => {
  await openFile(page, fixture('lottie-broken.json'));
  await expect(status(page)).toContainText('göstərmək olmadı', { timeout: 8000 });
  // Redaktor işlək qalır.
  await page.getByRole('banner').locator('input[type=file]').setInputFiles(fixture('lottie-complex.json'));
  await expect(svg(page)).toHaveCount(1);
  errors.length = 0;
});

test('səhv fayllar aydın mesaj verir', async ({ page }) => {
  await openFile(page, { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(page.getByRole('alert')).toContainText('JSON faylı oxunmadı');
  await page.getByLabel('Fayl seç').setInputFiles({ name: 'a.lottie', mimeType: 'application/zip', buffer: Buffer.from('PK zay') });
  await expect(page.getByRole('alert')).toContainText('zədəlidir');
  await page.getByLabel('Fayl seç').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toContainText('Yalnız .svg');
});

test('nümunə oynadılır, dayandırılır, qatlar redaktə olunur', async ({ page }) => {
  await sample(page, 'Lottie nümunəsi');
  await expect(button(page, 'Dayandır')).toBeVisible();
  const frame = page.getByRole('slider', { name: 'Animasiyanın kadrı' });
  const first = await frame.inputValue();
  await expect.poll(() => frame.inputValue()).not.toBe(first);
  await layer(page, 'Limon').click();
  await expect(button(page, 'Oynat')).toBeVisible();

  await page.getByRole('slider', { name: 'Şəffaflıq' }).fill('50');
  await field(page, 'X mövqeyi').fill('200');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+d');
  await expect(layer(page, 'Limon surəti')).toBeVisible();
  const count = await layers(page).count();
  await page.keyboard.press('Delete');
  await expect(layers(page)).toHaveCount(count - 1);
  await page.keyboard.press('Control+z');
  await expect(layers(page)).toHaveCount(count);

  // Fiqur yeni qat olur.
  await page.keyboard.press('r');
  const b = (await canvas(page).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2 - 40, b.y + 200);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 40, b.y + 260, { steps: 4 });
  await page.mouse.up();
  await expect(layers(page)).toHaveCount(count + 1);
  await expect(layer(page, 'Düzbucaqlı')).toBeVisible();
});

test('rəng, sürət və kadrın SVG kimi açılması', async ({ page }) => {
  await sample(page, 'Lottie nümunəsi');
  await button(page, 'Dayandır').click();
  const swatch = page.getByLabel('#1f6f86 rəngini hər yerdə dəyiş').or(page.getByLabel(/rəngini hər yerdə dəyiş/)).first();
  await swatch.fill('#123456');
  await expect(page.getByLabel('#123456 rəngini hər yerdə dəyiş')).toHaveCount(1);
  await field(page, 'Müddət, san').fill('6');
  await expect(page.getByRole('slider', { name: 'Sürət' })).toHaveValue('0.5');
  // Bütün qatların göründüyü kadr
  await page.getByRole('slider', { name: 'Animasiyanın kadrı' }).fill('700');
  await button(page, 'Kadrı SVG kimi aç').click();
  await expect.poll(() => shapes(page).count()).toBeGreaterThan(8);
  await expect(layer(page, 'Limon')).toBeVisible();
});

test('açılmış Lottie dəyişməz endirilir və yenidən açılır', async ({ page }) => {
  await openFile(page, fixture('lottie-complex.json'));
  const out = await downloadAs(page, '.lottie');
  expect(out.name).toBe('lottie-complex.lottie');
  expect((await downloadAs(page, 'Kadr, PNG')).data.subarray(1, 4).toString()).toBe('PNG');
  expect((await downloadAs(page, 'Kadr, SVG')).data.toString()).toMatch(/^<svg/);
  await openFile(page, { name: 'x.lottie', mimeType: 'application/zip', buffer: out.data });
  await expect(status(page)).toContainText('5 qat açıldı');
  await expect(svg(page)).toHaveCount(1);
});
