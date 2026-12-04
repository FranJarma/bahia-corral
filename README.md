# Bahía Corral

**Plataforma web de reservas y operación para un complejo turístico en el Dique Cabra Corral, Salta (Argentina).**

> **Estado actual (3/12/2026):** `main` conserva la base de alojamiento. El [PR #4](https://github.com/FranJarma/bahia-corral/pull/4) implementa la primera entrega del plan (tareas 1–4): migraciones/CI reproducibles, recuperación por correo, datos/ocupantes y políticas versionadas. La revisión y sus correcciones están verificadas: 55 unitarias, 88 integración y 42 navegador, con lint/formato/tipos/build verdes en el [run 168](https://github.com/FranJarma/bahia-corral/actions/runs/47189504212). Las tareas 5–24 continúan pendientes.
>
> **Plan vigente:** [Diseño y brechas](docs/superpowers/specs/2026-12-03-complete-platform-design.md) · [24 tareas de implementación](docs/superpowers/plans/2026-12-03-complete-platform.md) · [Definiciones pendientes](docs/superpowers/plans/2026-12-03-client-questions.md) · [Memoria y evidencia del proyecto](docs/project-context.md). Los documentos del 2/12 quedan como antecedentes sustituidos.

## Objetivo

Centralizar el sitio público, la disponibilidad de alojamientos, las reservas, los pagos y la gestión del complejo en una aplicación sencilla, segura y mantenible. La primera entrega se orienta a **Bahía Corral** y deja preparada la separación de datos para incorporar otros complejos en una evolución futura a SaaS.

La experiencia visual aprobada por el cliente se encuentra en **[Figma — Diseño de interfaces](https://www.figma.com/design/QL0scBDlEkjJ1la7bgXb1B/Bah%C3%ADa-Corral---DIse%C3%B1o-de-Interfaces)**. **Figma es la fuente de verdad visual:** no rediseñar pantallas, cambiar la identidad o sustituir recursos aprobados sin una decisión explícita.

## Base existente y alcance histórico (Base + M1 + M2)

Esta sección resume la base del código inspeccionado. La ampliación del 3/12 conserva esa base y completa los circuitos pendientes. No interpretar una ruta, un adaptador o una pantalla existente como prueba de operación completa.

| Superficie     | Base inspeccionada                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sitio público  | Landing, fichas de seis alojamientos, disponibilidad y cotización; catálogo/fotos públicos todavía usan datos fijos                                                          |
| Checkout       | Una unidad por reserva, bloqueo temporal, pago de seña con Mercado Pago Checkout Pro y confirmación verificada                                                |
| Mis reservas   | Guest checkout y OTP; PR #4 agrega recuperación solo por correo, con identidad por reserva                                                        |
| Administración | Dashboard, calendario, reservas manuales y telefónicas, alojamientos, tarifas, huéspedes, pagos y consultas de eventos                                        |
| M1 — Cobranzas | Pagos, comprobantes y adaptadores de comunicación/reintegros; saldo, avisos y proveedor requieren las correcciones del plan |
| M2 — Operación | Estados de limpieza y recepción de alojamientos; faltan asignaciones por trabajador y ocupación unificada cada 10 segundos                                                                 |

La administración funciona con roles **PLATFORM_ADMIN** (global), **OWNER**, **STAFF** y **CLEANING** (por complejo). Los huéspedes no son miembros del equipo.

**Alcance final a completar:** contenido administrable de Inicio, Nosotros, Experiencias, Eventos y Contacto con borradores, vista previa, publicación y recuperación; galerías de alojamientos; catálogo/agendas de servicios; carta y reservas de restaurante; promociones; gestión comercial de eventos con presupuestos, cobros y bloqueos; datos/consentimiento de huéspedes; limpieza, calendario unificado, exportaciones PDF/Excel y totales. La web consume precios, capacidades y disponibilidad de sus módulos, sin duplicarlos como textos del editor.

Para nuevos cobros se integrará **un solo producto de Banco Macro**, por confirmar y validar en su ambiente de pruebas. Se conserva el historial de Mercado Pago. Los reintegros del alcance final se ejecutan fuera del sistema y se registran administrativamente; el plan deshabilita su ejecución desde la aplicación en UI y servidor.

Siguen fuera el constructor visual libre, las páginas/estilos ilimitados, tienda y stock de vinos, pedidos/comandas/caja/POS del restaurante, mesas físicas, suscripciones SaaS, Booking/Airbnb, facturación electrónica, WebSockets y MFA. No crear capas, tablas o endpoints vacíos por anticipado.

## Stack tecnológico previsto

| Área                  | Tecnología                                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplicación            | Next.js (App Router), React, TypeScript en modo estricto                                                                                                 |
| Interfaz              | Tailwind CSS 4; Shadcn/Radix sólo como primitivas necesarias                                                                                             |
| Arquitectura          | Monolito modular, Screaming Architecture por dominio/feature                                                                                             |
| Datos                 | PostgreSQL en Neon + Drizzle ORM, restricciones transaccionales y RLS por tenant                                                                         |
| Autenticación         | Better Auth; **nombre de usuario y contraseña para el equipo**, correo verificado para recuperación, OTP por email para huéspedes; **sin MFA en el MVP** |
| Pagos                 | Actual: Mercado Pago Orders API y pagos manuales. Objetivo: un producto Macro para nuevos cobros, con conciliación histórica MP                                                                                 |
| Jobs y notificaciones | Trigger.dev (adaptador propio + outbox) y Resend (plantillas propias)                                                                                    |
| Archivos              | Cloudflare R2, con separación entre fotografías públicas y comprobantes privados                                                                         |
| Observabilidad        | Sentry + herramientas de Vercel, Neon y Trigger.dev                                                                                                      |
| Calidad               | ESLint, Prettier, TypeScript strict, Husky, lint-staged, GitHub Actions                                                                                  |
| Tests                 | Vitest, PostgreSQL real con Testcontainers y Playwright                                                                                                  |
| Hosting               | Vercel, con promoción a producción bajo aprobación manual                                                                                                |

La aplicación y sus dependencias base existen. Las integraciones requieren configuración y pruebas por entorno. La ampliación de contenido web, galerías, servicios, restaurante y proveedor Macro continúa en las tareas 5–24. La Preview de esta rama requiere configurar Resend y publicar las políticas aprobadas; los cobros externos están deshabilitados. El estado comprobado de la primera entrega se registra en [memoria y evidencia](docs/project-context.md).

## Organización de código proyectada

```text
src/
  app/                      # rutas, layouts, Server Components y endpoints
  modules/
    accommodations/
    availability/
    reservations/
    pricing/
    payments/
    guests/
    identity-access/
    housekeeping/
    event-inquiries/
    media/                  # nuevo: imágenes públicas validadas
    service-bookings/       # nuevo: catálogo, agendas y reservas de servicios
    restaurant-menu/        # nuevo: menús y platos
    site-content/           # nuevo: contenido editorial versionado
  infrastructure/           # BD, mail, jobs, storage, seguridad, observabilidad
  shared/                   # código genuinamente compartido
  trigger/                  # entradas de workers
drizzle/                    # migraciones versionadas
tests/                      # unitarias, integración y end-to-end
docs/                       # decisiones y documentación técnica
.github/workflows/          # validaciones y despliegue
AGENTS.md                   # convenciones obligatorias para agentes de IA
```

Los cuatro módulos marcados como nuevos son parte del plan, no carpetas implementadas. Cada módulo tendrá sólo las carpetas que necesite (`domain`, `application`, `data`, `ui`, `integrations`). **La lógica de negocio vive en Domain/Application**, no en componentes React ni en proveedores externos.

## Principios y decisiones críticas

- **Una reserva = una unidad física.** La disponibilidad no admite superposiciones, incluidas las reservas creadas manualmente.
- **Continuidad del checkout:** PR #4 integra correo/OTP sin referencia, rotando el secreto sin extender el plazo. Una coincidencia de correo no otorga acceso; editar la ficha maestra tampoco transfiere reservas anteriores. Cerrar acceso borra también la cookie de checkout.
- **Huéspedes:** se reutiliza el contacto por correo normalizado; sin correo, por nombre, apellido y teléfono normalizados. Los duplicados históricos se consolidan sin borrar reservas, pagos ni registros originales.
- **Un intento web pendiente por huésped:** la creación se serializa en PostgreSQL y rechaza un segundo intento mientras el anterior siga vigente o en conciliación. Los reintentos del mismo checkout son idempotentes.
- **Checkout de 10 minutos**, con hasta 5 minutos adicionales para verificar un cobro realmente iniciado. Un pago de resultado desconocido se concilia antes de liberar la disponibilidad comprometida.
- **Vencimiento:** un intento sin pago iniciado pasa a No completada y libera su hold. La búsqueda de disponibilidad, el listado administrativo y la recuperación del checkout ejecutan la limpieza; además se registra la tarea en la outbox para el scheduler. Los pagos iniciados o inciertos requieren conciliación y las reservas confirmadas conservan su asignación.
- **Anulación administrativa:** Administrador y Personal administrativo pueden anular reservas Por Confirmar o Confirmadas desde el botón rojo Anular en la columna Acciones del listado o desde su modal, con motivo obligatorio y confirmación. Se conserva la reserva y su auditoría, se libera la asignación y se cierra el checkout. La anulación explícita también admite pagos en verificación; conserva los cobros y cualquier acreditación posterior se registra como incidencia para revisión administrativa, sin reabrir la reserva ni devolver dinero automáticamente. La expiración automática sigue protegiendo los pagos inciertos.
- **Reintegros del alcance final:** solicitud, autorización e importe efectivamente devuelto se registran; la ejecución la realiza la administración fuera del sistema. El código anterior de ejecución por proveedor se deshabilita al implementar la tarea 12, conservando historial y conciliación. [Operación MP anterior](./docs/mercadopago-refunds.md) es una referencia histórica, no autorización para ejecutar nuevos reintegros.
- **Inicio y saldo del pago:** un rechazo definitivo permite reintentar dentro del plazo; un resultado incierto se concilia antes de otro intento. El plan desacopla los enlaces de saldo del hold inicial. Un cobro manual se registra aunque haya un checkout externo abierto; si un cobro posterior produce excedente se registra como incidencia, sin ocultarlo ni devolverlo automáticamente.
- **Precios históricos inmutables:** cotización por noche, tarifa base obligatoria y reglas por ocupación; cambios futuros de tarifas/promociones/servicios no alteran importes aceptados. Modificar una reserva cobrada requiere una revisión explícita y atómica, conservando pagos e inventario si la modificación falla.
- **Menores de 4 años:** no se cobran, pero cuentan para la capacidad total.
- **Seña como condición financiera:** la reserva puede estar confirmada y tener un saldo pendiente; se permiten excepciones administrativas auditadas.
- **Seguridad por tenant:** autorización en servidor, RLS y relaciones de datos que impiden mezclar complejos.
- **Integraciones reemplazables:** no acoplar dominio a Mercado Pago, Trigger.dev, Resend o Cloudflare R2.
- **Código legible:** responsabilidades claras, imports ordenados, sin código muerto y sin abstracciones ceremoniales.

## Acceso administrativo y recuperación

- **Dashboard:** `/admin` (requiere cuenta administrativa y sesión válida).
- **Iniciar sesión:** `/admin/login`, utilizando **nombre de usuario + contraseña**; no se inicia sesión con correo desde el formulario.
- **Recuperación:** `/admin/recuperar-contrasena`, mediante enlace de un solo uso enviado al **correo asociado a la cuenta**. El enlace lleva a `/admin/restablecer-contrasena`.
- **Altas:** cada cuenta necesita un nombre de usuario único y un correo real verificado; los roles se asignan mediante el mecanismo de acceso autorizado. No deben insertarse contraseñas en commits o seeds públicos.
- **Entorno Preview:** sólo usa Neon Preview; el envío de recuperación no será operativo hasta configurar `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y un dominio emisor verificado.
- **Dominio administrativo deseado:** `admin.bahiacorral.com`, pendiente de confirmar propiedad del dominio, configuración de DNS y alias en Vercel. En el MVP puede utilizarse la misma aplicación Next.js y el segmento interno `/admin`; el subdominio no implica un backend separado.

## Desarrollo local

Después de clonar el repositorio, creá el archivo local `.env` a partir de `.env.example` y cargá credenciales de **desarrollo**. Nunca uses credenciales ni datos de producción para pruebas.

```bash
npm ci
npm run dev
```

Controles disponibles: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` y `npm run build`. Las pruebas de integración necesitan un motor PostgreSQL de test mediante Testcontainers y las pruebas E2E pueden usar `PLAYWRIGHT_BASE_URL`. Las migraciones requieren `DATABASE_MIGRATION_URL` del entorno correspondiente y deben ejecutarse de manera controlada, separadas del build.

## Plan histórico — 36 tareas

Para la entrega ampliada se usa exclusivamente el [plan vigente de 24 tareas](docs/superpowers/plans/2026-12-03-complete-platform.md). El desglose siguiente es un antecedente de la base anterior y no mide el avance actual.

| Fase                       | Tareas | Resultado esperado                                              |
| -------------------------- | -----: | --------------------------------------------------------------- |
| 1. Fundamentos             |      8 | Estructura, diseño base, Neon, roles, seguridad y autenticación |
| 2. Reservas                |      9 | Tarifas, disponibilidad concurrente, holds y flujos de reserva  |
| 3. Pagos y comunicación    |     10 | Mercado Pago, OTP, email, jobs, archivos y cobranzas            |
| 4. Operación y publicación |      9 | Limpieza, recepción, dashboard, pruebas y entrega en Vercel     |

**Hitos vigentes:** Preview funcional y persistente con pruebas de los flujos incluidos; luego, habilitación real con configuraciones externas, aceptación y autorización de publicación. El sandbox de Macro requiere producto y acceso confirmados: no se da por validado mediante simuladores de CI.

## Diseño y revisión visual

- Implementar los componentes y las vistas **a partir de Figma**, reutilizando los tokens, imágenes, tipografías, variantes y estados aprobados.
- Comparar desktop/mobile con el diseño original; respetar el enfoque de fácil lectura y acciones explícitas en el dashboard.
- Utilizar **Impeccable** cuando esté disponible para `audit` y `polish`, corrigiendo problemas reales de accesibilidad, responsive, estados y consistencia. **Pulir no equivale a rediseñar.**
- No sustituir fotografías o activos visuales aprobados sin revisión.

## Desarrollo y colaboración

La aplicación Next.js y sus scripts de desarrollo ya existen. El alcance de cada integración debe verificarse mediante pruebas y configuración del entorno antes de considerar operativa la funcionalidad.

Flujo previsto: rama por tarea → Pull Request → validaciones de formato, lint, tipos, tests y build → revisión → merge. Los despliegues de producción requieren aprobación manual. **Nunca publicar credenciales, tokens o datos reales de huéspedes en commits, ejemplos o logs.**

Leé [AGENTS.md](./AGENTS.md) antes de colaborar mediante agentes de IA.

## Próxima evolución

El plan incorpora controles explícitos de activación por entorno para el cambio de proveedor y los módulos afectados, tanto en UI como en servidor. No añadir una plataforma genérica de flags ni funciones SaaS por anticipación.

## Referencias

- [Diseño de interfaces aprobado (Figma)](https://www.figma.com/design/QL0scBDlEkjJ1la7bgXb1B/Bah%C3%ADa-Corral---DIse%C3%B1o-de-Interfaces)
- Repositorios previos de referencia visual: [landing](https://github.com/FranJarma/bahia-corral-landing) y [backoffice](https://github.com/FranJarma/bahia-corral-backoffice). **Este repositorio es el canónico para el nuevo desarrollo.**
- [Propuesta técnica vigente](docs/superpowers/specs/2026-12-03-complete-platform-design.md) y [memoria del proyecto](docs/project-context.md). Revisar sus decisiones antes de implementar y registrar resultados por commit; el repositorio es público.

---

**Idioma del producto y documentación:** español. **Zona horaria operativa:** `America/Argentina/Salta`. **Estado:** implementación activa; no confundir Preview navegable con producción lista para cobrar.
