# Bahía Corral: diseño para completar el prototipo funcional

**Fecha:** 3 de diciembre de 2026.
**Estado:** propuesta técnica para revisión; no acredita implementación ni habilitación productiva.
**Base inspeccionada:** `FranJarma/bahia-corral`, `main`, commit `40130fd4861855c31d06414277f2344bf4e70222`.
**Sustituye:** el diseño del 2/12/2026. Conserva decisiones compatibles e incorpora el alcance comercial ampliado.
**Plan:** [24 tareas de implementación](../plans/2026-12-03-complete-platform.md).
**Contexto y evidencia:** [memoria del proyecto](../../project-context.md).
**Definiciones externas:** [preguntas para el cliente](../plans/2026-12-03-client-questions.md).

## 1. Objetivo, entregas y enfoque

Completar sobre la aplicación actual una Preview persistente en la que el cliente pueda recorrer y operar todo el alcance contratado: alojamiento, servicios, restaurante, eventos, contenido web, galerías, pagos, limpieza y reportes. Mantener la identidad y los componentes del diseño aprobado; una pantalla navegable sin persistencia o sin reglas en servidor no completa una función.

Se conserva el monolito modular Next.js, React, TypeScript, Tailwind, Better Auth, PostgreSQL/Neon y Drizzle. No se propone reescritura, microservicios ni otro repositorio. El usuario pidió actualizar este repositorio y esa decisión de arquitectura ya forma parte del proyecto.

Enfoques considerados:
1. **Extender el monolito por entregas funcionales, recomendado.** Reutilizar inventario, auditoría, autorización y componentes, corrigiendo primero las dependencias que impiden completar el circuito.
2. **Terminar solo interfaces con datos simulados.** Sirve para una revisión visual, pero no satisface reservas, publicación de contenido, exportaciones ni validación de cobros.
3. **Esperar el alta bancaria para desarrollar todo.** No resuelve los módulos que ya pueden avanzar y concentra el riesgo al final.

La elección propuesta para esta ampliación es la primera. El plan queda revisable antes de modificar producto. Las decisiones nuevas del implementador se identifican como propuestas y no se atribuyen al cliente.

**Hito A, prototipo funcional en Preview:** módulos persistentes, pruebas reproducibles, datos ficticios y pruebas de extremo a extremo. Priorizar el sandbox del producto Macro finalmente seleccionado. Si faltan credenciales o configuración de correo/archivos/jobs, registrar esa dependencia como pendiente y no declarar la integración validada. Los simuladores de CI no se despliegan en Vercel.

**Hito B, operación real:** producto bancario, credenciales, contenidos, políticas, recursos, correo, almacenamiento y scheduler verificados; datos operativos preparados, capacitación y autorización de publicación. La aprobación de una Preview no autoriza por sí sola cobros reales, DNS o promoción a producción.

## 2. Fuentes y precedencia

1. Instrucciones vigentes de Francisco y propuesta comercial final revisada en este chat el 3/12/2026.
2. Documentos de Bahía Corral sobre servicios, tarifas/condiciones, ocupación y equipamiento, incorporados al alcance.
3. Decisiones técnicas anteriores que no contradigan los puntos anteriores y diseño visual aprobado en Figma.
4. Código y configuración leídos en el commit base para describir lo que existe, no para restringir lo que ahora se contrató.
5. Planes anteriores como antecedentes, sin conservar exclusiones que el alcance nuevo reemplazó.

El sitio editable con estructura fija, las promociones, las reservas/cobros de spa y cava y el registro comercial de eventos están incluidos. La exclusión anterior de esas funciones en README/AGENTS deja de ser vigente. Continúan fuera el constructor visual libre, tienda/stock de vinos, pedidos/comandas/caja del restaurante, selección de mesas, conciliación bancaria automática, ejecución automática de reintegros y SaaS comercial.

## 3. Estado comprobado

