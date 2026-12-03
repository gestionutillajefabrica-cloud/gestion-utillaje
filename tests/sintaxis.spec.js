// Todo el JavaScript de la página tiene que estar bien escrito (un fallo aquí deja la app en blanco).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT } = require('./util');
for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))) {
  test('sintaxis · ' + f, () => {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const bloques = [...s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    bloques.forEach((b, i) => expect(() => new vm.Script(b, { filename: f + ' #' + (i + 1) })).not.toThrow());
  });
}
test('la conexión a Supabase está puesta (si no, la app real arrancaría en modo prueba)', () => {
  const s = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  expect(s).toMatch(/const CONFIG=\{url:'https:\/\/[a-z0-9]+\.supabase\.co',key:'sb_publishable_[^']+'\}/);
});
test('los archivos SQL existen y no usan la llave secreta', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.sql'))) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    expect(s, f).not.toMatch(/service_role|sb_secret_/);
  }
  expect(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')).not.toMatch(/service_role|sb_secret_/);
});
