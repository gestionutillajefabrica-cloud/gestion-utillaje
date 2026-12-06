// Cada apartado se abre sin errores, en ordenador y en móvil.
const { test, expect } = require('@playwright/test');
const { abrir } = require('./util');
const vistas = ['inicio', 'relevo', 'planta', 'cambios', 'utillaje', 'referencias', 'incidencias', 'almacen', 'pedidos', 'tablon', 'ajustes'];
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

// El menú (lateral en ordenador, barra de abajo en el móvil): ningún botón se monta
// sobre otro, ningún texto se corta y la sección activa se ve en pantalla.
for (const ancho of [390, 820, 1280]) {
  test(`menú legible (${ancho}px)`, async ({ page }) => {
    await abrir(page, 'cambios', ancho);
    const cajas = await page.$$eval('nav a, nav .mas', as => as.filter(a => a.offsetParent).map(a => { const r = a.getBoundingClientRect(); const t = a.querySelector('.t'); return { x1: r.left, x2: r.right, y1: r.top, y2: r.bottom, cabe: !t || t.scrollWidth <= t.clientWidth + 1, t: a.textContent.trim() }; }));
    expect(cajas.length).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < cajas.length; i++) {
      expect(cajas[i].cabe, 'texto cortado: ' + cajas[i].t).toBe(true);
      for (let j = 0; j < i; j++) {
        const a = cajas[i], b = cajas[j];
        const monta = a.x1 < b.x2 - 1 && b.x1 < a.x2 - 1 && a.y1 < b.y2 - 1 && b.y1 < a.y2 - 1;
        expect(monta, `se montan: ${a.t} y ${b.t}`).toBe(false);
      }
    }
    const on = await page.$eval('nav a.on', a => { const r = a.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1; });
    expect(on).toBe(true);
  });
}

// En el móvil, «Más» enseña el resto de secciones y al elegir una se vuelve a recoger.
test('botón Más del móvil', async ({ page }) => {
  await abrir(page, 'inicio', 390);
  await expect(page.locator('nav a[href="#almacen"]')).toBeHidden();
  await page.click('#bmas');
  await expect(page.locator('nav a[href="#almacen"]')).toBeVisible();
  await page.click('nav a[href="#almacen"]');
  await expect(page.locator('#app h1')).toContainText('Almacén');
  await expect(page.locator('nav a[href="#tablon"]')).toBeHidden();    // se recoge
  await expect(page.locator('#bmas')).toHaveClass(/on/);               // «Más» marca que estás en una de sus secciones
});