| Área | Código actual | Brecha |
| --- | --- | --- |
| Reservas de alojamiento | Tarifas por noche/ocupación, holds, inventario exclusivo, pagos, estados y alta manual | Conservar regresiones y ampliar datos, consentimiento y saldo |
| Recuperación por correo | Main pide referencia y correo; hay un paquete local del 1/12 con OTP solo por correo | Revisar e integrar el paquete contra main antes de tocar el checkout |
| Datos de huéspedes | Contacto básico y titular por reserva | Documento, residencia, nacionalidad, acompañantes y snapshots por estadía |
| Políticas | Se guarda una cadena de versión; el formulario tiene DATES, CONTACT y PAYMENT | Paso POLICIES, aceptación real y validación en servidor |
| Catálogo de alojamiento | UnitCatalog usa PUBLIC_UNITS e imágenes de public; administración admite una imageUrl | Consulta pública desde BD, galerías, principal, alt y actualización coherente |
| Archivos | Adaptador R2 y endpoint de comprobantes privados | Flujo de imágenes públicas con permisos y validación propios |
| Sitio web | Páginas y datos de contacto escritos en JSX | Contenido por campos, borradores, preview, publicación y recuperación |
| Servicios/restaurante | No hay tablas ni módulos de reservas/carta en main | Catálogo, agendas, cupos, cobros de experiencias y carta |
| Eventos | Consulta básica con estados NEW/CONTACTED/CLOSED | Campos completos, evento comercial, presupuesto, cobros y bloqueos |
| Pagos | Mercado Pago directo; payment_requests/payments exigen reservation_id | Puerto de proveedor, objetivos de cobro y servicio Macro confirmado |
| Saldo | BALANCE todavía valida hold vigente y secreto de checkout | Acceso de saldo independiente del hold de 10 minutos |
| Reintegros | Existen ejecución y conciliación de devoluciones MP | Desactivar nuevas ejecuciones; conservar evidencia e historial |
| Limpieza/recepción | Tres estados; recepción consulta cada 15 segundos | Asignación por trabajador, actualización de 10 segundos y ocupación unificada |
| Dashboard | Lista de reservas, divisor fijo 6 y referencia a FINISHED | Agregados reales, capacidad dinámica y estado COMPLETED |
| Exportaciones/Google | No hay exportador de alojados ni socialProviders.google | Implementar ambos sin exigir cuenta para reservar |
| Calidad/despliegue | Workflow activo; Vercel READY para el main base | CI no debe autoeditar fuentes; falta probar el alcance ampliado |

No se ejecutaron nuevas pruebas de producto en esta planificación. Las copias locales son parciales y no tienen checkout Git ni dependencias. GitHub Actions #131 (checkout, parent del merge) y #132 (documentación del PR #3) constan exitosos; no prueban las funciones nuevas.

## 4. Invariantes que no se negocian al ampliar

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

## 5. Datos del huésped y políticas

Ampliar guests y crear reservation_occupants. GuestProfileInput incluye firstName, lastName, documentType, documentNumber, address, nationality, province, country, email y phone. Documento como texto, sin convertirlo a número. Los campos nuevos son obligatorios para titulares nuevos según el flujo aprobado; históricos incompletos no se rellenan con valores inventados. Acompañantes no necesitan cuenta ni correo.

Cada ocupante mantiene snapshot por estadía. El titular es contacto y no se presume alojado sin identificarlo dentro del grupo. Falta confirmar la documentación exigida a extranjeros/menores y si el titular puede reservar para otros.

Crear policy_versions inmutables y reservation_consents. Las cotizaciones nuevas fijan la versión que mostrarán y la aceptación registra reserva, versión y hora de servidor. Los históricos se distinguen como LEGACY_NOT_CAPTURED. Publicar condiciones nuevas no altera aceptaciones previas.

