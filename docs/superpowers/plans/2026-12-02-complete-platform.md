> **Antecedente sustituido el 3/12/2026.** Usar [el documento vigente](2026-12-03-complete-platform.md). Las exclusiones, tareas y decisiones de este archivo se conservan como historia y no definen el alcance actual.

# Plataforma completa Bahía Corral Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task after reviewing the design. Steps use checkbox syntax for tracking. No execution method, implementation, merge or production release is approved by this planning document alone.

**Goal:** Completar los flujos del alcance final en una Preview funcional de Vercel y habilitar la operación productiva después de validar las integraciones.
**Architecture:** Extender el monolito modular existente. Alojamiento conserva inventario por noches; servicios y restaurante comparten turnos/cupos por recurso; calendario y reportes consultan ambos dominios sin fusionarlos en una reserva genérica.
**Tech Stack:** Next.js 16.1.7, React 19.2.3, TypeScript estricto, Tailwind 4, Better Auth 1.7.28, PostgreSQL/Neon, Drizzle, Resend, Trigger.dev, R2, Vitest y Playwright. Se conservan las versiones fijadas al iniciar, salvo actualización necesaria y revisada.
**Spec:** ../specs/2026-12-02-complete-platform-design.md.
**Baseline:** main en 40130fd4861855c31d06414277f2344bf4e70222, inspeccionada el 2/12/2026.
**Estado:** plan propuesto; ninguna tarea siguiente se declara implementada.

## Global Constraints

- Una unidad física por reserva de alojamiento.
- Seña inicial del 50% o pago total; porcentaje administrable para futuras cotizaciones.
- Niños desde 4 años integran la ocupación tarifaria; menores de 4 no pagan alojamiento, pero ocupan capacidad.
- Dueño y Administrativo pueden confirmar sin seña mediante responsable, fecha y motivo, conservando la deuda.
- Actualización automática cada 10 segundos, con conexión y última actualización visibles.
- Capacidad configurada sin exceder el máximo informado de 150 personas para restaurante.
- Falta de pago del saldo no cancela automáticamente una reserva.
- Importes en centavos enteros; tiempos operativos interpretados en America/Argentina/Salta.
- RLS y autorización en servidor; UI y servidor aplican los mismos flags. Nuevas funciones deshabilitadas por defecto en producción.
- Español en producto y documentación; nombres de código en inglés; Figma aprobado como referencia visual.
- No ejecutar devoluciones desde la aplicación en el alcance final; conservar historial y registrar reintegros externos.
- No pedidos, delivery, caja, comandas, stock de ingredientes, plano/combinación de mesas, contabilidad, POS ni nuevas integraciones ajenas al alcance.
- No usar fixtures de CI en Vercel, ni DEMO en producción, ni datos reales en demos.
- Migraciones separadas del build; no renumerar el 0006 local ni ejecutar seeds sobre producción.

## Review Focus

1. Pago de saldo después del hold inicial: debe funcionar sin reabrir, retener ni liberar la disponibilidad; pruebas en tareas 6–7.
2. Dos servicios distintos compiten por el mismo espacio/cupo: transacción sobre todos los turnos afectados, incluida edición; pruebas en tarea 8.
3. Pago parcial/manual, cambio de fecha y recordatorios simultáneos: importe y vencimiento actuales, una constancia y sin cancelación automática; pruebas en tarea 7.
4. Menores, extranjeros e históricos incompletos: no rechazar documentos válidos ni inventar datos/consentimientos; pruebas en tareas 2, 3 y 14.
5. Checkout y check-in no son lo mismo: fechas programadas no crean alojados; TV sin datos sensibles, desconexión visible y pantalla remota actualizada; pruebas en tareas 12–14.

## Orden, dependencias y entregas

| Bloque objetivo | Tareas | Entrega verificable |
| --- | --- | --- |
| Semana 1 | 1–5; inicio de gestión Macro | Base conciliada, datos del titular, consentimiento y activos administrables |
| Semana 2 | 6–9 | Contrato de pagos, saldo/comunicaciones, motor de cupos y carta |
| Semana 3 | 10–13 y 15 | Reservas de servicios/restaurante, eventos, limpieza, calendario y cuenta opcional |
| Semana 4 | 14, 16–17; cierre de 6–7 | Exportaciones, totales, revisión completa, capacitación y publicación validada |

