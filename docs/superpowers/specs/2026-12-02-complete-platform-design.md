> **Antecedente sustituido el 3/12/2026.** Usar [el documento vigente](2026-12-03-complete-platform-design.md). Las exclusiones, tareas y decisiones de este archivo se conservan como historia y no definen el alcance actual.

# Bahía Corral: diseño para completar la plataforma

**Fecha:** 2 de diciembre de 2026.
**Estado:** propuesta técnica revisable; las decisiones abiertas no se consideran aprobadas.
**Fuente funcional:** alcance de la propuesta comercial vigente del 2 de diciembre de 2026 y decisiones de Francisco en esta conversación.
**Base comprobada:** FranJarma/bahia-corral, main, commit 40130fd4861855c31d06414277f2344bf4e70222.
**Plan asociado:** ../plans/2026-12-02-complete-platform.md.

## Objetivo y entrega

Completar una plataforma que permita reservar alojamientos y servicios, administrar el restaurante y operar el complejo desde una única aplicación. El resultado inicial será una Preview funcional, persistente y revisable en Vercel. La habilitación productiva exige además validar pagos, correo, almacenamiento, tareas programadas y contenidos aprobados.

Se conserva Next.js App Router, React, TypeScript estricto, Tailwind 4, Better Auth, PostgreSQL/Neon y Drizzle. El monolito modular y las fronteras por negocio siguen vigentes. No se reinicia el proyecto ni se extrae un backend independiente.

## Hechos confirmados

- Inventario inicial: Cabaña 1, Cabaña 2, Cabaña 3, Monoambiente 4, Monoambiente 5 y Habitación Triple; el alta posterior continúa habilitada.
- Una unidad física por reserva de alojamiento. Seña inicial del 50% o pago total; porcentaje administrable para futuras cotizaciones.
- Niños desde 4 años integran la ocupación tarifaria; menores de 4 no pagan alojamiento, pero ocupan capacidad.
- Dueño y Administrativo pueden confirmar sin seña mediante responsable, fecha y motivo, conservando la deuda.
- Web, administración y bloqueos usan el mismo inventario.
- El checkout incorpora un paso de consentimiento, antes del pago, con casilla desmarcada por defecto y comprobación en servidor.
- Reserva de alojamiento sin cuenta obligatoria, acceso seguro por correo, cuenta opcional e inicio de sesión con Google.
- Ocupación: vistas diaria, semanal y mensual, alojamientos y servicios. Francisco confirmó actualización automática cada 10 segundos, con conexión y última actualización visibles.
- Restaurante por turnos y comensales, capacidad configurada sin exceder el máximo informado de 150 personas; sin plano ni asignación de mesas físicas.
- Reintegros gestionados por administración fuera de la aplicación; se registra su seguimiento. No se incluye ejecución automática de devoluciones.
- Falta de pago del saldo no cancela automáticamente una reserva.
- La admisión de personas no alojadas para spa, cardio y cava todavía NO está confirmada.
- Banco Macro es el proveedor previsto por el presupuesto; el producto comercial concreto aún no fue seleccionado ni habilitado.

## Enfoques considerados

1. **Ampliación por módulos dentro del monolito, recomendada.** Aprovecha inventario, reservas, auditoría, sesiones y pagos existentes. Un módulo de turnos y cupos sirve a restaurante y servicios; la carta conserva su propio dominio.
2. **Agendas independientes para cada servicio.** Facilita reglas muy diferentes, pero duplica concurrencia, bloqueos y proyección al calendario. No aporta una ventaja comprobada para el alcance disponible.
3. **Aplicaciones o backend separados.** Añade despliegues y coordinación de datos que este complejo no necesita para la entrega.

La primera es una propuesta del implementador, pendiente de revisión del plan; no se atribuye a Francisco una elección que no hizo.

## Estado actual y brechas comprobadas

