// En tablet (vertical y horizontal) nada se sale de la pantalla
// y los códigos de utillaje y artículos se leen en una sola línea.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');
const vistas = ['inicio', 'relevo', 'planta', 'cambios', 'utillaje', 'referencias', 'incidencias', 'almacen', 'pedidos', 'tablon', 'ajustes'];

for (const ancho of [768, 820, 1024]) {
  for (const v of vistas) {
    test(`tablet ${v} (${ancho}px)`, async ({ page }) => {
      const errores = await abrir(page, v, ancho);
      await expect(page.locator('#app h1, #app .kpis').first()).toBeVisible();
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(sobra, 'algo se sale por la derecha').toBeLessThanOrEqual(1);
      // Un código partido en dos líneas mide más de alto que una línea normal.
      const partidos = await page.$$eval('#app .code, #app .tag, #app td.nw', els => els
        .filter(el => el.offsetParent)
        .filter(el => { const r = document.createRange(); r.selectNodeContents(el);
          const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
          return tops.size > 1; })
        .map(el => el.textContent));
      expect(partidos, 'códigos partidos en dos líneas').toEqual([]);
      expect(errores).toEqual([]);
    });
  }
}

// En tablet la tabla de utillaje deja solo las columnas importantes.
test('tabla de utillaje sin columnas de sobra en tablet', async ({ page }) => {
  await abrir(page, 'utillaje', 820);
  const visibles = await page.$$eval('.ut thead th', ths => ths.filter(t => t.offsetParent).map(t => t.textContent));
  expect(visibles).toEqual(['Código', 'Nombre', 'Estado', 'Dónde está']);
});

// En ordenador sigue viéndose la tabla completa.
test('tabla de utillaje completa en ordenador', async ({ page }) => {
  await abrir(page, 'utillaje', 1280);
  const visibles = await page.$$eval('.ut thead th', ths => ths.filter(t => t.offsetParent).length);
  expect(visibles).toBe(6);
});
