# Plataforma completa Bahía Corral Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (ejecución nativa recomendada para esta secuencia acoplada) o superpowers:subagent-driven-development si Francisco elige delegación. Implementar tarea por tarea después de revisar y aprobar el diseño. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar el alcance funcional final en el repositorio canónico y una Preview verificable, priorizando pruebas del producto Macro elegido, antes de la habilitación real.
**Architecture:** Ampliar el monolito modular. Alojamiento conserva inventario por noches; servicios/restaurante usan intervalos y cupos; pagos comparten un objetivo financiero explícito; contenido editorial versionado consume los datos operativos.
**Tech Stack:** Next.js 16.1.7, React 19.2.3, Better Auth 1.7.28, TypeScript estricto, Tailwind 4, Neon/PostgreSQL, Drizzle, R2, Resend, Trigger.dev, Vitest, Testcontainers y Playwright; Node 22. Dependencias adicionales solo en sus tareas, con compatibilidad/licencia y lockfile verificados.
**Spec:** [Diseño vigente](../specs/2026-12-03-complete-platform-design.md).
**Context:** [Estado y decisiones del proyecto](../../project-context.md).
**Baseline:** main en `40130fd4861855c31d06414277f2344bf4e70222`, inspeccionado el 3/12/2026.
**Status:** primera entrega (tareas 1–4) implementada y verificada en PR #4, commit 5320cc2, run 168 (185/185 pruebas y controles de calidad). Tareas 5–24 pendientes. Resend, políticas reales y revisión HTTP de Preview continúan como dependencias; este estado no acredita habilitación productiva.

## Global Constraints

- Una reserva de alojamiento ocupa una sola unidad física; web, reservas manuales y bloqueos comparten inventario.
- Hold de 10 minutos y hasta 5 adicionales solo para verificación iniciada; recuperar correo no renueva expires_at.
- No liberar asignaciones confirmadas ni un pago incierto por un temporizador del navegador.
- Seña inicial del 50% o pago total en alojamiento; experiencias contratables de spa/cava con seña 50% y saldo 50%. Cardio incluido no genera cobro.
- OWNER y STAFF pueden confirmar alojamiento sin seña, con motivo, responsable y fecha; la deuda se conserva.
- Menores de 4 años no pagan alojamiento y sí ocupan capacidad; desde 4 años integran ocupación tarifaria.
- Dinero en centavos enteros, bigint en dominio y cadenas decimales en JSON; sin float para importes.
- Precios, descuentos, condiciones y datos aceptados se conservan como snapshots históricos.
- Zona operativa America/Argentina/Salta; fechas de noches y timestamps de servicio mantienen su semántica.
- No cancelar reservas automáticamente por saldo impago.
- Aislamiento por tenant, RLS y FKs compuestas; permisos de caso de uso además de controles en UI.
- Roles existentes, sesiones administrativas de 30 días, invitaciones y MFA fuera del alcance.
- Producto en español; identificadores de código en inglés. Figma define apariencia, no reglas comerciales.
- Fotografías públicas y comprobantes privados comparten infraestructura, nunca permisos.
- Nuevos cobros usan una sola solución Macro elegida. Conservar proveedor e identificadores históricos de MP.
- El alcance incluye editor acotado del sitio, galerías, catálogo/reservas de servicios, carta/restaurante, promociones y gestión comercial de eventos. Las exclusiones antiguas contrarias quedaron reemplazadas.
- Conservar credenciales y PII fuera del repo, logs y datos de demostración.
- Migraciones separadas del build. La numeración 0006–0021 es una reserva propuesta contra el main inspeccionado: al ejecutar Task 1/2, verificar colisiones y actualizar este plan antes de crear archivos. Nunca renombrar una migración ya aplicada.
- Los identificadores/tipos compartidos se fijan en las Interfaces de su tarea. Modificar el contrato y sus consumidores juntos, sin reimplementar cálculos en UI.
- Cada tarea registra sus evidencias y hace un commit revisable; no marcar funciones listas desde presencia de archivos o de una pantalla.

## Review Focus

1. **Cobros tardíos, parciales y mixtos después del hold:** Tasks 11, 13 y 14 prueban idempotencia, excedentes y que el inventario confirmado no se libera.
2. **Último cupo/intervalos y bloqueo de varios recursos:** Tasks 9 y 10 prueban concurrencia y rollback completo; no sumar intervalos que nunca coinciden.
3. **Borradores/restauración concurrente e imagen privada:** Tasks 5 y 17 prueban conflictos, historial/retención y publicación exclusivamente autorizada.
4. **Cambio de fecha y reintento de recordatorio:** Task 14 prueba versión, deuda al ejecutar y entrega única con confirmación excepcional.
5. **Datos históricos/tenant/export y unidad nueva en exclusividad:** Tasks 3, 6, 10 y 20 prueban que no se inventen datos, no se filtre información y no quede fuera inventario nuevo.

## Mapa de módulos y entregas

| Grupo | Tareas | Resultado |
| --- | --- | --- |
| Base y confianza | 1–4 | CI/migraciones reproducibles, correo, datos y consentimiento |
| Contenido operativo | 5–9 | Imágenes, alojamientos, promociones, catálogo y disponibilidad de servicios |
| Operación comercial | 10–14 | Eventos, registro financiero, proveedor, pruebas Macro y comunicaciones |
| Experiencia completa | 15–17 | Carta, reservas de experiencias/restaurante y editor de Sitio web |
| Recepción y control | 18–22 | Limpieza, calendario, alojados/exportación, cuenta opcional y totales |
| Entrega | 23–24 | Preview probada y habilitación real posterior |

Secuencia objetivo dentro del mes contractual desde el inicio efectivo: base/archivos/políticas en la primera semana; módulos operativos y registro financiero en la segunda; flujos públicos/editor/recepción en la tercera; validación/carga/entrega en la cuarta. El alta Macro arranca como dependencia externa al principio. No es una estimación de horas ni una fecha adicional: si una respuesta/configuración bloquea la verificación, se registra su efecto antes de prometer el hito.

No esperar Macro para trabajar tareas independientes. Tampoco dar por validado el pago sin acceso/prueba del producto elegido. La consulta de Francisco sobre pruebas no seleccionó un producto ni proporcionó credenciales.

## Contratos y migraciones

- Rutas Next delegan a Application; Domain no importa proveedores/framework/BD.
- Nuevas tablas de tenant: RLS/FORCE RLS y claves compuestas; pruebas con runtime sin privilegios migradores.
- Reutilizar `TenantContext`, `TenantTx`, `runTenantTx`, `resultRows`, `AdminActor` y la auditoría existentes.
- No sustituir la reserva de alojamiento por una entidad universal. `PaymentTarget` comparte el registro de dinero, no el inventario.
- El runner actual enumera archivos SQL; cada tarea con migración registra su archivo y checksum en el mecanismo de Task 1.
- Casos nuevos de conflicto/permiso de HTTP deben tener códigos estables y tests; no depender de que una expresión regular del mensaje descubra un error nuevo.
- En cada prueba de abajo, preparar fixtures siguiendo Testcontainers y los tests existentes. Los snippets fijan la aserción crítica, no reemplazan el test completo ni autorizan fixtures en Vercel.

## Task 1: Base reproducible, CI y migraciones

**Files:**
- Crear: `tests/integration/migration-runner.test.ts`.
- Modificar: `.github/workflows/ci.yml`, `scripts/migrate.ts`, `package-lock.json`.
- Test: `tests/integration/migration-runner.test.ts`.

**Interfaces:** Mantener DATABASE_MIGRATION_URL y db:migrate. Añadir registro de migraciones con nombre/checksum aplicado y ejecución transaccional; el runtime no obtiene permisos migradores.
**Depends on:** ninguna.

- [x] **Step 1 — RED / caso observable:** Preparar PostgreSQL descartable: aplicar 0001–0005 dos veces sin duplicar datos; hacer fallar una migración de prueba y comprobar rollback/ausencia en el registro; rechazar checksum alterado de una migración aplicada.

```ts
expect(secondRun.applied).toEqual([]); expect(failedMigration.wasRecorded).toBe(false);
```

- [x] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/migration-runner.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [x] **Step 3 — Datos y regla de negocio:** Registrar la base idempotente existente de manera verificable, bloquear ejecuciones concurrentes del migrador y no volver a aplicar SQL nuevo ya registrado. Mantener archivos aplicados inmutables. Reservar numeración después de conciliar el 0006 local.
- [x] **Step 4 — Integración y experiencia:** Cambiar CI a npm ci y comprobaciones sin lint:fix/format ni git push; permisos contents:read. Cubrir PR, main y ramas funcionales; conservar PostgreSQL/E2E de prueba y validar sobre el mismo commit. No instalar ni desplegar desde esta documentación.
- [x] **Step 5 — Verificar la entrega:** npm run check; npm run test:integration; revisar ejecución CI y que no deje cambios automáticos en fuentes. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [x] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 2: Recuperación de reservas solo por correo