Es una secuencia objetivo dentro del mes contractual desde el inicio efectivo, no una nueva fecha comprometida. El alta Macro debe arrancar al principio; la falta de sandbox no impide implementar las reglas internas ni revisar una demostración explícita.

Hito A: Preview completa con persistencia, datos ficticios, todos los flujos del alcance y distinción visible de integraciones aún en demostración.
Hito B: publicación operativa con producto Macro aprobado, prueba real de integración autorizada, correo, almacenamiento, scheduler y contenidos validados.

Cada tarea incluye datos, caso de uso, endpoint y UI que necesite su resultado. Las ramas de funcionalidad se crean desde el main actualizado; se revisa su interacción en una rama de integración para la Preview conjunta. No acumular ramas basadas en el commit antiguo sin actualizar sus dependencias.

---

## Task 1: Conciliar la base y recuperar el acceso por correo

**Files:** modificar README.md y AGENTS.md para enlazar este alcance; revisar el paquete local recovery-review-20261201 antes de integrar sus archivos de guests, OTP y checkout; conservar docs/email-reservation-recovery.md y drizzle/0006-guest-email-access.sql si la revisión los valida.
**Interfaces:** mantener contratos actuales de checkout y añadir requestEmailOtp(email, intent), verifyEmailOtp(email, challengeId, code), listEmailReservations(token) y recoverEmailCheckout(token) según la propuesta local revisada.
**Depends on:** ninguna.

- [ ] Comparar main actual con el paquete cuyo baseSha es 10d52ba8975b3903a46519037de16a67c131006e; comprobar integridad, divergencias y que el parche no sobreescriba fixes posteriores. Registrar commit base nuevo.
- [ ] Revisar tests/integration/email-recovery.test.ts y tests/e2e/email-recovery.spec.ts del paquete; fijar casos de correo solo, sesión tenant/correo, OTP reutilizado y vencimiento sin extensión.
- [ ] Ejecutar las pruebas específicas sobre la base sin parche y comprobar fallos de comportamiento esperado; no fallos por configuración.
- [ ] Integrar solo cambios revisados; mantener compatibilidad del acceso antiguo y salida de sesión revocable. La sesión verificada nunca da permisos administrativos.
- [ ] Ejecutar npm run test:unit, npm run test:integration y Playwright de recuperación; registrar lo efectivamente aprobado. Revisar migración nueva sobre una base descartable.
- [ ] Commit del resultado y documentación de límites externos. El dominio de Resend continúa pendiente hasta su validación real.

## Task 2: Datos del titular y ocupantes de cada estadía

**Files:** crear src/modules/guests/domain/guest-profile.ts, application/reservation-occupants.ts, ui/guest-profile-fields.tsx; ampliar manage-guests.ts, guest-contact.ts, attach-guest.ts, booking-form.tsx, contact-managers.tsx y endpoints de guests/reservations; migración siguiente libre; tests/integration/guest-profiles.test.ts.
**Interfaces:** GuestProfileInput con firstName, lastName, documentType, documentNumber, address, nationality, province, country, email y phone; saveReservationOccupants(actor, reservationId, occupants) mantiene snapshot de cada persona.
**Depends on:** 1.

- [ ] Escribir casos de titular nuevo completo, extranjero, acompañante sin correo, menor, perfil histórico incompleto y edición que no reescribe otra estadía; titular que reserva sin alojarse, si el cliente lo permite.
- [ ] Ejecutar npm run test:integration -- tests/integration/guest-profiles.test.ts y registrar fallos esperados.
- [ ] Añadir campos y reservation_occupants con RLS/relaciones compuestas. Conservar documento como texto; país/provincia coherentes y validación Zod compartida.
- [ ] Aplicar formulario público al titular y formulario administrativo a acompañantes. Los campos documentales de menores y extranjeros se habilitan según la respuesta del cliente; no bloquear un histórico sin inventar datos.
- [ ] Comprobar persistencia y autorización con integración y tests/e2e/guest-profiles.spec.ts en escritorio/celular.
- [ ] Commit de migración, casos de uso, UI y pruebas como una entrega.