Checkout: Estadía → Datos → Políticas → Pago → Resultado. La casilla empieza desmarcada; invocar directamente el endpoint de pago sin aceptación también falla. Recuperación del checkout conserva la versión vinculada y exige el consentimiento pendiente. Servicios de pago reutilizan el mismo contrato de políticas al incorporar su referencia de reserva.

Carga inicial: desayuno 08:00–10:00 en ficha y confirmación; limpieza incluida desde tres noches; reglas de música, ruidos, fumar y mascotas en las condiciones suministradas. No implementar un motor que interprete legislación o ejecute devoluciones automáticamente.

## 6. Imágenes y galerías

Reutilizar media_assets y StoragePort con dos flujos explícitos:
- Evidencia privada: PDF/JPEG/PNG y autorización ligada al cobro/reserva; conservar controles existentes.
- Imagen pública: JPEG/PNG/WebP, subida a staging privado, verificación real de tamaño/firma, procesamiento y escritura de un nuevo objeto público inmutable.

Propuesta técnica inicial de límites: 8.000.000 bytes por archivo y 40.000.000 píxeles de entrada; WebP final con ancho máximo 1920, sin agrandar, respetando orientación y eliminando metadatos. Confirmar compatibilidad de sharp con Node 22 al fijar la dependencia. El nombre original no determina ruta ni tipo. No servir archivos pendientes o rechazados.

La finalización publica el resultado normalizado y metadatos de dimensiones. Un comprobante no puede convertirse en imagen pública cambiando un booleano o el tipo desde el navegador. Usar media:manage en el flujo público; el permiso payments:register continúa limitado a evidencias.

accommodation_photos relaciona unidad y asset, posición, alt y principal. Reordenar, reemplazar y retirar funciona sin editar código. Cero fotos se muestra como estado sin galería; si hay fotos, hay exactamente una principal. El catálogo y la ficha consumen los mismos datos publicados de la BD, no PUBLIC_UNITS. Los activos actuales se importan como carga inicial conservando las fotos aprobadas.

Servicios, carta y sitio reutilizan las mismas imágenes validadas. Retirar una referencia no borra binarios aún usados por una publicación, galería o versión recuperable; no introducir borrado destructivo automático. Costos/planes y cuotas reales del proveedor se configuran por separado; no prometer capacidad ilimitada.

## 7. Sitio web administrable

Módulo site-content y sección /admin/sitio-web. PageKey cerrado: HOME, ABOUT, EXPERIENCES, EVENTS, CONTACT. Definir un esquema por página con títulos, bajadas, textos, portadas/secciones habilitadas y botones. Reutilizar la composición actual y tokens aprobados.

No es un constructor libre: no admitir nuevas páginas, columnas, fuentes, estilos, código o HTML arbitrario. Validar longitud, campos e imágenes en servidor. Enlaces internos dentro de un conjunto permitido; mailto/tel/WhatsApp y redes a destinos configurados y validados. Rechazar javascript:, data: y redirecciones arbitrarias.

Separar:
- site_page_revisions: contenido inmutable por página, autor y revisión.
- site_page_state: punteros de borrador y publicación, con control de concurrencia.
- site_settings_revisions/state: contacto, WhatsApp y redes compartidos, sin copias por página.
- site_publications: historial de publicación/restauración, responsable y revisión anterior.

Guardar requiere expectedRevisionId. Dos editores no se pisan: el segundo recibe conflicto y conserva sus cambios locales para revisar. Publicar exige permiso y que el borrador esperado siga siendo el actual. La publicación se confirma en una transacción antes de responder éxito.

Restaurar copia la publicación anterior a una nueva revisión y la publica como un nuevo evento; no modifica el contenido histórico. Requiere expectedDraftRevisionId y expectedPublishedRevisionId para rechazar un estado que cambió. Las revisiones previas se conservan, incluido un borrador que el usuario hubiera guardado. La UI pide confirmación y muestra qué versión se recuperará.