| Área | Evidencia en main | Cambio necesario |
| --- | --- | --- |
| Alojamiento, tarifas y disponibilidad | Módulos de accommodations, pricing, availability y reservations; exclusión PostgreSQL de solapamientos | Conservar y cubrir regresiones; completar fotografías y equipamiento administrables |
| Checkout | booking-form.tsx tiene DATES, CONTACT y PAYMENT; contacto de cuatro campos | Datos ampliados, paso POLICIES, aceptación persistida y validación en servidor |
| Políticas | terms_version se guarda como v1; no acredita consentimiento | Versionar textos y registrar aceptación real; distinguir reservas históricas |
| Huéspedes | guests contiene contacto; una reserva referencia a su titular | Perfil ampliado, acompañantes y ficha histórica por estadía |
| Mis reservas | main pide referencia y correo en reservation-otp.ts | Revisar e integrar la mejora local del 1/12 que verifica solo correo |
| Cuenta Google | auth.ts no configura socialProviders | Añadir acceso opcional del huésped y vinculación segura |
| Cobro | create-payment-request y reconciliación importan Mercado Pago directamente | Puerto de cobro, producto Macro seleccionado y separación del cobro de saldo |
| Saldo | El caso actual exige un hold de checkout para cualquier purpose | Enlaces para reservas confirmadas independientes del hold de 10 minutos |
| Correos y jobs | Hay outbox y avisos de 48 y 12 horas; plantilla sin importe/enlace; sin alerta de 24 horas | Completar programación, contenido, alerta administrativa y constancia de saldo cancelado |
| Restaurante y servicios | No hay tablas, módulos ni endpoints en el árbol comprobado | Carta administrable y agenda con cupos y bloqueos |
| Eventos | Contacto, fecha, cantidad y notas | Añadir horarios, sectores, gastronomía, alojamiento y exclusividad como datos estructurados |
| Calendario | Endpoint y filas solo de alojamiento; carga al cambiar rango | Proyección unificada y refresco automático cada 10 segundos |
| Recepción y limpieza | Recepción consulta cada 15 segundos; checkout marca limpieza pendiente | Refresco coherente, asignación de tareas y permisos por unidad asignada |
| Huéspedes alojados | No hay listado/exportación específicos | Usar ingreso y salida efectivos; exportar todos los resultados autorizados |
| Dashboard | Ocupación usa 6 fijo y datos de listado; referencia FINISHED en salidas | Agregados propios, capacidad real, estados válidos y totales financieros |
| Arrepentimiento | Página con mailto | Formulario persistido, seguimiento y relación con solicitudes de reintegro |
| Vercel | Proyecto existente Next.js/Node 22; main desplegada y READY | Reutilizar proyecto, aislar entornos, validar migraciones y publicación |

La revisión es de código y configuración. No constituye una validación visual del navegador ni una nueva ejecución de las pruebas anteriores.

## Datos propuestos

Todas las tablas nuevas del complejo llevan tenant_id, claves foráneas compuestas, RLS y FORCE RLS. El rol runtime no migra ni altera auditoría. Importes en centavos enteros; tiempos operativos interpretados en America/Argentina/Salta.

| Dominio | Modelo propuesto | Regla que protege |
| --- | --- | --- |
| Titular y acompañantes | Ampliar guests con documento, domicilio, nacionalidad, provincia y país; reservation_occupants con rol, vínculo al huésped y snapshot de datos por estadía | Cambiar un perfil no reescribe el registro histórico de otra estadía; acompañantes no requieren correo/cuenta |
| Políticas | policy_versions inmutables con texto publicado, versión y hash; reservation_consents con reservation_id, policy_version_id y accepted_at | Una cadena v1 o una casilla del cliente no sustituyen aceptación; no inventar aceptación para históricos |
| Alojamientos | accommodation_photos relacionadas con media_assets, orden y alt; equipamiento y condiciones de estadía administrables | El catálogo público usa datos publicados, no arreglos de fotos o servicios fijos |
| Turnos y recursos | bookable_resources, services, service_schedules y service_slots; capacidad y duración configurables | Varios servicios pueden compartir un recurso; no asumir seis agendas físicamente independientes |
| Reservas de servicios | service_bookings y service_slot_allocations; origen WEB/MANUAL, contacto y ocupantes; reserva de alojamiento opcional | Persistencia compartida y consumo transaccional de cupos |
| Bloqueos | service_blocks vinculados a turnos; añadir referencia opcional a consulta de evento en bloqueos de alojamiento | Solicitar un evento no bloquea inventario ni crea una reserva ficticia |
| Carta | restaurant_menus, menu_categories, menu_items y referencias a media_assets | Menús Turista, Ejecutivo y a la Carta; disponibilidad y visibilidad distintas |
| Operación | Ampliar housekeeping_status con asignación a membership y lectura autorizada | Personal de limpieza ve y cambia únicamente lo asignado |
| Cobros | Reutilizar payment_requests, payments, inbox y evidencia; proveedor explícito; payment_adjustments para correcciones con motivo | Cobros originales conservados, neto y saldo calculables, sin borrar evidencia |
| Solicitudes | cancellation_requests más refund_requests existentes para seguimiento externo y comprobante | Solicitud, anulación, reintegro solicitado y reintegro ejecutado son hechos diferentes |
| Publicación gradual | tenant_feature_flags y configuración privada de entorno | La habilitación efectiva requiere entorno y tenant; UI y servidor aplican la misma regla |

