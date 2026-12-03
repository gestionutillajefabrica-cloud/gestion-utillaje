// Categorías de ubicaciones y dónde se monta cada tipo de utillaje.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');

test('un molde solo se puede llevar a inyectoras (y se pueden ver las demás si hace falta)', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.locator('tr[data-u]', { hasText: 'MO-102' }).click();
  await page.click('#mov');
  await page.selectOption('#ac', 'preparado');
  const opciones = await page.locator('#de option').allTextContents();
  expect(opciones.join('|')).toContain('F22');
  expect(opciones.join('|')).not.toContain('M3');
  await page.click('.x');
  await page.goto(page.url().replace(/#.*/, '#planta'));
  const href = await page.locator('.blk h4 a', { hasText: /^Estantería A$/ }).getAttribute('href');
  await page.goto(page.url().replace(/#.*/, href));
  await page.locator('.itm', { hasText: 'MO-102' }).locator('[data-llevar]').click();
  let txt = (await page.locator('#lm').textContent());
  expect(txt).toContain('F22');
  expect(txt).not.toContain('M4');
  await page.check('#lt');
  txt = (await page.locator('#lm').textContent());
  expect(txt).toContain('M4');
  expect(errores).toEqual([]);
});

test('al planificar un cambio en un centro de mecanizado solo salen útiles que se montan ahí', async ({ page }) => {
  const errores = await abrir(page, 'cambios');
  await page.click('#ncam');
  await page.selectOption('#cm', { label: 'Nave 1 › Célula mecanizado › M4 (Centro de mecanizado)' });
  const txt = await page.locator('#ce').textContent();
  expect(txt).toContain('UM-09');
  expect(txt).not.toContain('MO-102');
  expect(errores).toEqual([]);
});

test('poner categoría a varias ubicaciones y filtrar la planta por categoría', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  await page.locator('.feed li', { hasText: /└ F61 / }).locator('[data-mu]').check();
  await page.fill('#ctg', 'Inyectora grande');
  await page.click('#ctok');
  await expect(page.locator('#toast')).toContainText('Inyectora grande');
  await page.goto(page.url().replace(/#.*/, '#planta'));
  await page.click('[data-fpl="Centro de mecanizado"]');
  await expect(page.locator('#app')).toContainText('M3');
  await expect(page.locator('.blk h4 a', { hasText: /^F21$/ })).toHaveCount(0);
  await page.click('[data-fpl=""]');
  await expect(page.locator('.blk h4 a', { hasText: /^F21$/ })).toHaveCount(1);
  expect(errores).toEqual([]);
});

test('tipo de utillaje: elegir dónde se monta', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  await page.locator('[data-mte]').nth(2).click();
  await page.locator('#f input[value="Inyectora"]').check();
  await page.click('#f button.p');
  await expect(page.locator('[data-mte]').nth(2)).toContainText('Inyectora');
  expect(errores).toEqual([]);
});
