# Gestión de Utillaje

App para que los gestores de la fábrica tengan controlado todo el utillaje (moldes, útiles de mecanizado, herramientas de corte…): dónde está, si está montado o almacenado, quién hizo cada cambio, los problemas de montaje y cómo se solucionaron, y un tablón para comunicarse entre gestores.

**Dirección de la app:** https://gestionutillajefabrica-cloud.github.io/gestion-utillaje/

## Qué es cada archivo

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La app entera en una sola página. Arriba del código está `CONFIG` con la dirección y la clave pública de Supabase. |
| `schema.sql` | Crea las tablas y las reglas de seguridad de la base de datos. Se ejecuta una vez en Supabase → SQL Editor. |
| `README.md` | Este documento. |

## Cómo está montada

- **Base de datos:** Supabase (plan gratis), proyecto `Gestion-utillaje` (vaxwffyapagugnrusxfq, Irlanda), cuenta propia de la app.
- **Publicación:** GitHub Pages (gratis), desde la rama `main`.
- **Base configurable:** los tipos de utillaje, sus campos y las ubicaciones se crean desde *Ajustes* en la propia app. Para usarla en otro departamento no hace falta programar.
- **Historial:** cada movimiento se guarda y no se puede editar ni borrar.

## Roles

- **Admin:** configura tipos, campos, ubicaciones y roles; puede borrar utillaje.
- **Gestor:** da de alta y mueve utillaje, apunta incidencias y escribe en el tablón.

Para hacer admin a alguien la primera vez (Supabase → SQL Editor):

```sql
update perfiles set rol = 'admin' where nombre = 'Cristian';
```
