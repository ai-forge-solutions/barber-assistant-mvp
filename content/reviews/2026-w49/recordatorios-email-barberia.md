# Recordatorios de citas por email para tu barbería: qué hace trujas y qué debes comprobar

**trujas tiene implementados correos de confirmación y un proceso de recordatorios por email para el cliente, con un enlace para cancelar la cita.** Son dos momentos distintos: guardar la reserva activa la confirmación; el recordatorio depende de una ejecución programada posterior. Tener ese código no demuestra que un mensaje concreto haya llegado a la bandeja del cliente.

Esta página explica el recorrido implementado y ofrece una checklist para evaluarlo con tu barbería. No promete eliminar ausencias, entregar todos los correos ni avisar exactamente a una hora. Tampoco describe recordatorios por WhatsApp o SMS. El canal comprobado aquí es email.

## Qué hace y qué no debes dar por hecho

Un recordatorio debe permitir reconocer la cita y entender qué acción se está realizando. No es una campaña promocional ni una conversación para negociar otra hora.

| Momento | Comportamiento implementado | Límite importante |
|---|---|---|
| Reserva guardada | Se inicia el envío de confirmación al correo de la cuenta del cliente | La respuesta de reserva no espera a la entrega del correo |
| Nueva cita del profesional | Se prepara un aviso por email al barbero si tiene activadas las notificaciones | No equivale al recordatorio posterior del cliente |
| Ejecución del recordatorio | Se buscan citas entre 23 y 25 horas después de ese momento, no canceladas y pendientes de recordar | No acredita que el programador esté activo ni que ejecute puntualmente |
| Contenido del recordatorio | Nombre de la barbería, barbero, servicio, fecha, hora y botón de cancelación | No se ha comprobado aquí una opción para personalizar la plantilla desde el panel |
| Botón del correo | Utiliza un enlace firmado para cancelar | No cambia la hora ni crea una nueva reserva |

Si necesitas varios avisos, elegir otro canal o editar el texto desde el panel, consulta esas necesidades expresamente antes de decidir. No deben deducirse de la palabra «automático».

## El recorrido real: de la reserva al aviso

### 1. El cliente accede con cuenta y perfil

El recorrido de reserva revisado requiere sesión y completar el perfil. No conviene anunciarlo como una reserva anónima sin registro. La selección sigue este orden: **Barbero → Servicio → Fecha → Hora → Confirmar**.

Puedes consultar la explicación de la [página de reservas de trujas](https://trujas.app/funciones/pagina-reservas). Compartir el enlace facilita llegar al recorrido; no demuestra que el cliente lo haya terminado.

### 2. Guardar la cita activa la confirmación

Al crear la cita se guarda su estado y se inicia la preparación de emails. La confirmación del cliente y el posible aviso al profesional se lanzan sin bloquear la respuesta de creación. Por eso «reserva guardada» y «correo recibido» deben comprobarse por separado.

El destinatario del cliente procede del email de su cuenta. Antes de usar una cita de prueba, comprueba que la cuenta corresponde a una dirección que controlas. No utilices datos de otra persona para verificar el proceso.

### 3. Un proceso programado busca las citas próximas

El recordatorio no se dispara simplemente por abrir la agenda. Existe un endpoint pensado para ser invocado por un programador, habitualmente llamado cron, que exige autorización técnica. No es un enlace para que el propietario lo ejecute desde el navegador.

Cuando se ejecuta, selecciona las citas cuyo inicio cae entre 23 y 25 horas después, excluye las canceladas y busca las que aún no figuran como recordadas. Esto permite describir una ventana aproximada del día anterior, no un envío exacto «24 horas antes» garantizado.

Una cita creada con menos antelación puede no entrar en esa ventana. La confirmación inicial no debe confundirse con un segundo aviso asegurado para cualquier reserva.

### 4. Se prepara la plantilla y se solicita el envío

El proceso prepara el recordatorio con los datos de la cita y solicita el envío mediante el proveedor de email. Después contempla marcar las citas como recordadas. Ese indicador interno no es un justificante de recepción, lectura o asistencia.

La documentación de [Resend sobre mensajes entregados que no aparecen en la bandeja](https://resend.com/docs/knowledge-base/what-if-an-email-says-delivered-but-the-recipient-has-not-received-it) explica incluso que la aceptación por el servidor destinatario puede terminar en spam u otros filtros. Un registro de aplicación ofrece todavía menos certeza sobre lo que vio la persona.

## Cancelar desde el correo: trata el enlace como privado

El botón «Cancelar cita» contiene un token firmado que identifica la reserva. El generador configura una caducidad de 48 horas desde la emisión del token; no debe interpretarse como una política comercial de cancelación de la barbería.

La ruta revisada verifica el token y cancela la cita sin pedir una nueva sesión. **Conservar y compartir ese enlace tiene consecuencias:** quien tenga un enlace válido podría usarlo para cancelar. No publiques correos completos, tokens ni enlaces reales en capturas, grupos o solicitudes de soporte abiertas.

Tampoco lo abras solo para «ver qué aparece». La implementación utiliza una petición de apertura del enlace para realizar la cancelación, no una pantalla previa de confirmación. Reserva su comprobación para una cita de prueba autorizada. El comportamiento ante lectores automáticos de enlaces requiere revisión técnica antes de dar garantías de seguridad.

Si el cliente desea otra hora, la cancelación no la reserva por él. Acuerda el procedimiento con tu equipo y comprueba la nueva cita antes de considerar terminado el cambio.

## Checklist de puesta en marcha

Esta es una propuesta de comprobación, no el relato de una prueba ya realizada:

- [ ] Crear una cita autorizada con cuenta y correo de prueba, sin datos de clientes reales.
- [ ] Anotar por separado la creación de la reserva y la recepción de la confirmación.
- [ ] Revisar servicio, profesional, fecha y hora mostrados, también la zona horaria.
- [ ] Pedir al responsable técnico evidencia de la ejecución programada y sus errores.
- [ ] Confirmar que la cita de prueba entra en la ventana del recordatorio.
- [ ] Buscar el correo en la bandeja y en spam; registrar el resultado sin convertirlo en una garantía general.
- [ ] Usar el botón únicamente cuando se quiera cancelar la cita de prueba y comprobar después su estado.
- [ ] Acordar qué hará el equipo si un cliente informa de que no recibe avisos.

No se han ejecutado estas pruebas autenticadas ni envíos en esta revisión. La configuración efectiva del programador, el remitente y la entrega siguen pendientes de comprobación operativa.

## Decide por el recorrido completo, no por una promesa de asistencia

La utilidad que debes evaluar es concreta: si el cliente reconoce su cita, si entiende cómo cancelarla y si el equipo detecta una incidencia. Para trabajar las ausencias con una metodología más amplia, consulta la guía de [medidas frente a los no-shows](https://trujas.app/recursos/reducir-no-shows-barberia). Aquí no repetimos esa política ni atribuimos una reducción de ausencias a estos correos.

Antes de contratar, revisa los [planes vigentes](https://trujas.app/pricing) y confirma las condiciones aplicables a tu cuenta. Esta explicación del código no acredita una función incluida en todos los planes ni sustituye una comprobación real del servicio. El siguiente paso útil es validar el recorrido con tu configuración, no asumir que «automático» significa recibido.