No se numeran migraciones nuevas hasta conciliar el archivo local 0006-guest-email-access.sql. Las migraciones serán aditivas. Los datos nuevos del titular serán obligatorios en reservas nuevas; los registros históricos permanecen editables sin rellenarlos con datos inventados.

### Concurrencia en servicios

Los horarios ofrecidos se materializan como turnos sin solapamiento dentro de cada recurso. Una reserva consume uno o varios turnos contiguos según la duración configurada. Todos los turnos afectados se bloquean en orden estable dentro de una transacción antes de comprobar capacidad, reservas y bloqueos.

Restaurante consume comensales; un tratamiento puede consumir una plaza por persona o el recurso exclusivo, según configuración aprobada. No se admite bajar un cupo por debajo de las reservas activas. Crear, modificar y cancelar desde web o administración usa el mismo caso de uso.

La combinación real de espacios para masaje, inmersión y circuito todavía debe validarse con el cliente. No se implementan agendas de profesionales, nómina, selección de mesas ni optimización automática de recursos fuera del alcance escrito.

### Ocupación efectiva y exportaciones

La lista de alojados depende de checkin_actual, checkout_actual y estado IN_STAY; una reserva futura confirmada no equivale a una persona alojada. Se mostrará cada ocupante registrado, con titular separado de acompañantes.

El titular no se considera alojado por ser contacto: antes del ingreso se identifica quiénes ocuparán la unidad. Falta confirmar si el titular puede reservar sin alojarse. También debe confirmarse si limpieza pendiente impide el check-in o admite una excepción autorizada.

Propuesta técnica: el ingreso/salida de la reserva aplica al grupo de ocupantes registrado; movimientos individuales parciales requieren definición del cliente si los necesita. El personal puede completar datos antes o durante el ingreso, manteniendo auditoría. Un PDF y un XLSX se generan desde una misma consulta y una misma marca de tiempo, sin limitarse a la página visible del listado.

El PDF repetirá encabezados; el XLSX preservará documentos como texto y tratará valores de usuario como texto para evitar fórmulas. Exports privados, sin caché pública, con permisos administrativos. El modo TV no mostrará DNI, domicilio ni información financiera.

## Interfaces y experiencia

Figma aprobado y los tokens existentes siguen como referencia visual: crema, azul de marca, Montserrat y Playfair Display. Impeccable se usa para jerarquía, legibilidad, comportamiento, accesibilidad y consistencia; no para cambiar la identidad.

| Superficie | Flujo o composición | Estados imprescindibles |
| --- | --- | --- |
| Reserva de alojamiento | Estadía → Datos del titular → Políticas → Pago → Resultado; resumen y vencimiento visibles | Doble disponibilidad, checkout vencido, pago rechazado, pago incierto, retorno y recuperación |
| Datos del titular | Secciones Contacto e Identificación/residencia; país y provincia dependientes | Validación junto al campo, autocompletado, teclado y extranjeros sin DNI argentino |
| Servicios | Servicio → Fecha → Turno/cupo → Contacto → Resultado | Sin cupos, recurso bloqueado, conflicto concurrente, cancelación |
| Restaurante | Carta pública y reserva por fecha/turno/comensales | Plato no disponible, carta vacía, turno completo, reserva manual |
| Mis reservas | Correo verificado; listado y acciones permitidas; cuenta/Google opcionales | Correo desconocido sin enumeración, OTP vencido, reenvío, sesión cerrada |
| Dashboard | Totales de reservas, cobrado neto y deuda; próximos ingresos y salidas | Rangos vacíos, carga, error, permisos y filtros persistidos |
| Ocupación | Filas agrupadas por alojamientos y servicios; día/semana/mes; modo TV | Última actualización, conexión perdida, sesión vencida, bloqueo y limpieza |
| Huéspedes alojados | Personas, unidad e ingreso/salida efectiva; completar ficha y descargar | Datos incompletos explícitos, exportación en curso, sin alojados |
| Operación móvil | Tareas de limpieza asignadas y cambios de estado | Error sin perder cambio, tarea tomada por otro usuario, sin asignaciones |
| Eventos | Formulario público agrupado por Contacto, Evento y Servicios | Requerimientos condicionales de alojamiento, consulta enviada y gestión |
| Arrepentimiento | Formulario público y número de seguimiento | Solicitud duplicada, datos incorrectos, recepción y estado |

