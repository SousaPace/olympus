# Seguridad

## Implementado (hito 1)

| Control | Cómo |
|---|---|
| Contraseñas | scrypt (N=16384, r=8, p=1) en el mismo formato que ATLAS. Nunca se muestran ni se registran. Mínimo 12 caracteres. Un restablecimiento genera una contraseña temporal, obliga a cambiarla al entrar y cierra las sesiones del usuario. |
| Sesiones | Token aleatorio de 32 bytes en una cookie `httpOnly`, `SameSite=Strict` y `Secure` en producción. En BD solo se guarda el HMAC-SHA256 (`SESSION_SECRET`). Vida máxima de 10 h y 60 min de inactividad (provisional, ADR-006). Desactivar o suspender una cuenta revoca sus sesiones en la misma transacción. |
| Freno de fuerza bruta | 5 fallos consecutivos con menos de 5 min entre uno y otro bloquean el acceso 5 min. Se calcula desde la auditoría, así que sobrevive reinicios. El tiempo de respuesta es igual exista o no el usuario. |
| Autorización | En el servidor, en cada caso de uso. Denegación por defecto y anti-escalamiento (PERMISSIONS.md). |
| Concurrencia | `row_version` en usuarios, roles y aplicaciones. Una edición sobre una versión vieja devuelve STALE_STATE. |
| Auditoría | Solo admite inserciones, encadenada por hash y en la misma transacción que el cambio. Los secretos se eliminan (`redact`) antes de escribirla. Tiene verificación de integridad desde la UI. |
| Mínimo privilegio en BD | La app corre como `olympus_app`: sin DDL, sin UPDATE ni DELETE en la auditoría y sin DELETE en tablas administrativas. A ATLAS se conecta en modo de solo lectura. |
| Entradas | zod en cada comando. SQL siempre parametrizado (sin concatenar entradas). Sin asignación masiva: cada comando lista sus campos. |
| CSRF | Server actions de Next (verifican origen) y cookie `SameSite=Strict`. |
| XSS | React escapa todo. No hay `dangerouslySetInnerHTML`. |
| Cabeceras | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: same-origin`. |
| Errores | Los mensajes de negocio son seguros para mostrar. Los inesperados solo muestran una referencia; el detalle queda en un log JSON del servidor. |
| Secretos | Solo en `.env` (ignorado por git). Nada de credenciales en el código ni en la documentación. |

## Pendiente (no implementado, no presentar como hecho)

- MFA para administradores (depende de la infraestructura: correo, TOTP o el IdP corporativo).
- Reautenticación para operaciones críticas. Hoy se pide confirmación y motivo, pero no se vuelve a pedir la contraseña.
- Segundo aprobador para cambios críticos.
- Límite de solicitudes por IP (además del freno por usuario).
- HTTPS: ATLAS y ARGOS corren en HTTP en la red de planta. La decisión de TLS corresponde a IT.
- Rol de solo lectura en la BD de ATLAS (KI-01).
- Política de retención de la auditoría (requiere autorización).

## Primer Superadministrador

`pnpm user:bootstrap --username <u> --first "<nombre>" --last "<apellidos>"`. Pide la contraseña sin mostrarla y se niega a correr si ya existe un Superadministrador activo. Queda auditado como `SUPERADMIN_BOOTSTRAPPED`.