**Files:**
- Crear: `drizzle/0006-guest-email-access.sql`, `src/modules/guests/application/email-access.ts`, `src/modules/guests/application/recover-email-checkout.ts`, `src/infrastructure/http/guest-cookie.ts`, `src/app/api/public/checkout/recover/route.ts`, `src/app/api/public/guest/logout/route.ts`, `tests/integration/email-recovery.test.ts`, `tests/e2e/email-recovery.spec.ts`.
- Modificar: `src/modules/guests/ui/otp-access.tsx`, `src/app/mis-reservas/page.tsx`, `src/app/api/public/otp/request/route.ts`, `src/app/api/public/otp/verify/route.ts`, `src/modules/reservations/application/attach-guest.ts`, `src/modules/reservations/ui/booking-form.tsx`, `scripts/migrate.ts`.
- Test: `tests/integration/email-recovery.test.ts`, `tests/e2e/email-recovery.spec.ts`.

**Interfaces:** Revisar el paquete recovery-review-20261201 antes de importar. requestEmailOtp(email,intent), verifyEmailOtp(email,challengeId,code), getVerifiedGuestEmail(token), recoverEmailCheckout(token) y cierre revocable; mantener endpoints antiguos compatibles.
**Depends on:** Task 1.

- [x] **Step 1 — RED / caso observable:** Correo sin referencia, OTP de 6 dígitos/5 minutos/3 intentos, reenvío 30 s y 5/h por correo, sesión 24 h tenant/correo, logout y ausencia de enumeración. Recuperar checkout rota secreto sin ampliar expires_at ni abrir otra reserva.

```ts
expect(recovered.expiresAt).toBe(original.expiresAt); expect(oldTokenHasAccess).toBe(false);
```

- [x] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/email-recovery.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [x] **Step 3 — Datos y regla de negocio:** Comparar los 19 archivos locales con el commit base y revisar la migración completa, incluido RLS/grants. Integrar cambios compatibles sin sobreescribir contador/expiración ni arreglos posteriores. Si no está disponible el paquete, reconstruir desde el contrato/documento recuperado; no afirmar un cherry-pick inexistente.
- [x] **Step 4 — Integración y experiencia:** Mostrar correo → código → reservas propias; preservar sesión verificada si falla la recuperación posterior. Mantener el hold original y el mensaje de vencimiento; nunca activar el fixture de email fuera de CI.
- [x] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/email-recovery.spec.ts; npm run test:unit; migrar dos veces la base descartable. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [x] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 3: Datos completos y ocupantes de la estadía

**Files:**
- Crear: `drizzle/0007-guest-profiles.sql`, `src/modules/guests/domain/guest-profile.ts`, `src/modules/guests/application/reservation-occupants.ts`, `src/modules/guests/ui/guest-profile-fields.tsx`, `tests/integration/guest-profiles.test.ts`, `tests/e2e/guest-profiles.spec.ts`.
- Modificar: `src/modules/guests/domain/guest-contact.ts`, `src/modules/guests/application/manage-guests.ts`, `src/modules/reservations/application/attach-guest.ts`, `src/modules/reservations/ui/booking-form.tsx`, `src/modules/admin/ui/contact-managers.tsx`, `src/app/api/admin/guests/route.ts`, `src/app/api/admin/reservations/[id]/route.ts`.
- Test: `tests/integration/guest-profiles.test.ts`, `tests/e2e/guest-profiles.spec.ts`.

**Interfaces:** GuestProfileInput = firstName,lastName,documentType,documentNumber,address,nationality,province,country,email,phone. saveReservationOccupants(actor,reservationId,occupants): Promise<void>; cada ocupante tiene rol y snapshot por estadía.
**Depends on:** Task 2.

- [x] **Step 1 — RED / caso observable:** Nuevo titular completo; documento alfanumérico extranjero; menor/acompañante sin correo; perfil histórico incompleto; editar perfil no cambia otra estadía. Probar reserva de otro tenant y titular no alojado.

```ts
expect(otherStay.occupants[0].snapshot).toEqual(originalSnapshot); expect(companion.email).toBeNull();
```

- [x] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/guest-profiles.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [x] **Step 3 — Datos y regla de negocio:** Añadir columnas y reservation_occupants con FKs compuestas/RLS. No convertir documentos a número ni completar históricos con datos inventados. Validación compartida; completar menores/extranjeros según definición del cliente antes de habilitar la exigencia correspondiente.
- [x] **Step 4 — Integración y experiencia:** Extraer campos del booking-form a un componente claro; requeridos con ValidatedLabel y error junto al control. Administración completa el grupo que realmente se aloja, separado del titular/contacto.
- [x] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/guest-profiles.spec.ts; npm run typecheck; regresión de checkout/alta manual. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [x] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 4: Políticas versionadas y paso obligatorio de consentimiento

**Files:**
- Crear: `drizzle/0008-policies.sql`, `src/modules/policies/domain/consent.ts`, `src/modules/policies/application/get-policies.ts`, `src/modules/policies/application/accept-policies.ts`, `src/modules/policies/ui/policies-step.tsx`, `src/app/api/public/checkout/consent/route.ts`, `tests/integration/consent.test.ts`, `tests/e2e/consent.spec.ts`, `src/modules/policies/application/manage-policies.ts`, `src/modules/policies/ui/policies-manager.tsx`, `src/app/admin/(protected)/politicas/page.tsx`, `src/app/api/admin/policies/route.ts`.
- Modificar: `src/modules/reservations/ui/booking-form.tsx`, `src/modules/availability/application/checkout-session.ts`, `src/modules/availability/application/holds.ts`, `src/modules/payments/application/create-payment-request.ts`, `src/app/terminos-y-condiciones/page.tsx`, `src/modules/admin/ui/admin-navigation.tsx`, `src/modules/identity-access/domain/permissions.ts`.
- Test: `tests/integration/consent.test.ts`, `tests/e2e/consent.spec.ts`.

**Interfaces:** getPublishedPolicies(tenantId); acceptReservationPolicies(ctx,{checkoutToken,policyVersionId,accepted:true}); assertInitialPaymentConsent(tx,reservationId). Step añade POLICIES entre CONTACT y PAYMENT. Las reglas puras sirven después a service_consents. publishPolicyVersion(actor,{expectedPublishedVersionId,text}) conserva cada versión y requiere policies:manage.
**Depends on:** Task 2, Task 3.

- [x] **Step 1 — RED / caso observable:** Casilla falsa/ausente, versión ajena, pago por HTTP directo, recuperación sin aceptar y política publicada después de cotizar. Un histórico no recibe una aceptación inventada ni se le reescriben sus condiciones.

```ts
expect(paymentWithoutConsent.status).toBe(409); expect(legacy.acceptedAt).toBeNull();
```

- [x] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/consent.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [x] **Step 3 — Datos y regla de negocio:** Persistir versiones/texto inmutables y evidencia con hora de servidor. El hash adicional del texto quedó registrado como menor diferido en la revisión; no sustituye la versión ni su cuerpo. Fijar versión al cotizar. Distinguir LEGACY_NOT_CAPTURED; no usar terms_version='v1' como prueba. Exigir aceptación para iniciar nuevas reservas web; no convertir el cobro de un saldo histórico en aceptación retroactiva de términos nuevos.
- [x] **Step 4 — Integración y experiencia:** Paso explícito antes del pago con casilla desmarcada, resumen de condiciones y bloqueo del avance. Restaurar el paso correcto al recuperar. Añadir administración versionada de políticas con borrador/publicación autorizada, separada de Sitio web; solo OWNER/PLATFORM_ADMIN publican por defecto. Los históricos no adquieren aceptación retroactiva al pagar un saldo.
- [x] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/consent.spec.ts; regresión de recuperación y confirmación manual sin seña. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [x] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

La migración `0009-foundation-safety.sql` completa las correcciones de las tareas 1–4 (identidad por reserva, revisión de ocupantes y borrador de políticas). Las numeraciones posteriores eran reservadas, no aplicadas, y se desplazan una posición. Ver el registro de ejecución.

## Task 5: Carga segura de imágenes públicas y separación de comprobantes