La vista previa usa los mismos componentes públicos, en un iframe de ancho celular/computadora, desde una ruta administrativa con sesión y tenant; no expone borradores mediante un parámetro en una página pública. Consultar una revisión específica guardada. Sin caché pública, indexación ni acceso de huéspedes.

El lector público obtiene solo la versión publicada, con contacto global publicado único. Empezar con lectura dinámica explícita de las cinco páginas para evitar que publicar requiera build o intervención del desarrollador. Imágenes con claves inmutables evitan URLs reutilizadas con bytes viejos. Metadata usa título/descripción publicados por página.

Tarifas, capacidades, servicios, menús y disponibilidad se leen de sus módulos, fuera del JSON editorial. Cambiar un precio operativo se refleja sin publicar una copia del precio como texto. Las políticas continúan en policy_versions, no como texto duplicado del CMS.

Contrato:
- saveSiteDraft(actor,{page,expectedRevisionId,content}): Promise<SiteDraft>
- getSitePreview(actor,{page,revisionId}): Promise<SitePreview>
- publishSitePage(actor,{page,expectedRevisionId}): Promise<SitePublication>
- restorePreviousSitePage(actor,{page,expectedDraftRevisionId,expectedPublishedRevisionId}): Promise<SitePublication>
- getPublishedSitePage(tenantId,page): Promise<PublishedSitePage>
- saveSiteSettingsDraft/publishSiteSettings/restorePreviousSiteSettings: mismas garantías para contacto compartido.

Propuesta de permisos: OWNER/PLATFORM_ADMIN editan y publican; STAFF prepara borradores; CLEANING no accede. Confirmar quién publicará realmente con Bahía Corral; el servidor siempre aplica content:edit y content:publish por separado.

## 8. Tarifas y promociones

Extender el motor de noches existente y sus snapshots, sin otro cálculo en componentes. Promoción de alojamiento por unidad/período y descuento por importe o porcentaje; nunca modificar una cotización aceptada al editar la promoción.

Propuesta inicial de aplicación: por noche, luego de resolver tarifa base/especial; una promoción por unidad/noche, sin acumulación. Rechazar vigencias solapadas para la misma unidad y descuentos que produzcan valores negativos. Es una decisión propuesta y se confirma con el cliente antes de habilitarla; no asumir cupones, campañas, fidelización o combinaciones automáticas.

NightPrice conserva baseCents, discountCents, promotionId/version y amountCents. La seña se calcula sobre el total final, con la regla de redondeo existente. Snapshot de la regla aplicada y del importe; desactivar una promoción afecta solo cotizaciones futuras.

Carga inicial de tarifas según información del cliente y vigencias validadas; comprobar cabañas por ocupación, monoambientes/habitación de tarifa fija y capacidad física separada de ocupación tarifaria. El precio público y la cotización usan la misma fuente.

## 9. Catálogo y reservas de servicios/restaurante

service-bookings administra catálogo y reservas; restaurant-menu conserva carta y platos separados.

Catálogo: nombre, descripción, fotos/principal, precio, modalidad, duración, horarios, cupos, acceso incluido/separado, publicar/despublicar, activar/desactivar sin borrar historial. Servicios iniciales: masajes, inmersión, circuito de spa, cardio y cava. Los textos de spa/bienestar pueden agrupar la presentación sin inventar una sexta agenda independiente.

Reglas suministradas: masajes 45 min, inmersión 45 min, circuito 150 min; cava mínimo 4, máximo 15 y apertura mínima ARS 100.000, valores iniciales administrables. Circuito contratado como conjunto; cardio sin cargo para alojados e incluido en el circuito. Cava registra una preferencia de vinos como nota, sin tienda ni stock. Cupos/horarios reales y acceso independiente de cardio necesitan definición del cliente.

Modelo: bookable_resources, services, service_schedules, service_bookings, service_allocations y service_blocks. Cada servicio reserva un recurso con intervalo y cupo definidos; servicios diferentes pueden compartirlo. Restaurante es un recurso por turnos/comensales, máximo 150, sin mesas físicas.

