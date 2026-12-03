// Abre la app en MODO PRUEBA: se bloquea la librería de Supabase, así la app usa
// datos de ejemplo guardados solo en el navegador de la prueba y nunca toca los datos reales.
// Las librerías de QR se sirven desde node_modules (no dependen de internet).
const path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'index.html');
const LIBS = {
  'qrcode-generator': path.join(__dirname, 'node_modules/qrcode-generator/qrcode.js'),
  'jsqr': path.join(__dirname, 'node_modules/jsqr/dist/jsQR.js'),
};
async function abrir(page, vista = 'inicio', ancho, usuario) {
  const errores = [];
  page.on('pageerror', e => errores.push(String(e)));
  await page.route('**/*supabase*', r => r.abort());
  await page.route('**/fonts.*/**', r => r.abort());
  for (const [k, f] of Object.entries(LIBS)) await page.route(`**/npm/${k}@*/**`, r => r.fulfill({ path: f, contentType: 'text/javascript' }));
  if (ancho) await page.setViewportSize({ width: ancho, height: 844 });
  if (usuario) await page.addInitScript(u => { try { localStorage.setItem('utillaje-yo', JSON.stringify(u)) } catch {} }, usuario);
  await page.goto(URL + '#' + vista);
  await page.waitForSelector('#banner:not([hidden])');
  return errores;
}
module.exports = { ROOT, URL, abrir };
