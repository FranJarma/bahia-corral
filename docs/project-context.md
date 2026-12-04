# Contexto vigente y estado de Bahía Corral

**Corte:** 3/12/2026. **Repositorio canónico:** FranJarma/bahia-corral.
**Base funcional inspeccionada:** main, `40130fd4861855c31d06414277f2344bf4e70222`.
**Estado:** primera entrega de código en PR #4, rama `feat/foundations-reservations-20261203`: tareas 1–4 implementadas y verificadas en CI; dependencias de configuración y revisión manual pendientes. Main sigue en la base inspeccionada; las tareas 5–24 continúan pendientes.

## Leer para continuar

- [Diseño vigente](superpowers/specs/2026-12-03-complete-platform-design.md).
- [Plan de implementación](superpowers/plans/2026-12-03-complete-platform.md).
- [Definiciones del cliente y banco](superpowers/plans/2026-12-03-client-questions.md).
- README y AGENTS del repositorio para convenciones de implementación.

La propuesta comercial final y las últimas decisiones de Francisco prevalecen sobre las exclusiones históricas. Los documentos de planificación anteriores al 3/12 son antecedentes; no volver a decidir el alcance desde una lista antigua de M1–M6.

## Decisiones trasladadas de los chats y de la propuesta final

| Tema | Decisión vigente | Lo que reemplaza o limita |
| --- | --- | --- |
| Producto | Misma aplicación y monolito modular; prototipo funcional persistente antes de operación real | No reconstruir el proyecto ni sumar microservicios |
| Interfaz | Figma aprobado como fuente visual; paleta, tipografías y activos existentes; español y legibilidad del panel | Impeccable para corregir defectos, sin rediseño |
| Reserva | Una unidad por reserva; web como canal principal; carga manual para excepciones | No reservar varias cabañas dentro del mismo checkout |
| Confirmación | Pago suficiente confirma automáticamente; OWNER y STAFF pueden confirmar sin cobro con auditoría y deuda | No inventar un pago para justificar una confirmación manual |
| Checkout | Hold de diez minutos, verificación limitada, rechazo definitivo permite reintento; resultado incierto se concilia | Recuperar el acceso no renueva expires_at |
| Acceso del huésped | Sin cuenta obligatoria; correo + OTP sin exigir referencia; cuenta/Google opcionales | PR #4 integra correo sin referencia; main no se modificó |
| Datos | Documento, domicilio, nacionalidad, provincia, país; acompañantes y padrón de efectivamente alojados | Una reserva futura no implica check-in |
| Niños | Desde cuatro años pagan; menores de cuatro no pagan y sí ocupan capacidad | Separar ocupación física de tarifaria |
| Políticas | Paso antes del pago, checkbox desmarcado, evidencia de versión y aceptación en servidor | terms_version='v1' no prueba consentimiento |
| Sitio web | Cinco páginas con campos definidos; borradores, preview, publicación, recuperación, permisos/auditoría | CMS acotado incluido; constructor libre excluido |
| Datos públicos | Tarifas, servicios y disponibilidad se leen del módulo operativo | No copiar importes/capacidades a textos del CMS |
| Fotos | Varias por alojamiento, orden/principal/alt, edición y almacenamiento administrables | El arreglo PUBLIC_UNITS/fotos fijas no completa esta función |
| Servicios | Catálogo, agendas, reservas de spa/cava, seña/saldo y precios históricos | Ya no quedan fuera como módulos opcionales |
| Reglas de experiencias | Cava 4–15 y mínimo ARS 100.000; spa conjunto; cardio incluido según documentos | No asumir que cada instalación se vende o cobra online |
| Restaurante | Carta con menús/platos/precios/fotos y reservas por turno/comensales, hasta 150 | Sin pedidos, stock, caja, comandas o mesas físicas |
| Eventos | Consulta completa, presupuesto/condiciones/estados, señas/pagos/saldos y bloqueos | La limitación anterior a consulta/bloqueo ya no cubre el alcance |
| Promociones | Descuentos por importe o porcentaje/vigencia incluidos | La exclusión anterior dejó de ser vigente |
| Ocupación | Alojamientos, servicios y restaurante; refresco cada diez segundos confirmado en chat del 2/12 | Recepción actual aún usa quince segundos |
| Cobro | Un producto de Banco Macro para nuevos cobros, por confirmar; historial MP se conserva | No elegir viüMi o Click de Pago sin confirmación |
| Reintegros | Solicitudes, autorización y registro de ejecución externa | No ejecutar automáticamente dinero desde la app |
| Saldo | Enlaces y avisos 48/24/12 h; sin cancelar por deuda | Vencimiento al ingreso frente a 24 h sigue pendiente |
| Publicación | Entornos separados; cambios de producción y DNS bajo autorización | Preview/CI no equivalen a operación real |