Para evitar sobreventa con duraciones distintas, serializar los cambios por tenant/recurso/día mediante bloqueos transaccionales estables. Comprobar capacidad por subintervalos con barrido de inicios/finales; no sumar indiscriminadamente todas las reservas que tocan un intervalo. Usar intervalos [inicio,fin), con salidas antes que entradas en el mismo instante. No depender de comprobaciones solo en frontend.

Al reservar/cambiar/cancelar, bloquear todos los días/recursos afectados en orden, releer asignaciones y guardar en una sola transacción. Bloqueo manual en conflicto informa el problema; no cancela ni reserva una parte de una selección múltiple. No bajar cupo por debajo de reservas activas.

Web y administración llaman al mismo caso de uso. Las experiencias de pago retienen cupo mientras se completa el checkout y conservan un snapshot financiero; confirmación al cubrir seña. La expiración no libera pagos inciertos ni reservas confirmadas. Un cambio de precio no altera una reserva existente; cambiar servicio/participantes exige presentar y aceptar una nueva cotización, mientras una corrección operativa no reescribe el snapshot.

Restaurante confirma por correo y controla cupos, sin cobro de consumo. Cardio incluido puede operar con reserva sin generar pago. No extender a coordinación automática de profesionales/comisiones/salas combinadas; validar que las agendas acordadas representen la operación real.

Las modificaciones de reservas ya confirmadas/cobradas se gestionan administrativamente. Mostrar cotización y diferencia antes de confirmar la modificación; hasta esa confirmación, la asignación y el precio anteriores siguen vigentes. Al aceptar, una transacción bloquea los recursos viejos y nuevos, valida disponibilidad, aplica el cambio y registra una revisión financiera. Un conflicto revierte todo y conserva la reserva anterior. El dinero recibido continúa asociado al mismo objetivo: aumentos generan saldo; reducciones que excedan lo cobrado generan un excedente a resolver administrativamente, sin reintegro automático. Una reserva confirmada conserva su estado por esta acción auditada y no vuelve a depender de un hold vencido. Editar tarifas/promociones sin esta acción nunca recotiza reservas existentes.

## 10. Eventos comerciales y bloqueos

Conservar event_inquiries para consultas y añadir events/event_quotes para la gestión posterior. Consulta recibida no equivale a evento confirmado ni bloquea disponibilidad. Formulario completo: contacto, tipo, fecha, horarios, asistentes, espacios, alojamiento/cantidad, exclusividad, gastronomía y observaciones.

Registrar presupuesto enviado, importe, condiciones y revisiones; estado del evento PENDING/CONFIRMED/CANCELLED. El presupuesto lo elabora la administración, no un cotizador automático. Señas, pagos y saldos usan el registro financiero común; contratación y cobro se coordinan administrativamente. No abrir checkout público de eventos.

Crear/editar/enviar una revisión no cambia el importe vigente. Una acción administrativa explícita acceptEventQuote(actor,{eventId,quoteRevisionId,expectedCurrentRevisionId,reason}) registra qué revisión fue acordada con el cliente, responsable y fecha; esa revisión define el importe del evento. Exigir una revisión vigente antes de asignar sus cobros al evento. Cambiarla requiere la misma confirmación explícita, conserva versiones/pagos y recalcula deuda o excedente. Cambiar condiciones/precio no confirma espacios por sí solo; confirmar el evento exige que todos sus bloqueos se hayan validado en la misma transacción.

event_blocks relaciona evento, espacios/recursos y bloqueos de alojamiento. Selección de restaurante/jardines y unidades explícita. La exclusividad incluye todas las unidades activas y espacios contratados, aunque no haya pernocte. Nuevas unidades publicadas deben heredar los bloqueos exclusivos futuros que las incluyan; probar el alta de una séptima unidad.

Para alojamiento, la administración define expresamente las noches bloqueadas; no inferirlas silenciosamente de una hora de evento. Para espacios/servicios, usar inicio/fin reales, con fecha final explícita si cruza medianoche.

