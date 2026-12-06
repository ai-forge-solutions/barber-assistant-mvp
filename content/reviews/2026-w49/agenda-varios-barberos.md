# Agenda para una barbería con varios barberos: organiza capacidad, horarios y permisos

**Una agenda para varios barberos debe responder quién atiende cada cita, cuándo está disponible y quién puede modificar sus horarios.** Contar sillas no basta: una silla vacía no convierte a un profesional ocupado en disponible. Antes de elegir software, comprueba el recorrido por persona y las reglas de acceso, no solo el aspecto del calendario.

Esta guía propone una matriz para organizar el equipo y evaluar el encaje de trujas. El código revisado contempla profesionales vinculados a una barbería, horarios por barbero y reservas asignadas a un profesional. Eso no acredita gestión multi-negocio, un número de barberos incluido en cualquier plan ni una vista simultánea con una columna por persona.

## Empieza por una matriz de capacidad real

Haz una fila por profesional y utiliza los horarios que realmente puede ofrecer, no el horario del escaparate. Separa la apertura del local, la presencia de cada persona y los recursos compartidos. Si el mismo recurso es necesario en varias citas, no lo cuentes como disponible varias veces.

| Elemento | Qué debes registrar | Qué decisión permite tomar |
|---|---|---|
| Profesional | Identidad con la que aparece al reservar | A quién se asigna la cita |
| Horario semanal | Días, inicio y final de la atención | Qué franjas pueden ofrecerse |
| Descanso | Intervalo en el que no atiende | Qué horas deben quedar fuera |
| Excepciones | Ausencias y bloqueos concretos | Qué cambia respecto a una semana habitual |
| Servicio | Trabajo reservado y duración configurada | Si cabe antes del siguiente compromiso |
| Recurso compartido | Restricción física u operativa del local | Qué debe coordinarse fuera del calendario si la herramienta no lo representa |
| Responsable | Quién puede consultar o cambiar cada dato | Cómo evitar modificaciones sin criterio |

Esta matriz es una herramienta manual de decisión; no afirma que trujas automatice cada una de sus filas. Si necesitas gestionar un recurso compartido, exige una demostración específica. La disponibilidad por barbero no prueba una gestión adicional de puestos o recursos.

## No conviertas una agenda de equipo en otra guía de organización general