## Task 3: Políticas versionadas y consentimiento obligatorio

**Files:** crear src/modules/policies/{application/get-policies.ts,application/accept-policies.ts,domain/consent.ts,ui/policies-step.tsx}, src/app/api/public/checkout/consent/route.ts; modificar holds.ts, attach-guest.ts, checkout-session.ts, create-payment-request.ts, booking-form.tsx, terminos-y-condiciones/page.tsx; migración y tests de consentimiento.
**Interfaces:** getPublishedPolicies(tenantId); acceptReservationPolicies(ctx, {checkoutToken, policyVersionId, accepted:true}); assertPaymentConsent(tx, reservationId). Checkout Step añade POLICIES entre CONTACT y PAYMENT.
**Depends on:** 1–2.

- [ ] Escribir tests para casilla ausente/falsa, versión ajena, aceptación manipulada, vuelta de paso y pago invocado directamente por HTTP sin consentimiento.
- [ ] Ejecutar los tests específicos y verificar rechazo esperado antes de implementar.
- [ ] Persistir textos/versiones/hash y aceptación con hora de servidor ligada a reserva/checkout. Las nuevas reservas aceptan lo mostrado; las antiguas quedan LEGACY_NOT_CAPTURED sin fecha inventada.
- [ ] Guardar el consentimiento antes de permitir el paso al pago. La condición también se comprueba al crear/reutilizar un checkout del proveedor. Conservar la evidencia anterior al publicar una política nueva.
- [ ] E2E móvil/desktop y recuperación con versión aceptada persistida. Producción no publica borradores legales como texto aprobado.
- [ ] Commit.

## Task 4: Alojamientos, fotografías, condiciones y tarifas administrables

**Files:** ampliar accommodations/application/manage-units.ts, accommodations/ui/accommodation-gallery.tsx, admin/ui/accommodation-manager.tsx, app/alojamientos/[slug]/page.tsx y api/admin/media; crear application/manage-unit-media.ts; ampliar rates-table.tsx y api/admin/rates si lo exige la revisión; migración accommodation_photos/equipamiento; tests/integration/accommodation-content.test.ts.
**Interfaces:** saveUnitMedia(actor, unitId, photos); listPublishedUnitDetails(tenantId, slug) devuelve fotos ordenadas, equipamiento y condiciones; publicación usa solo assets validados.
**Depends on:** 1.

- [ ] Cubrir guardar/reordenar varias fotos, unidad no publicada, recurso de otro tenant, subida inválida y cambio de tarifa que conserva cotizaciones anteriores.
- [ ] Ejecutar tests y verificar carencias actuales.
- [ ] Añadir relaciones de fotos, equipamiento e información suministrada de desayuno/limpieza/reglamento. Reutilizar R2 y media_assets; evitar cargas a disco efímero del servidor.
- [ ] Completar edición y lectura pública, con nombres/alt y feedback de subida. Revisar de extremo a extremo tarifa base, bandas y vigencias; precios fijos de monoambiente/habitación sin cobrar extras inventados.
- [ ] Validar contra Figma desktop/mobile, integración real de almacenamiento en Preview y regresión de pricing.
- [ ] Commit.

## Task 5: Puerto de pagos y habilitación por entorno/complejo

**Files:** crear payments/domain/payment-gateway.ts, payments/integrations/gateway-factory.ts, infrastructure/features/tenant-features.ts; modificar create-payment-request.ts, reconcile-order.ts, expire-checkout-payments.ts, api/public/checkout/pay, api/admin/refunds y refund-panel.tsx; migración tenant_feature_flags; tests/unit/payment-routing.test.ts.
**Interfaces:** PaymentGateway.createCheckout(input): Promise<GatewayCheckout>; PaymentGateway.getOrder(providerOrderId): Promise<VerifiedPaymentOrder>; isFeatureEnabled(ctx, key); requireFeature(ctx, key). Factory selecciona DISABLED, DEMO o el producto Macro validado.
**Depends on:** 1 y 3.

