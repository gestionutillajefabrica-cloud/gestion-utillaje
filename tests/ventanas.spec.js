// Cada acción se abre en una ventana: centrada en ordenador, pantalla completa en el móvil,
// con «Volver» a la ventana anterior y «×» para cerrar.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');

test('ventana centrada con Volver y Cerrar (ordenador)', async ({ page }) => {
  const errores = await abrir(page, 'utillaje', 1280);
  await page.locator('tr[data-u]').first().click();             // ficha del utillaje
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#panel .vol')).toHaveCount(0);      // primera ventana: sin «Volver»
  await page.waitForTimeout(250);                                // fin de la animación de entrada
  const caja = await page.locator('#panel').boundingBox();
  expect(Math.abs((caja.x + caja.width / 2) - 640)).toBeLessThan(3); // centrada
  expect(caja.width).toBeLessThan(820);
  await page.click('#mov');                                       // abre «Cambiar sitio / estado»
  await expect(page.locator('#panel .vol')).toBeVisible();
  await page.click('#panel .vol');                                // vuelve a la ficha
  await expect(page.locator('#mov')).toBeVisible();
  await expect(page.locator('#panel .vol')).toHaveCount(0);
  await page.click('#panel .x');                                  // cierra
  await expect(page.locator('#ov')).toBeHidden();
  expect(errores).toEqual([]);
});

test('ventana a pantalla completa en el móvil', async ({ page }) => {
  await abrir(page, 'incidencias', 390);
  await page.click('text=+ Nueva incidencia');
  // espera a que acabe la animación de entrada (0,16 s) antes de medir
  await expect.poll(async () => (await page.locator('#panel').boundingBox()).width).toBeGreaterThan(385);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ov')).toBeHidden();
});

// En el móvil arriba solo hay título, QR y el círculo de la cuenta; el resto está en su menú.
test('menú de la cuenta en el móvil', async ({ page }) => {
  const errores = await abrir(page, 'inicio', 390);
  await expect(page.locator('#btema')).toBeHidden();
  await page.click('#who');
  await expect(page.locator('#umenu')).toBeVisible();
  await expect(page.locator('#umenu')).toContainText('Cristian');
  await page.click('#mtema');
  await expect(page.locator('#umenu')).toContainText('Tema: Claro');
  await page.click('#app');                                    // tocar fuera lo cierra
  await expect(page.locator('#umenu')).toBeHidden();
  const choca = await page.evaluate(() => { const a = document.querySelector('.brand span').getBoundingClientRect(), b = document.querySelector('#who').getBoundingClientRect(); return a.right > b.left; });
  expect(choca, 'el título choca con el círculo').toBe(false);
  expect(errores).toEqual([]);
});
