-- =====================================================================
-- GESTIÓN DE UTILLAJE · Ampliación v3: Planificación de cambios y Checklist
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- NO borra nada: añade una tabla y dos columnas nuevas.
-- =====================================================================

-- 1) CHECKLIST DE MONTAJE por tipo de utillaje.
--    Es una lista de puntos a revisar, en JSON: ["Refrigeración sin fugas", "Expulsores OK", …]
--    Se edita desde la app: Ajustes → Tipos de utillaje.
alter table tipos add column if not exists checklist jsonb not null default '[]';

-- 2) El resultado de la checklist se guarda con el movimiento de montaje:
--    [{"punto":"Expulsores OK","ok":true}, {"punto":"Refrigeración","ok":false,"nota":"gotea racor"}]
alter table movimientos add column if not exists checklist jsonb;

-- 3) CAMBIOS PLANIFICADOS: "tal día, en tal máquina, sale X y entra Y".
--    estado: previsto → en_curso (al pulsar Empezar) → hecho / anulado
create table if not exists cambios (
  id uuid primary key default gen_random_uuid(),
  fecha_prevista timestamptz not null,
  maquina_id uuid not null references ubicaciones(id),
  sale_id uuid references utillajes(id) on delete set null,     -- el que se desmonta (si hay)
  entra_id uuid references utillajes(id) on delete set null,    -- el que se monta
  destino_sale_id uuid references ubicaciones(id),              -- dónde se guarda el que sale
  notas text,                                                   -- material a preparar, avisos…
  estado text not null default 'previsto'
    check (estado in ('previsto','en_curso','hecho','anulado')),
  creado_por text not null,
  creado timestamptz not null default now(),
  inicio_en timestamptz,
  hecho_por text,
  hecho_en timestamptz
);
create index if not exists cambios_fecha_idx on cambios(estado, fecha_prevista);

alter table cambios enable row level security;
create policy "leer cambios"   on cambios for select to authenticated using (true);
create policy "crear cambio"   on cambios for insert to authenticated with check (true);
create policy "editar cambio"  on cambios for update to authenticated using (true);

alter publication supabase_realtime add table cambios;

-- 4) Checklist de ejemplo para los tipos que se llamen "Molde…" (solo si está vacía).
--    Puedes cambiarla luego en Ajustes.
update tipos set checklist = '["Refrigeración conectada y sin fugas","Expulsores y recuperación funcionan","Bridas y amarres apretados","Superficies de partición limpias","Primeras piezas revisadas y correctas"]'
where nombre ilike 'molde%' and checklist = '[]';

select 'v3 instalada' as resultado;
