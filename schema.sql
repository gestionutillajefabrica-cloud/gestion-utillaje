-- =====================================================================
-- GESTIÓN DE UTILLAJE · Base de datos (Supabase / PostgreSQL)
-- Pégalo entero en Supabase → SQL Editor → Run.
-- Es una app APARTE: usa un proyecto de Supabase propio (gratis).
-- =====================================================================
-- Idea: nada está "programado a fuego". Los tipos de utillaje, sus campos
-- y las ubicaciones son DATOS que el administrador crea desde la app.
-- Así otro departamento puede usarla solo cambiando datos, no código.
-- =====================================================================

-- 1) PERFILES: cada gestor que entra con email/contraseña.
--    id = el mismo id que Supabase Auth le da al usuario.
create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null default 'gestor' check (rol in ('admin','gestor')),
  creado timestamptz not null default now()
);

-- 2) TIPOS de utillaje (Moldes, Útiles de mecanizado, Herramientas de corte…)
--    "campos" es una lista JSON con los campos propios de ese tipo, p. ej.:
--    [{"clave":"cavidades","etiqueta":"Nº cavidades","tipo":"numero"}]
create table if not exists tipos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  campos jsonb not null default '[]',
  creado timestamptz not null default now()
);

-- 3) UBICACIONES en árbol: Nave 1 → Célula 3 → F21, o Almacén → Estantería A.
--    clase: 'maquina' (donde se monta), 'almacen' (donde se guarda), 'otro'.
create table if not exists ubicaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  clase text not null default 'otro' check (clase in ('maquina','almacen','otro')),
  padre_id uuid references ubicaciones(id) on delete set null,
  creado timestamptz not null default now()
);

-- 4) UTILLAJES: cada pieza física controlada.
--    datos = valores de los campos propios de su tipo (JSON).
create table if not exists utillajes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  tipo_id uuid references tipos(id),
  estado text not null default 'almacenado'
    check (estado in ('montado','almacenado','reparacion','baja')),
  ubicacion_id uuid references ubicaciones(id),
  datos jsonb not null default '{}',
  notas text,
  creado timestamptz not null default now()
);

-- 5) MOVIMIENTOS: el historial. Cada cambio de sitio/estado añade una fila.
--    Nunca se borra ni se edita (ver políticas abajo).
create table if not exists movimientos (
  id uuid primary key default gen_random_uuid(),
  utillaje_id uuid not null references utillajes(id) on delete cascade,
  fecha timestamptz not null default now(),
  usuario text not null,
  accion text not null,            -- montado / almacenado / reparacion / baja / alta
  desde_id uuid references ubicaciones(id),
  hacia_id uuid references ubicaciones(id),
  notas text
);

-- 6) INCIDENCIAS: problemas al montar y cómo se solucionaron.
create table if not exists incidencias (
  id uuid primary key default gen_random_uuid(),
  utillaje_id uuid references utillajes(id) on delete cascade,
  ubicacion_id uuid references ubicaciones(id),
  fecha timestamptz not null default now(),
  usuario text not null,
  titulo text not null,
  problema text,
  solucion text,
  estado text not null default 'abierta' check (estado in ('abierta','cerrada')),
  cerrada_por text,
  cerrada_en timestamptz
);

-- 7) MENSAJES: tablón entre gestores y comentarios en un utillaje/incidencia.
create table if not exists mensajes (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  usuario text not null,
  texto text not null,
  utillaje_id uuid references utillajes(id) on delete cascade,
  incidencia_id uuid references incidencias(id) on delete cascade
);

-- Índices para que el historial y las búsquedas vayan rápidos
create index if not exists mov_utillaje_idx on movimientos(utillaje_id, fecha desc);
create index if not exists inc_utillaje_idx on incidencias(utillaje_id, fecha desc);
create index if not exists msg_fecha_idx on mensajes(fecha desc);

-- =====================================================================
-- SEGURIDAD (RLS): solo usuarios con sesión iniciada pueden ver/escribir.
-- Solo el admin cambia tipos y ubicaciones. El historial no se puede editar.
-- =====================================================================
create or replace function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin');
$$;

alter table perfiles    enable row level security;
alter table tipos       enable row level security;
alter table ubicaciones enable row level security;
alter table utillajes   enable row level security;
alter table movimientos enable row level security;
alter table incidencias enable row level security;
alter table mensajes    enable row level security;

-- Lectura: cualquier gestor con sesión
create policy "leer perfiles"    on perfiles    for select to authenticated using (true);
create policy "leer tipos"       on tipos       for select to authenticated using (true);
create policy "leer ubicaciones" on ubicaciones for select to authenticated using (true);
create policy "leer utillajes"   on utillajes   for select to authenticated using (true);
create policy "leer movimientos" on movimientos for select to authenticated using (true);
create policy "leer incidencias" on incidencias for select to authenticated using (true);
create policy "leer mensajes"    on mensajes    for select to authenticated using (true);

-- Perfil: cada uno crea el suyo (como gestor); el admin puede cambiar roles
create policy "crear mi perfil" on perfiles for insert to authenticated
  with check (id = auth.uid() and rol = 'gestor');
create policy "admin edita perfiles" on perfiles for update to authenticated
  using (es_admin());

-- Configuración (tipos y ubicaciones): solo admin
create policy "admin tipos" on tipos for all to authenticated
  using (es_admin()) with check (es_admin());
create policy "admin ubicaciones" on ubicaciones for all to authenticated
  using (es_admin()) with check (es_admin());

-- Utillajes: cualquier gestor crea y edita; borrar solo admin
create policy "crear utillaje"  on utillajes for insert to authenticated with check (true);
create policy "editar utillaje" on utillajes for update to authenticated using (true);
create policy "borrar utillaje" on utillajes for delete to authenticated using (es_admin());

-- Historial: solo añadir (sin update ni delete = no se puede manipular)
create policy "añadir movimiento" on movimientos for insert to authenticated with check (true);

-- Incidencias: crear y cerrar
create policy "crear incidencia"  on incidencias for insert to authenticated with check (true);
create policy "editar incidencia" on incidencias for update to authenticated using (true);

-- Mensajes: escribir
create policy "escribir mensaje" on mensajes for insert to authenticated with check (true);

-- Tiempo real: que los cambios aparezcan solos en las pantallas de los demás
alter publication supabase_realtime add table utillajes, movimientos, incidencias, mensajes;

-- =====================================================================
-- DESPUÉS DE TU PRIMER REGISTRO EN LA APP, hazte administrador:
--   update perfiles set rol = 'admin' where nombre = 'Cristian';
-- =====================================================================
