# Contexto vigente y estado de Bahía Corral

**Corte:** 3/12/2026. **Repositorio canónico:** FranJarma/bahia-corral.
**Base funcional inspeccionada:** main, `40130fd4861855c31d06414277f2344bf4e70222`.
**Estado:** base de alojamiento desplegada; ampliación en planificación. Este documento no declara implementadas las funciones nuevas.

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
| Acceso del huésped | Sin cuenta obligatoria; correo + OTP sin exigir referencia; cuenta/Google opcionales | Main todavía conserva el flujo antiguo con referencia |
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

## Trabajo local que no está integrado

La carpeta local recovery-review-20261201 contiene una propuesta de recuperación por correo y 19 archivos de código/migración, incluyendo:
- drizzle/0006-guest-email-access.sql.
- guests/application/email-access.ts y recover-email-checkout.ts.
- Rutas recover/logout/OTP y formulario Mis reservas.
- tests/integration/email-recovery.test.ts y tests/e2e/email-recovery.spec.ts.
- docs/email-reservation-recovery.md.

El paquete se preparó sobre 10d52ba8975b3903a46519037de16a67c131006e. Main ahora es el merge 40130fd. Revisar diff/integridad y migración antes de incorporar, sin sobreescribir arreglos posteriores ni anunciarlo como ya publicado. Si el paquete no está disponible al ejecutar, reconstruir el cambio desde su diseño/contrato y probarlo; no inventar un cherry-pick inexistente.

Contrato documentado del paquete: OTP de seis dígitos, cinco minutos, tres intentos; cinco envíos/h por correo y treinta segundos entre reenvíos; sesión correo/tenant de 24 h revocable; recuperar checkout rota secreto y conserva vencimiento. El control por cliente usa hash y proxy confiable. Validar estos límites en la tarea de integración, no asumirlos aprobados por una ejecución anterior.

## Estado remoto verificado

- PR #1 y #2 integrados; main termina en el merge de liberación/contador del checkout.
- PR #3, rama docs/final-platform-plan-20261202: documentación, no implementación. Head inspeccionado antes de esta revisión: 96660cfbc60b364c0ea2322ce7a046d09682de76.
- Workflow Calidad y tests activo. Run #131, commit 10d52ba, y #132, head anterior del PR #3, reportan success.
- No hay run push para el merge main consultado: el YAML actual ejecuta push sobre feat/** y PR a main. No atribuir ese resultado a una corrida nueva del alcance.
- CI actual usa npm install, lint:fix/format y puede empujar correcciones; el plan sustituye esto por validación reproducible con npm ci y permisos mínimos.
- Vercel: proyecto bahia-corral, Node 22, región gru1; deployment de main dpl_EkCVh2DevTj7F9mFGgtbknKmp5rW en READY, asociado al mismo commit base y alias bahia-corral.vercel.app.
- La protección de acceso de Vercel puede requerir habilitar al cliente para revisar la Preview; no desactivarla indiscriminadamente.

Esta planificación no instaló dependencias, ejecutó migraciones, corrió una nueva suite ni publicó comportamiento nuevo. Las copias locales disponibles son parciales y no contienen un checkout Git completo.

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
