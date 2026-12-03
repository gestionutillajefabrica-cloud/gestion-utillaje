// Fotos en incidencias, relevos y cambios.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8Dwn4GBgYGJgYGBgQEAHgQCAZrUk6kAAAAASUVORK5CYII=', 'base64');
const foto = n => ({ name: `foto${n}.png`, mimeType: 'image/png', buffer: png });

test('incidencia nueva con dos fotos; se pueden quitar antes de guardar y ver en grande', async ({ page }) => {
  const errores = await abrir(page, 'incidencias');
  await page.click('#ninc');
  await page.fill('#pt', 'Grieta en placa');
  await page.setInputFiles('[data-fp="ni"]', [foto(1), foto(2), foto(3)]);
  await expect(page.locator('#fp-ni img')).toHaveCount(3);
  await page.locator('#fp-ni [data-q]').first().click();
  await expect(page.locator('#fp-ni img')).toHaveCount(2);
  await page.click('#f button.p');
  await expect(page.locator('#panel')).toContainText('Fotos del problema');
  await expect(page.locator('#panel .gal img')).toHaveCount(2);
  await page.locator('#panel .gal img').first().click();
  await expect(page.locator('#lb img')).toBeVisible();
  await page.click('#lb');
  await expect(page.locator('#lb')).toBeHidden();
  expect(errores).toEqual([]);
});

test('resolver incidencia con foto de cómo quedó', async ({ page }) => {
  const errores = await abrir(page, 'incidencias');
  await page.locator('tr[data-i]').first().click();
  await page.fill('#ss', 'Pulido y ajustado');
  await page.setInputFiles('[data-fp="rs"]', foto(1));
  await page.click('#fs button.p');
  await expect(page.locator('#panel')).toContainText('Fotos de cómo quedó');
  // y añadir otra después
  await page.setInputFiles('#ifa', foto(2));
  await expect(page.locator('#panel .gal img')).toHaveCount(2);
  expect(errores).toEqual([]);
});

test('relevo con foto', async ({ page }) => {
  const errores = await abrir(page, 'relevo');
  await page.click('#nrel');
  await page.fill('#ri', 'Avería en la grúa');
  await page.setInputFiles('[data-fp="rl"]', foto(1));
  await page.click('#f button.p');
  await expect(page.locator('article', { hasText: 'Avería en la grúa' }).locator('.gal img')).toHaveCount(1);
  expect(errores).toEqual([]);
});

test('problema en un cambio con foto abre incidencia con la foto', async ({ page }) => {
  const errores = await abrir(page, 'cambios');
  await page.locator('[data-emp]').first().click();
  const n = await page.locator('#hchk .chkrow').count();
  for (let i = 0; i < n; i++) await page.click(`input[name="hc${i}"][value="ok"]`);
  await page.fill('#hp', 'Cuesta cerrar el molde');
  await page.setInputFiles('[data-fp="hc"]', foto(1));
  await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('Cambio terminado');
  await page.goto(page.url().replace(/#.*/, '#incidencias'));
  await page.locator('tr[data-i]', { hasText: 'Cuesta cerrar el molde' }).click();
  await expect(page.locator('#panel .gal img')).toHaveCount(1);
  expect(errores).toEqual([]);
});
