# Seguridad de Gestión de Utillaje

Este documento resume cómo se protege la información de la app y qué hay que configurar a mano en Supabase.
Sirve como evidencia para una auditoría interna o para el sistema de gestión de seguridad de la empresa (ISO/IEC 27001).

> Importante: la norma ISO 27001 certifica a la **empresa** (su sistema de gestión de la seguridad), no a una aplicación.
> Esta app está preparada para encajar en ese sistema: aplica los controles técnicos que le corresponden y deja registro de ello.

## Qué información es privada

Todo: utillaje, ubicaciones, movimientos, incidencias, fotos, relevos, almacén, pedidos, usuarios y auditoría.
Sin sesión iniciada **no se ve nada**. Con una cuenta recién creada **tampoco**, hasta que el administrador la aprueba.

## Controles aplicados

| Control (ISO 27001:2022, Anexo A) | Cómo lo cumple la app |
|---|---|
| 5.15 Control de acceso · 8.3 Restricción del acceso | Seguridad por filas (RLS) en **todas** las tablas. Roles: admin, gestor, técnico y pendiente (sin acceso). Cada rol solo ve y cambia lo suyo; la base de datos lo impone aunque alguien salte la app. |
| 5.16 Gestión de identidades · 5.18 Derechos de acceso | Las cuentas nuevas quedan **pendientes**. El admin las aprueba y puede **quitar el acceso** cuando alguien deja la empresa. |
| 8.5 Autenticación segura | Email y contraseña de Supabase Auth (contraseñas cifradas). Mínimo 10 caracteres al registrarse. Cierre de sesión por 12 h sin uso y botón «Salir». |
| 8.2 Derechos de acceso privilegiado | Gestores: crean y modifican la configuración (ubicaciones, tipos). Solo el admin borra, aprueba cuentas, cambia roles y ve la auditoría. El rol no se puede subir uno mismo. |
| 8.15 Registro (logs) · 8.16 Seguimiento | Tabla `auditoria`: quién cambió o borró qué y cuándo, con el valor anterior. No se puede modificar ni borrar desde la app. El historial de movimientos tampoco se puede editar. |
| 5.33 Protección de registros | El nombre de quien hace cada cosa lo pone la base de datos según el usuario conectado: **no se puede suplantar**. |
| 8.24 Uso de criptografía | Todo viaja cifrado (HTTPS/TLS). Supabase cifra los datos guardados. Las fotos son privadas y se ven con enlaces temporales de 1 hora. |
| 8.26 Requisitos de seguridad de las aplicaciones | Todo lo que se muestra se escapa (no se puede inyectar código). Política de seguridad de contenido (CSP): la página solo carga código de sitios permitidos y solo habla con Supabase. Sin datos secretos en el código: la clave de la app es la publicable. |
| 8.25 Ciclo de vida de desarrollo seguro · 8.29 Pruebas de seguridad | Cada cambio pasa por la rama `dev`. GitHub ejecuta las pruebas de la app y las **pruebas de seguridad de la base de datos** (`tests-bd/`) antes de publicar. Si alguna falla, no se publica. |
| 8.32 Gestión de cambios | Cambios de base de datos en archivos `schema_vN.sql` numerados, que solo añaden (no borran datos). Historial completo en Git. |
| 8.13 Copias de seguridad | Copia **diaria, cifrada (AES-256)** de la base de datos y de las cuentas, guardada 30 días en GitHub. Procedimiento de recuperación probado: `docs/copias.md`. |
| 5.34 Privacidad y datos personales (RGPD) | Datos en la UE (Supabase, Irlanda). Datos personales mínimos: nombre y email de los usuarios. |

## Configuración a mano en Supabase (revisar al poner en producción)

1. **Authentication → Sign In / Providers → Email**: «Enable Email provider» activado. Si se activa «Confirm email», hace falta un servidor de correo propio (el gratuito solo manda unos pocos correos por hora).
2. **Authentication → Policies / Passwords** (si está disponible): longitud mínima 10 y exigir letras y números.
3. **Authentication → Sign In / Providers**: cuando ya estén dadas de alta todas las personas, se puede **desactivar «Allow new users to sign up»** para que nadie más pueda crear cuentas (las nuevas se crean desde *Authentication → Users → Add user*).
4. **Advisors → Security Advisor**: revisar que no hay avisos rojos.
5. La **contraseña de la base de datos** y la **secret key / service_role** nunca se ponen en la app ni en GitHub.
6. Cuentas de Supabase y GitHub de la fábrica con **verificación en dos pasos** activada.

## Pendiente / recomendado

- Copia de las **fotos** (ahora solo se copia la base de datos).
- Hacer una **prueba de recuperación** de verdad cada 6 meses (descargar una copia, abrirla y comprobarla).
- **Verificación en dos pasos (2FA)** para el admin dentro de la app.
- Revisar cada 6 meses la lista de usuarios y quitar el acceso a quien ya no lo necesite.

## Si pasa algo (incidente de seguridad)

1. Quitar el acceso al usuario afectado (Ajustes → Usuarios → «Quitar acceso»).
2. Si se sospecha que alguien tiene una contraseña: en Supabase, *Authentication → Users*, cerrar sus sesiones y cambiar la contraseña.
3. Consultar el **Registro de auditoría** (Ajustes) para ver qué se cambió.
4. Avisar al responsable de seguridad de la empresa.