**Files:**
- Crear: `drizzle/0010-public-media.sql`, `src/modules/media/domain/public-image.ts`, `src/modules/media/application/public-images.ts`, `src/modules/media/ui/image-uploader.tsx`, `src/infrastructure/storage/image-processor.ts`, `src/app/api/admin/public-media/route.ts`, `src/app/api/admin/public-media/[id]/complete/route.ts`, `tests/unit/public-images.test.ts`, `tests/integration/public-media.test.ts`.
- Modificar: `src/infrastructure/storage/storage-port.ts`, `src/infrastructure/storage/storage-validation.ts`, `src/modules/identity-access/domain/permissions.ts`, `package.json`, `package-lock.json`, `.env.example`, `next.config.ts`.
- Test: `tests/unit/public-images.test.ts`, `tests/integration/public-media.test.ts`.

**Interfaces:** createPublicImageUpload(actor,input): Promise<{assetId,uploadUrl}>; completePublicImageUpload(actor,assetId): Promise<PublicImage>. PublicImage = id,url,width,height,contentType; procesador consume Uint8Array y devuelve WebP validado. Extender StoragePort con put(input: FileLocation & {contentType:string;body:Uint8Array}):Promise<void> para escribir únicamente el resultado normalizado desde el servidor.
**Depends on:** Task 1.

- [ ] **Step 1 — RED / caso observable:** Bytes/firma/MIME discordantes, 8.000.001 bytes, píxeles excesivos, asset ajeno, archivo privado y finalización duplicada. Un recibo PDF no puede enlazarse como portada ni promoverse con public:true.

```ts
expect(receiptAsCover.status).toBe(409); expect(completed.id).toBe(repeatedCompletion.id);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/public-images.test.ts tests/integration/public-media.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Staging privado, comprobación real y sharp con límites del diseño, orientación y salida de ancho máximo 1920 sin ampliar. Guardar objeto final con clave inmutable; no disco efímero. Reutilizar/adaptar StoragePort, incluyendo escritura del resultado y permisos acotados. Fijar dependencia compatible Node 22.
- [ ] **Step 4 — Integración y experiencia:** Uploader reutilizable con progreso/error/reintento y alt. Usar media:manage; conservar endpoint de evidencia con payments:register y acceso privado. No borrar binarios referenciados por versiones publicadas/recuperables. Configurar next/image para el host/ruta pública aprobados de R2; no permitir hosts arbitrarios ni URLs privadas como imágenes públicas.
- [ ] **Step 5 — Verificar la entrega:** Prueba real de upload/lectura de una imagen ficticia en R2 de Preview; comprobar que una sesión sin permiso no descarga comprobantes. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 6: Alojamientos y galerías desde una fuente operativa

**Files:**
- Crear: `drizzle/0011-accommodation-galleries.sql`, `src/modules/accommodations/application/manage-unit-media.ts`, `src/modules/accommodations/application/get-public-units.ts`, `tests/integration/accommodation-content.test.ts`, `tests/e2e/accommodation-content.spec.ts`.
- Modificar: `src/modules/accommodations/application/manage-units.ts`, `src/modules/accommodations/ui/unit-catalog.tsx`, `src/modules/accommodations/ui/accommodation-gallery.tsx`, `src/modules/admin/ui/accommodation-manager.tsx`, `src/app/alojamientos/[slug]/page.tsx`, `src/app/alojamientos/page.tsx`, `src/app/api/public/units/route.ts`, `scripts/migrate.ts`, `scripts/seed.ts`.
- Test: `tests/integration/accommodation-content.test.ts`, `tests/e2e/accommodation-content.spec.ts`.

**Interfaces:** saveUnitMedia(actor,unitId,photos); listPublishedUnits(tenantId); getPublishedUnitDetails(tenantId,slug). Fotos ordenadas con assetId,position,alt,isPrimary; equipamiento/condiciones se administran en la misma unidad.
**Depends on:** Task 3, Task 5.

- [ ] **Step 1 — RED / caso observable:** Agregar/reordenar/reemplazar/retirar, cero fotos, una principal si hay fotos, asset ajeno, unidad no publicada y séptima unidad visible. Datos/precio público coinciden con BD; una tarifa editada no cambia una reserva aceptada.

```ts
expect(publicGallery.map(p=>p.id)).toEqual(savedOrder); expect(publishedUnits).toHaveLength(7);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/accommodation-content.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Crear accommodation_photos y reutilizar assets validados. Retirar PUBLIC_UNITS como lectura autoritativa del catálogo/ficha; conservarlo solo como fuente de importación inicial si resulta útil. Importar imágenes aprobadas y condiciones del cliente sin duplicar tarifas.
- [ ] **Step 4 — Integración y experiencia:** Galería, principal y alt dentro del administrador existente de alojamientos. Reflejar cambios en catálogo/ficha; desayuno 08:00–10:00 y limpieza desde tres noches en ficha/confirmación.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/accommodation-content.spec.ts; comparar desktop/móvil con Figma; verificar consulta de precio por ocupación. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 7: Descuentos y promociones de alojamiento con snapshot

**Files:**
- Crear: `drizzle/0012-pricing-promotions.sql`, `src/modules/pricing/domain/promotions.ts`, `src/modules/pricing/application/manage-promotions.ts`, `src/modules/pricing/ui/promotions-manager.tsx`, `src/app/api/admin/promotions/route.ts`, `tests/unit/promotions.test.ts`, `tests/integration/promotions.test.ts`.
- Modificar: `src/modules/pricing/domain/pricing-engine.ts`, `src/modules/pricing/application/get-quote.ts`, `src/modules/admin/ui/rates-table.tsx`, `src/app/admin/(protected)/tarifas/page.tsx`, `scripts/migrate.ts`.
- Test: `tests/unit/promotions.test.ts`, `tests/integration/promotions.test.ts`.

**Interfaces:** Promotion = id,version,unitId,validFrom,validTo,kind:'PERCENT'|'FIXED',value,active. applyNightPromotion(baseCents,promotion): bigint. QuoteInput incorpora promociones; NightPrice guarda base/discount/promotion/importe final.
**Depends on:** Task 6.

- [ ] **Step 1 — RED / caso observable:** Una noche ARS 140.000 con 10% queda ARS 126.000 y seña ARS 63.000. Probar fechas [desde,hasta), descuento inválido, superposición y cambios que no reescriben snapshots.

```ts
expect(quote.totalCents).toBe(12600000n); expect(quote.depositCents).toBe(6300000n);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/promotions.test.ts tests/integration/promotions.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Implementar propuesta por noche/no acumulable solo después de ratificar esa semántica. Rechazar conflicto para misma unidad/período. No introducir cupones ni campañas. Un total cero no llama al proveedor; su confirmación queda en la excepción administrativa existente con motivo.
- [ ] **Step 4 — Integración y experiencia:** Configurar importe/porcentaje/vigencia desde tarifas y mostrar el total final antes de aceptar/pagar. Identificar la promoción aplicada en la cotización sin modificar precios anteriores.
- [ ] **Step 5 — Verificar la entrega:** Regresión pricing-engine/rate-bands; E2E de cotización con promoción y edición posterior; permisos pricing:write. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 8: Catálogo de servicios y condiciones incluidas

**Files:**
- Crear: `drizzle/0013-service-catalog.sql`, `src/modules/service-bookings/domain/service.ts`, `src/modules/service-bookings/application/manage-services.ts`, `src/modules/service-bookings/application/get-public-services.ts`, `src/modules/service-bookings/ui/service-settings.tsx`, `src/app/admin/(protected)/servicios/page.tsx`, `src/app/api/admin/services/route.ts`, `src/app/api/public/services/route.ts`, `tests/integration/service-catalog.test.ts`.
- Modificar: `src/modules/admin/ui/admin-navigation.tsx`, `src/modules/identity-access/domain/permissions.ts`, `src/app/experiencias/page.tsx`, `scripts/seed.ts`, `scripts/migrate.ts`.
- Test: `tests/integration/service-catalog.test.ts`.

**Interfaces:** ServiceInput incluye kind:MASSAGE|IMMERSION|SPA_CIRCUIT|CARDIO|CAVA|RESTAURANT, name,slug,description,images,priceCents,priceBasis:PER_PERSON|PER_BOOKING,paymentMode:DEPOSIT|NONE,depositPercentage,includedWith:('STAY'|'SPA_CIRCUIT')[],durationMinutes,minParticipants,maxParticipants,minimumChargeCents,published,active,resourceId. saveService(actor,input,id?); getPublicServices(tenantId) devuelve requiresPayment derivado del modo, no de un booleano del navegador. En el mismo caso de uso, saveServiceSchedule(actor,{resourceId,weekday,startsAtLocal,endsAtLocal,slotIntervalMinutes,capacity,validFrom,validTo?}) administra ventanas en la zona del complejo; validar límites, solapamientos y cupos compartidos.
**Depends on:** Task 5.

- [ ] **Step 1 — RED / caso observable:** Alta/edición/desactivación preserva historial; publicación usa imágenes validadas; cava 4–15 y mínimo 10000000 centavos; cardio incluido sin cargo; circuito de 150 minutos conjunto. Ventanas inválidas o contradictorias se rechazan; editar horarios no cancela reservas existentes ni libera sus asignaciones.

```ts
expect(cava.minimumChargeCents).toBe(10000000n); expect(includedCardio.requiresPayment).toBe(false);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/service-catalog.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Crear catálogo/recursos, sin reserva genérica de cabaña ficticia. Separar precio actual de snapshot aceptado. Datos iniciales suministrados; servicios incluidos y de pago diferenciados. Horarios/cupos reales necesitan respuesta del cliente. Crear restaurante como recurso/servicio sin cobro de consumo y máximo 150. Cardio usa NONE; validar vínculo/entitlement de alojamiento o circuito por tenant/identidad cuando opere con reserva. Servicio pago usa DEPOSIT, 50% inicial. Catálogo guarda la base del precio (por persona o contratación), sin duplicarla en el CMS.
- [ ] **Step 4 — Integración y experiencia:** Administración de nombre, descripción, fotos/principal, precios, duración, horarios/turnos, cupos y acceso; publicar/despublicar y desactivar. Experiencias pública lee los mismos datos; no trasladar platos a este módulo.
- [ ] **Step 5 — Verificar la entrega:** Integración RLS/permisos services:manage, ventanas de agenda y lectura pública solo publicada; recorrido de alta/editar precio/desactivar sin perder una referencia histórica. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 9: Disponibilidad por intervalos y reservas de servicios

