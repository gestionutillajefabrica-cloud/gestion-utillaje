// Cada apartado se abre sin errores, en ordenador y en móvil.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');
const vistas = ['inicio', 'relevo', 'planta', 'cambios', 'utillaje', 'incidencias', 'almacen', 'pedidos', 'tablon', 'ajustes'];
for (const ancho of [1280, 390]) {
  for (const v of vistas) {
    test(`pantalla ${v} (${ancho}px)`, async ({ page }) => {
      const errores = await abrir(page, v, ancho);
      await expect(page.locator('#app h1, #app .kpis').first()).toBeVisible();
      await expect(page.locator(`nav a[href="#${v}"]`)).toHaveClass(/on/);
      // nada se sale de la pantalla por la derecha
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(sobra).toBeLessThanOrEqual(1);
      expect(errores).toEqual([]);
    });
  }
}
