-- =====================================================================
-- GESTIÓN DE UTILLAJE · v9: REFERENCIAS (las piezas que se fabrican)
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez; si lo repites no pasa nada).
--
-- Qué hace:
--  1) Crea la tabla «referencias»: una fila por pieza (referencia, nombre, cliente, si está activa).
--  2) Añade a cada utillaje dos columnas nuevas:
--       referencia_id → a qué referencia pertenece (cada utillaje, una sola; una referencia, varios utillajes)
--       uso           → para qué se usa dentro de la referencia (Molde, OP10, OP20, Control…)
--  3) Crea las referencias a partir del texto «Pieza que fabrica» que ya tengan los utillajes,
--     y las enlaza. No cambia ni borra nada de lo que ya hay: solo rellena las columnas nuevas.
--  4) Seguridad: todos los usuarios activos ven las referencias; crean y editan gestores y admin;
--     borrar solo el admin. Queda guardado quién creó cada una y todo cambio va a la auditoría.
-- =====================================================================

-- 1) Tabla de referencias
create table if not exists referencias (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,             -- referencia de la pieza (la que usa la fábrica)
  nombre text not null,
  cliente text,
  activa boolean not null default true,    -- false = descatalogada (se guarda el historial)
  notas text,
  datos jsonb not null default '{}',       -- hueco para datos que se quieran añadir más adelante
  usuario text,                            -- quién la creó (lo pone la base de datos)
  creado timestamptz not null default now()
);

-- 2) Columnas nuevas en utillajes
alter table utillajes add column if not exists referencia_id uuid references referencias(id) on delete set null;
alter table utillajes add column if not exists uso text;
create index if not exists utillajes_referencia_idx on utillajes(referencia_id);

-- 3) Pasar los textos «pieza» que ya existen a referencias (solo los que aún no estén enlazados)
insert into referencias (codigo, nombre)
select distinct trim(datos->>'pieza'), trim(datos->>'pieza')
from utillajes
where referencia_id is null and coalesce(trim(datos->>'pieza'), '') <> ''
on conflict (codigo) do nothing;

update utillajes u set referencia_id = r.id
from referencias r
where u.referencia_id is null and r.codigo = trim(u.datos->>'pieza');

-- 4) Seguridad por filas (RLS)
alter table referencias enable row level security;
drop policy if exists "ver referencias" on referencias;
drop policy if exists "crear referencia" on referencias;
drop policy if exists "editar referencia" on referencias;
drop policy if exists "borrar referencia" on referencias;
create policy "ver referencias"   on referencias for select to authenticated using (es_activo());
create policy "crear referencia"  on referencias for insert to authenticated with check (es_gestor());
create policy "editar referencia" on referencias for update to authenticated using (es_gestor()) with check (es_gestor());
create policy "borrar referencia" on referencias for delete to authenticated using (es_admin());
revoke all on referencias from anon;

-- Quién la creó: lo pone la base de datos y no se puede cambiar después
create or replace function sellar_referencia() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if tg_op = 'INSERT' then
    select nombre into n from perfiles where id = auth.uid();
    new.usuario := n;
  else
    new.usuario := old.usuario;
    new.creado := old.creado;
  end if;
  return new;
end $$;
drop trigger if exists trg_sellar on referencias;
create trigger trg_sellar before insert or update on referencias for each row execute function sellar_referencia();

-- Todo cambio o borrado queda en la auditoría
drop trigger if exists trg_auditar on referencias;
create trigger trg_auditar after update or delete on referencias for each row execute function auditar();

-- El técnico sigue pudiendo cambiar solo sitio, estado y foto: tampoco la referencia ni el uso
create or replace function limitar_tecnico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- tareas internas de la base de datos
  if not es_gestor() and (new.codigo, new.nombre, new.tipo_id, new.datos, new.notas, new.referencia_id, new.uso)
       is distinct from (old.codigo, old.nombre, old.tipo_id, old.datos, old.notas, old.referencia_id, old.uso) then
    raise exception 'Un técnico solo puede cambiar el sitio, el estado y la foto del utillaje';
  end if;
  return new;
end $$;

revoke execute on function sellar_referencia(), limitar_tecnico() from public, anon, authenticated;

-- Que la app reciba los cambios al momento, como el resto de tablas
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'referencias') then
    alter publication supabase_realtime add table referencias;
  end if;
end $$;

select 'v9 instalada: referencias con sus utillajes' as resultado;