## Evidencia de código examinada

Referencias al mismo commit base para que el diagnóstico sea reproducible.

| Evidencia | Observación |
| --- | --- |
| src/modules/reservations/ui/booking-form.tsx | Step = DATES/CONTACT/PAYMENT; cuatro datos de contacto; copy de Mercado Pago |
| src/modules/reservations/application/attach-guest.ts | Conserva mensaje de recuperación con correo y referencia |
| drizzle/0001-initial.sql y migraciones 0002–0005 | Inventario/RLS/pagos/medios privados presentes; faltan tablas nuevas |
| src/modules/accommodations/application/manage-units.ts | CRUD con una imageUrl; tarifas/bandas |
| src/modules/accommodations/ui/unit-catalog.tsx | Catálogo público desde PUBLIC_UNITS, no desde consulta publicada de BD |
| src/app/api/admin/media/route.ts | Evidencia privada ligada a reserva y payments:register; no reutilizarla como publicación genérica |
| src/infrastructure/storage/storage-port.ts | R2 implementa presignUpload/presignDownload/read/stat |
| src/modules/payments/application/create-payment-request.ts | Proveedor MP directo y hold exigido también para BALANCE |
| src/modules/housekeeping/application/housekeeping.ts | Reglas de estados presentes, sin filtro de asignación por trabajador |
| src/modules/admin/ui/reception-screen.tsx | Intervalo 15_000 y solo alojamiento |
| src/app/api/admin/calendar/route.ts | Unidades y asignaciones de alojamiento; sin servicios/restaurante |
| src/modules/event-inquiries/application/manage-inquiries.ts | Contacto, tipo, fecha, asistentes/notas; estados de consulta |
| src/infrastructure/jobs/outbox.ts | Infraestructura presente; recordatorio sin monto/enlace y lógica centrada en alojamiento |
| src/app/admin/(protected)/page.tsx | Denominador 6, totales derivados de lista y estado FINISHED |
| src/modules/identity-access/application/auth.ts | Better Auth con username; sin socialProviders.google |

No se observan rutas/tablas de site-content, restaurant-menu, service-bookings, promociones ni exportaciones en el árbol completo de main. No asignar porcentajes de avance a partir del número histórico de tareas.

## Paquete de recuperación integrado en PR #4

El paquete local recovery-review-20261201 fue revisado e integrado conservando los arreglos posteriores de main. Sus archivos de origen incluían:
- drizzle/0006-guest-email-access.sql.
- guests/application/email-access.ts y recover-email-checkout.ts.
- Rutas recover/logout/OTP y formulario Mis reservas.
- tests/integration/email-recovery.test.ts y tests/e2e/email-recovery.spec.ts.
- docs/email-reservation-recovery.md.

El paquete se preparó sobre 10d52ba8975b3903a46519037de16a67c131006e y se comparó con main 40130fd. No se hizo un cherry-pick: se incorporaron las fuentes compatibles y se verificaron con pruebas nuevas y regresiones en CI. Continúa pendiente de integrar el PR en main.

Contrato documentado del paquete: OTP de seis dígitos, cinco minutos, tres intentos; cinco envíos/h por correo y treinta segundos entre reenvíos; sesión correo/tenant de 24 h revocable; recuperar checkout rota secreto y conserva vencimiento. El control por cliente usa hash y proxy confiable. Validar estos límites en la tarea de integración, no asumirlos aprobados por una ejecución anterior.

## Estado remoto verificado

