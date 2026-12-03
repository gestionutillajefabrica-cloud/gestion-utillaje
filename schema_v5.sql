-- =====================================================================
-- GESTIÓN DE UTILLAJE · Ampliación v5: Fotos en incidencias y relevos
-- Pégalo entero en Supabase → SQL Editor → Run (una sola vez).
-- NO borra nada: añade una columna «fotos» a incidencias y a relevos.
-- Las fotos se guardan en la carpeta «fotos» de Storage (creada en v4);
-- aquí solo se apunta la lista de fotos de cada una, en JSON:
--   [{"p":"incidencias/…jpg","t":"problema","u":"Pedro","f":"2026-12-03T…"}]
--   t = problema (cómo estaba) o solucion (cómo quedó)
-- =====================================================================
alter table incidencias add column if not exists fotos jsonb not null default '[]';
alter table relevos     add column if not exists fotos jsonb not null default '[]';
select 'v5 instalada' as resultado;
