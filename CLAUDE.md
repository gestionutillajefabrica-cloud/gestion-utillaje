# Gestión de Utillaje (app aparte para los gestores de la fábrica)

- Toda la app está en `index.html` (una sola página, sin compilar). `CONFIG` arriba del script: URL y clave publicable de Supabase.
- Supabase: proyecto `Gestion-utillaje` (`vaxwffyapagugnrusxfq`) en la cuenta de la fábrica. El conector de Supabase de Claude NO tiene acceso: los cambios de base de datos se entregan como `schema_vN.sql` y Cristian los ejecuta en el SQL Editor. Nunca cambiar ni borrar datos existentes en un SQL nuevo: solo añadir (`if not exists`).
- Si se añade una tabla nueva, la app debe seguir funcionando aunque aún no se haya ejecutado su SQL (lista `V2` en `index.html`).
- Seguridad: ver `SEGURIDAD.md`. Toda tabla nueva: RLS con `es_activo()`/`es_gestor()`, trigger `trg_sellar` si guarda quién lo hizo, `trg_auditar` si es dato importante, y añadir comprobaciones en `tests-bd/seguridad-bd.mjs`. Fotos: carpeta privada, enlaces firmados (`fotoUrl`/`imgFoto`).
- Pruebas: `cd tests && npm install && npx playwright test`; base de datos: `cd tests-bd && node seguridad-bd.mjs` (con PGHOST… de un PostgreSQL 17 vacío). Abren la app en modo prueba (se bloquea Supabase), así nunca tocan datos reales. Añadir pruebas para cada función nueva.
- Publicar: subir a la rama `dev` (`git push origin HEAD:dev`). GitHub Actions pasa las pruebas y, si todo va bien, pasa a `main` (GitHub Pages). No subir directamente a `main`.
- Cristian quiere que se le explique cada cosa (qué es y por qué), en español.
