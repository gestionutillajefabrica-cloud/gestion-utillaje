-- =====================================================================
-- GESTIÓN DE UTILLAJE · Ampliación v2: Relevo, Almacén y Pedidos
-- Pégalo entero en Supabase → SQL Editor → Run.
-- NO borra nada de lo que ya existe: solo añade tablas nuevas.
-- =====================================================================

-- 1) RELEVOS DE TURNO: el parte que deja cada gestor al acabar su turno.
--    "leidos" es una lista JSON de quién lo ha leído y cuándo:
--    [{"nombre":"Juanma","fecha":"2026-12-04T06:05:00Z"}]
create table if not exists relevos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  turno text not null check (turno in ('Mañana','Tarde','Noche')),
  usuario text not null,
  incidencias text,
  pendientes text,
  avisos text,
  leidos jsonb not null default '[]',
  creado timestamptz not null default now()
);
create index if not exists relevos_fecha_idx on relevos(fecha desc, creado desc);

-- 2) ARTÍCULOS DEL ALMACÉN: repuestos y material (racores, tornillos, juntas…).
--    "categoria" es texto libre: la app sugiere las que ya existen.
--    "stock" NO se cambia a mano: lo calcula la base de datos con los movimientos.
create table if not exists articulos (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,
  nombre text not null,
  categoria text,
  unidad text not null default 'uds',
  stock numeric not null default 0,
  minimo numeric not null default 0,
  ubicacion_id uuid references ubicaciones(id) on delete set null,
  notas text,
  creado timestamptz not null default now()
);

-- 3) MOVIMIENTOS DE STOCK: cada entrada (+) o salida (−) de material.
--    Si se gastó en una incidencia o en un utillaje, queda enlazado.
create table if not exists movimientos_stock (
  id uuid primary key default gen_random_uuid(),
  articulo_id uuid not null references articulos(id) on delete cascade,
  fecha timestamptz not null default now(),
  usuario text not null,
  cantidad numeric not null,                  -- positivo = entra, negativo = sale
  motivo text not null check (motivo in ('entrada','consumo','ajuste','recibido')),
  incidencia_id uuid references incidencias(id) on delete set null,
  utillaje_id uuid references utillajes(id) on delete set null,
  notas text
);
create index if not exists movstock_art_idx on movimientos_stock(articulo_id, fecha desc);

-- Automático: cada movimiento suma o resta al stock del artículo.
-- Así el stock siempre cuadra con el historial y nadie lo puede "tocar" a mano.
create or replace function aplicar_movimiento_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update articulos set stock = stock + new.cantidad where id = new.articulo_id;
  return new;
end $$;

drop trigger if exists trg_mov_stock on movimientos_stock;
create trigger trg_mov_stock after insert on movimientos_stock
  for each row execute function aplicar_movimiento_stock();

-- 4) PEDIDOS: la lista de lo que hay que pedir para pasársela a compras.
--    estado: pendiente → enviado (a compras) → recibido (suma al stock) / anulado
create table if not exists pedidos (
  id uuid primary key default gen_random_uuid(),
  articulo_id uuid references articulos(id) on delete set null,
  descripcion text not null,
  cantidad numeric not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente','enviado','recibido','anulado')),
  usuario text not null,
  fecha timestamptz not null default now(),
  enviado_en timestamptz,
  recibido_en timestamptz,
  recibido_por text,
  notas text
);
create index if not exists pedidos_estado_idx on pedidos(estado, fecha desc);

-- =====================================================================
-- SEGURIDAD (RLS)
-- =====================================================================
alter table relevos           enable row level security;
alter table articulos         enable row level security;
alter table movimientos_stock enable row level security;
alter table pedidos           enable row level security;

create policy "leer relevos"    on relevos           for select to authenticated using (true);
create policy "leer articulos"  on articulos         for select to authenticated using (true);
create policy "leer movstock"   on movimientos_stock for select to authenticated using (true);
create policy "leer pedidos"    on pedidos           for select to authenticated using (true);

-- Relevos: cualquiera crea el suyo y marca "leído"
create policy "crear relevo"  on relevos for insert to authenticated with check (true);
create policy "editar relevo" on relevos for update to authenticated using (true);

-- Artículos: gestores crean y editan; borrar solo admin
create policy "crear articulo"  on articulos for insert to authenticated with check (true);
create policy "editar articulo" on articulos for update to authenticated using (true);
create policy "borrar articulo" on articulos for delete to authenticated using (es_admin());

-- Movimientos de stock: solo añadir (historial que no se puede manipular)
create policy "añadir movstock" on movimientos_stock for insert to authenticated with check (true);

-- Pedidos: crear y cambiar estado
create policy "crear pedido"  on pedidos for insert to authenticated with check (true);
create policy "editar pedido" on pedidos for update to authenticated using (true);

-- Tiempo real para las tablas nuevas
alter publication supabase_realtime add table relevos, articulos, movimientos_stock, pedidos;