Crear o cambiar una selección bloquea recursos en orden y comprueba toda la disponibilidad. Ante un conflicto se revierte la operación completa; no cancelar reservas previas ni dejar bloqueos parciales. Cancelar un evento libera solo sus bloqueos y conserva presupuesto, cobros e historial.

## 11. Registro financiero y Macro

El esquema actual exige reservation_id incluso en payment_requests, payments, payment_evidence y refund_requests. No crear reservas de cabaña ficticias para cobrar una experiencia o registrar un evento.

Contrato común:
PaymentTarget =
{kind:'ACCOMMODATION',id:string} |
{kind:'SERVICE',id:string} |
{kind:'EVENT',id:string}.

OnlinePaymentTarget excluye EVENT. Adaptar tablas con referencias opcionales y CHECK de exactamente un objetivo, FKs compuestas por tenant y compatibilidad con registros antiguos. En payment_requests, quote_id es obligatorio solo para alojamiento; servicios usa su snapshot de cotización. Hacer esta migración después de crear service_bookings y events. Adaptar también evidencias, ajustes, reintegros y entregas de notificaciones cuando corresponda.

Mantener el caso existente createPaymentRequest como wrapper compatible para alojamiento. Nuevo createTargetPaymentRequest toma el objetivo autorizado y resuelve importe/moneda en servidor. El enlace de saldo tiene secreto y vigencia propios, independiente del hold inicial. Consultar saldo actual y bloquear el objetivo al crear/reutilizar un cobro.

Registrar siempre un cobro manual efectivamente recibido, aunque exista una sesión externa cobrable. En esa transacción se deja de reutilizar el enlace local antiguo y se marca su conciliación; solo se solicita anulación externa si el producto la soporta y se verifica el resultado. Invalidar una URL local no impide un cobro de una sesión ya abierta. Si llega un pago adicional, registrarlo exactamente una vez y abrir incidencia por excedente, sin ocultar dinero, reabrir la reserva ni devolver automáticamente. Mientras una orden anterior siga incierta no generar otra a ciegas. La garantía local es no duplicar intentos/evidencia; no prometer impedir un movimiento que el proveedor todavía admite.

getPaymentTotals devuelve grossPaidCents, refundedCents, netPaidCents, outstandingCents y excessCents. Para una reserva activa, deuda = max(importe aceptado - neto cobrado, 0) y excedente = max(neto cobrado - importe aceptado, 0); para una cancelada no crear deuda de alojamiento por registrar una devolución. Un excedente o pago tardío se muestra como incidencia para resolver; no autoriza por sí solo un reintegro ni interpreta la política de cancelación. Separar solicitud, importe autorizado y reintegro realmente ejecutado. Ajustes conservan cobro original, motivo y responsable.

PaymentGateway expone createCheckout y getOrder; resultado normalizado con proveedor, id, estado, importe, moneda y evidencia. Factoría elegida en servidor por entorno/tenant; no por datos enviados por el navegador. Conservar Mercado Pago para lectura/conciliación de operaciones históricas e impedir nuevas ejecuciones de devoluciones en UI y endpoint.

**Confirmado en documentación oficial el 3/12:** viüMi Checkout publica ambientes development y production separados, y solicita client_id/client_secret. No se ha obtenido acceso ni confirmado que sea el producto contratado. Click de Pago es otra oferta; no atribuirle sin prueba las APIs de viüMi.

Priorizar sandbox del producto elegido para la Preview. Antes de codificar el adaptador real, verificar unidad monetaria, referencia, idempotencia, recuperación de creación incierta, consulta, estados, expiración y validación de notificaciones. No inventar firma o encabezado del proveedor. Un callback/retorno del navegador no acredita dinero: consultar la orden conocida mediante API autenticada y comparar importe/moneda/objetivo.