- [ ] Probar flag apagado vía endpoint directo, proveedor por entorno/tenant, referencia histórica MP, y rechazo de DEMO en producción.
- [ ] Ejecutar tests antes del cambio.
- [ ] Desacoplar creación y reconciliación del proveedor conservando identificadores existentes. Un contrato mínimo permite crear/consultar; no exige cancelaciones que el proveedor no soporte.
- [ ] Flags efectivos requieren entorno y tenant; nuevas funciones cierran por defecto. Conservar roles/permisos. Desactivar ejecución de devoluciones en UI y servidor del alcance final, manteniendo consulta e historial.
- [ ] Si se aprueba el modo de demostración, crear adaptador DEMO independiente de fixtures de CI, con tenant/base ficticios, aviso persistente y bloqueo en producción. Nunca permitir elegirlo por parámetro del navegador.
- [ ] Unitarias, integración de gates y regresión del checkout; commit.

## Task 6: Integración del producto Macro seleccionado

**Files:** crear payments/integrations/macro.ts y app/api/webhooks/macro/route.ts, tests/unit/macro-gateway.test.ts y tests/integration/macro-payments.test.ts; modificar gateway-factory.ts, provider-events inbox y reconciliación genérica; documentar docs/payments-macro.md y variables sin valores secretos.
**Interfaces:** createMacroGateway(): PaymentGateway; applyVerifiedPayment(ctx, requestId, order): Promise<PaymentApplicationResult>; cada orden conserva provider, providerOrderId, requestId, amountCents y currency.
**Depends on:** 5 y confirmación/alta del producto por banco/comercio.

- [ ] Gestionar primero ficha de viüMi frente a Click de Pago, soporte y documentación oficial. Cerrar unidad monetaria, referencia, idempotencia, notificaciones y expiración; no crear una integración comercial ficticia.
- [ ] Escribir pruebas de seña/total, HTTP rechazado, resultado incierto, webhook duplicado/desordenado, importe/moneda diferentes, retorno falso y aprobación después de cancelar/vencer.
- [ ] Ejecutar tests y confirmar fallos del contrato nuevo.
- [ ] Implementar backend contra sandbox seleccionado; frontend redirige al checkout alojado. Validar cada aviso consultando una orden local conocida mediante API autenticada, con límites para no amplificar avisos falsos.
- [ ] Ajustar expiración al tiempo restante del hold, sin redondear hacia arriba ni liberar un pago incierto. Una creación sin respuesta queda para conciliación; no reintentar el POST sin garantía del proveedor.
- [ ] Probar cobro sandbox aprobado/rechazado, retorno y notificaciones en Preview; guardar evidencia sin secretos. Resolver pedidos MP anteriores al corte; solo nuevas solicitudes usan Macro.
- [ ] Commit; habilitar producción únicamente tras prueba y aprobación de publicación. No efectuar cobros reales desde este plan.

## Task 7: Saldo, comunicaciones y solicitudes de cancelación/reintegro

**Files:** crear payments/application/create-balance-link.ts, payments/application/record-external-refund.ts, reservations/application/cancellation-requests.ts, api/public/cancellation-requests/route.ts, api/public/balance/[token]/route.ts; modificar outbox.ts, confirm-reservation.ts, register-manual-payment.ts, reconcile-order.ts, arrepentimiento/page.tsx y detalle administrativo; tests/integration/balance-and-notifications.test.ts.
**Interfaces:** createBalanceAccess(actor, reservationId); resolveBalanceCheckout(token) calcula importe actual; scheduleReservationNotifications(tx, reservationId); recordExternalRefund(actor, {paymentId, amountCents, executedAt, reference, reason}); requestCancellation(input).
**Depends on:** 3 y 5; verificación Macro depende de 6.

- [ ] Escribir casos de saldo después de diez minutos/días, pagos combinados, corrección auditada, recordatorios tras cambio de fecha y cancelación, callback doble y saldo pagado antes de ejecutar un job.
- [ ] Ejecutar tests y comprobar fallos relevantes del caso actual.
- [ ] Separar autenticación/vigencia del enlace de saldo del hold inicial. La reserva confirmada conserva inventario. Calcular saldo neto de cobros, ajustes y reintegros confirmados; nunca confiar en monto del cliente.
- [ ] Añadir fechas/referencias de cobros manuales, adjuntos privados verificados y ajustes que conservan el registro original. Registrar reintegros hechos fuera del sistema con evidencia e idempotencia; no ejecutar dinero.
- [ ] Unificar programación para confirmación automática y sin seña: 48 h al huésped, alerta administrativa a 24 h y último aviso a 12 h, según deuda y política aprobada. Versión de jobs invalida los de fechas anteriores; importe/enlace actuales; constancia de saldo cancelado una vez.
- [ ] Reemplazar mailto de arrepentimiento por registro persistido con seguimiento administrativo, sin cancelar ni devolver automáticamente.
- [ ] Validar correo/scheduler reales en Preview para destinatario autorizado, integración financiera y E2E; commit.