**Files:**
- Crear: `drizzle/0014-service-bookings.sql`, `src/modules/service-bookings/domain/capacity.ts`, `src/modules/service-bookings/application/search-slots.ts`, `src/modules/service-bookings/application/reserve-service.ts`, `src/modules/service-bookings/application/modify-service-booking.ts`, `src/modules/service-bookings/application/manage-blocks.ts`, `tests/unit/service-capacity.test.ts`, `tests/integration/service-capacity.test.ts`.
- Modificar: `scripts/migrate.ts`.
- Test: `tests/unit/service-capacity.test.ts`, `tests/integration/service-capacity.test.ts`.

**Interfaces:** searchServiceSlots(tenantId,{serviceId,date,partySize}); reserveService(ctx,{serviceId,startsAt,partySize,contact,origin,idempotencyKey}); modifyServiceBooking(actor,id,input); cancelServiceBooking(actor,id,reason); assertIntervalCapacity({capacity,candidate,allocations,blocks}):void.
**Depends on:** Task 4, Task 8.

- [ ] **Step 1 — RED / caso observable:** Dos reservas por últimas plazas, servicios distintos en mismo recurso, capacidad por subintervalos y cambio de fecha conflictivo. Intervalos que terminan a las 11 permiten otro a las 11; cava fuera de 4–15 falla. Una asignación confirmada de fixture conserva su snapshot si cambia el catálogo; las carreras con cobros reales del módulo se completan en Tasks 11/16.

```ts
expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1); expect(activeAllocationAfterFailedMove).toEqual(originalAllocation);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/service-capacity.test.ts tests/integration/service-capacity.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Tablas de reservas/asignaciones/bloqueos, snapshots y service_consents. Serializar por recurso/días en orden y usar barrido de capacidad [inicio,fin). Turnos variables sin imponer una granularidad no acordada. Reserva paga retiene cupo con vencimiento; incierta/confirmada no se libera por temporizador. Cotización: total=max(precio por persona × participantes o precio por contratación, mínimo de apertura); seña redondeada con la misma regla entera del alojamiento. NONE produce cero cobros; no generar payment_request de importe cero. Cava inicial 4×2500000=10000000 centavos y depósito 5000000.
- [ ] **Step 4 — Integración y experiencia:** Exponer casos de uso del módulo para web/manual y futuras rutas de Task 16. Esta entrega prueba inventario, snapshots y estados sin llamar funciones futuras de pagos; Tasks 11/16 conectan cobros, conciliación y la modificación de reservas pagadas. Cotización nueva por cambio de servicio/participantes requiere confirmación administrativa explícita; conservar precio/asignación anterior hasta el commit y pagos sobre el mismo objetivo.
- [ ] **Step 5 — Verificar la entrega:** PostgreSQL real para carreras, rollback completo, límites de 150 del recurso restaurante, RLS y cambio de capacidad por debajo de lo comprometido. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 10: Eventos, presupuestos y bloqueos comerciales

**Files:**
- Crear: `drizzle/0015-commercial-events.sql`, `src/modules/event-inquiries/application/manage-events.ts`, `src/modules/event-inquiries/application/manage-event-quotes.ts`, `src/modules/event-inquiries/application/manage-event-blocks.ts`, `src/modules/event-inquiries/ui/event-manager.tsx`, `tests/integration/event-quotes.test.ts`, `tests/integration/event-blocks.test.ts`, `tests/e2e/events.spec.ts`.
- Modificar: `src/modules/event-inquiries/application/manage-inquiries.ts`, `src/modules/events/ui/event-inquiry-form.tsx`, `src/app/admin/(protected)/eventos/page.tsx`, `src/app/api/admin/events/route.ts`, `src/app/api/public/events/route.ts`, `src/app/api/admin/blocks/route.ts`, `src/modules/accommodations/application/manage-units.ts`, `scripts/migrate.ts`.
- Test: `tests/integration/event-quotes.test.ts`, `tests/integration/event-blocks.test.ts`, `tests/e2e/events.spec.ts`.

**Interfaces:** EventInquiryInput añade horarios/espacios/alojamiento/exclusividad/gastronomía. saveEventQuote(actor,input); acceptEventQuote(actor,{eventId,quoteRevisionId,expectedCurrentRevisionId,reason}); confirmEventWithBlocks(actor,eventId,selection); cancelEvent(actor,eventId,reason).
**Depends on:** Task 6, Task 9.

- [ ] **Step 1 — RED / caso observable:** Consulta sin bloqueo; enviar borrador no altera importe vigente; aceptar revisión sí. Evento no exclusivo conserva unidades ajenas; selección múltiple en conflicto no bloquea parcialmente. Séptima unidad nueva hereda exclusividades futuras.

```ts
expect(amountBeforeAcceptance).toBe(originalAmount); expect(blocksAfterConflict).toEqual(previousBlocks);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/event-quotes.test.ts tests/integration/event-blocks.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** events/event_quotes/event_blocks separados del lead. Presupuesto vigente mediante acción explícita y revisión esperada; confirmar evento valida todos los recursos atómicamente. No inferir noches a partir de horas. Cancelación libera solo sus bloques y conserva cotizaciones/cobros.
- [ ] **Step 4 — Integración y experiencia:** Formulario público completo y administración de presupuesto/condiciones/estados y espacios. Los pagos se conectan en Task 11; no cotizador automático, checkout público de eventos ni firma electrónica.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/events.spec.ts; conflictos de restaurante/servicios/cabañas, eventos nocturnos con fecha final explícita y permisos events:manage. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 11: Registro financiero común para alojamiento, servicios y eventos

**Files:**
- Crear: `drizzle/0016-payment-targets.sql`, `src/modules/payments/domain/payment-target.ts`, `src/modules/payments/application/payment-target-store.ts`, `src/modules/payments/application/payment-totals.ts`, `src/modules/payments/application/payment-adjustments.ts`, `tests/integration/payment-targets.test.ts`.
- Modificar: `src/modules/payments/application/register-manual-payment.ts`, `src/modules/payments/application/create-payment-request.ts`, `src/modules/payments/application/reconcile-order.ts`, `src/modules/admin/ui/manual-payment-form.tsx`, `src/app/api/admin/payments/route.ts`, `src/modules/reservations/application/modify-reservation.ts`, `scripts/migrate.ts`.
- Test: `tests/integration/payment-targets.test.ts`.

**Interfaces:** PaymentTarget discriminado ACCOMMODATION|SERVICE|EVENT, id:string. getPaymentTotals(ctx,target) devuelve grossPaidCents,refundedCents,netPaidCents,outstandingCents,excessCents. withPaymentTargetTx(ctx,target,work) bloquea el objetivo; manuales aceptan target y fecha/referencia/motivo. ManualPaymentInput = target,amountCents:bigint,method:TRANSFER|CASH|DEBIT|CREDIT,paidAt:string,reference?,idempotencyKey,reason?. Todos los importes HTTP se serializan como cadenas decimales.
**Depends on:** Task 9, Task 10.