El checkout de alojamiento respeta el tiempo restante del hold original; un saldo confirmado no crea ni libera inventario. Aprobar después de anular/vencer registra incidencia y dinero real sin reabrir la reserva. Si una operación es incierta, conciliar antes de otro intento.

No desplegar fixtures de CI como pagos del banco. Una demostración propia necesitaría autorización y rotulación explícitas; no forma parte de la verificación de Macro. Producción rechaza configuración sandbox y funciones no habilitadas.

Fuentes:
- https://developers.viumi.com.ar/page/environments
- https://developers.viumi.com.ar/page/overview
- https://developers.viumi.com.ar/page/checkout/requirements
- https://developers.viumi.com.ar/page/checkout/integration
- https://www.macro.com.ar/empresas/cobros-y-pagos/boton-de-pago

## 12. Comunicaciones, cancelaciones y tareas

Reutilizar outbox/Trigger.dev y Resend. Contexto del objetivo, versión de planificación y fecha de exigibilidad persistidos; releer estado/deuda antes de ejecutar. Correo de confirmación de seña distinto de constancia de saldo cancelado.

Avisos de 48, 24 y 12 horas respecto del ingreso 15:00 o inicio del servicio; alerta administrativa por saldo vencido según la política aplicable. Alojamiento conserva el valor almacenado AT_CHECKIN; servicios usa AT_START; ambos se normalizan como fecha de exigibilidad en el contrato común. BEFORE_24H es la alternativa anticipada. La contradicción documental sobre el vencimiento está pendiente del cliente. Configurar las dos posibilidades y habilitar la que confirme; no fijar 24 h como hecho aprobado.

Reprogramar cambios de fecha con versión que invalide jobs anteriores. Entregas idempotentes por objetivo/tipo/versión; un reintento no duplica confirmaciones. Confirmación sin seña también programa avisos. Un cobro completo antes de ejecutar el job evita el recordatorio.

Botón de arrepentimiento lleva a formulario persistido y seguimiento administrativo, no mailto. Registrar solicitud, importes solicitados/autorizados/reintegrados y evidencia del reintegro ejecutado fuera del sistema. Solicitar cancelar no devuelve dinero por sí solo.

El dominio principal confirmado es bahiacorral.com; notificaciones.bahiacorral.com es propuesta, no alta realizada. Falta buzón de respuestas/alertas y dominio emisor verificado. No informar envío exitoso si el proveedor falla o no está configurado.

## 13. Operación, huéspedes y reportes

Limpieza PENDING → IN_PROGRESS → READY, independiente de reserva. Check-out efectivo marca pendiente de forma idempotente. CLEANING lee/cambia solo unidades asignadas; OWNER/STAFF operan recepción. Propuesta inicial: una asignación responsable por tarea; colaboración múltiple y excepción de check-in con limpieza pendiente se consultan antes de habilitarlas.

Ocupación integra alojamiento, servicios, restaurante y bloqueos; vistas diaria/semanal/mensual y modo TV. Una consulta autorizada con generatedAt y un hook compartido actualiza cada 10.000 ms, sin solapar peticiones; pausa al ocultarse y refresca al volver. Indicar desconexión, última respuesta correcta y sesión vencida. No mover el foco ni sobrescribir formularios.

TV muestra operación y nombres necesarios, sin DNI/domicilios/importes. No crear pantalla pública con información privada. Recibir un 401 corta el refresco y el acceso a los datos. Celular usa lista diaria; comparar 1920×1080, notebook y móvil con Figma.

Alojados se obtienen por checkin_actual/checkout_actual e IN_STAY, no por fechas futuras. Cada ocupante registrado aparece con documento, domicilio, provincia, país/nacionalidad, unidad y permanencia. Exportar PDF/XLSX desde una misma consulta/snapshot y filtros, sin límite de la página visible, con permisos y sin caché pública.

