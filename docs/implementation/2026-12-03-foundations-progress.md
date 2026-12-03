# SDD ledger — plan: docs/superpowers/plans/2026-12-03-complete-platform.md

Alcance de esta ejecución: tareas 1–4, autorizado por Francisco después de la recomendación de primera entrega. Las tareas 5–24 conservan su planificación y no forman parte de este lote.

Base remota: 8bed34959141d088330ed0ee34bbd8327b0c07e2 (documentación sobre main 40130fd).
Rama: feat/foundations-reservations-20261203.

Pre-flight: Task 1 → Task 2: runner descubre 0006 y registra checksum; importar el SQL original sin modificar migraciones aplicadas.
Pre-flight: Task 2 → Task 3: identidad por correo y contacto conservan compatibilidad; perfil agrega campos sin reescribir estadías anteriores.
Pre-flight: Tasks 2/3 → Task 4: checkout recuperado necesita exponer aceptación persistida; aceptar políticas no renueva hold ni confirma pago.
Pre-flight: Task 4 → pagos/holds: servidor comprueba consentimiento inicial; saldo e históricos no exigen aceptación retroactiva inventada.

Ruling: ejecución acotada a tareas 1–4 — coincide con la entrega recién propuesta y autorizada — ampliar el lote sin avisar retrasaría el primer resultado revisable.
Ruling: checkout aislado reconstruido desde GitHub — el directorio original solo tenía copias parciales y la terminal no resuelve hosts externos — conservar los SHA de origen y publicar únicamente diferencias mediante la conexión autorizada.
Ruling: verificación en GitHub Actions cuando no sea posible localmente — Node 22 está disponible, pero faltan paquetes en caché, la red está restringida y Docker no está iniciado — no atribuir tests remotos a una ejecución local ni marcar completos casos sin evidencia.

Task 1: in progress. RED preparado para descubrimiento, repetición, rollback, checksum y concurrencia del migrador. CI pasa a comprobaciones sin editar ni empujar fuentes y npm ci. Runner sin cambiar hasta observar RED.

Task 1: RED observado en run 135, commit 07625e1: 4 fallos esperados del migrador y 47 regresiones de integración verdes. La migración nueva no se descubre, el fallo/checksum se ignora y los migradores compiten. Corregir además el orden de imports detectado por lint; no es un fallo funcional.

Task 1: complete (commit funcional ecf56f6, run 139). Lint, formato, tipos, unitarias, build, 51 pruebas de integración y flujos E2E completados con éxito. El lockfile coincide con package.json y no se modificó sin necesidad. Se añadió caché de npm y cancelación de checks duplicados en 1d7275e; no altera la aplicación.

Task 2: in progress. Se incorporan primero los tests preparados localmente para observar la ausencia del acceso por correo sin referencia. No se incorpora todavía su implementación.

Task 2: RED observado en run 144, commit 4aa7119. El endpoint devuelve 400 porque exige reference; el nuevo flujo por correo no existe. Se integra el paquete local revisado, conservando el migrador nuevo y las correcciones del checkout de main. No se sobrescriben README/AGENTS con las versiones antiguas del paquete.

Dependencia externa: Vercel no tiene RESEND_API_KEY ni RESEND_FROM_EMAIL configurados para Preview. Se consultó a Francisco por la cuenta; los simuladores quedan únicamente en CI con base local descartable. El envío real continúa pendiente hasta configurar y verificar el dominio/remitente.

Task 2: integración y calidad verdes en run 146, commit 637d5e4. La instalación del navegador sigue pendiente; todavía no se marca completa la tarea.

Ruling: preparar las pruebas de Task 3 mientras se resuelve la instalación del navegador en CI — los casos de datos y RLS son independientes del renderizado — si hay una regresión visual se detectará en el cierre del lote, y no se declarará validada antes.
Ruling: continuar por el conector de GitHub tras cambiar los permisos del entorno — la terminal falla al preparar el sandbox por una ruta POSIX incompatible con Windows y la escritura local también falla — los commits remotos y este registro son la evidencia; no se intenta ejecución sin sandbox.

Task 3: in progress. RED preparado para perfil completo, documento textual, campos requeridos en servidor, históricos incompletos, snapshots por estadía, acompañantes, cupos y permisos.

Task 3: RED observado en run 148, commit f7c48d2: siete casos nuevos fallan y 67 regresiones de integración pasan. Se implementan captura validada en servidor, snapshots por estadía, perfil administrativo y padrón de acompañantes con RLS.

Ruling: incluir editor de ocupantes en el detalle y adaptar la carga manual — los casos de uso sin interfaz no completan el alcance — la primera entrega toca también estos consumidores y sus pruebas.
Ruling: usar errores de negocio compartidos para huéspedes y políticas — se necesitan códigos HTTP estables sin interpretar mensajes — se agrega una clase pequeña y sin dependencias del framework.
Ruling: fijar Ubuntu 24.04 en CI — ubuntu-latest resolvió Ubuntu 26.04 y apt tardó más de 12 minutos en descargar 35 MB; la prueba no había empezado — se conserva Chromium de Playwright y se vuelve a ejecutar el lote completo en una imagen explícita. Referencia: https://playwright.dev/docs/intro#system-requirements.

Task 3: GREEN de integración observado en run 150: 74/74, incluidos los siete casos nuevos. Lint detectó un orden de imports; el diagnóstico de CI entregó las fuentes formateadas sin modificar ni empujar el checkout del runner. Se aplican esas correcciones mecánicas y se conserva el tipo literal de la fixture de documento.
Ruling: instalar únicamente Chromium headless en la imagen Ubuntu 24.04 — las dependencias compartidas ya vienen en la imagen y apt estaba actualizando fuentes/Mesa durante más de 12 minutos — si faltara una biblioteca, la prueba de lanzamiento debe fallar y se corregirá expresamente; no se cambia la versión del navegador ni se omiten pruebas.