La agenda conservará filtros y vista en query string. En TV se prioriza lectura a distancia, texto además de color y navegación simple. En celular, una lista por día reemplaza la grilla extensa. La actualización de cada 10 segundos no moverá el foco ni sobrescribirá formularios; se pausa en pestañas ocultas y se reanuda al regresar. Sin conexión, se conserva el último dato con aviso de antigüedad y no se muestra como vigente.

Reutilizar controles, modales y validación ya aprobados. Los formularios largos de eventos y servicios usan página/secciones antes de introducir modales extensos. Evitar que el pago quede bajo una barra fija en móvil.

## Banco Macro: investigación y decisión pendiente

Banco Macro publica dos ofertas relacionadas con el cobro web:

- Click de Pago: el banco describe botón web y asistencia para integrar.
- viüMi Checkout: el banco lo presenta como API para integrar ecommerce; tiene portal técnico público.

**Candidata técnica inicial: viüMi Checkout**, por disponer de documentación pública de autenticación, órdenes, notificaciones y consulta. No está seleccionada comercialmente ni se asume que una cuenta Macro habilite sus APIs.

La documentación consultada describe credenciales client_id/client_secret, token obtenido en /oauth/token, creación desde backend mediante POST /api/v2/orders y consulta mediante GET /api/v2/orders/{uuid}. Expone checkout alojado por el proveedor, URLs de retorno, webhookUrl y expireLimitMinutes. Distingue ambientes de desarrollo y producción.

Antes de programar el adaptador real se debe obtener confirmación del producto, alta del comercio, credenciales de prueba, documentación vigente y validación de soporte. Verificar especialmente:
- Semántica y unidad del importe/moneda, identificación propia de la reserva y límites del importe.
- Idempotencia de creación y recuperación de una creación cuyo resultado se perdió.
- Autenticación de notificaciones, reintentos, orden de eventos y consulta autenticada de pagos.
- Vigencia mínima/máxima del checkout, anulación y pago en curso al vencer.
- Rechazos, estado pendiente, reversos y devoluciones externas.
- Métodos habilitados, costos comerciales y plazos de activación, a confirmar con el banco.

No se supone un encabezado de idempotencia o una firma de webhook no documentados. Una notificación inicia una consulta autenticada del pedido conocido; el estado enviado por el navegador o el webhook por sí solos no confirma una reserva.

El vencimiento del checkout local es el límite original del inventario, no diez minutos nuevos al abrir el proveedor. Si el proveedor solo acepta minutos enteros, su caducidad debe quedar dentro del tiempo restante validado; no redondear hacia arriba. Un resultado de creación desconocido impide crear otro pedido a ciegas.

Separar el enlace de saldo de la reserva confirmada del hold inicial: solo cobra saldo actual, con autorización propia y sin volver a retener ni liberar la cabaña. Un enlace de correo resuelve el importe vigente en servidor y puede generar un checkout nuevo; no contiene un precio confiable en la URL.

Mantener historial Mercado Pago y conciliar operaciones anteriores al corte; no anunciar dos pasarelas ni migrar identificadores de cobros antiguos. Las acciones que ejecutan devoluciones desde la aplicación quedan deshabilitadas en el alcance final, en UI y servidor; se conserva lectura y registro del reintegro externo.

### Fuentes oficiales consultadas el 2/12/2026

- https://www.macro.com.ar/empresas/cobros-y-pagos/boton-de-pago
- https://www.macro.com.ar/empresas/cobros-y-pagos/viumi
- https://developers.viumi.com.ar/page/checkout/requirements
- https://developers.viumi.com.ar/page/checkout/integration
- https://developers.viumi.com.ar/page/checkout/advanced_integration
- https://developers.viumi.com.ar/page/checkout/info
- https://developers.viumi.com.ar/page/environments

Las páginas comerciales del banco se recuperaron mediante el índice de búsqueda; las páginas de viüMi Developers se abrieron y leyeron directamente. No se verificaron credenciales ni se creó una operación de pago.

