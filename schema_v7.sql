-- =====================================================================
-- GESTIÓN DE UTILLAJE · v7: SEGURIDAD
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- NO borra datos. Cierra las fisuras encontradas en la revisión de seguridad:
--   1. Cualquiera que encontrara la dirección podía registrarse y VER todos los datos.
--      → Las cuentas nuevas quedan «pendientes» y no ven nada hasta que el admin las aprueba.
--   2. Las fotos eran públicas: con el enlace, cualquiera de internet podía verlas.
--      → La carpeta de fotos pasa a privada; la app pide enlaces temporales (1 hora).
--   3. El nombre de quien hace cada cosa lo ponía la app (se podía falsear).
--      → Lo pone la base de datos a partir del usuario conectado: no se puede suplantar.
--   4. Un técnico podía cambiar datos de un utillaje (código, nombre…) desde fuera de la app.
--      → Solo puede cambiar el sitio, el estado y la foto.
--   5. Al borrar algo no quedaba rastro.
--      → Registro de auditoría: quién cambió o borró qué y cuándo (solo lo ve el admin).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) CUENTAS PENDIENTES DE APROBAR
-- ---------------------------------------------------------------------
alter table perfiles drop constraint if exists perfiles_rol_check;
alter table perfiles add constraint perfiles_rol_check check (rol in ('admin','gestor','tecnico','pendiente'));
alter table perfiles alter column rol set default 'pendiente';
drop policy if exists "crear mi perfil" on perfiles;
create policy "crear mi perfil" on perfiles for insert to authenticated
  with check (id = auth.uid() and rol = 'pendiente');

-- ¿El usuario conectado está aprobado (admin, gestor o técnico)?
create or replace function es_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol in ('admin','gestor','tecnico'));
$$;

-- Nadie de fuera (sin sesión) puede usar estas funciones
revoke execute on function es_activo() from public, anon;
revoke execute on function es_gestor() from public, anon;
revoke execute on function es_admin()  from public, anon;
grant  execute on function es_activo(), es_gestor(), es_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 2) LEER: solo usuarios aprobados (antes bastaba con tener cuenta)
-- ---------------------------------------------------------------------
drop policy if exists "leer perfiles" on perfiles;
create policy "leer perfiles" on perfiles for select to authenticated using (id = auth.uid() or es_activo());

do $$
declare t text; p text;
begin
  for t, p in select * from (values
    ('tipos','leer tipos'),('ubicaciones','leer ubicaciones'),('utillajes','leer utillajes'),
    ('movimientos','leer movimientos'),('incidencias','leer incidencias'),('mensajes','leer mensajes'),
    ('articulos','leer articulos'),('movimientos_stock','leer movstock'),('pedidos','leer pedidos'),('cambios','leer cambios')) as v(a, b)
  loop
    execute format('drop policy if exists %I on %I', p, t);
    execute format('create policy %I on %I for select to authenticated using (es_activo())', p, t);
  end loop;
end $$;

-- ESCRIBIR: lo que antes permitía cualquier cuenta, ahora solo usuarios aprobados
drop policy if exists "editar utillaje" on utillajes;
create policy "editar utillaje" on utillajes for update to authenticated using (es_activo()) with check (es_activo());
drop policy if exists "añadir movimiento" on movimientos;
create policy "añadir movimiento" on movimientos for insert to authenticated with check (es_activo());
drop policy if exists "crear incidencia" on incidencias;
create policy "crear incidencia" on incidencias for insert to authenticated with check (es_activo());
drop policy if exists "editar incidencia" on incidencias;
create policy "editar incidencia" on incidencias for update to authenticated using (es_activo()) with check (es_activo());
drop policy if exists "escribir mensaje" on mensajes;
create policy "escribir mensaje" on mensajes for insert to authenticated with check (es_activo());
drop policy if exists "añadir movstock" on movimientos_stock;
create policy "añadir movstock" on movimientos_stock for insert to authenticated with check (es_activo());
drop policy if exists "editar cambio" on cambios;
create policy "editar cambio" on cambios for update to authenticated using (es_activo()) with check (es_activo());

-- ---------------------------------------------------------------------
-- 3) FOTOS PRIVADAS
-- ---------------------------------------------------------------------
update storage.buckets set public = false where id = 'fotos';
drop policy if exists "ver fotos" on storage.objects;
drop policy if exists "subir fotos" on storage.objects;
drop policy if exists "cambiar fotos" on storage.objects;
drop policy if exists "borrar fotos" on storage.objects;
create policy "ver fotos"   on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.es_activo());
create policy "subir fotos" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.es_activo());
create policy "borrar fotos" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.es_admin());