- PR #1 y #2 integrados; main termina en el merge de liberación/contador del checkout.
- PR #3, rama docs/final-platform-plan-20261202: documentación, no implementación. Head inspeccionado antes de esta revisión: 96660cfbc60b364c0ea2322ce7a046d09682de76.
- Workflow Calidad y tests activo. Run #131, commit 10d52ba, y #132, head anterior del PR #3, reportan success.
- No hay run push para el merge main consultado: el YAML actual ejecuta push sobre feat/** y PR a main. No atribuir ese resultado a una corrida nueva del alcance.
- CI actual usa npm install, lint:fix/format y puede empujar correcciones; el plan sustituye esto por validación reproducible con npm ci y permisos mínimos.
- Vercel: proyecto bahia-corral, Node 22, región gru1; deployment de main dpl_EkCVh2DevTj7F9mFGgtbknKmp5rW en READY, asociado al mismo commit base y alias bahia-corral.vercel.app.
- La protección de acceso de Vercel puede requerir habilitar al cliente para revisar la Preview; no desactivarla indiscriminadamente.

Ese diagnóstico corresponde al momento de planificación. La ejecución posterior y sus evidencias se registran a continuación.

## Macro: respuesta a la consulta del 3/12

viüMi documenta development y production separados, y solicitud de credenciales. Esto responde a la disponibilidad de pruebas para ese producto; no confirma el producto que contratará Bahía Corral ni acceso ya habilitado.

Fuentes consultadas el 3/12:
- https://developers.viumi.com.ar/page/environments
- https://developers.viumi.com.ar/page/overview
- https://developers.viumi.com.ar/page/checkout/requirements

Priorizar el sandbox del producto elegido; no simular una integración bancaria como si hubiera sido validada. No hubo contacto con el banco, envío de mensajes ni operaciones de cobro en esta revisión.

## Cómo continuar sin perder contexto

1. Actualizar la base/estado remoto y leer diseño + plan + respuestas del cliente.
2. Resolver colisiones de migraciones antes de reservar numeración nueva.
3. Ejecutar una entrega comprobable por vez, con commit y pruebas del mismo commit.
4. Actualizar esta memoria al cerrar una tarea: evidencia, configuración pendiente y siguiente dependencia.
5. Marcar una capacidad como lista solo con persistencia, permisos, casos inválidos y pruebas externas que corresponda; separar código listo de servicio externo habilitado.

## Primera entrega: tareas 1–4

PR: https://github.com/FranJarma/bahia-corral/pull/4. Estado de código tras la pasada de correcciones: `82fca187da75e61b77430df1f9b7cb1ffaebc4ae`. No se promovió a producción ni se cambió main.

- Migrador descubre SQL, registra checksum, conserva archivos aplicados, revierte archivos fallidos y serializa ejecuciones. CI usa npm ci, comprobaciones sin mutaciones y permisos de lectura. SQL se normaliza a LF para coherencia Windows/Linux.
- Acceso por correo + OTP sin referencia, sesión revocable y recuperación que rota el token sin ampliar el hold. La identidad de acceso se conserva por reserva; editar el correo maestro no transfiere históricos. Históricos sin correo capturado por estadía requieren asistencia.
- Titular completo con documento textual, domicilio y procedencia; snapshots por estadía. Padrón independiente del titular, sin cuenta/correo obligatorios de acompañantes; revisión optimista para dos operadores y validación frente a cambios de cantidad de personas.
- Políticas publicadas como versiones inmutables, borrador privado persistente y control de publicación. Paso obligatorio Estadía → Datos → Políticas → Pago, con aceptación vinculada al checkout que muestra cada pestaña. La comprobación ocurre en servidor antes de iniciar el cobro.
- Migraciones aplicadas: 0006–0009. La 0009 es aditiva y completa las correcciones de revisión. Los números reservados para tareas futuras se desplazaron en el plan; no se renombraron SQL aplicados.

### Evidencia

El [registro de ejecución](implementation/2026-12-03-foundations-progress.md) documenta RED→GREEN por tarea, revisión externa y decisiones. Run 154 verificó tareas 1–3: 55 unitarias, 74 integración, 38 navegador, lint/formato/tipos/build. Run 158 verificó inicialmente 81 integración y 41 navegador. Run 162 reprodujo una entrada antes de hidratar el editor; run 164 reprodujo siete casos de integración y tres de navegador señalados en revisión. Run 166 verifica 42/42 de navegador y 87/88 integración; el único caso pendiente es la observación de locks, corregida sin relajar su aserción. Cierre: run 168, commit 5320cc25e38923a17e630a37abc0928f368ddda3, tres jobs success: 55 unitarias, 88 integración y 42 navegador (185/185), lint/formato/tipos/build y migración repetida. Los hallazgos importantes de la revisión quedaron cubiertos con RED→GREEN. Los cambios posteriores de cierre son documentación.

La ejecución local está bloqueada: la preparación del sandbox de Windows rechaza la ruta file:///workspace. Se trabaja por el conector GitHub con commits atómicos y verificaciones de Actions; no se ejecutó fuera del sandbox.

### Preview y dependencias

- Rama Neon `pr4-foundations-20261203`, base `bahia_corral_pr4`, separadas de los entornos compartidos y de producción. Nueve SQL aplicados transaccionalmente desde las fuentes del commit y registrados con SHA-256 compatible con el runner. Seis alojamientos/tarifas del seed; cero huéspedes y reservas. Se reutiliza solo la cuenta administrativa ya existente en Preview, sin copiar sesiones ni datos de huéspedes.
- Variables Vercel limitadas a esta rama. Credenciales de cobro vacías: no se habilitaron operaciones reales ni fixtures de pago/email en Vercel.
- URL de rama: https://bahia-corral-git-feat-foundations-rese-401bd1-franjarmaprojects.vercel.app. Despliegue del código verificado dpl_73pAAY3RCUdH2DrbdDVa41JaZYkk en READY para 5320cc2. No se acredita su funcionamiento HTTP por el bloqueo de autenticación.
- Vercel rechazó el enlace temporal creado por su herramienta de lectura, con `deployment_authentication_required` y redirección SSO. La terminal no permite el fallback CLI. Se conserva la protección; el propietario debe revisar con su sesión cuando el despliegue esté listo.
- Resend sigue sin variables de envío ni remitente verificado. La pregunta por la cuenta quedó pendiente de Francisco; no pedir API keys por el chat.
- No se publicaron textos legales reales. El administrador debe cargar y publicar las políticas aprobadas antes de habilitar nuevas reservas en esa base.
- Macro corresponde a tareas 12–13; el producto continúa por confirmar. Esta entrega no acredita integración bancaria.

Siguiente entrega prevista: tarea 5 (archivos públicos/privados), tarea 6 (galerías/alojamientos), seguida de promociones, catálogo y agendas. Mantener el alcance completo de 24 tareas y las preguntas del cliente como referencia.

Permisos de Preview comprobados como bahia_runtime: cero unidades sin tenant y seis con tenant; sin lectura del historial de migraciones ni alteración de auditoría. El PR sigue como borrador para revisión; main y producción no se modificaron. La copia local reconstruida quedó sin sincronizar tras el fallo del sandbox; usar la rama remota como fuente autoritativa.

## Corrección posterior del acceso a Preview

El usuario informó que fallaba al enviar sus credenciales en el despliegue 8373563b. Se confirmaron dos causas: el origen de la URL temporal no estaba permitido por Better Auth y la conexión de base de datos de esta rama tenía duplicado el sufijo de pooling.

Se permiten únicamente los dominios exactos que Vercel inyecta para el despliegue y la rama, solo en Preview, manteniendo CSRF y restricciones en producción. Se restituyó exactamente la conexión de Neon en la variable de esta rama. No se modificaron contraseñas, main ni configuración productiva.

Código verificado: c0fdc9406bb3f8d606d0e90f068b68d1a303ae29. Seis regresiones del handler real de autenticación con adaptador de memoria, 55 pruebas unitarias/arquitectura, lint, formato, tipos y build aprobados mediante despliegues puntuales de Preview. Las unitarias se ejecutan con NODE_ENV=test; el build conserva producción. Las pruebas PostgreSQL y de navegador del cierre anterior no se repitieron. Nuevos commits no registraron runs en Actions, por lo que no se les atribuye un resultado de CI inexistente.

Despliegue verificado: dpl_8ha8Q7eJbV7rPcWtvxG9yTc6z3Ha, READY. La lectura protegida del alias estable respondió 200 en /admin/login y en el catálogo de alojamiento; se comprobó acceso a la base. Revisión con la cuenta habitual del usuario pendiente, sin pedir su contraseña. Usar https://bahia-corral-git-feat-foundations-rese-401bd1-franjarmaprojects.vercel.app/admin/login; el enlace temporal anterior conserva la versión vieja.

[Registro de la corrección](implementation/preview-login-origin-fix.md). PR #4 sigue abierto como borrador. Las tareas 5–24 y las dependencias de correo, políticas y Banco Macro conservan su estado pendiente. La terminal local vuelve a funcionar, pero su red no resuelve hosts externos y sus dependencias están incompletas; la rama remota sigue siendo autoritativa.