## Task 8: Disponibilidad transaccional de servicios por turnos y recursos

**Files:** crear src/modules/service-bookings/domain/{service.ts,capacity.ts}, application/{manage-services.ts,search-slots.ts,reserve-service.ts,cancel-service-booking.ts,manage-blocks.ts}; migración de recursos/servicios/horarios/turnos/reservas/asignaciones; tests/unit/service-capacity.test.ts y tests/integration/service-capacity.test.ts.
**Interfaces:** searchServiceSlots(tenantId, {serviceId,date,partySize}); reserveService(ctx, {serviceId,slotIds,partySize,contact,origin,reservationId?,idempotencyKey}); modifyServiceBooking(actor, bookingId, input); blockServiceSlots(actor, input).
**Depends on:** 1–2.

- [ ] Escribir concurrencia por las últimas plazas, dos servicios compartiendo recurso, reserva de varios segmentos, modificación atómica y bloqueo que se superpone a una reserva existente.
- [ ] Ejecutar integración con PostgreSQL real y comprobar fallo del caso sin implementar.
- [ ] Crear tablas con RLS y FKs compuestas. Materializar turnos sin solapamiento por recurso; bloquear todos los turnos en orden antes de sumar cupos y asignar. Restaurante nunca configura capacidad superior a 150.
- [ ] Crear/modificar/cancelar usa una transacción común para WEB y MANUAL. Cambiar horario/capacidad no invalida reservas existentes silenciosamente. Confirmación/aprobación y pago de servicios siguen las definiciones abiertas.
- [ ] Datos de Preview rotulados como demostración, sin usar como reglas de negocio las duraciones/cupos ilustrativos.
- [ ] Pruebas unitarias, integración RLS y aislamiento; commit.

## Task 9: Carta digital administrable

**Files:** crear src/modules/restaurant-menu/{domain/menu.ts,application/manage-menu.ts,application/get-public-menu.ts,ui/menu-manager.tsx,ui/public-menu.tsx}; app/carta/page.tsx, admin/(protected)/restaurante/carta/page.tsx y endpoints public/menu y admin/menu; migración y tests de menú.
**Interfaces:** saveMenu(actor, input), saveMenuItem(actor,input), getPublicMenu(tenantId); permisos menu:manage y lectura pública solo de publicado.
**Depends on:** 4 y gates de 5.

- [ ] Cubrir menús/categorías ordenados, precio exacto, foto validada, oculto frente a no disponible y edición sin autorización.
- [ ] Ejecutar tests antes de implementar.
- [ ] Persistir menús Turista, Ejecutivo y a la Carta como carga inicial configurable. Separar categoría del tipo de menú; no generar platos/precios ficticios como oferta real.
- [ ] UI administrativa y ruta pública estable /carta, legible en móvil y coherente con Figma. Un cambio publicado se refleja con invalidación de caché controlada.
- [ ] Verificar carta vacía, nombres largos y errores de imagen; sin pedidos/carrito/POS. Commit.

## Task 10: Reservas web y administrativas de restaurante y servicios

**Files:** crear service-bookings/ui/{service-booking-form.tsx,service-bookings-manager.tsx,service-settings.tsx}; app/servicios/[slug]/page.tsx, app/restaurante/reservar/page.tsx, admin/(protected)/servicios/page.tsx, admin/(protected)/restaurante/reservas/page.tsx; endpoints public/services, public/service-bookings y admin/service-bookings; adaptar experiencias/page.tsx y navegación.
**Interfaces:** endpoints llaman searchServiceSlots/reserveService/modifyServiceBooking/cancelServiceBooking; comparten validación y respuesta de conflicto 409.
**Depends on:** 8–9 y flags de 5.

