# Definiciones pendientes de Bahía Corral

Fecha: 3 de diciembre de 2026.
Complementa el alcance final. No convierte pedidos ya incluidos en adicionales ni habilita funciones nuevas por silencio.

## Reglas ya documentadas

No volver a preguntar como si fueran desconocidas: seis alojamientos iniciales; check-in 15:00 y check-out 10:00; desayuno 08:00–10:00; limpieza incluida desde tres noches; niños menores de cuatro sin cargo pero con capacidad; seña inicial 50% en alojamiento y experiencias contratables de spa/cava; cava de cuatro a quince personas y apertura mínima ARS 100.000; circuito de spa conjunto; cardio sin cargo para alojados e incluido en el circuito; restaurante hasta 150 comensales; cartas Turista/Ejecutivo/a la Carta; actualización de ocupación cada diez segundos; saldo impago sin cancelación automática; contenido web con estructura fija; eventos con presupuesto y cobros administrados, sin contratación pública automática.

Los precios/duraciones suministrados son datos iniciales a ratificar si cambiaron, no decisiones que el programador deba inventar. Masajes e inmersión: 45 minutos; circuito: 150 minutos.

## Mensaje preparado para el cliente

Hola, ¿cómo están? Para configurar la plataforma con las reglas de trabajo de Bahía Corral, necesitamos completar estas definiciones:

1. **Cobro de Banco Macro.** ¿Qué producto de cobro web habilitará el banco y quién es el contacto comercial/técnico? Necesitamos acceso al ambiente de pruebas y luego el procedimiento de habilitación. Las credenciales se entregarán por un medio seguro, fuera de documentos o mensajes públicos.
2. **Vencimiento del saldo.** En los documentos figura pago del saldo al ingreso y también vencimiento 24 horas antes. ¿Cuál se aplicará al alojamiento y cuál a spa/cava? Esto define cuándo se emite la alerta por deuda vencida, manteniendo los avisos de 48, 24 y 12 horas.
3. **Agendas de experiencias.** ¿Cuáles son los días, horarios, separación entre turnos y cupos reales de masajes, inmersión, circuito y cava? ¿Hay servicios que comparten el mismo espacio y no pueden reservarse simultáneamente? Confirmar si cambió algún precio/duración informado.
4. **Condiciones de acceso.** Ratificar el acceso de visitantes no alojados a las experiencias y definir si cardio se reserva por separado o solo como acceso incluido en alojamiento/circuito. No se presume un cobro online para todos los servicios.
5. **Restaurante.** Dentro de las 150 personas máximas, ¿qué franjas, duración y cupo operativo por turno se ofrecerán? ¿Qué anticipación, tolerancia y reglas de modificación/cancelación necesitan?
6. **Eventos y espacios.** Confirmar los nombres de los sectores contratables, cómo se define la exclusividad y qué noches deben bloquearse cuando afecta alojamientos. Para eventos que pasan medianoche, indicar inicio y final completos.
7. **Datos de huéspedes.** ¿Qué documento se registra para extranjeros sin DNI argentino y qué identificación deben completar los menores? ¿Hay una planilla actual que debamos reproducir en el listado/exportaciones?
8. **Titular y alojados.** ¿El titular puede reservar para otras personas sin alojarse? El listado de alojados reflejará a las personas efectivamente ingresadas.
9. **Ingreso con limpieza pendiente.** ¿Se impide el check-in hasta estar listo o se permite una excepción de un responsable con motivo registrado?
10. **Asignaciones de limpieza.** ¿Quién asigna las unidades y hay una sola persona responsable por tarea o necesitan colaboración de varias?
11. **Publicación del sitio.** ¿Quién prepara borradores y quién autoriza la publicación? La propuesta inicial permite al personal preparar contenidos y al Dueño publicarlos. Entregar el material definitivo y los destinos autorizados para botones/redes.
12. **Promociones.** Indicar descuentos, fechas y alojamientos aplicables. Confirmar si se aplican por noche o por estadía y si deben combinarse. La propuesta inicial del sistema es una promoción por unidad/noche, por importe o porcentaje, sin acumulación.
13. **Políticas y comunicaciones.** Ratificar los textos finales de establecimiento, reservas, cancelación, reintegro y cambios de fecha. Confirmar el buzón de consultas/respuestas y el destinatario de las alertas administrativas, además de los contactos públicos.
14. **Puesta en marcha.** ¿Quién administra actualmente el dominio/correo y hay reservas futuras o datos que deban cargarse antes de usar la plataforma? Acordar la fecha de corte y responsables para la validación.

## Consulta técnica al proveedor de pagos

El producto todavía no está seleccionado. viüMi documenta ambientes development/production, pero eso no habilita automáticamente al comercio.

Solicitar documentación vigente, identificación del comercio, credenciales de sandbox, métodos de pago de prueba y casos aprobados/rechazados/pendientes. Verificar:
- Unidad monetaria y moneda, referencia propia, expiración y consulta autenticada de órdenes.
- Garantía de idempotencia o procedimiento para recuperar una creación cuyo resultado es incierto.
- Validación de notificaciones, reintentos, eventos desordenados y aprobación posterior al vencimiento.
- Comportamiento de un enlace de saldo cuando cambia la deuda por un cobro manual.
- Procedimiento externo de devoluciones y evidencia consultable.
- Condiciones comerciales y proceso de habilitación productiva.

## Tratamiento durante el desarrollo

Se puede avanzar con reglas confirmadas, persistencia y pruebas internas. Las configuraciones no confirmadas permanecen deshabilitadas para operación real; los ejemplos de prueba se identifican como tales.

Las respuestas se registrarán en la memoria/diseño antes de activar las funciones afectadas. Las propuestas técnicas de este documento no se presentarán como decisiones ya aprobadas por el cliente.

No se envió este mensaje ni se contactó al banco desde esta revisión.
