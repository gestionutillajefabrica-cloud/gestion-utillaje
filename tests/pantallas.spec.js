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

// Las pestañas de arriba no pueden montarse unas encima de otras (pasó en el móvil).
for (const ancho of [390, 1280]) {
  test(`pestañas legibles (${ancho}px)`, async ({ page }) => {
    await abrir(page, 'cambios', ancho);
    const cajas = await page.$$eval('nav a', as => as.map(a => { const r = a.getBoundingClientRect(); return { izq: r.left, der: r.right, cabe: a.scrollWidth <= a.clientWidth + 1, t: a.textContent }; }));
    for (let i = 0; i < cajas.length; i++) {
      expect(cajas[i].cabe, 'texto cortado: ' + cajas[i].t).toBe(true);
      if (i) expect(cajas[i].izq, 'se monta sobre la anterior: ' + cajas[i].t).toBeGreaterThanOrEqual(cajas[i - 1].der - 1);
    }
    // la pestaña activa se ve en pantalla
    const on = await page.$eval('nav a.on', a => { const r = a.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; });
    expect(on).toBe(true);
  });
}