- [ ] Escribir E2E de reserva pública, alta manual del mismo turno, último cupo, modificación/cancelación y confirmación por correo de restaurante.
- [ ] Ejecutar E2E y verificar falta de esas rutas.
- [ ] Construir recorrido Servicio → Fecha → Turno → Contacto → Resultado; restaurante añade comensales. Pantallas administrativas permiten configurar horarios/cupos y gestionar reservas.
- [ ] Respetar elegibilidad, pago y política de confirmación aprobadas. Si no están definidos, no habilitar reservas reales de ese servicio; la Preview conserva ejemplos explícitos.
- [ ] Validar escritorio/celular, accesibilidad, estados vacíos/error/éxito y permisos; commit.

## Task 11: Eventos completos y bloqueos manuales compartidos

**Files:** ampliar event-inquiries/application/manage-inquiries.ts, events/ui/event-inquiry-form.tsx, admin/ui/contact-managers.tsx y api/public/events; crear event-inquiries/application/manage-event-blocks.ts; ampliar calendar/block endpoints; migración de campos estructurados y tests/integration/event-blocks.test.ts.
**Interfaces:** EventInquiryInput añade startTime, endTime, spaces, needsAccommodation, accommodationGuests, exclusivity y cateringRequirements; createEventBlocks(actor,inquiryId,selection) crea bloqueos, no reservas.
**Depends on:** 8.

- [ ] Cubrir formulario completo/condicionales, consulta sin bloqueo automático y bloqueo de restaurante/alojamientos que detecta reservas anteriores.
- [ ] Ejecutar tests y verificar datos que faltan.
- [ ] Persistir campos y estados actuales de gestión; separar pedir exclusividad de concederla.
- [ ] Crear bloqueos manuales trazables en inventario/turnos existentes, con motivo y liberación autorizada. Cuando una selección sea múltiple, comprobar todo y guardar atómicamente o informar conflicto sin bloquear parcialmente.
- [ ] E2E consulta → administración → bloqueo → disponibilidad/calendario; commit.

## Task 12: Recepción, ingreso/salida y limpieza asignada

**Files:** ampliar housekeeping/application/housekeeping.ts, reservations/application/transition-reservation.ts, admin/ui/cleaning-panel.tsx, reservations/ui/reservation-actions.tsx, endpoints housekeeping/reception y permisos; migración de asignación; tests/integration/assigned-housekeeping.test.ts.
**Interfaces:** assignCleaning(actor,unitId,membershipId); listAssignedCleaning(actor); updateCleaning(ctx,role,input) valida asignación además de permiso; check-in/out conserva timestamps de servidor.
**Depends on:** 2.

- [ ] Probar acceso de limpieza a otra unidad por HTTP directo, asignación inactiva, check-out doble y check-out que marca PENDING sin repetir auditoría; aplicar la regla de check-in con limpieza pendiente cuando el cliente la confirme.
- [ ] Ejecutar tests y comprobar el acceso no filtrado actual.
- [ ] Aplicar asignación administrativa de tareas y filtro obligatorio en lectura/escritura del rol CLEANING. Si el cliente requiere varias personas por tarea, ajustar la relación antes de migrar, conservando este contrato de autorización.
- [ ] Verificar check-in/out efectivos, grupo de ocupantes explícito y limpieza independiente de estado de reserva. Recarga/reintento no revierte READY por repetir el mismo checkout.
- [ ] E2E desde celular, historial y permisos; commit.

## Task 13: Ocupación unificada y modo pantalla grande

**Files:** crear src/modules/operations/application/get-occupancy.ts, domain/occupancy.ts y ui/use-occupancy.ts; adaptar calendar-view.tsx, reception-screen.tsx, api/admin/calendar y api/admin/reception; crear endpoint admin/occupancy; tests/integration/occupancy.test.ts y tests/e2e/occupancy-display.spec.ts.
**Interfaces:** getOccupancy(actor,{from,to,view,resources}): {generatedAt,units,services,entries,cleaning}; un solo hook actualiza cada 10000 ms, sin solicitudes superpuestas.
**Depends on:** 8,10–12.