- [ ] **Step 1 — RED / caso observable:** Pago a servicio/evento sin cabaña ficticia; registro viejo sigue accesible; exactamente un target y FKs tenant. Pagado 100000 centavos, reintegrado 20000 centavos => neto 80000. Revisar presupuesto a menor importe conserva cobro y muestra excedente, sin devolver dinero.

```ts
expect(totals.netPaidCents).toBe(80000n); expect(crossTenantTargetInsert).rejects.toBeDefined();
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/payment-targets.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Migrar referencias con exactamente un destino; payment_requests solo alojamiento/servicios, quote_id obligatorio solo para alojamiento. Adaptar evidencias/reintegros/notificaciones sin perder identificadores. Orden común de locks: objetivo, solicitudes en orden estable, hold/asignación propios; no red durante transacción. Releer snapshot/deuda bajo lock.
- [ ] **Step 4 — Integración y experiencia:** Registrar pagos reales aunque exista checkout externo pendiente; marcar orden para conciliación e incidencia por excedente posterior. No bloquear el registro de dinero recibido ni fingir que invalidar un link local cancela al proveedor. Conectar pagos/saldos al evento con presupuesto vigente; vista de revisiones no cambia deuda por editar un borrador.
- [ ] **Step 5 — Verificar la entrega:** Integración de canales combinados/idempotencia/RLS, modificación administrativa con rollback de disponibilidad y regresiones de listados/detalle de alojamiento. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 12: Puerto de proveedor, activación y reintegros externos

**Files:**
- Crear: `drizzle/0017-feature-activation.sql`, `src/modules/payments/domain/payment-gateway.ts`, `src/modules/payments/integrations/gateway-factory.ts`, `src/infrastructure/features/tenant-features.ts`, `tests/unit/payment-routing.test.ts`, `tests/integration/payment-gates.test.ts`.
- Modificar: `src/modules/payments/application/create-payment-request.ts`, `src/modules/payments/application/reconcile-order.ts`, `src/modules/payments/application/expire-checkout-payments.ts`, `src/app/api/public/checkout/pay/route.ts`, `src/app/api/admin/refunds/route.ts`, `src/modules/payments/ui/refund-panel.tsx`, `src/modules/identity-access/domain/permissions.ts`, `.env.example`, `scripts/migrate.ts`.
- Test: `tests/unit/payment-routing.test.ts`, `tests/integration/payment-gates.test.ts`.

**Interfaces:** PaymentGateway.createCheckout(input):Promise<GatewayCheckout>; getOrder(providerOrderId):Promise<VerifiedPaymentOrder>. createTargetPaymentRequest(ctx,{target:OnlinePaymentTarget,purpose,access}) mantiene wrapper createPaymentRequest para alojamiento. isFeatureEnabled/requireFeature cruzan entorno/tenant en servidor. GatewayCheckoutInput = idempotencyKey,reference,email,description,amountCents:bigint,currency:'ARS',expiresAt:string; GatewayCheckout = providerOrderId,checkoutUrl,expiresAt?:string; VerifiedPaymentOrder = provider,providerOrderId,status:APPROVED|REJECTED|PENDING|UNKNOWN,amountCents:bigint,currency:'ARS',rawStatus?:string.
**Depends on:** Task 4, Task 11.

- [ ] **Step 1 — RED / caso observable:** Endpoint directo con flag apagado falla; target EVENT no permite checkout; callback antiguo MP mantiene su proveedor; intento de ejecutar devolución falla también para OWNER. Producción rechaza sandbox y simuladores.

```ts
expect(eventCheckout.status).toBe(403); expect(executeRefund.status).toBe(403);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/payment-routing.test.ts tests/integration/payment-gates.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Desacoplar el dominio sin cambiar identificadores históricos. Desactivar nuevas ejecuciones de devolución en UI/servidor; conservar lectura y conciliación de operaciones ya iniciadas. Nuevas capacidades cerradas en producción hasta habilitación; no crear abstracciones de planes SaaS.
- [ ] **Step 4 — Integración y experiencia:** Presentar Banco Macro para nuevos cobros cuando esté configurado, o estado pendiente veraz. Preservar detalles históricos del proveedor sin ofrecer dos pasarelas al huésped. No desplegar un adaptador DEMO sin autorización explícita.
- [ ] **Step 5 — Verificar la entrega:** Regresión de checkout y devoluciones históricas; matriz de permisos/flags, inputs alterados y selección de proveedor únicamente en servidor. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 13: Integración y validación del sandbox Macro seleccionado

**Files:**
- Crear: `src/modules/payments/integrations/macro.ts`, `src/app/api/webhooks/macro/route.ts`, `tests/unit/macro-gateway.test.ts`, `tests/integration/macro-payments.test.ts`, `docs/payments-macro.md`.
- Modificar: `src/modules/payments/integrations/gateway-factory.ts`, `src/modules/payments/application/reconcile-order.ts`, `src/modules/reservations/ui/booking-form.tsx`, `.env.example`.
- Test: `tests/unit/macro-gateway.test.ts`, `tests/integration/macro-payments.test.ts`.

**Interfaces:** createMacroGateway():PaymentGateway; applyVerifiedPayment(ctx,requestId,order):Promise<PaymentApplicationResult>. Orden conserva proveedor, id externo, requestId, amountCents, currency y objetivo. PaymentApplicationResult = {applied:boolean,incident:'OVERPAYMENT'|'LATE_PAYMENT'|null}. Las respuestas del proveedor se normalizan antes de tocar el registro financiero.
**Depends on:** Task 12.

- [ ] **Step 1 — RED / caso observable:** Aprobado/rechazado/pendiente, creación incierta, notificación repetida/desordenada, importe/moneda distintos, retorno falso y aprobación tras cancelación. Una orden cobrable previa y cobro manual posterior registran un eventual excedente exactamente una vez.

```ts
expect(paymentsForExternalId).toHaveLength(1); expect(cancelledReservation.status).toBe('CANCELLED');
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/macro-gateway.test.ts tests/integration/macro-payments.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Antes de implementar contra red, obtener producto y credenciales de pruebas. viüMi documenta development/production; no atribuir su API a Click de Pago. Verificar contrato, unidad monetaria, idempotencia/recuperación, notificaciones y caducidad. Callback solo dispara consulta autenticada de orden conocida; comparar importes/moneda. No inventar firma ni reenviar POST incierto a ciegas.
- [ ] **Step 4 — Integración y experiencia:** Redirect a checkout alojado; expiración dentro del tiempo restante del hold. Configuración sandbox aislada y rotulada; variables privadas sin valores en repo. Conservar referencias MP en conciliación histórica. Un estado no verificado nunca confirma reserva.
- [ ] **Step 5 — Verificar la entrega:** Pruebas autorizadas en sandbox desde Preview, incluyendo retorno/notificación real, con evidencia sin secretos. Si no hay credenciales, marcar bloqueada esta verificación y continuar tareas independientes; no declarar Macro probado. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 14: Saldo, avisos y solicitudes de cancelación/reintegro

**Files:**
- Crear: `drizzle/0018-balance-and-notifications.sql`, `src/modules/payments/application/create-balance-link.ts`, `src/modules/payments/application/record-external-refund.ts`, `src/modules/reservations/application/cancellation-requests.ts`, `src/app/api/public/balance/[token]/route.ts`, `src/app/api/public/cancellation-requests/route.ts`, `tests/integration/balance-and-notifications.test.ts`.
- Modificar: `src/infrastructure/jobs/outbox.ts`, `src/modules/reservations/application/confirm-reservation.ts`, `src/modules/payments/application/register-manual-payment.ts`, `src/modules/payments/application/reconcile-order.ts`, `src/app/arrepentimiento/page.tsx`, `src/modules/reservations/ui/reservation-details.tsx`, `scripts/migrate.ts`.
- Test: `tests/integration/balance-and-notifications.test.ts`.

**Interfaces:** createBalanceAccess(actor,target); resolveBalanceCheckout(token) calcula deuda vigente; scheduleTargetNotifications(tx,target); recordExternalRefund(actor,{paymentId,amountCents,executedAt,reference,reason}); requestCancellation(input).
**Depends on:** Task 4, Task 11, Task 12.

- [ ] **Step 1 — RED / caso observable:** Saldo días después del hold sin liberar alojamiento; pago completo antes del aviso; reprogramación y retry; una sola constancia. Seña sin pago por excepción también agenda; objetivo cancelado no genera deuda al registrar reintegro.

```ts
expect(confirmedAllocation.active).toBe(true); expect(confirmationDeliveries).toHaveLength(1);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/balance-and-notifications.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Acceso de saldo con autorización/vigencia propios. Recalcular deuda y aplicar la política del diseño para checkout externo viejo/pago manual. Reminders 48/24/12 relativos al ingreso o servicio; versionar jobs al cambiar fecha; releer deuda/estado al ejecutar. AT_CHECKIN y AT_START se normalizan a dueAt; BEFORE_24H solo al configurarse. Sin cancelación automática.
- [ ] **Step 4 — Integración y experiencia:** Formulario de arrepentimiento persistido y seguimiento; registro de importes solicitados/autorizados/ejecutados y evidencia privada de reintegro externo. Emails con importe, enlace, datos de estadía y condiciones, sin prometer envío si falla proveedor.
- [ ] **Step 5 — Verificar la entrega:** Integración para alojamiento/servicios, prueba de correo/scheduler con destinatario autorizado en Preview y enlace de saldo en sandbox tras Task 13. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 15: Carta gastronómica administrable

