# Gestión de Utillaje

App para que los gestores de la fábrica tengan controlado todo el utillaje (moldes, útiles de mecanizado, herramientas de corte…): dónde está, si está montado o almacenado, quién hizo cada cambio, los problemas de montaje y cómo se solucionaron, y un tablón para comunicarse entre gestores.

**Dirección de la app:** https://gestionutillajefabrica-cloud.github.io/gestion-utillaje/

## Qué es cada archivo

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La app entera en una sola página. Arriba del código está `CONFIG` con la dirección y la clave pública de Supabase. |
| `schema.sql` | Crea las tablas base (utillaje, ubicaciones, incidencias, tablón) y sus reglas de seguridad. Se ejecuta una vez en Supabase → SQL Editor. |
| `schema_v2.sql` | Ampliación: Relevo de turno, Almacén de material y Pedidos. Se ejecuta una vez, después de `schema.sql`. |
| `schema_v3.sql` | Ampliación: Planificación de cambios y Checklist de montaje. Se ejecuta una vez, después de `schema_v2.sql`. |
| `tests/` | Pruebas automáticas: GitHub las pasa antes de publicar cada cambio. |
| `README.md` | Este documento. |

## Cómo está montada

- **Base de datos:** Supabase (plan gratis), proyecto `Gestion-utillaje` (vaxwffyapagugnrusxfq, Irlanda), cuenta propia de la app.
- **Publicación:** GitHub Pages (gratis), desde la rama `main`. Los cambios se suben a `dev`; GitHub pasa las pruebas y, si todo va bien, los pasa a `main`.
- **Mantener activo:** una tarea diaria de GitHub consulta Supabase para que no se pause por inactividad (plan gratis).
- **Base configurable:** los tipos de utillaje, sus campos y las ubicaciones se crean desde *Ajustes* en la propia app. Para usarla en otro departamento no hace falta programar.
- **Historial:** cada movimiento se guarda y no se puede editar ni borrar.

## Apartados

- **Inicio:** resumen: utillaje montado/almacenado, incidencias abiertas, relevos sin leer, material bajo mínimo.
- **Relevo:** cada gestor deja su parte al acabar el turno (mañana 6–14, tarde 14–22, noche 22–6). La app añade sola lo que pasó en ese turno y el siguiente gestor lo marca como leído.
- **Planta:** cada nave como un plano: qué hay montado en cada máquina y qué hay en cada almacén.
- **Cambios:** planificación de cambios de utillaje por máquina. Al hacerlo: Empezar → checklist → Terminar (registra los movimientos y el tiempo).
- **Utillaje:** ficha de cada utillaje con historial, incidencias y material usado.
- **Incidencias:** problemas de montaje y su solución. Al cerrarla se puede descontar el material usado.
- **Almacén:** repuestos (racores, tornillos, juntas…) con stock y mínimo. El stock lo calcula la base de datos a partir de las entradas y salidas.
- **Pedidos:** lista para compras. Propone lo que está bajo mínimo; al llegar el pedido se suma al stock.
- **Tablón:** mensajes entre gestores.

## Roles

- **Admin:** configura tipos, campos, ubicaciones y roles; puede borrar utillaje.
- **Gestor:** da de alta y mueve utillaje, apunta incidencias y escribe en el tablón.

Para hacer admin a alguien la primera vez (Supabase → SQL Editor):

```sql
update perfiles set rol = 'admin' where nombre = 'Cristian';
```