- [ ] Probar alojamientos/servicios/bloqueos, dos movimientos distintos de la misma unidad en el día, cambios en otra sesión y recuperación tras desconexión.
- [ ] Ejecutar los tests de datos antes del cambio.
- [ ] Construir proyección autorizada combinando dominios; mover SQL de rutas a casos de uso. Todas las fechas usan zona del complejo.
- [ ] Actualización cada 10 segundos más latencia; mostrar última respuesta correcta, reconexión y sesión expirada. Pausar pestaña oculta y consultar al volver; no mantener spinner o datos antiguos aparentando conexión.
- [ ] Mantener vistas día/semana/mes y query string; modo TV sin DNI/domicilios/importes; móvil con lista diaria. Colores más texto, leyenda y tamaños comprobados a distancia.
- [ ] Verificar dos navegadores, desktop, 1920×1080 y celular con cortes simulados; commit.

## Task 14: Huéspedes alojados y exportación PDF/Excel

**Files:** crear guests/application/list-current-occupants.ts, guests/ui/current-occupants.tsx, infrastructure/exports/{guest-pdf.ts,guest-xlsx.ts}; app/admin/(protected)/huespedes/alojados/page.tsx, endpoints admin/occupants y admin/occupants/export; tests/integration/current-occupants.test.ts.
**Interfaces:** listCurrentOccupants(actor, filters, asOf); exportCurrentOccupants(actor,{format:'pdf'|'xlsx',filters,asOf}) devuelve descarga privada con la misma selección.
**Depends on:** 2 y 12.

- [ ] Cubrir reserva futura, ingreso/salida efectivo, acompañantes, histórico incompleto, registros más allá de la página visible y otro tenant.
- [ ] Ejecutar tests y confirmar comportamiento pendiente.
- [ ] Consulta de personas efectivamente alojadas en snapshot de transacción. Filtros de la descarga iguales a la pantalla; fechas/marca de actualización incluidas.
- [ ] Elegir bibliotecas PDF/XLSX mantenidas tras revisar compatibilidad/licencia en fuentes oficiales; agregarlas al lockfile. Documentos como texto; impedir interpretación de fórmulas; encabezados repetidos y columnas legibles.
- [ ] Verificar archivos generados con lector PDF/Excel y E2E de descarga autorizada, sin caché pública. Commit.

## Task 15: Cuenta opcional del huésped y Google

**Files:** ampliar identity-access/application/auth.ts y auth-client.ts, guests/application/link-guest-account.ts, ui/guest-account.tsx y app/mis-reservas/page.tsx; crear app/cuenta/page.tsx; variables Google privadas y tests/integration/guest-account.test.ts.
**Interfaces:** linkGuestAccount(verifiedSession) relaciona solo identidad verificada del mismo correo y tenant; OTP y checkout sin cuenta permanecen disponibles.
**Depends on:** 1–2 y flags de 5.

- [ ] Probar reservar sin cuenta, cuenta Google, correo no verificado, email distinto, vínculo duplicado y usuario huésped que intenta acceder a /admin.
- [ ] Ejecutar pruebas de autorización antes de implementar.
- [ ] Activar socialProviders.google con callbacks y orígenes aprobados por entorno; no activar asignación de rol por registrarse ni vinculación por correo no verificado.
- [ ] Añadir alta/inicio/cierre de sesión opcionales y listado de reservas propio; la cuenta no es un paso obligatorio del checkout.
- [ ] Validar flujo OAuth real con cuenta autorizada en Preview y regresiones de login de personal; commit.

## Task 16: Totales del dashboard y consultas completas

**Files:** crear modules/admin/application/get-dashboard-summary.ts y payments/application/payment-totals.ts; modificar admin/(protected)/page.tsx, pagos/page.tsx y controles de filtros; tests/integration/dashboard-summary.test.ts.
**Interfaces:** getDashboardSummary(actor,{from,to}) entrega reservas por estado, cobrado, devuelto, neto, deuda, ocupación y próximos movimientos; paymentTotals se usa en detalle, tablero y saldo.
**Depends on:** 7,12 y 14.

