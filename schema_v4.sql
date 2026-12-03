-- =====================================================================
-- GESTIÓN DE UTILLAJE · Ampliación v4: Técnicos, «Preparado», QR y fotos
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- NO borra datos: amplía los roles y estados, y crea la carpeta de fotos.
-- =====================================================================

-- 1) ROL «técnico» (técnicos de mecanizado): pueden trasladar, montar y desmontar,
--    hacer checklist, apuntar incidencias y sacar material. No ven Ajustes, Pedidos ni Relevo.
alter table perfiles drop constraint if exists perfiles_rol_check;
alter table perfiles add constraint perfiles_rol_check check (rol in ('admin','gestor','tecnico'));

-- Quien se registra a partir de ahora entra como «técnico» (el que menos puede hacer).
-- El admin lo sube a «gestor» desde Ajustes → Usuarios si hace falta.
alter table perfiles alter column rol set default 'tecnico';
drop policy if exists "crear mi perfil" on perfiles;
create policy "crear mi perfil" on perfiles for insert to authenticated
  with check (id = auth.uid() and rol = 'tecnico');

-- ¿El usuario conectado es gestor o admin?
create or replace function es_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol in ('admin','gestor'));
$$;

-- Lo que solo hacen gestores y admin
drop policy if exists "crear utillaje" on utillajes;
create policy "crear utillaje" on utillajes for insert to authenticated with check (es_gestor());

drop policy if exists "leer relevos" on relevos;
drop policy if exists "crear relevo" on relevos;
drop policy if exists "editar relevo" on relevos;
create policy "leer relevos"  on relevos for select to authenticated using (es_gestor());
create policy "crear relevo"  on relevos for insert to authenticated with check (es_gestor());
create policy "editar relevo" on relevos for update to authenticated using (es_gestor());

drop policy if exists "crear articulo" on articulos;
drop policy if exists "editar articulo" on articulos;
create policy "crear articulo"  on articulos for insert to authenticated with check (es_gestor());
create policy "editar articulo" on articulos for update to authenticated using (es_gestor());

drop policy if exists "crear pedido" on pedidos;
drop policy if exists "editar pedido" on pedidos;
create policy "crear pedido"  on pedidos for insert to authenticated with check (es_gestor());
create policy "editar pedido" on pedidos for update to authenticated using (es_gestor());

-- Cambios: planificar solo gestores; empezar/terminar también técnicos
drop policy if exists "crear cambio" on cambios;
create policy "crear cambio" on cambios for insert to authenticated with check (es_gestor());

-- 2) ESTADO «preparado»: el utillaje está junto a la máquina, esperando a montarse.
alter table utillajes drop constraint if exists utillajes_estado_check;
alter table utillajes add constraint utillajes_estado_check
  check (estado in ('montado','preparado','almacenado','reparacion','baja'));

-- 3) FOTO de cada utillaje (para reconocerlo en la lista sin etiqueta).
alter table utillajes add column if not exists foto text;

-- Carpeta «fotos» en Supabase Storage. Pública para VER (las fotos se enseñan en la app);
-- solo los usuarios con sesión pueden subir, cambiar o borrar.
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
on conflict (id) do nothing;
drop policy if exists "ver fotos" on storage.objects;
drop policy if exists "subir fotos" on storage.objects;
drop policy if exists "cambiar fotos" on storage.objects;
drop policy if exists "borrar fotos" on storage.objects;
create policy "ver fotos"     on storage.objects for select to authenticated using (bucket_id = 'fotos');
create policy "subir fotos"   on storage.objects for insert to authenticated with check (bucket_id = 'fotos');
create policy "cambiar fotos" on storage.objects for update to authenticated using (bucket_id = 'fotos');
create policy "borrar fotos"  on storage.objects for delete to authenticated using (bucket_id = 'fotos');

select 'v4 instalada' as resultado;
