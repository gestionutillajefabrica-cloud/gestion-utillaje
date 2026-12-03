-- =====================================================================
-- GESTIÓN DE UTILLAJE · Ampliación v6: Categorías de ubicaciones
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- NO borra nada: añade dos columnas y rellena las categorías de las máquinas F y M.
-- =====================================================================

-- 1) Categoría de cada ubicación: «Inyectora», «Centro de mecanizado», «Estantería»…
--    Es texto libre: se escribe en Ajustes → Ubicaciones y la app sugiere las que ya existen.
alter table ubicaciones add column if not exists categoria text;

-- 2) Dónde se monta cada tipo de utillaje: lista de categorías de máquina, en JSON.
--    Ej.: Moldes de inyección → ["Inyectora"]. Vacío = se puede montar en cualquier máquina.
alter table tipos add column if not exists monta_en jsonb not null default '[]';

-- 3) Rellenar lo que ya sabemos (solo si aún no tienen categoría):
--    máquinas que empiezan por F + número = Inyectora; por M + número = Centro de mecanizado.
update ubicaciones set categoria = 'Inyectora'
  where clase = 'maquina' and categoria is null and nombre ~ '^F[0-9]+$';
update ubicaciones set categoria = 'Centro de mecanizado'
  where clase = 'maquina' and categoria is null and nombre ~ '^M[0-9]+$';

-- Los tipos que empiezan por «Molde» se montan en inyectoras; los «Útil…» en centros de mecanizado
-- (solo si aún no tienen nada puesto; se cambia en Ajustes → Tipos → «Se monta en»).
update tipos set monta_en = '["Inyectora"]' where nombre ilike 'molde%' and monta_en = '[]';
update tipos set monta_en = '["Centro de mecanizado"]' where (nombre ilike 'útil%' or nombre ilike 'util%') and monta_en = '[]';

select 'v6 instalada: ' || (select count(*) from ubicaciones where categoria is not null) || ' ubicaciones con categoría' as resultado;