- [ ] Probar ingresos distintos de reservas pendientes, pagos mixtos, ajustes/reintegros, salida COMPLETED, más de 250 registros y alta de una séptima unidad.
- [ ] Ejecutar tests y reproducir límites de 6 fijo/listado actual.
- [ ] Agregar consultas agregadas propias, sin derivar totales de filas paginadas ni llamar FINISHED a COMPLETED. Denominador de unidades activas desde base y ocupación efectiva separada de programada.
- [ ] UI con período visible, nombres claros, filtros persistidos y acciones explícitas; sin transformar totales operativos en contabilidad no contratada.
- [ ] Contrastar manualmente una muestra conocida con SQL independiente; E2E y commit.

## Task 17: Validación del prototipo, despliegue y entrega

**Files:** actualizar .github/workflows/ci.yml, README.md, .env.example, docs/release-checklist.md y docs/user-guide.md; agregar flujos E2E integrales y seeds ficticios de nuevos dominios.
**Interfaces:** check reproducible por commit; matriz requisito → prueba → URL/estado; rollout de migración/adaptador/flags definido por entorno.
**Depends on:** tareas 1–16; habilitaciones externas para el Hito B.

- [ ] Ajustar CI a npm ci y comprobaciones sin autoeditar/empujar fuentes, con permisos mínimos; cubrir ramas de trabajo y PR. Usar el mismo commit y lockfile en pruebas/despliegue.
- [ ] Ejecutar npm run lint, npm run format:check, npm run typecheck, npm run test:unit, npm run test:integration, npm run test:e2e y npm run build. Anotar comando, commit y resultado real; no reutilizar resultados de PR anteriores.
- [ ] Aplicar migraciones primero en Preview y probar compatibilidad/datos. Preparar y probar recuperación de respaldo antes de migración productiva; no prometer restauración no comprobada.
- [ ] Revisión Impeccable audit/harden/adapt: una ronda conjunta desktop/mobile/TV, corregir lote y confirmar una vez. Comparar con Figma y reutilizar identidad; ejecutar detector sobre archivos UI cambiados.
- [ ] Demostrar alojamiento con consentimiento/pago, acceso por correo, servicios/restaurante, eventos/bloqueos, check-in/out, limpieza, ocupación, exportación y totales. Modo DEMO explícito si el banco sigue pendiente; no marcarlo como Macro validado.
- [ ] Publicar Hito A en Preview y registrar URL/commit/limitaciones. Compartir acceso autorizado al prototipo; no volver públicos datos de huéspedes.
- [ ] Para Hito B: confirmar producto/credenciales Macro, correos, R2, Trigger.dev, políticas, contenido inicial, horarios/cupos y reservas futuras a migrar. Verificar dominio y correo actuales antes de DNS.
- [ ] Aplicar migración productiva con rol migrador y preparar build productivo sin asignar dominios. Verificarlo sin cargar fixtures ni realizar cobros reales no autorizados; solicitar aprobación final de promoción/DNS.
- [ ] Publicar la versión validada, comprobar logs/correo/cobro autorizado y documentar rollback compatible con el esquema. Capacitación remota y guía; registrar aceptación contra alcance.

## Revisión del propio plan

- Datos: tareas 2–4,7–9,11–12; migración aditiva y RLS en cada una.
- Interfaz pública: tareas 2–4,9–11 y 15; UI administrativa/operativa: 4,7,10–14 y 16.
- Backend/integraciones: 1,3,5–8,11–17; cada función expuesta valida autorización en servidor.
- Pagos Macro y alta: 5–7; no se confunde documentación consultada con integración habilitada.
- Configuración y carga inicial: 4,7–10 y 17; no se dejan para después de declarar la entrega completa.
- Reportes: 14 y 16; usuarios, limpieza y permisos: 12 y 15.
- Consentimiento, datos de menores/extranjeros, concurrencia, enlaces de saldo y desconexión tienen pruebas explícitas.
- Pendientes del cliente: 2026-12-02-client-questions.md; diez segundos ya confirmado, elegibilidad de spa/cardio/cava aún abierta.

## Siguiente paso

Revisar esta propuesta y recoger las respuestas de negocio. Confirmado el diseño, implementar primero la tarea 1 y arrancar en paralelo la gestión comercial/técnica de Macro. La preparación de este plan no realiza esas gestiones ni publica cambios funcionales.
