# Corrección del acceso a Preview

Al enviar usuario y contraseña desde la URL temporal del despliegue 8373563b, Better Auth rechazaba la solicitud con `Invalid origin`. El catálogo y la sesión de checkout también registraban PostgreSQL 28P01.

## Causas y correcciones

- La autenticación permitía el alias de rama, pero faltaba el dominio exacto del despliegue. Se incorporan `VERCEL_URL` y `VERCEL_BRANCH_URL` como orígenes HTTPS únicamente cuando `VERCEL_ENV=preview`. Se conserva el control CSRF y el dominio canónico; no se agregan comodines ni dominios tomados de cabeceras del cliente.
- La conexión de esta rama tenía duplicado el sufijo de pooling. Se restituyó exactamente la conexión entregada por Neon en la variable limitada a esta rama de Preview. No cambiaron contraseñas, roles ni variables de producción.

El código está en b38425013acd5644f73df4a5916211db986cb0db; c0fdc9406bb3f8d606d0e90f068b68d1a303ae29 aplica el formato del archivo de regresión.

## Regresión y validación

La regresión ejecuta el handler real de autenticación, el hash y la verificación de contraseña y la emisión de sesión. Sustituye el adaptador externo por el adaptador de memoria del mismo SDK, con usuarios ficticios que no se persisten en la base desplegada.

El SDK se importa después de configurar NODE_ENV=production y TEST=false, porque captura constantes al importar. Las solicitudes llevan una cookie ficticia para reproducir el navegador protegido de Vercel y direcciones de prueba independientes para no compartir sus límites de intentos.

Los seis casos verifican el acceso desde la URL temporal y el alias de rama, rechazo de otro proyecto, rechazo de un dominio presente solamente en la solicitud, contraseña incorrecta y exclusión de orígenes Preview en producción.

- RED: commit 7711d1f, despliegue dpl_7AvYReWEbohUnyvnAsSiohsqmWQ2. Dos casos fallaron: el acceso permitido y la contraseña incorrecta recibían 403 antes de llegar a validar las credenciales.
- GREEN sobre c0fdc94: seis casos de autenticación, lint, formato y tipos aprobados en dpl_6PZTnSNnKWaF8eE24W992sqrGu6F.
- Sobre el mismo c0fdc94: 55/55 pruebas unitarias y de arquitectura, y compilación de producción aprobadas en dpl_8ha8Q7eJbV7rPcWtvxG9yTc6z3Ha, estado READY. Se observaron las variables de URL y entorno inyectadas por Vercel.
- Las pruebas de interfaz requieren React en entorno de test. Se ejecutó `NODE_ENV=test npm run test:unit` solo para ese subproceso; `npm run build` conserva el entorno de producción. Un primer intento con el entorno de producción heredado falló por ausencia de React act; no se modificaron ni omitieron esas pruebas.
- Desde el alias estable actualizado, GET /admin/login respondió 200 y contiene el formulario de contraseña. GET /api/public/units?slug=cabana-1 respondió 200 y devolvió Cabaña 1.

Los commits de esta corrección no registraron nuevas ejecuciones en GitHub Actions. Se usaron comandos de validación exclusivos de despliegues puntuales de Preview, sin cambiar el comando normal del proyecto. Las 88 pruebas PostgreSQL y 42 de navegador del cierre anterior no se volvieron a ejecutar para este cambio y no se presentan como nuevas verificaciones.

No se utilizó ni se solicitó la contraseña del usuario. La prueba con su cuenta habitual queda a su cargo. La terminal local funciona nuevamente, pero sus procesos siguen sin resolver hosts externos y las dependencias locales están incompletas; los commits remotos son la referencia autoritativa.

## Acceso y alcance

Usar [el acceso estable de Preview](https://bahia-corral-git-feat-foundations-rese-401bd1-franjarmaprojects.vercel.app/admin/login). Los enlaces inmutables de despliegues anteriores conservan su código y configuración.

PR #4 continúa abierto como borrador en su misma rama. No hubo merge, cambios productivos, DNS, credenciales del usuario ni cobros. Continúan pendientes las tareas 5–24, la configuración de correo, las políticas aprobadas y la confirmación del producto de Banco Macro.
