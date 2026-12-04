-- =====================================================================
-- GESTIÓN DE UTILLAJE · v8: los gestores también configuran
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- Hasta ahora solo el admin podía crear o cambiar ubicaciones (almacenes, máquinas…) y tipos de utillaje.
-- Desde ahora también los GESTORES pueden crearlos y modificarlos.
-- Siguen siendo SOLO del admin: borrar, aprobar cuentas, cambiar roles y ver la auditoría.
-- =====================================================================

-- Tipos de utillaje (con sus campos, checklist y dónde se montan)
drop policy if exists "admin tipos" on tipos;
drop policy if exists "crear tipo" on tipos;
drop policy if exists "editar tipo" on tipos;
drop policy if exists "borrar tipo" on tipos;
create policy "crear tipo"  on tipos for insert to authenticated with check (es_gestor());
create policy "editar tipo" on tipos for update to authenticated using (es_gestor()) with check (es_gestor());
create policy "borrar tipo" on tipos for delete to authenticated using (es_admin());

-- Ubicaciones (naves, células, máquinas, almacenes, estanterías)
drop policy if exists "admin ubicaciones" on ubicaciones;
drop policy if exists "crear ubicacion" on ubicaciones;
drop policy if exists "editar ubicacion" on ubicaciones;
drop policy if exists "borrar ubicacion" on ubicaciones;
create policy "crear ubicacion"  on ubicaciones for insert to authenticated with check (es_gestor());
create policy "editar ubicacion" on ubicaciones for update to authenticated using (es_gestor()) with check (es_gestor());
create policy "borrar ubicacion" on ubicaciones for delete to authenticated using (es_admin());

select 'v8 instalada: los gestores pueden crear y modificar ubicaciones y tipos' as resultado;
