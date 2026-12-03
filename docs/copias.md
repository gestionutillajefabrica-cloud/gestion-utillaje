# Copias de seguridad de Gestión de Utillaje

Cada noche (hacia las 3:45 hora de España) GitHub hace una copia **cifrada** de la base de datos
(tarea «Copia nocturna», archivo `.github/workflows/copia-nocturna.yml`). Se guardan las de los **últimos 30 días**.

## Qué lleva cada copia

Un archivo `copia-AAAA-MM-DD.tar.gz.cifrado` que, al abrirlo, contiene:

- `datos.sql`: todas las tablas de la app (utillaje, ubicaciones, movimientos, incidencias, almacén, pedidos, relevos,
  cambios, usuarios de la app, auditoría…) con sus reglas de seguridad.
- `usuarios.sql`: las cuentas de acceso (email y contraseña cifrada). Solo hace falta si se restaura en un proyecto **nuevo**.

Las **fotos no van en la copia** (están en Supabase Storage, aparte).

## Configurarla (una sola vez)

En GitHub: repositorio → **Settings → Secrets and variables → Actions → New repository secret**. Crear dos:

1. `SUPABASE_DB_URL`: en Supabase, botón **Connect** → pestaña **Connection string** → **Session pooler**.
   Copiar la dirección y cambiar `[YOUR-PASSWORD]` (corchetes incluidos) por la contraseña de la base de datos
   (la que se guardó al crear el proyecto; si se perdió: Project Settings → Database → Reset database password).
2. `COPIA_CLAVE`: una frase larga inventada (por ejemplo, 5 palabras al azar). **Guárdala en un sitio seguro**:
   sin ella no se puede abrir ninguna copia.

Probarla: **Actions → Copia nocturna → Run workflow**. Debe acabar en verde.

## Descargar una copia

**Actions → Copia nocturna →** la ejecución del día que quieras **→ Artifacts → copia-…** (descarga un .zip con el archivo cifrado).

## Abrirla (en un ordenador con terminal: Mac o Linux)

```bash
unzip copia-*.zip
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in copia-*.tar.gz.cifrado -out copia.tar.gz   # pide la COPIA_CLAVE
tar -xzf copia.tar.gz
```

## Restaurar

Se necesita `psql` (cliente de PostgreSQL 17) y la dirección «Session pooler» del proyecto donde se restaura.

**A) En el mismo proyecto** (se borraron o estropearon datos, las cuentas siguen):
1. En Supabase → SQL Editor, borrar las tablas de la app (pedir ayuda: es un paso delicado).
2. `psql "DIRECCIÓN" -v ON_ERROR_STOP=1 -f datos.sql`

**B) En un proyecto nuevo de Supabase** (se perdió el proyecto entero):
1. `psql "DIRECCIÓN" -v ON_ERROR_STOP=1 -f usuarios.sql` (primero las cuentas)
2. `psql "DIRECCIÓN" -v ON_ERROR_STOP=1 -f datos.sql`
3. Volver a crear la carpeta de fotos ejecutando la parte de Storage de `schema_v4.sql` y `schema_v7.sql`,
   y cambiar la URL y la clave en `CONFIG` de `index.html`.

Este procedimiento está probado: se hizo una copia, se cifró, se abrió y se restauró en una base de datos vacía
con todas las tablas, datos y reglas de seguridad.
