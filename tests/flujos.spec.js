// Los trabajos del día a día de un gestor, de principio a fin.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');

test('mover un utillaje deja historial', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.locator('tr[data-u]', { hasText: 'MO-102' }).click();
  await page.click('#mov');
  await page.selectOption('#ac', 'reparacion');
  await page.fill('#nt', 'Prueba automática');
  await page.click('#f button.p');
  await expect(page.locator('#panel')).toContainText('Enviado a');
  await expect(page.locator('#panel')).toContainText('Prueba automática');
  expect(errores).toEqual([]);
});

test('montar con checklist: un punto mal abre incidencia', async ({ page }) => {
  const errores = await abrir(page, 'utillaje');
  await page.locator('tr[data-u]', { hasText: 'MO-102' }).click();
  await page.click('#mov');
  await page.selectOption('#ac', 'montado');
  // sin marcar la checklist no deja guardar
  await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('checklist');
  const n = await page.locator('#mchk .chkrow').count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await page.click(`input[name="mc${i}"][value="${i === 0 ? 'mal' : 'ok'}"]`);
  await page.fill('[data-chknota="m0"]', 'Gotea');
  await page.click('#f button.p');
  await expect(page.locator('#panel')).toContainText('Checklist: 1 mal');
  await page.goto(page.url().replace(/#.*/, '#incidencias'));
  await expect(page.locator('#app')).toContainText('Checklist de montaje: 1 punto mal');
  expect(errores).toEqual([]);
});

test('cambio planificado: empezar, checklist y terminar', async ({ page }) => {
  const errores = await abrir(page, 'cambios');
  await page.locator('[data-emp]').first().click();
  const n = await page.locator('#hchk .chkrow').count();
  for (let i = 0; i < n; i++) await page.click(`input[name="hc${i}"][value="ok"]`);
  await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('Cambio terminado');
  await page.goto(page.url().replace(/#.*/, '#planta'));
  await expect(page.locator('.blk', { hasText: 'F21' }).first()).toContainText('MO-102');
  expect(errores).toEqual([]);
});

test('planificar un cambio nuevo', async ({ page }) => {
  const errores = await abrir(page, 'cambios');
  await page.click('#ncam');
  await page.selectOption('#cm', { label: 'Nave 1 › Célula 1 › F22 (Inyectora)' });
  await page.selectOption('#ce', { index: 1 });
  await page.fill('#cn', 'Cambio de prueba');
  await page.click('#f button.p');
  await expect(page.locator('#app')).toContainText('Cambio de prueba');
  expect(errores).toEqual([]);
});

test('relevo: guardar y marcar como leído', async ({ page }) => {
  const errores = await abrir(page, 'relevo');
  await page.locator('[data-leer]').first().click();
  await expect(page.locator('#toast')).toContainText('leído');
  await page.click('#nrel');
  await page.fill('#ri', 'Relevo de prueba');
  await page.click('#f button.p');
  await expect(page.locator('#app')).toContainText('Relevo de prueba');
  expect(errores).toEqual([]);
});

test('almacén: sacar material baja el stock y avisa en pedidos', async ({ page }) => {
  const errores = await abrir(page, 'almacen');
  const fila = page.locator('tr[data-a]', { hasText: 'TOR-M12' });
  await expect(fila).toContainText('22');
  await fila.locator('[data-st="consumo"]').click();
  await page.fill('#sc', '5');
  await page.click('#f button.p');
  await expect(page.locator('#panel .kpi').first()).toContainText('17');
  await page.goto(page.url().replace(/#.*/, '#pedidos'));
  await expect(page.locator('#app')).toContainText('Tornillo DIN 912 M12x60');
  expect(errores).toEqual([]);
});

test('pedidos: lista, enviar y recibir suma al stock', async ({ page }) => {
  const errores = await abrir(page, 'pedidos');
  await page.click('#todos');
  await page.click('#env');
  await expect(page.locator('#app')).toContainText('Enviado a compras');
  const antes = await page.locator('[data-rec]').count();
  await page.locator('[data-rec]').first().click();
  await page.click('#f button.p');
  await expect(page.locator('[data-rec]')).toHaveCount(antes - 1);
  expect(errores).toEqual([]);
});

test('resolver incidencia descontando material', async ({ page }) => {
  const errores = await abrir(page, 'incidencias');
  await page.locator('tr[data-i]').first().click();
  await page.fill('#ss', 'Solución de prueba');
  await page.selectOption('[data-mat="0"]', { index: 1 });
  await page.fill('[data-matc="0"]', '1');
  await page.click('#fs button');
  await expect(page.locator('#panel')).toContainText('Material usado');
  expect(errores).toEqual([]);
});

test('ajustes: añadir ubicación y punto de checklist', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  await page.fill('#un', 'F99 prueba');
  await page.selectOption('#uc', 'maquina');
  await page.click('#fu button');
  await expect(page.locator('#app')).toContainText('F99 prueba');
  await page.locator('[data-chkt]').first().click();
  await page.fill('#np', 'Punto de prueba');
  await page.click('#fa button');
  await page.click('#gch');
  await expect(page.locator('#toast')).toContainText('Checklist guardada');
  expect(errores).toEqual([]);
});

test('ajustes: editar una ubicación y moverla dentro de una nave', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  const li = page.locator('.feed li', { hasText: 'Armario herramientas' });
  await li.locator('[data-eu]').click();
  await page.fill('#un2', 'Armario herramientas N1');
  await page.selectOption('#up2', { label: 'Nave 1' });
  await page.click('#f button.p');
  await expect(page.locator('#toast')).toContainText('Ubicación guardada');
  await page.goto(page.url().replace(/#.*/, '#planta'));
  await expect(page.locator('section', { hasText: 'Nave 1' }).first()).toContainText('Armario herramientas N1');
  expect(errores).toEqual([]);
});

test('ajustes: mover varias ubicaciones de golpe y no dejar meter una dentro de sí misma', async ({ page }) => {
  const errores = await abrir(page, 'ajustes');
  for (const n of ['M3', 'M4']) await page.locator('.feed li', { hasText: new RegExp('└ ' + n + ' ') }).locator('[data-mu]').check();
  await expect(page.locator('#mvn')).toHaveText('2 marcadas');
  await page.selectOption('#mvd', { label: 'Nave 2' });
  await page.click('#mvok');
  await expect(page.locator('#toast')).toContainText('2 movidas a Nave 2');
  await page.goto(page.url().replace(/#.*/, '#planta'));
  await expect(page.locator('section', { hasText: 'Nave 2' }).first()).toContainText('M3');
  // una nave no puede ir dentro de una de sus máquinas
  await page.goto(page.url().replace(/#.*/, '#ajustes'));
  await page.locator('.feed li', { hasText: /^Nave 1/ }).first().locator('[data-mu]').check();
  await page.selectOption('#mvd', { label: 'Nave 1 › Célula 1 › F21 (Inyectora)' });
  await page.click('#mvok');
  await expect(page.locator('#toast')).toContainText('dentro de sí misma');
  expect(errores).toEqual([]);
});