Propuesta de exportación: pdf-lib + @pdf-lib/fontkit y ExcelJS, verificando versiones/licencias/compatibilidad al fijar lockfile. Fuente incrustada con cobertura de los caracteres admitidos; documentos como texto y valores de usuario como celdas de texto, nunca fórmulas. PDF con encabezados repetidos y páginas legibles.

Dashboard usa consultas agregadas propias, no 250 filas ni seis unidades fijas. Separar reservas, cobrado, reintegrado, neto y deuda; contar COMPLETED como salida y mostrar período/criterio de ocupación. Incluir servicios y eventos en finanzas sin convertir el panel en contabilidad.

### Acceso opcional con Google

Google corresponde al portal de huéspedes, no a un nuevo mecanismo de alta de personal. Permite crear/acceder a una cuenta huésped y vincular reservas solo desde identidad verificada del mismo correo y tenant. Reservar por web y acceder con OTP siguen disponibles sin cuenta.

La vinculación de cuentas exige una sesión/identidad verificada; una coincidencia de texto de correo no concede acceso. No crear memberships por registrarse con Google ni cambiar el login administrativo de usuario/contraseña. Probar recuperación, cuenta nueva, identidad ya existente, vínculo explícito y acceso directo al panel sin rol.

## 14. Permisos y activación

Extender la matriz actual, sin inventar roles nuevos:
- content:edit, content:publish y media:manage separados; policies:manage publica políticas con su versionado propio.
- services:manage para configuración; services:book para operación.
- menu:manage para carta; exports:guests para descargas.
- events:manage existente conserva gestión de eventos; payments:register conserva cobros manuales.

Propuesta: OWNER/PLATFORM_ADMIN administran configuración y publican; STAFF opera reservas/eventos/pagos, prepara borradores y descarga alojados; CLEANING solo tareas asignadas. Cambios adicionales de permisos se confirman con responsables; no reducir la excepción sin seña ya autorizada para OWNER y STAFF.

Flags reales por entorno/tenant solo para las capacidades incorporadas. Un endpoint deshabilitado falla aunque se conozca su URL. No añadir un sistema comercial de planes SaaS.

## 15. Migraciones, pruebas y salida

Migraciones aditivas y numeradas después de conciliar 0006-guest-email-access.sql local. Backfill explícito de históricos; RLS/FORCE RLS y FKs compuestas en todas las tablas del tenant. No migrar ni sembrar durante build.

Revisión por entregas: tests puros → PostgreSQL real para transacciones/RLS → E2E con fixtures solo en CI → sandbox/proveedores en Preview → revisión visual. Se conserva Vitest, Testcontainers y Playwright. CI usa npm ci, permisos mínimos y no corrige/empuja fuentes antes de validar.

Cinco riesgos principales con pruebas obligatorias:
1. Saldo después de hold y pago parcial concurrente: no doble cobro ni cambio de inventario.
2. Últimos cupos y bloqueos de varios recursos: una transacción, sin sobreventa ni éxito parcial.
3. Publicación/restauración concurrente e imágenes referenciadas: no perder versiones ni publicar pruebas/archivos privados.
4. Recordatorios con fechas cambiadas y retries: deuda actual, versión correcta y una entrega.
5. Exportaciones/históricos/tenant y unidad nueva durante exclusividad: integridad, privacidad y alcance completo.

Comparar Figma y usar Impeccable en implementación para auditoría/pulido, conservando concepto y activos. Revisar el lote de pantallas completo una vez estabilizadas las funciones y repetir solo sobre defectos/cambios posteriores.

La publicación requiere evidencia por commit y entorno. Preparar migración y rollback compatible, validar configuración externa, entregar guía y capacitación. El soporte correctivo y demás condiciones comerciales siguen en la propuesta; este documento no altera precio, plazo ni financiación.

## Referencias de herramientas locales

- https://sharp.pixelplumbing.com/api-constructor/
- https://sharp.pixelplumbing.com/api-output/
- https://github.com/exceljs/exceljs
- https://pdf-lib.js.org/
