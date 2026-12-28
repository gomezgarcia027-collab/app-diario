# App Diario — Dictado: el usuario habla y la app lo organiza

Fecha: 2026-12-27 · Estado: aprobado el 2026-12-28 · Cambia: `2026-12-26-app-diario-supervisor-design.md`

## Por qué

El usuario no quiere que la app le diga tareas concretas de estudio. Quiere decirlas él, de viva voz, y que la app las coloque, se las recuerde y le deje marcarlas.

**Éxito:** en menos de 20 segundos dicta lo de hoy y lo ve ordenado en Hoy, listo para marcar.

## Decisiones del usuario

- Él dicta y la app organiza. Lo entiende **Claude por API**, de pago. Sustituye a «Solo reglas» solo para esto: rachas y revisión semanal siguen con reglas.
- Lo que deja abierto se le recuerda cada día hasta que lo marca.
- Un día sin dictado se ven el objetivo, las comidas del plan, lo pendiente y una línea con qué tocaría entrenar. Sin bloques de estudio decididos por el plan.

## Enfoques

1. **Dictado a texto y Claude lo ordena (elegido).** Entiende frases libres. Necesita conexión y una clave.
2. **Reglas en el móvil.** Gratis y privado, pero falla al hablar de corrido.
3. **Grabar el audio y enviarlo a un servicio de transcripción.** Añade otro proveedor, otra clave y otro coste.

## Cómo funciona

- **Botón «Dictar»** siempre a mano en Hoy y Físico. Abre un cuadro de texto: se dicta con el micrófono del teclado o se escribe. El reconocimiento de voz del navegador falla en apps instaladas en iPhone, así que no se depende de él.
- **«Organizar»** envía el texto. La respuesta es una lista cerrada de acciones que la app valida antes de aplicar:
  - montar el entreno de hoy, con ejercicios de la lista o propios;
  - crear una tarea para un día o abierta hasta marcarla;
  - marcar, cambiar o quitar una tarea;
  - apuntar una carrera o actividad ya hecha.
- **Resultado:** se aplica y se enseña lo entendido, con «Deshacer». Borrar una tarea o cambiar un entreno que ya tiene series pide confirmación. Si algo es dudoso, la app pregunta con opciones.
- **Tareas:** nombre, área (entreno, máster, estudio u otra), día o abierta, fecha límite opcional. Las abiertas salen cada día en «Pendiente» con los días que llevan. Al marcarlas quedan en el historial.
- **Sin conexión o con error:** el texto se guarda y se puede reintentar. Nada se aplica a medias.

## Clave y privacidad

- El usuario crea la clave y la pega en Ajustes. Se guarda solo en ese dispositivo: fuera de la copia de seguridad, del resumen y del repositorio.
- Se envía el texto dictado, la fecha, la lista de ejercicios, los entrenos puestos de hoy y de los 7 días siguientes, y las tareas abiertas o marcadas hoy. No se envían peso, comidas, notas ni calendario.
- Modelo de serie: Claude Opus 5.6. En Ajustes se puede pasar a Haiku 5.5, más barato. Se recomienda un límite de gasto en la cuenta.

## Cambios en lo ya diseñado

- Hoy pierde la agenda por horas y los bloques de estudio. Quedan: objetivo, dictar, entreno, comidas, pendiente y hábitos.
- El calendario de Universidad se mantiene; las tareas de los másteres las pone el usuario.
- Orden: 1) dictado, tareas y Hoy sin horas; 2) elección de platos; 3) rachas, hitos, cintura y cierre; 4) Universidad y Semana; 5) revisión semanal.

## Límites

- La app recuerda al abrirla. No puede avisar estando cerrada.
- La clave y las tareas no se sincronizan entre el móvil y el Mac.

## Pruebas

Respuestas mal formadas, ejercicios desconocidos, tarea repetida, dos tareas parecidas al marcar, entreno ya empezado, sin conexión, clave errónea o sin saldo, deshacer, copias antiguas y texto que intente dar otras órdenes.