Tasks 2 y 3: código y pruebas completas en e82321a, run 154 con todos los jobs verdes. Se verificaron 74 pruebas de integración y 38 de navegador; recuperación, formularios completos y edición de alojados incluidos. El correo real de Preview sigue condicionado a la configuración de Resend. Se incorpora al siguiente CI una segunda ejecución explícita del migrador sobre todo el esquema del lote.

Task 4: in progress. RED preparado para bloqueo de pago HTTP sin aceptación, versión vinculada a cotización, idempotencia/fecha de servidor, inmutabilidad, permisos y publicación concurrente; también pantalla de consentimiento y publicación administrativa en navegador.

Task 4: RED observado en run 156, commit d1c72ba: seis casos fallan y 74 regresiones pasan. El pago directo llega al proveedor sin consentimiento y no existe publicación versionada. Se implementa el control antes de modificar holds o crear pedidos de pago.
Ruling: conservar la versión al modificar una reserva confirmada — el nuevo quote debe mantener las condiciones ya aceptadas — se adapta modify-reservation y se agrega una regresión; la reestructuración financiera más amplia sigue en Task 11.
Ruling: no publicar políticas reales por defecto — falta aprobación del texto final del cliente — la aplicación informa que deben configurarse, el editor permite publicarlas y solo el seed protegido de CI incorpora textos ficticios.

Task 4: run 158 verifica 81/81 integración y 41/41 navegador. Tras formato mecánico, run 160 verifica lint/formato/tipos/unitarias/build e integración, pero navegador 40/41: publicación informa éxito y la página pública no muestra el texto esperado. Se conserva el fallo, se agrega diagnóstico de persistencia y texto renderizado, sin omitir ni reintentar automáticamente la prueba. Cierre pendiente de causa y suite verde.


Final review: una revisión externa de contexto nuevo sobre f1ce6589; sin re-revisión. Hallazgos importantes entran en una única pasada de corrección con regresiones primero: identidad por reserva frente a correo maestro mutable; logout de checkout; consentimiento en dos pestañas; reducción incompatible de cupo; revisión del padrón; orden de locks; borrador persistente; editor interactivo antes de hidratar. Run 162 confirma la causa del último: el servidor guarda el texto nuevo concatenado con el seed anterior; no es caché pública.

Final: Ruling: subir CRLF/LF de menor a importante — Francisco desarrolla en Windows y el migrador debe aceptar el mismo SQL en Linux — normalizar saltos y verificar ambos, o el despliegue podría rechazar migraciones legítimas.
Final: Ruling: acceso ligado al correo capturado por reserva, no a la ficha mutable — una edición administrativa del contacto no transfiere reservas — históricos sin correo documentado por estadía requieren asistencia; no atribuirles una identidad inventada.
Final: Ruling: migración aditiva 0009 para las correcciones de esta entrega — 0001–0008 ya se aplicaron en la base aislada — desplazar únicamente números futuros reservados del plan; nunca renombrar archivos aplicados.
Final: Ruling: Preview en rama y base nuevas, sin copiar huéspedes ni reservas — el entorno Preview anterior tiene registros que no deben ser datos de demostración — conservar sus configuraciones y usar bahia_corral_pr4; validar permisos, material público y acceso administrativo antes de presentarla.
Final: Ruling: migrar la base Preview nueva mediante las fuentes SQL exactas y registro de checksum compatible — la terminal sigue bloqueada por la ruta inválida del sandbox — aplicación transaccional por archivo; la ejecución real del runner se verifica en CI, no se afirma ejecución local.
Final: minor (deferred): no persistir un hash adicional del texto de políticas; el ID y el cuerpo están protegidos como versiones inmutables. Agregarlo con una migración aditiva si se requiere cotejo externo.
Final: minor (deferred): la falta de configuración del proveedor puede preceder al código de falta de consentimiento; no crea órdenes ni llama al proveedor, pero el mensaje puede ser menos específico.
Final: Ruling: módulos 5–24 y sus casos financieros/inventarios/exportación continúan fuera de esta entrega — el lote autorizado es 1–4 — no declarar terminado todo el prototipo.
Final: Ruling: correo real, cabeceras del proxy y proveedor externo deben validarse en su entorno — las fixtures de CI no acreditan esas integraciones — mantenerlas pendientes con evidencia concreta.
Final: Ruling: no atribuir comparación visual exacta ni validación con lector de pantalla a las pruebas de viewport — se consultó Figma y se conservaron componentes/tokens — esas verificaciones manuales no están acreditadas.

Final: RED observado en run 164, commit 1b02bb5: siete regresiones nuevas fallan y 81 pruebas de integración previas pasan. En navegador, dos logout conservan indebidamente el checkout y dos pestañas registran en la reserva incorrecta (tres fallos; 39 pasan). El fallo de publicación por hidratación se confirmó con el cuerpo recibido en run 162. Se aplica la única pasada de correcciones y se exige suite completa verde.

Final: run 166 verifica 42/42 de navegador, incluida publicación exacta, borrador tras recarga, logout y dos pestañas. Integración 87/88: la observación de pg_stat_activity se mantuvo en un snapshot de estadísticas dentro de la transacción de la prueba; se refresca explícitamente sin cambiar su aserción ni el orden de locks. Lint exige evitar setState síncrono en efectos: hidratación usa el contrato SSR de React y un cambio de token monta una instancia nueva del consentimiento. Se aplican además imports/formato propuestos por CI, sin automatizar escrituras del runner.
