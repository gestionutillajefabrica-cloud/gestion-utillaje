// El botón de tema pasa por Automático → Claro → Oscuro → Automático y se recuerda al recargar.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');
test('botón de tema claro / oscuro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const errores = await abrir(page, 'inicio', 1280);
  const fondo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect(page.locator('#ltema')).toHaveText('Automático');
  const oscuroSistema = await fondo();
  await page.click('#btema');
  await expect(page.locator('#ltema')).toHaveText('Claro');
  expect(await fondo()).not.toBe(oscuroSistema);           // aunque el ordenador esté en oscuro, se ve claro
  await page.reload(); await page.waitForSelector('#banner:not([hidden])');
  await expect(page.locator('#ltema')).toHaveText('Claro'); // se recuerda
  await page.click('#btema');
  await expect(page.locator('#ltema')).toHaveText('Oscuro');
  expect(await fondo()).toBe(oscuroSistema);
  await page.click('#btema');
  await expect(page.locator('#ltema')).toHaveText('Automático');
  expect(errores).toEqual([]);
});
// En una pantalla grande la app aprovecha más ancho (hasta 1600 px).
test('pantalla grande usa más ancho', async ({ page }) => {
  await abrir(page, 'utillaje', 2000);
  const ancho = await page.$eval('#app', el => el.getBoundingClientRect().width);
  expect(ancho).toBeGreaterThan(1400);
});
