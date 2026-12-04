// QR de almacenes, traslados, técnicos y fotos.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');

async function irALugar(page, nombre) {
  // abre Planta y pulsa el nombre de la ubicación (igual que llegar por el QR: #lugar-ID)
  await page.goto(page.url().replace(/#.*/, '#planta'));
  const enlace = page.locator('.blk h4 a', { hasText: new RegExp('^' + nombre + '$') }).first();
  const href = await enlace.getAttribute('href');
  await page.goto(page.url().replace(/#.*/, href));
  await expect(page.locator('#app h1')).toHaveText(nombre);
  return href.slice(7);
}

test('escanear un almacén muestra lo que hay y se lleva a máquina como «preparado»', async ({ page }) => {
  const errores = await abrir(page, 'planta');
  await irALugar(page, 'Estantería A');
  await expect(page.locator('#lis')).toContainText('MO-102');
  await page.locator('.itm', { hasText: 'MO-102' }).locator('[data-llevar]').click();
  await page.selectOption('#lm', { label: 'F22 — libre' });
  await page.click('#f button.p'); // por defecto: dejar preparado
  await expect(page.locator('#app h1')).toHaveText('F22');
  await expect(page.locator('#lis')).toContainText('Preparado');
  // y luego montarlo desde la máquina, con su checklist
  await page.locator('.itm', { hasText: 'MO-102' }).locator('[data-llevar]').click();
  const n = await page.locator('#lchk .chkrow').count();
  for (let i = 0; i < n; i++) await page.click(`input[name="lc${i}"][value="ok"]`);
  await page.click('#f button.p');
  await expect(page.locator('#lis')).toContainText('Montado');
  expect(errores).toEqual([]);
});

test('montar en máquina ocupada pide dónde llevar el que estaba', async ({ page }) => {
  const errores = await abrir(page, 'planta');
  await irALugar(page, 'Estantería B');
  await page.locator('.itm', { hasText: 'UM-09' }).locator('[data-llevar]').click();
  await page.selectOption('#lm', { label: 'M3 — montado: UM-07' });
  await page.click('input[name=lq][value=montado]');
  await expect(page.locator('#lo')).toBeVisible();
  for (let i = 0; i < await page.locator('#lchk .chkrow').count(); i++) await page.click(`input[name="lc${i}"][value="ok"]`);
  await page.click('#f button.p');
  // sin elegir dónde va el que estaba montado, no se guarda
  await expect(page.locator('#lo')).toBeVisible();
  expect(await page.$eval('#lo', s => s.validity.valid)).toBe(false);
  await page.selectOption('#lo', { label: 'Almacén de moldes › Estantería B (Estantería de moldes)' });
  await page.click('#f button.p');
  await expect(page.locator('#lis')).toContainText('UM-09');
  await expect(page.locator('#lis')).not.toContainText('UM-07');
  expect(errores).toEqual([]);
});

test('desmontar y devolver a un almacén eligiéndolo de la lista', async ({ page }) => {
  const errores = await abrir(page, 'planta');
  await irALugar(page, 'F21');
  await page.locator('.itm', { hasText: 'MO-101' }).locator('[data-dev]').click();
  await page.selectOption('#da', { label: 'Almacén de moldes › Estantería A (Estantería de moldes)' });
  await page.click('#dok');
  await expect(page.locator('#app h1')).toHaveText('Estantería A');
  await expect(page.locator('#lis')).toContainText('MO-101');
  expect(errores).toEqual([]);
});

test('las etiquetas QR se generan y llevan a la ubicación', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  await page.click('#etq');
  await page.click('#gen');
  const imgs = page.locator('#print .etq img');
  await expect(imgs.first()).toBeVisible();
  expect(await imgs.count()).toBeGreaterThanOrEqual(2);
  // el QR codifica la dirección de la app con #lugar-ID: lo leemos con jsQR y comprobamos
  const texto = await page.evaluate(async () => {
    const img = document.querySelector('#print .etq img');
    await new Promise(r => img.complete ? r() : img.onload = r);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height);
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    return jsQR(d.data, d.width, d.height)?.data;
  });
  expect(texto).toMatch(/#lugar-[\w-]+$/);
  await page.click('#cer');
  await page.goto(texto.replace(/^.*#/, page.url().replace(/#.*/, '#')));
  await expect(page.locator('#app h1')).not.toBeEmpty();
  await expect(page.locator('#app')).toContainText('Almacén');
  expect(errores).toEqual([]);
});

test('un técnico no ve Ajustes, Pedidos ni Relevo, pero sí puede trasladar', async ({ page }) => {
  const errores = await abrir(page, 'inicio', 390, 'Pedro');
  await expect(page.locator('#who')).toContainText(/técnico/i);
  for (const v of ['relevo', 'pedidos', 'ajustes']) await expect(page.locator(`nav a[href="#${v}"]`)).toBeHidden();
  await page.goto(page.url().replace(/#.*/, '#ajustes'));
  await expect(page.locator('nav a.on')).toHaveAttribute('href', '#inicio');
  await page.goto(page.url().replace(/#.*/, '#cambios'));
  await expect(page.locator('#ncam')).toHaveCount(0);
  await page.goto(page.url().replace(/#.*/, '#almacen'));
  await expect(page.locator('#nart')).toHaveCount(0);
  await expect(page.locator('[data-st="entrada"]')).toHaveCount(0);
  await irALugar(page, 'Estantería A');
  await expect(page.locator('[data-llevar]').first()).toBeVisible();
  expect(errores).toEqual([]);
});

test('añadir foto a un utillaje y verla en la lista del almacén', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.locator('tr[data-u]', { hasText: 'MO-102' }).click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8Dwn4GBgYGJgYGBgQEAHgQCAZrUk6kAAAAASUVORK5CYII=', 'base64');
  await page.setInputFiles('#ffoto', { name: 'molde.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#panel img.foto')).toBeVisible();
  await irALugar(page, 'Estantería A');
  await expect(page.locator('.itm', { hasText: 'MO-102' }).locator('img.mini')).toBeVisible();
  expect(errores).toEqual([]);
});

test('dar de alta un utillaje con su foto', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.click('#nuevo');
  await page.fill('#co', 'MO-777');
  await page.fill('#no', 'Molde de prueba con foto');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8Dwn4GBgYGJgYGBgQEAHgQCAZrUk6kAAAAASUVORK5CYII=', 'base64');
  await page.setInputFiles('#ffu', { name: 'molde.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#fprev')).toBeVisible();
  await page.click('#f button.p');
  await expect(page.locator('#panel h2')).toContainText('MO-777');
  await expect(page.locator('#panel img.foto')).toBeVisible();
  expect(errores).toEqual([]);
});
