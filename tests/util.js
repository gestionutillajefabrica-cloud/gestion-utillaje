// Abre la app en MODO PRUEBA: se bloquea la librería de Supabase, así la app usa
// datos de ejemplo guardados solo en el navegador de la prueba y nunca toca los datos reales.
const path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'index.html');
async function abrir(page, vista = 'inicio', ancho) {
  const errores = [];
  page.on('pageerror', e => errores.push(String(e)));
  await page.route('**/*supabase*', r => r.abort());
  await page.route('**/fonts.*/**', r => r.abort());
  if (ancho) await page.setViewportSize({ width: ancho, height: 844 });
  await page.goto(URL + '#' + vista);
  await page.waitForSelector('#banner:not([hidden])');
  return errores;
}
module.exports = { ROOT, URL, abrir };
