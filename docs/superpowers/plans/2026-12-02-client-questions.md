> **Antecedente sustituido el 3/12/2026.** Usar [el documento vigente](2026-12-03-client-questions.md). Las exclusiones, tareas y decisiones de este archivo se conservan como historia y no definen el alcance actual.

# Preguntas para Bahía Corral

Fecha: 2 de diciembre de 2026.
Estas preguntas completan definiciones que el presupuesto no fija; no reabren funciones ya acordadas.

## Mensaje listo para enviar

Hola, ¿cómo están? Estoy organizando el desarrollo de la plataforma y necesito confirmar estos puntos para que el sistema refleje cómo trabajan:

1. **Banco Macro:** ¿ya trabajan con viüMi o Click de Pago? ¿Quién es el contacto o ejecutivo del banco para consultar el alta de un checkout web, las credenciales de prueba y las condiciones del servicio? La integración la hacemos nosotros.
2. **Acceso a servicios:** ¿spa, sala de cardio y cava podrán reservarlos también personas que no se alojan? ¿Alguno está incluido con la estadía?
3. **Turnos y cupos:** para masajes, inmersión, circuito de spa, cardio y cava, ¿cuáles son los días y horarios, la duración, el tiempo entre turnos y la capacidad? ¿Qué servicios comparten un mismo espacio o personal y no pueden realizarse al mismo tiempo?
4. **Condiciones de esas reservas:** ¿se confirman automáticamente al reservar o necesitan aprobación? ¿Se cobra una seña/total online o se paga presencialmente? ¿Con cuánta anticipación se puede reservar, modificar o cancelar?
5. **Restaurante:** dentro del máximo de 150 personas ya informado, ¿qué horarios, duración de turnos y cupos operativos quieren ofrecer por franja? ¿Hay anticipación mínima, tiempo de tolerancia o reglas particulares para grupos?
6. **Saldo del alojamiento:** después de la seña del 50%, ¿el saldo vence 24 horas antes o se paga al ingresar? Si se adeuda, mantenemos la reserva y enviamos los avisos previstos, sin anulación automática.
7. **Políticas:** ¿nos pueden enviar los textos definitivos de las reglas del establecimiento, cancelación, reintegro, arrepentimiento y cambios de fecha para mostrarlos y registrar su aceptación antes del pago?
8. **Ingreso y servicios incluidos:** ¿cuáles son los horarios de check-in y check-out, qué incluye el desayuno y cómo se organiza la limpieza según la duración de la estadía?
9. **Huéspedes:** para extranjeros sin DNI argentino, ¿registran pasaporte u otro documento? ¿Qué datos de identificación necesitan completar para los menores? ¿Hay un formato de planilla que ya utilicen y debamos tomar como referencia?
10. **Limpieza:** ¿quién asigna cada alojamiento al personal? ¿Cada tarea tiene una sola persona responsable o pueden trabajar varias?
11. **Contenidos:** ¿nos pueden compartir fotografías, descripciones, equipamiento, tarifas y temporadas de los alojamientos, y los menús, platos, precios y fotos del restaurante, además de la información de cada servicio?
12. **Correo y puesta en marcha:** ¿qué correo reciben y responden para reservas? ¿Quién administra el dominio y el correo actual? ¿Hay reservas futuras que debamos cargar antes de empezar a usar el sistema?

13. **Titular de la reserva:** ¿puede reservar una persona para otras sin alojarse, o el titular siempre forma parte del grupo alojado?
14. **Ingreso y limpieza:** si el alojamiento todavía figura pendiente o en limpieza, ¿el sistema debe impedir el check-in o permitir que un responsable lo autorice con un motivo?

La pantalla de ocupación se actualizará automáticamente cada 10 segundos, con la conexión y la última actualización visibles.

## Consulta técnica al banco o viüMi

Solicitar, por un canal seguro y sin pegar claves en mensajes compartidos:
- Producto y modalidad habilitada para checkout web a medida, identificación del comercio y responsable técnico.
- Sandbox, credenciales y documentación vigente; procedimiento para pasar a producción.
- Creación de pedidos, referencia del comercio, consulta autenticada y mecanismo de recuperación ante timeouts.
- Idempotencia, verificación de notificaciones, reintentos y estados de pagos en curso.
- Vencimiento ajustable, granularidad y cancelación del link.
- Enlaces de saldo, moneda/unidad monetaria y límites aplicables.
- Gestión externa de devoluciones y cómo consultar su evidencia.
- Comisiones, acreditación y tiempos de habilitación, que deberá aprobar el comercio.

No se ha enviado este mensaje ni se ha contactado al banco desde esta revisión.