Para definir una rutina básica, una fuente única de citas y el tratamiento de los mensajes, utiliza la guía de [cómo organizar la agenda de tu barbería](https://trujas.app/recursos/organizar-agenda-barberia). Aquí la decisión es distinta: coordinar personas que pueden trabajar en paralelo y no necesariamente tienen el mismo horario.

La estimación de cuánto dura cada servicio también es un trabajo separado. Usa la pieza «Cómo calcular la duración de los servicios de tu barbería» cuando esté disponible; esta guía no repite su medición ni propone tiempos universales. Antes de cargar duraciones, contrástalas con tu trabajo real. No sumes disponibilidad si una misma persona tendría que atender dos citas a la vez.

## Qué recorrido de varios barberos está implementado en trujas

En la reserva revisada, el cliente accede con cuenta y perfil y pasa por **Barbero → Servicio → Fecha → Hora → Confirmar**. El profesional se elige antes de ver las horas. Por tanto, la pregunta útil es «¿qué huecos tiene esta persona para este servicio?», no solamente «¿queda algo libre en el local?».

La consulta de disponibilidad toma el horario de ese barbero para el día, la duración del servicio, sus citas no canceladas y los bloqueos recuperados. Si no encuentra horario para ese día, devuelve una lista vacía. El generador recibe también el descanso configurado.

Al guardar la reserva se comprueban solapamientos con citas y bloqueos del profesional. Es una comprobación implementada, no una prueba de concurrencia ni una garantía absoluta de que nunca habrá dobles reservas. La disponibilidad visible y la aceptación final de una reserva son momentos diferentes.

Para entender el acceso del cliente sin confundirlo con las reglas del equipo, consulta la [página de reservas](https://trujas.app/funciones/pagina-reservas). Compartir el enlace no evita el requisito de cuenta del recorrido revisado.

## Permisos: distingue propietario, profesional y cliente

No necesitas que todo el equipo pueda cambiarlo todo. Define qué tarea corresponde a cada persona antes de buscar un botón en el panel. El control de permisos depende de la operación concreta: no extrapoles una autorización de horarios a la totalidad de la aplicación.

| Operación revisada | Control observado en el código | Qué queda por validar |
|---|---|---|
| Modificar horario de un barbero | Sesión y condición de propio profesional o propietario de su barbería | Experiencia efectiva de cada rol en el panel |
| Consultar citas por barbero | Comprueba si es ese profesional o el propietario correspondiente | Recorrido autenticado y alcance de los datos mostrados |
| Consultar citas por barbería | Exige propietario de esa barbería | Utilidad de la vista del propietario para el trabajo diario |
| Consultar por cliente | Rechaza consultar otro cliente mediante ese parámetro | Comportamiento completo del recorrido de cliente |

No se ha realizado una prueba autenticada con estos roles. La tabla describe controles de rutas concretas, no una auditoría de seguridad ni una certificación de aislamiento entre cuentas.

## Ensayo de aceptación antes de trasladar toda la agenda

Prepara datos de prueba autorizados y anota el resultado. No uses citas reales para ensayar cancelaciones ni cambies horarios del equipo sin acordarlo.

1. **Horarios distintos.** Configura personas con disponibilidades diferentes y revisa los huecos al cambiar de barbero. Si todos ofrecen lo mismo, investiga si el horario está realmente guardado por profesional.
2. **Descanso y ausencia.** Comprueba una pausa y un bloqueo concreto. No basta con ver una etiqueta: intenta localizar qué horas se ofrecen al cliente.
3. **Duración.** Elige un servicio que no quepa al final de una franja. Verifica qué opciones aparecen sin inventar una duración estándar.
4. **Asignación.** Termina una reserva de prueba y revisa que queda asociada al profesional elegido. No deduzcas una reasignación automática al primer hueco libre.
5. **Acceso.** Repite las tareas necesarias con cada rol autorizado. Una pantalla accesible al propietario no demuestra que otro profesional tenga el mismo permiso.
6. **Cambios de horario.** Antes de guardar una modificación, revisa las citas ya existentes y acuerda cómo tratar las afectadas. No presupongas que cambiar disponibilidad mueve reservas anteriores.

Estas comprobaciones son una checklist pendiente, no resultados obtenidos durante esta investigación. Si una condición es imprescindible y no está demostrada, mantén la decisión abierta.

## Cómo comparar sin trasladar funciones de otro producto

Como referencia de evaluación, [Square documenta horarios de personal](https://squareup.com/help/es/es/article/8443-manage-staff-schedules-and-availability-with-square-appointments), cambios puntuales, horarios recurrentes y permisos para gestionar calendarios. Su documentación ayuda a formular preguntas; no demuestra que trujas tenga esas mismas pantallas, vistas o condiciones.

Lleva a cada proveedor la misma matriz. Pide ver una reserva asignada, una excepción de horario y el acceso de un profesional. Si quieres una vista en paralelo, recursos compartidos o varios locales, nómbralos por separado: «varios barberos» no significa automáticamente ninguna de esas funciones.

## Decide el encaje sin inventar el límite del plan

trujas puede evaluarse por su modelo implementado de profesionales, horarios y asignación. Sigue pendiente confirmar cuántos barberos admite la oferta concreta de tu cuenta. Ni el código ni una descripción genérica autorizan a prometer un equipo ilimitado o la misma capacidad en todos los planes.

Consulta los [planes actuales](https://trujas.app/pricing) y solicita confirmación del límite de profesionales, los permisos que necesitas y las condiciones aplicables antes de contratar. Para comparar otras variables comerciales, utiliza la guía de [cómo elegir una app de reservas](https://trujas.app/recursos/elegir-app-reservas-barberia). La decisión final debe apoyarse en tu matriz y una comprobación real del recorrido, no en el número de sillas de una ilustración.