**Files:**
- Crear: `drizzle/0019-restaurant-menu.sql`, `src/modules/restaurant-menu/domain/menu.ts`, `src/modules/restaurant-menu/application/manage-menu.ts`, `src/modules/restaurant-menu/application/get-public-menu.ts`, `src/modules/restaurant-menu/ui/menu-manager.tsx`, `src/modules/restaurant-menu/ui/public-menu.tsx`, `src/app/carta/page.tsx`, `src/app/admin/(protected)/restaurante/carta/page.tsx`, `src/app/api/admin/menu/route.ts`, `src/app/api/public/menu/route.ts`, `tests/integration/restaurant-menu.test.ts`, `tests/e2e/restaurant-menu.spec.ts`.
- Modificar: `src/modules/admin/ui/admin-navigation.tsx`, `src/modules/identity-access/domain/permissions.ts`, `scripts/seed.ts`, `scripts/migrate.ts`.
- Test: `tests/integration/restaurant-menu.test.ts`, `tests/e2e/restaurant-menu.spec.ts`.

**Interfaces:** saveMenu(actor,input); saveMenuItem(actor,input,id?); getPublicMenu(tenantId). Menú, categoría y plato separados; precio en centavos, foto validada, visible y disponible distintos.
**Depends on:** Task 5, Task 8, Task 12.

- [ ] **Step 1 — RED / caso observable:** Menús Turista/Ejecutivo/a la Carta, categorías/orden, descripción/precio/foto, oculto/no disponible y rechazo sin menu:manage. Actualización pública coherente al guardar publicación.

```ts
expect(publicItems.some(i=>i.id===hiddenId)).toBe(false); expect(unavailableItem.available).toBe(false);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/restaurant-menu.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Persistir carta y medios, con RLS y consulta pública solo publicada. Carga inicial de material suministrado sin inventar platos/precios de oferta real ni imponer un tope eliminado del presupuesto.
- [ ] **Step 4 — Integración y experiencia:** Panel de carta y ruta estable /carta legible en celular. Integrar acceso desde Experiencias/restaurante sin convertir el menú en pedidos, carrito, stock o caja.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/restaurant-menu.spec.ts; estado vacío, nombres largos, imagen fallida y edición posterior sin cambio de código. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 16: Flujos públicos y administrativos de reserva de servicios/restaurante

**Files:**
- Crear: `src/modules/service-bookings/ui/service-booking-form.tsx`, `src/modules/service-bookings/ui/service-bookings-manager.tsx`, `src/app/servicios/[slug]/page.tsx`, `src/app/restaurante/reservar/page.tsx`, `src/app/admin/(protected)/restaurante/reservas/page.tsx`, `src/app/api/public/service-bookings/route.ts`, `src/app/api/admin/service-bookings/route.ts`, `tests/e2e/service-bookings.spec.ts`.
- Modificar: `src/app/experiencias/page.tsx`, `src/app/admin/(protected)/servicios/page.tsx`, `src/modules/admin/ui/admin-navigation.tsx`.
- Test: `tests/e2e/service-bookings.spec.ts`.

**Interfaces:** Los endpoints delegan a searchServiceSlots/reserveService/modifyServiceBooking/cancelServiceBooking y createTargetPaymentRequest. Origen WEB/MANUAL en el mismo inventario; responder conflicto 409 y no confiar en precio del navegador.
**Depends on:** Task 3, Task 4, Task 9, Task 11, Task 12, Task 15.

- [ ] **Step 1 — RED / caso observable:** Servicio → fecha/turno → participantes/contacto → políticas/pago cuando corresponda; restaurante con comensales/correo sin cobro de consumo; cardio incluido sin pago. Cambios de precio no alteran reserva existente y modificar una pagada requiere nueva cotización/confirmación explícitas.

```ts
await expect(page.getByText('Reserva confirmada')).toBeVisible(); expect(restaurantPaymentRequests).toHaveLength(0);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx playwright test tests/e2e/service-bookings.spec.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Conectar casos de uso y validación compartidos, con consentimiento de experiencias y expiración de cupo. No exigir alojamiento a una experiencia habilitada para visitantes; no habilitar acceso de cardio no definido.
- [ ] **Step 4 — Integración y experiencia:** Reutilizar controles/estados Figma, responsive y permisos. Administración crea/modifica/cancela reservas y registra cobros en su objetivo, con feedback de falta de cupo/servicio desactivado.
- [ ] **Step 5 — Verificar la entrega:** E2E de reserva pública y manual simultáneas, pagada, gratuita, cancelación, fecha conflictiva y recuperación de pago; sandbox depende de Task 13. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 17: Sitio web: borradores, preview, publicación y recuperación

**Files:**
- Crear: `drizzle/0020-site-content.sql`, `src/modules/site-content/domain/site-content.ts`, `src/modules/site-content/application/site-content.ts`, `src/modules/site-content/ui/site-content-editor.tsx`, `src/modules/site-content/ui/site-preview.tsx`, `src/app/admin/(protected)/sitio-web/page.tsx`, `src/app/admin/(protected)/sitio-web/vista-previa/[page]/page.tsx`, `src/app/api/admin/site-content/route.ts`, `tests/unit/site-content.test.ts`, `tests/integration/site-content.test.ts`, `tests/e2e/site-content.spec.ts`.
- Modificar: `src/app/page.tsx`, `src/app/nosotros/page.tsx`, `src/app/experiencias/page.tsx`, `src/app/eventos/page.tsx`, `src/app/contacto/page.tsx`, `src/modules/shared-ui/site-footer.tsx`, `src/modules/shared-ui/whatsapp-floating.tsx`, `src/modules/accommodations/ui/site-header.tsx`, `src/modules/admin/ui/admin-navigation.tsx`, `src/modules/identity-access/domain/permissions.ts`, `scripts/migrate.ts`.
- Test: `tests/unit/site-content.test.ts`, `tests/integration/site-content.test.ts`, `tests/e2e/site-content.spec.ts`.

**Interfaces:** SitePageKey = HOME|ABOUT|EXPERIENCES|EVENTS|CONTACT. saveSiteDraft(actor,{page,expectedRevisionId,content}); getSitePreview(actor,{page,revisionId}); publishSitePage(actor,{page,expectedRevisionId}); restorePreviousSitePage(actor,{page,expectedDraftRevisionId,expectedPublishedRevisionId}); getPublishedSitePage(tenantId,page). Settings compartidos con saveSiteSettingsDraft/publishSiteSettings/restorePreviousSiteSettings/getPublishedSiteSettings.
**Depends on:** Task 4, Task 5, Task 6, Task 8, Task 12, Task 15.

- [ ] **Step 1 — RED / caso observable:** Borrador invisible al público; preview privada móvil/PC; dos editores => conflicto sin perder versión; publicar sin content:publish falla. Recuperar publicación previa mantiene activos e historial; contacto global idéntico en cinco páginas/footer. Rechazar precio/capacidad/política duplicados, HTML y javascript:.

