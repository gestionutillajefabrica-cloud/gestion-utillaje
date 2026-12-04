// Seguridad en la app: cuentas pendientes, aprobación, cabeceras de seguridad.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { abrir, ROOT } = require('./util');

test('una cuenta pendiente no ve nada hasta que la aprueban', async ({ page }) => {
  const errores = [];
  page.on('pageerror', e => errores.push(String(e)));
  await page.route('**/*supabase*', r => r.abort());
  await page.addInitScript(() => localStorage.setItem('utillaje-yo', JSON.stringify('Lucía')));
  await page.goto('file://' + path.join(ROOT, 'index.html') + '#utillaje');
  await expect(page.locator('#app h1')).toHaveText('Cuenta pendiente de aprobar');
  await expect(page.locator('#nav')).toBeHidden();
  await expect(page.locator('#app')).not.toContainText('MO-101');
  expect(errores).toEqual([]);
});

test('el admin ve las cuentas pendientes y las aprueba', async ({ page }) => {
  const errores = await abrir(page, 'inicio');
  await expect(page.locator('#app')).toContainText('1 cuenta esperando aprobación');
  await page.goto(page.url().replace(/#.*/, '#ajustes'));
  await page.locator('[data-apr][data-r="tecnico"]').click();
  await expect(page.locator('#toast')).toContainText('Aprobado como técnico');
  await expect(page.locator('[data-apr]')).toHaveCount(0);
  // y quitar el acceso a alguien que se va
  await page.locator('[data-rol]').first().selectOption('pendiente');
  await expect(page.locator('#toast')).toContainText('Acceso quitado');
  expect(errores).toEqual([]);
});

test('un gestor no ve la aprobación de cuentas ni la auditoría', async ({ page }) => {
  const errores = await abrir(page, 'ajustes', null, 'Beatriz');
  await expect(page.locator('[data-apr]')).toHaveCount(0);
  await expect(page.locator('#aud')).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('la página lleva política de seguridad de contenido y no filtra la dirección', () => {
  const s = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  expect(s).toMatch(/http-equiv="Content-Security-Policy"[^>]*connect-src 'self' https:\/\/\*\.supabase\.co/);
  expect(s).toMatch(/object-src 'none'/);
  expect(s).toMatch(/name="referrer" content="no-referrer"/);
});

test('todo lo que viene de la base de datos se escapa (no se puede inyectar código)', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.click('#nuevo');
  await page.fill('#co', '<img src=x onerror=alert(1)>');
  await page.fill('#no', '<script>window.__hack=1</script>');
  await page.click('#f button.p');
  await expect(page.locator('#panel h2')).toContainText('<img src=x');
  expect(await page.evaluate(() => window.__hack)).toBeUndefined();
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(errores).toEqual([]);
});

test('un gestor puede crear y modificar almacenes y tipos, pero no borrarlos', async ({ page }) => {
  const errores = await abrir(page, 'ajustes', null, 'Beatriz');
  await page.fill('#un', 'Almacén de útiles');
  await page.selectOption('#uc', 'almacen');
  await page.click('#fu button');
  await expect(page.locator('#app')).toContainText('Almacén de útiles');
  await page.fill('#nt', 'Matrices');
  await page.click('#ft button');
  await expect(page.locator('#app')).toContainText('Matrices');
  await expect(page.locator('[data-bt]')).toHaveCount(0);
  await page.locator('.feed li', { hasText: 'Almacén de útiles' }).locator('[data-eu]').click();
  await expect(page.locator('#qub')).toHaveCount(0);
  await page.fill('#un2', 'Almacén de útiles N1');
  await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('Ubicación guardada');
  expect(errores).toEqual([]);
});

test('un técnico no puede configurar (no ve Ajustes)', async ({ page }) => {
  const errores = await abrir(page, 'ajustes', null, 'Pedro');
  await expect(page.locator('#fu')).toHaveCount(0);
  await expect(page.locator('#ft')).toHaveCount(0);
  expect(errores).toEqual([]);
});
