import { blank, button, canvas, click, downloadAs, drag, at, expect, field, fixture, layers, openFile, pixelDifference, sample, shapes, status, test } from './helpers';

test('SVG faylı açılır, sürüşdürülür, geri alınır', async ({ page }) => {
  await openFile(page, fixture('import.svg'));
  await expect(status(page)).toContainText('1 element');
  const count = await shapes(page).count();
  expect(count).toBeGreaterThan(3);
  const first = shapes(page).first();
  const before = await first.getAttribute('d');
  await layers(page).last().getByRole('button').first().click();
  const x = +(await field(page, 'X mövqeyi').inputValue());
  const box = (await canvas(page).locator('[data-box]').boundingBox())!;
  await page.keyboard.down('Alt');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await expect(first).not.toHaveAttribute('d', before!);
  expect(+(await field(page, 'X mövqeyi').inputValue())).toBeGreaterThan(x);
  // Bütün sürüşdürmə bir addımdır.
  await page.keyboard.press('Control+z');
  await expect(first).toHaveAttribute('d', before!);
  await page.keyboard.press('Control+Shift+z');
  await expect(first).not.toHaveAttribute('d', before!);
});

test('zərərli SVG-dən yalnız fiqurlar qalır', async ({ page }) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script>
    <image href="https://example.com/a.png" width="9" height="9"/><rect width="50" height="50" onclick="alert(3)" fill="url(https://example.com/#x)"/></svg>`;
  await openFile(page, { name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await expect(shapes(page)).toHaveCount(1);
  const html = await canvas(page).evaluate((e) => e.outerHTML);
  expect(html).not.toMatch(/alert|script|example\.com/);
});

test('düzbucaqlı ilə ellips birləşir', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('r');
  await drag(page, [100, 100], [250, 250]);
  await page.keyboard.press('o');
  await drag(page, [200, 200], [350, 350]);
  await expect(shapes(page)).toHaveCount(2);
  await page.keyboard.press('Control+a');
  await button(page, 'Topla').click();
  await expect(shapes(page)).toHaveCount(1);
  await expect(layers(page)).toContainText(['Birləşmə']);
  expect(+(await field(page, 'En').inputValue())).toBeCloseTo(250, 0);
  await page.keyboard.press('Control+z');
  await expect(shapes(page)).toHaveCount(2);
});

test('qələm və karandaş', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('p');
  await click(page, 100, 100);
  await click(page, 300, 100);
  await drag(page, [300, 300], [260, 340]);
  await click(page, 100, 100);
  await expect(shapes(page)).toHaveCount(1);
  await expect(shapes(page).first()).toHaveAttribute('d', /^M.*C.*Z$/);

  await page.keyboard.press('p');
  await click(page, 20, 20);
  await click(page, 60, 20);
  await page.keyboard.press('Enter');
  await expect(shapes(page)).toHaveCount(2);
  await expect(shapes(page).last()).toHaveAttribute('fill', 'none');

  await page.keyboard.press('b');
  const a = await at(page, 100, 400);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 0; i < 40; i++) await page.mouse.move(a.x + i * 5, a.y + Math.sin(i / 5) * 40);
  await page.mouse.up();
  await expect(shapes(page)).toHaveCount(3);
  const d = (await shapes(page).last().getAttribute('d'))!;
  expect(d.match(/C/g)!.length).toBeLessThan(20);
});

test('düyün redaktəsi: nöqtə əlavə edilir, sürüşür, silinir', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('r');
  await drag(page, [100, 100], [300, 300]);
  await page.keyboard.press('a');
  const anchors = canvas(page).locator('[data-anchor$=":0"]');
  await expect(anchors).toHaveCount(4);
  const top = await at(page, 200, 100);
  await page.mouse.dblclick(top.x, top.y);
  await expect(anchors).toHaveCount(5);
  await drag(page, [200, 100], [200, 50]);
  await button(page, 'Dizayn').click();
  expect(+(await field(page, 'Hündürlük').inputValue())).toBeCloseTo(250, 0);
  await button(page, 'Hamar').click();
  await expect(canvas(page).locator('[data-anchor$=":1"], [data-anchor$=":2"]')).toHaveCount(2);
  await canvas(page).focus();
  await page.keyboard.press('Delete');
  await expect(anchors).toHaveCount(4);
});

test('mətn yazılır və kontura çevrilir', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('t');
  await click(page, 100, 200);
  await page.getByLabel('Mətnin məzmunu').fill('Şəkər ığöü');
  await expect(canvas(page).locator('text[data-id]')).toHaveText('Şəkər ığöü');
  const width = +(await field(page, 'En').inputValue());
  await button(page, 'Kontura çevir').click();
  await expect(canvas(page).locator('path[data-id]')).toHaveCount(1);
  expect(Math.abs(+(await field(page, 'En').inputValue()) - width)).toBeLessThan(width * 0.06);
});

test('ikon axtarılır və əlavə olunur', async ({ page }) => {
  await blank(page);
  await button(page, 'Kitabxana').click();
  await expect.poll(() => page.getByRole('button', { name: /ikonunu əlavə et$/ }).count()).toBeGreaterThanOrEqual(120);
  await page.getByLabel('İkon axtar').fill('urek');
  await page.getByRole('button', { name: /^Ürək ikonunu/ }).click();
  await expect(shapes(page)).toHaveCount(1);
  // Mərkəzdə və lövhənin 26%-i ölçüsündə
  const [x, w] = [+(await field(page, 'X mövqeyi').inputValue()), +(await field(page, 'En').inputValue())];
  expect(x + w / 2).toBeCloseTo(256, -1);
  expect(w).toBeGreaterThan(80);
  expect(w).toBeLessThan(140);
  // Sürüşdürüb buraxmaq
  const p = await at(page, 100, 100);
  const box = (await canvas(page).boundingBox())!;
  await page.getByRole('button', { name: /^Ürək ikonunu/ }).dragTo(canvas(page), { targetPosition: { x: p.x - box.x, y: p.y - box.y } });
  await expect(shapes(page)).toHaveCount(2);
  expect(+(await field(page, 'X mövqeyi').inputValue())).toBeLessThan(100);
  // «Mənim» bölməsi səhifə yenilənəndən sonra da qalır
  await page.getByLabel('İkon axtar').fill('');
  await button(page, 'Seçimi kitabxanada saxla').click();
  await expect(status(page)).toContainText('saxlandı');
  await page.reload();
  await button(page, 'Kitabxana').click();
  await button(page, 'Mənim').click();
  await expect(page.getByRole('button', { name: /ikonunu əlavə et$/ })).toHaveCount(1);
});

test('qrup: birləşik seçim, iki kliklə içəri giriş, dağıtma', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  await click(page, 350, 90);
  await expect(page.getByRole('heading', { name: 'Budaq' })).toBeVisible();
  const p = await at(page, 340, 70);
  await page.mouse.dblclick(p.x, p.y);
  await expect(page.getByRole('heading', { name: 'Yarpaq' })).toBeVisible();
  await button(page, 'Budaq').click();
  await page.keyboard.press('Control+Shift+g');
  await expect(button(page, 'Budaq')).toHaveCount(0);
});

test('bütün formatlar endirilir və SVG görünüşünü saxlayır', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  await page.keyboard.press('Control+s');
  const svg = await downloadAs(page, 'SVG');
  expect(svg.name).toBe('nar.svg');
  const png = await downloadAs(page, 'PNG');
  expect(png.data.subarray(1, 4).toString()).toBe('PNG');
  expect(png.data.readUInt32BE(16)).toBe(960);
  expect((await downloadAs(page, 'React')).data.toString()).toContain('export const Nar');
  expect((await downloadAs(page, 'React Native')).data.toString()).toContain("from 'react-native-svg'");
  expect((await downloadAs(page, 'Data URI')).data.toString()).toMatch(/^data:image\/svg\+xml,/);
  expect(JSON.parse((await downloadAs(page, 'Lottie JSON')).data.toString())).toMatchObject({ w: 480, fr: 60 });
  const lottie = await downloadAs(page, '.lottie');
  expect(lottie.data.subarray(0, 2).toString()).toBe('PK');

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const shot = () => canvas(page).locator('> g').nth(1).screenshot({ animations: 'disabled' });
  const before = await shot();
  const count = await shapes(page).count();
  await openFile(page, { name: 'nar.svg', mimeType: 'image/svg+xml', buffer: svg.data });
  await expect(shapes(page)).toHaveCount(count);
  await expect(status(page)).toBeEmpty({ timeout: 6000 });
  expect(await pixelDifference(page, before, await shot())).toBeLessThan(0.0005);
  await button(page, 'Animasiya').click();
  await expect(page.getByRole('slider', { name: /gecikmə, saniyə/ }).first()).toBeVisible();

  await openFile(page, { name: 'nar.lottie', mimeType: 'application/zip', buffer: lottie.data });
  await expect(status(page)).toContainText('qat açıldı');
  await expect(canvas(page).locator('svg path').first()).toBeAttached();
});

test('sənəd avtomatik saxlanır və bərpa olunur', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('r');
  await drag(page, [100, 100], [200, 200]);
  const d = await shapes(page).getAttribute('d');
  await page.reload();
  await expect(shapes(page)).toHaveAttribute('d', d!);
});

test('kod redaktə olunub tətbiq edilir', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  await button(page, 'Kod').click();
  await page.getByLabel('SVG kodu', { exact: true }).fill('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="red"/></svg>');
  await button(page, 'Tətbiq et').click();
  await expect(shapes(page)).toHaveCount(1);
  await page.getByLabel('SVG kodu', { exact: true }).fill('<div>');
  await button(page, 'Tətbiq et').click();
  await expect(status(page)).toContainText('SVG deyil');
  await expect(shapes(page)).toHaveCount(1);
});

test('animasiya: effekt, gecikmə çubuğu, oynatma', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('r');
  await drag(page, [100, 100], [200, 200]);
  await button(page, 'Animasiya').click();
  await button(page, 'Fırlanma').click();
  await expect(shapes(page)).toHaveCSS('animation-name', 'dy-spin');
  await button(page, 'Dayandır').click();
  await expect(shapes(page)).toHaveCSS('animation-name', 'none');
  const bar = page.getByRole('slider', { name: /gecikmə, saniyə/ });
  const b = (await bar.boundingBox())!;
  await page.mouse.move(b.x + 20, b.y + 8);
  await page.mouse.down();
  await page.mouse.move(b.x + 20 + b.width / 4, b.y + 8, { steps: 5 });
  await page.mouse.up();
  await expect(bar).toHaveAttribute('aria-valuenow', '1');
  await bar.press('ArrowRight');
  await expect(bar).toHaveAttribute('aria-valuenow', '1.05');
});

test('500 fiqurda sürüşdürmə: yalnız dəyişən fiqur yenilənir', async ({ page }) => {
  const rects = Array.from({ length: 500 }, (_, i) => `<rect x="${(i % 25) * 20}" y="${Math.floor(i / 25) * 20}" width="14" height="14" fill="#${(i * 7919 + 0x222222).toString(16).slice(-6).padStart(6, '3')}"/>`);
  await openFile(page, { name: 'çox.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg viewBox="0 0 500 400">${rects.join('')}</svg>`) });
  await expect(shapes(page)).toHaveCount(500);
  await click(page, 247, 207);
  await page.evaluate(() => {
    const w = window as unknown as { changed: Set<Element>; frames: number[] };
    w.changed = new Set();
    w.frames = [];
    new MutationObserver((list) => list.forEach((m) => w.changed.add(m.target as Element))).observe(document.querySelector('[data-id]')!.parentElement!, {
      attributes: true,
      subtree: true,
    });
    let last = performance.now();
    const tick = (t: number) => {
      w.frames.push(t - last);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await drag(page, [247, 207], [330, 300], 90);
  const r = await page.evaluate(() => {
    const w = window as unknown as { changed: Set<Element>; frames: number[] };
    const f = w.frames.slice(1).sort((a, b) => a - b);
    return { changed: w.changed.size, median: f[Math.floor(f.length / 2)], p95: f[Math.floor(f.length * 0.95)] };
  });
  console.log('500 fiqur:', r);
  expect(r.changed).toBe(1);
  expect(r.median).toBeLessThan(25);
});

test('ölçü, döndərmə, yapışma, çərçivə ilə seçim və təkərlə yaxınlaşdırma', async ({ page }) => {
  await blank(page);
  await page.keyboard.press('r');
  await drag(page, [100, 100], [200, 200]);
  await page.keyboard.press('r');
  await drag(page, [300, 300], [350, 350]);
  const value = async (name: string) => +(await field(page, name).inputValue());

  // Sol kənar birinci fiqurun sağ kənarına (200) yapışır, Alt ilə yapışmır.
  await drag(page, [325, 325], [228, 330]);
  expect(await value('X mövqeyi')).toBe(200);
  await page.keyboard.press('Control+z');
  await page.keyboard.down('Alt');
  await drag(page, [325, 325], [228, 330]);
  await page.keyboard.up('Alt');
  expect(Math.abs((await value('X mövqeyi')) - 203)).toBeLessThan(1);
  await page.keyboard.press('Control+z');

  // Küncdən böyütmə: əks künc yerində qalır.
  await drag(page, [350, 350], [400, 380]);
  expect(await value('X mövqeyi')).toBe(300);
  expect(Math.abs((await value('En')) - 100)).toBeLessThan(1);
  expect(Math.abs((await value('Hündürlük')) - 80)).toBeLessThan(1);

  // Shift ilə 90° döndərmə en və hündürlüyü dəyişir.
  const rotate = (await canvas(page).locator('[data-handle=rotate] circle').last().boundingBox())!;
  const right = await at(page, 480, 341);
  await page.mouse.move(rotate.x + 5, rotate.y + 5);
  await page.mouse.down();
  await page.keyboard.down('Shift');
  await page.mouse.move(right.x, right.y, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  expect(Math.abs((await value('En')) - 80)).toBeLessThan(1);

  await page.keyboard.press('Escape');
  await drag(page, [50, 50], [450, 450]);
  await expect(page.getByRole('heading', { name: '2 fiqur' })).toBeVisible();

  // Kursorun altındakı nöqtə yerində qalır.
  const before = await at(page, 100, 100);
  await page.mouse.move(before.x, before.y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -50);
  await page.keyboard.up('Control');
  await expect(page.getByTitle('100% göstər')).not.toHaveText('133%');
  const after = await at(page, 100, 100);
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1);
});

test('qatlar: sürüşdürüb sıralama, ad, gizlətmə, kilid', async ({ page }) => {
  await sample(page, 'SVG nümunəsi');
  const row = (name: string) => layers(page).filter({ has: page.getByRole('button', { name, exact: true }) });
  await row('Kölgə').dragTo(row('Kəsik'));
  await expect(layers(page).nth(4)).toHaveText('Kölgə');
  await button(page, 'Kölgə').press('F2');
  await page.getByLabel('Qatın adı').fill('Yer');
  await page.getByLabel('Qatın adı').press('Enter');
  await expect(button(page, 'Yer')).toBeVisible();
  const count = await shapes(page).count();
  await button(page, 'Gizlət: Yer').click();
  await expect(shapes(page)).toHaveCount(count - 1);
  await button(page, 'Kilidlə: Gövdə').click();
  await click(page, 180, 380);
  await expect(page.getByRole('heading', { name: 'Gövdə' })).toHaveCount(0);
});
