# Correo para recuperación de reservas
## Configuración pendiente
Dominio propuesto: notificaciones.bahiacorral.com. Dominio principal confirmado por Francisco: bahiacorral.com.
Remitente propuesto: Bahía Corral <reservas@notificaciones.bahiacorral.com>.
La dirección que recibirá respuestas todavía debe confirmarse con el complejo.
1. Agregar notificaciones.bahiacorral.com en Resend y publicar exactamente los registros DNS indicados por Resend.
2. Verificar el dominio en Resend.
3. Cargar RESEND_API_KEY como variable privada y RESEND_FROM_EMAIL en el entorno de Vercel que se probará. Usar una API key limitada al envío desde ese dominio.
4. Opcionalmente configurar RESEND_REPLY_TO_EMAIL con el buzón que el complejo atienda.
5. Volver a desplegar y probar una solicitud real desde Mis reservas con un correo autorizado por el responsable.
No se publican claves ni se cambia DNS desde este trabajo. No se anuncia un envío si falta configuración o Resend lo rechaza.

## Flujo
Mis reservas solicita sólo correo, luego un código de seis dígitos. La verificación es de un solo uso, vence a los cinco minutos y admite tres intentos.
Se permiten cinco envíos por hora por correo, treinta segundos entre reenvíos y sesenta envíos por hora por cliente. Para este último límite se almacena un HMAC de la dirección proporcionada por el proxy, nunca la dirección en claro; Vercel sobrescribe x-forwarded-for. Al migrar de hosting se debe configurar un proxy de confianza.
El correo verificado otorga veinticuatro horas de acceso a sus reservas dentro del complejo. Cerrar acceso revoca la sesión en servidor. Un token de checkout por sí solo no permite consultar otras reservas de ese correo.
La recuperación de un checkout rota su secreto sin modificar expires_at. Si venció mientras llegaba el código, se conserva la selección y se puede consultar disponibilidad nuevamente.
Si se verifica el correo y falla la recuperación posterior, se conserva la sesión verificada para volver a intentar sin solicitar otro código.
Los endpoints antiguos con referencia se mantienen para clientes ya desplegados; el formulario nuevo no pide la referencia.

## Datos y despliegue
Aplicar drizzle/0006-guest-email-access.sql con rol migrador antes de desplegar esta versión. Es aditiva e idempotente, crea dos tablas con FORCE RLS y permisos del runtime. Los grants históricos siguen separados.
La preview usa la base de pruebas de Bahía Corral. Un despliegue de producción requiere la aprobación del responsable; el PR no se mergea automáticamente.
Los simuladores de email y Mercado Pago viven sólo en tests/e2e/support y exigen CI, E2E_TEST_DATABASE=1 y una base local llamada bahia_e2e. Nunca se activan en Vercel.
