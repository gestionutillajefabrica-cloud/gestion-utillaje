// Referencias: cada pieza tiene varios utillajes (cada utillaje, una sola referencia).
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');

test('lista de referencias con sus utillajes y si se puede fabricar', async ({ page }) => {
  const errores = await abrir(page, 'referencias', 1280);
  const cb = page.locator('tr[data-r]', { hasText: 'CB-40' });
  await expect(cb).toContainText('MO-101');
  await expect(cb).toContainText('UM-07');
  await expect(cb).toContainText('Todo disponible');
  await expect(page.locator('tr[data-r]', { hasText: 'SA-07' })).toContainText('1 en reparación');
  await expect(page.locator('tr[data-r]', { hasText: 'TP-01' })).toHaveCount(0);   // inactiva: oculta por defecto
  await page.selectOption('#fa', 'inactivas');
  await expect(page.locator('tr[data-r]', { hasText: 'TP-01' })).toHaveCount(1);
  expect(errores).toEqual([]);
});

test('ficha de referencia y planificar el montaje de uno de sus utillajes', async ({ page }) => {
  await abrir(page, 'referencias', 1280);
  await page.locator('tr[data-r]', { hasText: 'TM-12' }).click();
  await expect(page.locator('#panel')).toContainText('MO-102');
  await expect(page.locator('#panel')).toContainText('UM-09');
  await page.locator('.rfu', { hasText: 'MO-102' }).locator('[data-pc]').click();
  await expect(page.locator('#panel h2')).toHaveText('Planificar cambio');
  await expect(page.locator('#ce option:checked')).toContainText('MO-102');      // ya viene elegido
  await page.click('#panel .vol');                                               // Volver a la referencia
  await expect(page.locator('#panel h2')).toContainText('TM-12');
});

test('crear referencia, darle un utillaje nuevo y uno que ya existía', async ({ page }) => {
  const errores = await abrir(page, 'referencias', 1280);
  await page.click('#nref');
  await page.fill('#rc', 'PZ-77');
  await page.fill('#rn', 'Pieza de prueba');
  await page.fill('#rl', 'Cliente Norte');
  await page.click('#f button.p');
  await expect(page.locator('#panel h2')).toContainText('PZ-77');
  await expect(page.locator('#panel')).toContainText('Sin utillajes');
  // utillaje que ya existía y no tenía referencia
  await page.selectOption('#asig', { label: 'HC-210 · Fresa Ø12 metal duro' });
  await expect(page.locator('.rfu', { hasText: 'HC-210' })).toBeVisible();
  // utillaje nuevo: el formulario ya trae la referencia elegida
  await page.click('#nutr');
  await expect(page.locator('#rf option:checked')).toContainText('PZ-77');
  await page.fill('#co', 'MO-777');
  await page.fill('#no', 'Molde pieza de prueba');
  await page.fill('#us', 'Molde');
  await page.click('#f button.p');
  await expect(page.locator('#panel')).toContainText('PZ-77 · Pieza de prueba');   // la ficha del utillaje muestra su referencia
  await page.click('#verref');
  await expect(page.locator('.rfu')).toHaveCount(2);
  // la referencia repetida no se deja crear
  await page.keyboard.press('Escape'); await page.click('nav a[href="#referencias"]');
  await page.click('#nref'); await page.fill('#rc', 'pz-77'); await page.fill('#rn', 'x'); await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('Ya existe esa referencia');
  expect(errores).toEqual([]);
});

test('el buscador de Utillaje encuentra por referencia', async ({ page }) => {
  await abrir(page, 'utillaje', 1280);
  await page.fill('#q', 'CB-40');
  await expect(page.locator('tr[data-u]')).toHaveCount(2);
  await expect(page.locator('tr[data-u]', { hasText: 'MO-101' })).toContainText('Carcasa bomba 40 · Molde');
});

test('el técnico ve las referencias pero no las crea ni edita', async ({ page }) => {
  await abrir(page, 'referencias', 1280, 'Pedro');
  await expect(page.locator('#nref')).toHaveCount(0);
  await page.locator('tr[data-r]', { hasText: 'CB-40' }).click();
  await expect(page.locator('#edr')).toHaveCount(0);
  await expect(page.locator('[data-pc]')).toHaveCount(0);
});