## Correo, tareas y archivos

Reutilizar Resend, Trigger.dev/outbox y Cloudflare R2 previstos por el proyecto. El dominio principal confirmado es bahiacorral.com; notificaciones.bahiacorral.com es una propuesta de subdominio emisor, no una configuración ya realizada. Falta confirmar el buzón de respuestas.

Programar 48 horas antes del ingreso, alerta de vencimiento y aviso administrativo a 24 horas, y último recordatorio a 12 horas si queda deuda. Calcular respecto de la hora local de ingreso aprobada, no respecto de medianoche UTC. Releer deuda y estado al ejecutar, invalidar jobs viejos cuando cambian fechas y evitar duplicados. Confirmación sin seña y confirmación por pago deben pasar por la misma programación.

La política de saldo (al ingreso o 24 horas antes) sigue abierta. Esta decisión afecta el texto del aviso de 24 horas y la fecha de exigibilidad; no cancela automáticamente la reserva. El pago total genera una constancia una sola vez.

Fotografías públicas y comprobantes privados comparten infraestructura, no permisos. Validar tamaño y tipo en servidor, subir con permisos acotados y entregar comprobantes mediante acceso autorizado. Una imagen administrable requiere la configuración real de almacenamiento para considerarse operativa.

## Preview y publicación

Reutilizar el proyecto Vercel existente, sin cambiar producción al publicar documentación. Cada PR funcional tendrá Preview y una base Neon de pruebas con datos ficticios; no ejecutar seeds sobre producción. Migraciones con rol migrador separadas del build, comprobación de versión antes de promover y compatibilidad con la versión anterior.

La Preview completa debe demostrar datos persistidos y flujos completos. Mientras el banco no habilite sandbox, la parte externa se podrá demostrar con un adaptador DEMO explícito, aislado por entorno y tenant, sin generar cobros ni aparentar acreditaciones reales. Los fixtures de CI existentes no se habilitan en Vercel. DEMO nunca se admite con VERCEL_ENV=production ni con base productiva. Esta modalidad es una propuesta de demostración, no una validación de Banco Macro.

Configurar flags por entorno y complejo: nuevas funciones deshabilitadas por defecto en producción. Los flags no sustituyen permisos. El servidor impide el acceso aunque alguien conozca la URL.

La aprobación de una Preview no habilita automáticamente cobros reales o DNS. La entrega productiva requiere proveedor, correo, archivos, scheduler, políticas y pruebas externas correctos. Preparar reversión de aplicación; no deshacer migraciones destructivamente.

## Fuera de alcance

Pedidos y consumo de restaurante, delivery, comandas, caja, stock de ingredientes, plano/combinación de mesas, contabilidad, facturación electrónica, conciliación bancaria automática, integración de POS, Booking/Airbnb y ejecución automática de reintegros. Eventos mantiene solicitudes y bloqueos manuales, sin presupuesto comercial ni motor de eventos completo. No agregar SaaS comercial, microservicios, Redis, WebSockets o una app nativa.

## Decisiones pendientes para el cliente

Se mantienen en ../plans/2026-12-02-client-questions.md. Se pueden avanzar migraciones, componentes y pruebas de reglas confirmadas sin inventar esas respuestas. Las funciones que dependen de cupos, políticas o condiciones comerciales no se habilitan públicamente hasta contar con su definición.

## Pruebas que definen la entrega

- Consentimiento ausente, adulterado o de otra reserva impide iniciar el pago en servidor.
- Dos reservas simultáneas por el último cupo o la misma unidad no generan sobreventa.
- Precios y datos de la estadía se conservan al cambiar tarifas, políticas o perfiles.
- Notificación repetida o retorno falso no duplica cobro, confirmación ni correo.
- Un saldo puede pagarse días después del hold; nunca se factura el importe ya pagado.
- Limpieza solo actúa sobre asignaciones autorizadas; logout o sesión vencida corta datos privados.
- Un checkout efectivo sale del padrón y deja limpieza pendiente; fechas futuras no crean alojados.
- PDF y Excel incluyen todos los registros filtrados vigentes en su snapshot y preservan documentos.
- Cambios operativos aparecen en otra pantalla conectada en el siguiente ciclo de 10 segundos más latencia de red; pérdida de conexión y antigüedad son visibles.
- Producción rechaza DEMO y funciones deshabilitadas; pruebas no usan información real.