```ts
expect(publicPage.title).toBe(lastPublished.title); expect(staleSave.status).toBe(409); expect(privatePreview.status).toBe(401);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/unit/site-content.test.ts tests/integration/site-content.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Implementar tablas/punteros/versiones inmutables del diseño y esquemas cerrados por página. Guardar/publicar/restaurar con revisión esperada en transacción. Restaurar crea revisión/evento nuevo; no sobrescribe historia ni borra assets referenciados. Contacto global con publicación independiente coherente. Lectura pública dinámica inicial y metadata publicada, sin rebuild ni intervención del desarrollador.
- [ ] **Step 4 — Integración y experiencia:** Sección Sitio web con textos, imágenes, botones/enlaces permitidos y buscadores; preview reutiliza los componentes públicos desde ruta con sesión/tenant y no-store/noindex. OWNER publica, STAFF borradores según propuesta por confirmar. Tarifa/capacidad/servicios/carta son bloques operativos; políticas se administran con su versionado propio. No constructor libre.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/site-content.spec.ts; comprobar publicación/restauración sin deploy, permisos, cambios de precios operativos y cinco páginas en desktop/móvil. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 18: Ingreso/salida efectivos y limpieza asignada

**Files:**
- Crear: `drizzle/0021-housekeeping-assignments.sql`, `tests/integration/assigned-housekeeping.test.ts`, `tests/e2e/housekeeping.spec.ts`.
- Modificar: `src/modules/housekeeping/application/housekeeping.ts`, `src/modules/reservations/application/transition-reservation.ts`, `src/modules/admin/ui/cleaning-panel.tsx`, `src/modules/reservations/ui/reservation-actions.tsx`, `src/app/api/admin/housekeeping/route.ts`, `src/app/api/admin/reception/route.ts`, `scripts/migrate.ts`.
- Test: `tests/integration/assigned-housekeeping.test.ts`, `tests/e2e/housekeeping.spec.ts`.

**Interfaces:** assignCleaning(actor,unitId,membershipId); listAssignedCleaning(actor); updateCleaning(ctx,role,input) exige asignación para CLEANING. Entrada/salida guarda timestamps de servidor y grupo efectivamente alojado.
**Depends on:** Task 3.

- [ ] **Step 1 — RED / caso observable:** CLEANING no ve ni modifica otra unidad por HTTP; membresía inactiva falla. Repetir check-out no vuelve a marcar pendiente un alojamiento ya listo ni duplica auditoría. Fechas futuras no crean alojados.

```ts
expect(otherWorkerUpdate.status).toBe(403); expect(statusAfterRepeatedCheckout).toBe('READY');
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/assigned-housekeeping.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Asignación real y RLS/autorización de lectura/escritura. Mantener PENDING/IN_PROGRESS/READY independiente de reserva. Definir excepción de check-in con limpieza pendiente con cliente; no activar por defecto una respuesta no aprobada.
- [ ] **Step 4 — Integración y experiencia:** Panel móvil simple y recepción con acciones explícitas; responsables asignan y personal actualiza lo propio. No exponer DNI ni pagos al rol de limpieza.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/housekeeping.spec.ts; reintentos/idempotencia y actualización desde dos sesiones. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 19: Calendario unificado y pantalla grande cada 10 segundos

**Files:**
- Crear: `src/modules/operations/domain/occupancy.ts`, `src/modules/operations/application/get-occupancy.ts`, `src/modules/operations/ui/use-occupancy.ts`, `src/app/api/admin/occupancy/route.ts`, `tests/integration/occupancy.test.ts`, `tests/e2e/occupancy-display.spec.ts`.
- Modificar: `src/modules/admin/ui/calendar-view.tsx`, `src/modules/admin/ui/reception-screen.tsx`, `src/modules/admin/ui/occupancy-week.tsx`, `src/app/api/admin/calendar/route.ts`, `src/app/api/admin/reception/route.ts`.
- Test: `tests/integration/occupancy.test.ts`, `tests/e2e/occupancy-display.spec.ts`.

**Interfaces:** getOccupancy(actor,{from,to,view,resources}):Promise<{generatedAt,units,services,entries,cleaning}>. Hook común 10000 ms; no peticiones superpuestas, sin caché privada compartida.
**Depends on:** Task 9, Task 10, Task 16, Task 18.

- [ ] **Step 1 — RED / caso observable:** Reservas de alojamiento/servicios/restaurante y bloqueos, dos movimientos en la misma unidad, cambio en otra sesión, pestaña oculta y red caída. Un 401 deja de consultar/mostrar información privada.

```ts
expect(refreshIntervalMs).toBe(10000); expect(tvText).not.toContain(guestDocument);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/occupancy.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Proyección autorizada desde módulos, sin duplicar calendarios/datos y sin SQL de negocio en rutas. Vistas día/semana/mes, zona del complejo, query string y última respuesta correcta con antigüedad visible.
- [ ] **Step 4 — Integración y experiencia:** TV/notebook legibles con colores+etiquetas; móvil lista diaria. Mostrar conexión/reconexión, no sobrescribir formularios ni mover foco. Mantener contraste/identidad Figma.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/occupancy-display.spec.ts; dos sesiones, 1920×1080 y móvil, cambios visibles en el siguiente ciclo más latencia. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 20: Padrón de alojados y descargas PDF/Excel

**Files:**
- Crear: `src/modules/guests/application/list-current-occupants.ts`, `src/modules/guests/ui/current-occupants.tsx`, `src/infrastructure/exports/guest-pdf.ts`, `src/infrastructure/exports/guest-xlsx.ts`, `src/app/admin/(protected)/huespedes/alojados/page.tsx`, `src/app/api/admin/occupants/route.ts`, `src/app/api/admin/occupants/export/route.ts`, `tests/integration/current-occupants.test.ts`, `tests/unit/guest-exports.test.ts`, `tests/e2e/current-occupants.spec.ts`, `src/infrastructure/exports/fonts/export-regular.ttf`, `src/infrastructure/exports/fonts/LICENSE.txt`.
- Modificar: `src/modules/identity-access/domain/permissions.ts`, `package.json`, `package-lock.json`.
- Test: `tests/integration/current-occupants.test.ts`, `tests/unit/guest-exports.test.ts`, `tests/e2e/current-occupants.spec.ts`.

**Interfaces:** listCurrentOccupants(actor,filters,asOf):Promise<OccupantsSnapshot>; exportCurrentOccupants(actor,{format:'pdf'|'xlsx',filters,asOf}) devuelve archivo privado del mismo snapshot y selection.
**Depends on:** Task 3, Task 18.

- [ ] **Step 1 — RED / caso observable:** Acompañantes, titular no alojado, ingreso/salida real, históricos incompletos y más de 250 filas. Documento 00123456 y texto '=SUM(1,1)' permanecen texto en Excel; nombres acentuados y caracteres admitidos en PDF; otro tenant no descarga.

```ts
expect(xlsxDocumentCell.value).toBe('00123456'); expect(exportedCount).toBe(fullFilteredCount);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/current-occupants.test.ts tests/unit/guest-exports.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Snapshot consistente de personas efectivamente alojadas, con unidad, fechas y todos los datos requeridos. pdf-lib/fontkit y ExcelJS con dependencias fijadas tras validar compatibilidad/licencias; incrustar la fuente autorizada en exports/fonts/export-regular.ttf con cobertura necesaria y guardar su licencia en LICENSE.txt. Headers repetidos, no CSV renombrado y sin convertir celdas de usuario a fórmulas.
- [ ] **Step 4 — Integración y experiencia:** Filtros, última actualización, completar datos y descargar formatos desde Huéspedes. Marcar datos faltantes de históricos; no rellenar ni excluir silenciosamente. Cache-Control privado/no-store y exports:guests.
- [ ] **Step 5 — Verificar la entrega:** npx playwright test tests/e2e/current-occupants.spec.ts; abrir archivos de prueba, lectura textual del PDF y relectura XLSX para verificar filas/tipos. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 21: Cuenta opcional del huésped e inicio con Google

**Files:**
- Crear: `src/modules/guests/application/link-guest-account.ts`, `src/modules/guests/ui/guest-account.tsx`, `src/app/cuenta/page.tsx`, `tests/integration/guest-account.test.ts`.
- Modificar: `src/modules/identity-access/application/auth.ts`, `src/modules/identity-access/ui/auth-client.ts`, `src/app/mis-reservas/page.tsx`, `.env.example`.
- Test: `tests/integration/guest-account.test.ts`.

**Interfaces:** linkGuestAccount(verifiedSession) vincula identidad verificada al mismo tenant/correo; solo portal de huéspedes. Checkout y OTP no exigen cuenta; el equipo mantiene usuario/contraseña.
**Depends on:** Task 2, Task 3, Task 12.

- [ ] **Step 1 — RED / caso observable:** Cuenta nueva/existente Google, correo no verificado/diferente, vínculo duplicado y registro sin Membership. Una sesión huésped no accede a /admin ni enumera otra reserva.