-- ---------------------------------------------------------------------
-- 4) QUIÉN HIZO CADA COSA lo pone la base de datos (no se puede falsear)
-- ---------------------------------------------------------------------
create or replace function sellar_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  select nombre into n from perfiles where id = auth.uid();
  if n is null then
    if auth.uid() is null then return new; end if;   -- tareas internas de la base de datos
    raise exception 'Tu usuario no tiene perfil';
  end if;
  if tg_op = 'INSERT' then
    if tg_table_name = 'cambios' then new.creado_por := n; else new.usuario := n; end if;
  else
    -- al modificar, quien creó el registro no cambia; quien lo cierra es el usuario conectado
    if tg_table_name = 'cambios' then
      new.creado_por := old.creado_por;
      if new.hecho_por is distinct from old.hecho_por then new.hecho_por := n; end if;
    elsif tg_table_name = 'incidencias' then
      new.usuario := old.usuario;
      if new.cerrada_por is distinct from old.cerrada_por then new.cerrada_por := n; end if;
    elsif tg_table_name = 'pedidos' then
      new.usuario := old.usuario;
      if new.recibido_por is distinct from old.recibido_por then new.recibido_por := n; end if;
    elsif tg_table_name = 'relevos' then
      new.usuario := old.usuario;
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['movimientos','incidencias','mensajes','relevos','movimientos_stock','pedidos','cambios'] loop
    execute format('drop trigger if exists trg_sellar on %I', t);
    execute format('create trigger trg_sellar before insert or update on %I for each row execute function sellar_usuario()', t);
  end loop;
end $$;

-- El nombre de cada perfil no se puede cambiar por otro usuario (solo el admin)
drop policy if exists "admin edita perfiles" on perfiles;
create policy "admin edita perfiles" on perfiles for update to authenticated using (es_admin()) with check (es_admin());

-- ---------------------------------------------------------------------
-- 5) UN TÉCNICO SOLO CAMBIA SITIO, ESTADO Y FOTO del utillaje
-- ---------------------------------------------------------------------
create or replace function limitar_tecnico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_gestor() and (new.codigo, new.nombre, new.tipo_id, new.datos, new.notas)
       is distinct from (old.codigo, old.nombre, old.tipo_id, old.datos, old.notas) then
    raise exception 'Un técnico solo puede cambiar el sitio, el estado y la foto del utillaje';
  end if;
  return new;
end $$;
drop trigger if exists trg_limitar_tecnico on utillajes;
create trigger trg_limitar_tecnico before update on utillajes for each row execute function limitar_tecnico();

-- ---------------------------------------------------------------------
-- 6) REGISTRO DE AUDITORÍA (no se puede modificar ni borrar desde la app)
-- ---------------------------------------------------------------------
create table if not exists auditoria (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  usuario_id uuid default auth.uid(),
  usuario text,
  tabla text not null,
  accion text not null,          -- UPDATE / DELETE
  fila_id text,
  antes jsonb,
  despues jsonb
);
alter table auditoria enable row level security;
drop policy if exists "admin lee auditoria" on auditoria;
create policy "admin lee auditoria" on auditoria for select to authenticated using (es_admin());
-- (sin políticas de insertar/cambiar/borrar: solo escribe la propia base de datos)

create or replace function auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into auditoria (usuario, tabla, accion, fila_id, antes, despues)
  values ((select nombre from perfiles where id = auth.uid()), tg_table_name, tg_op,
          case when tg_op = 'DELETE' then old.id::text else new.id::text end,
          to_jsonb(old),
          case when tg_op = 'DELETE' then null else to_jsonb(new) end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['perfiles','tipos','ubicaciones','utillajes','incidencias','articulos','pedidos','cambios','relevos'] loop
    execute format('drop trigger if exists trg_auditar on %I', t);
    execute format('create trigger trg_auditar after update or delete on %I for each row execute function auditar()', t);
  end loop;
end $$;

-- Las funciones internas no se pueden llamar desde fuera
revoke execute on function sellar_usuario(), limitar_tecnico(), auditar(), aplicar_movimiento_stock() from public, anon, authenticated;

select 'v7 instalada: seguridad reforzada' as resultado;