```ts
expect(createdMemberships).toHaveLength(0); expect(guestAdminRequest.status).toBe(403);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/guest-account.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Configurar Google y callbacks autorizados por entorno, con vinculación explícita/identidad verificada; no habilitar acceso por mera coincidencia de email ni roles por registro. Respetar sesiones/recuperación y acceso OTP existentes.
- [ ] **Step 4 — Integración y experiencia:** Cuenta opcional desde Mis reservas; no añadir un paso obligatorio al checkout ni login social del personal. Cierre de sesión y errores claros.
- [ ] **Step 5 — Verificar la entrega:** OAuth real con cuenta de prueba autorizada en Preview; regresión de login administrativo y recuperación por correo. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 22: Totales reales y consistentes del panel

**Files:**
- Crear: `src/modules/admin/application/get-dashboard-summary.ts`, `tests/integration/dashboard-summary.test.ts`.
- Modificar: `src/app/admin/(protected)/page.tsx`, `src/app/admin/(protected)/pagos/page.tsx`, `src/modules/admin/ui/summary-card.tsx`.
- Test: `tests/integration/dashboard-summary.test.ts`.

**Interfaces:** getDashboardSummary(actor,{from,to}) devuelve reservas por dominio/estado, gross/refunded/net/outstanding/excess, ocupación efectiva/programada y próximos movimientos; usa getPaymentTotals/consultas agregadas.
**Depends on:** Task 11, Task 14, Task 18, Task 20.

- [ ] **Step 1 — RED / caso observable:** Más de 250 reservas, siete unidades, servicios/eventos, pago parcial/manual, reintegro externo, excedente, salida COMPLETED y reserva pendiente sin dinero. Un presupuesto de evento no aceptado no se cuenta como deuda confirmada.

```ts
expect(summary.activeUnitCount).toBe(7); expect(summary.netPaidCents).toBe(knownNet);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx vitest run tests/integration/dashboard-summary.test.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Agregados por período/tenant sin límites del listado, sin divisor 6 ni estado FINISHED. Identificar moneda y separar cobros de importe reservado, devoluciones y deuda. No crear contabilidad/facturación no contratadas.
- [ ] **Step 4 — Integración y experiencia:** Panel legible, nombres y filtros claros, próximos ingresos/egresos y estados completos; mantener acciones del diseño aprobado.
- [ ] **Step 5 — Verificar la entrega:** Contrastar muestra con SQL independiente y detalle financiero; E2E de panel y cambio tras ingreso/pago/reintegro. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 23: Validación completa y entrega del prototipo en Preview

**Files:**
- Crear: `docs/prototype-acceptance.md`, `docs/release-checklist.md`, `tests/e2e/full-platform.spec.ts`.
- Modificar: `README.md`, `.env.example`, `scripts/seed-e2e.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`.
- Test: `tests/e2e/full-platform.spec.ts`.

**Interfaces:** Matriz requisito → Task → prueba → commit/URL/evidencia. Estado separado para código interno validado, proveedor pendiente y sandbox validado; ninguna casilla de implementación se marca desde esta planificación.
**Depends on:** Task 1, Task 2, Task 3, Task 4, Task 5, Task 6, Task 7, Task 8, Task 9, Task 10, Task 11, Task 12, Task 13, Task 14, Task 15, Task 16, Task 17, Task 18, Task 19, Task 20, Task 21, Task 22.

- [ ] **Step 1 — RED / caso observable:** E2E integral: publicar contenido/imagen, cotizar con promoción, aceptar políticas, reservar/pagar, saldo, recuperar por correo, experiencias/restaurante, presupuesto/evento/bloqueos, ingreso/limpieza, calendario, exportaciones/totales.

```ts
expect(acceptanceRows.every(r=>r.evidenceCommit===testedCommit)).toBe(true);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `npx playwright test tests/e2e/full-platform.spec.ts`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Entorno Preview aislado, datos ficticios y migraciones fuera del build; fixtures solo CI. Carga inicial real solo material autorizado. Añadir viewports desktop/móvil/TV y asegurar acceso del cliente a la Preview sin abrir datos privados indiscriminadamente.
- [ ] **Step 4 — Integración y experiencia:** Una revisión Impeccable audit/harden/adapt/polish con comparación Figma; corregir defectos comprobados, conservar composición/activos. Revisar pantallas, vacíos, errores, permisos, loading y legibilidad del lote completo.
- [ ] **Step 5 — Verificar la entrega:** npm ci; npm run lint; npm run format:check; npm run typecheck; npm run test:unit; npm run test:integration; npm run test:e2e; npm run build. Registrar resultados reales por commit y pruebas Macro/correo/R2/jobs. Si falta un proveedor, dejarlo pendiente en lugar de anunciar hito completo. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Task 24: Habilitación operativa, guía y capacitación

**Files:**
- Crear: `docs/user-guide.md`, `docs/operations-handover.md`.
- Modificar: `docs/release-checklist.md`, `docs/project-context.md`, `README.md`.

**Interfaces:** Release revisada con migraciones/flags/configuración y rollback compatibles; checklist de aceptación comercial. No es una autorización de cobros, DNS o publicación real.
**Depends on:** Task 23.

- [ ] **Step 1 — RED / caso observable:** Antes del corte, comprobar con la evidencia de Task 23 que todo lo habilitado está validado y que no quedan configuraciones de sandbox/demostración en producción.

```ts
expect(releaseConfig.paymentMode).toBe('PRODUCTION'); expect(unresolvedCriticalDependencies).toEqual([]);
```

- [ ] **Step 2 — Verificar el caso antes del cambio:** `Revisar checklist contra la configuración autorizada del despliegue propuesto; no ejecutar una operación real desde este plan.`. En tareas de código, debe fallar por la función/regla pendiente, no por falta de Docker, datos o credenciales. En una verificación externa sin credenciales, dejar evidencia del bloqueo y no fingir una ejecución.
- [ ] **Step 3 — Datos y regla de negocio:** Obtener respuestas del cliente, producto/alta Macro, textos/políticas aprobados, correo/archivos/scheduler operativos y reservas futuras preparadas. Conciliar pedidos MP pendientes antes del corte de nuevos cobros; no borrar historial. Preparar respaldo/restauración comprobable y rollback de app, sin revertir destructivamente esquema.
- [ ] **Step 4 — Integración y experiencia:** Guía breve y capacitación remota dentro del alcance; demostrar carga/publicación del sitio, galerías, servicios, reservas, cobros, limpieza y exportación. Registrar responsables y pendientes reales.
- [ ] **Step 5 — Verificar la entrega:** Solicitar la autorización final sobre una versión concreta y revisable antes de promover producción/DNS o hacer cobros reales; tras autorizar, verificar servicio y aceptación y actualizar memoria. Resultado esperado: casos críticos y regresiones pasan; requisitos externos sin prueba permanecen pendientes.
- [ ] **Step 6 — Commit y memoria:** agregar solo archivos de esta entrega, revisar diff y registrar un commit descriptivo. Actualizar `docs/project-context.md` con pruebas/commit/pendientes; no incluir secretos ni artefactos locales.

## Cobertura del alcance

| Requisito | Tareas |
| --- | --- |
| Datos del titular, huéspedes y recuperación | 2–3, 20–21 |
| Políticas y aceptación antes del pago | 4, 16 |
| Alojamientos/fotos/tarifas/promociones | 5–7 |
| Servicios, reglas de cava/spa/cardio y agenda | 8–9, 11, 13–14, 16 |
| Carta/restaurante/cupos | 9, 15–16 |
| Eventos/presupuesto/cobros/exclusividad | 10–11, 19, 22 |
| Sitio web editable/versionado y coherencia pública | 5–8, 15, 17 |
| Macro, saldos, correos y reintegros registrados | 11–14 |
| Limpieza y ocupación en tiempo real | 18–19 |
| Alojamientos actuales/exportación/totales | 20, 22 |
| Calidad, publicación y capacitación | 1, 23–24 |

## Revisión del plan

La revisión independiente del diseño detectó cuatro decisiones que se explicitaron antes de cerrar estas tareas: cobro manual con checkout externo abierto, modificaciones de reservas cobradas, revisión de presupuesto de evento que define el importe vigente y Google solo para el portal de huéspedes. Las reglas conservadoras están documentadas en el diseño, no se atribuyen como respuestas del cliente.

Chequeo propio obligatorio: cobertura requisito/tarea, archivos existentes frente a nuevos, dependencias sin ciclos, contratos compartidos, pruebas de Review Focus y proporción. Revisar de nuevo solo si cambian el alcance/base o aparecen fallos nuevos.

## Revisión y ejecución

El producto no se modificó al preparar este plan. Revisar diseño y decisiones propuestas antes de ejecutar. Método recomendado: ejecución nativa secuencial con una revisión final independiente; la alternativa es un implementador/revisor por tarea si Francisco prefiere delegación. Ambas respetan el mismo plan y las autorizaciones del proyecto.

Siguiente acción de implementación, una vez revisado: Task 1 y conciliación de Task 2; gestionar por separado el acceso Macro con el responsable del comercio. Este documento no envía mensajes ni obtiene credenciales por cuenta del cliente.
