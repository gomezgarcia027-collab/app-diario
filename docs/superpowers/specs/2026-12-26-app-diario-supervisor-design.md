# App Diario — Tu físico en el centro: objetivo, elección libre y supervisor

Fecha: 2026-12-26 · Estado: aprobado · Parte de: `2026-12-07-app-diario-mejoras-design.md`

## Por qué

La app existe, ante todo, para que el usuario construya el físico que quiere. Debe motivarle a entrenar lo estipulado y a comer bien. La universidad va aparte: un calendario que le recuerda lo que viene.

Tiene un objetivo físico con fecha y quiere llegar sin perder la constancia. La agenda por horas le resulta una lista cerrada. Quiere un plan semanal como guía y libertad para decidir cada día qué entrena, qué come y qué estudia. Lo que cuenta es lo que hace de verdad.

Hoy la app no lo permite:

- «Hoy» es una agenda por horas, y solo se puede entrenar la sesión fijada para esa fecha.
- Solo se marcan las comidas y los bloques de estudio previstos para ese día.
- La racha cuenta un 80 % de todo mezclado, así que no dice si se cumple lo importante.

**Éxito:** al abrir la app el usuario ve lo cerca que está de su objetivo y qué puede hacer hoy para acercarse. Cualquier día monta su entreno en menos de un minuto y registra lo que hace.

## Decisiones del usuario

- **Prioridad:** el físico es lo principal; la universidad es un recordatorio aparte.
- **«Hoy»:** tarjetas sin horas, con una propuesta y la opción de elegir otra cosa. El plan semanal queda en «Semana».
- **Entreno:** cuenta cumplir las sesiones estipuladas de la semana. Qué día y qué grupo, lo elige él.
- **Comida:** elige entre los platos planificados de la semana. El entrenador planifica platos y compra.
- **Universidad:** entregas, exámenes y clases a la vista, como un calendario. Apunta el tiempo que quiera y él decide si el día está cumplido. No afecta a la racha.
- **Supervisor:** solo reglas dentro de la app, gratis y sin enviar datos.
- **Días malos:** entreno mínimo de unos 20 minutos, con tope semanal. La enfermedad se marca aparte.

## Objetivos, no objetivos y antiobjetivos

**Objetivos:** elegir y montar el día, registrar lo real, objetivo semanal de entreno, cierre del día y revisión semanal con ajustes.

**No objetivos:** fotos de progreso (el usuario prefiere solo peso y cintura), conversar o entender texto libre, avisos del sistema, sincronizar dispositivos, contar pasos automáticamente y crear semanas nuevas de plan.

**Antiobjetivos:**
- Que elegir cueste más que seguir la propuesta: la propuesta se hace en un toque.
- Empujar a entrenar con fiebre o dolor, o a comer cada vez menos.
- Que un fallo borre a la vista todo lo conseguido.
- Perder registros ya guardados.

## Enfoques considerados

1. **Propuesta más elección libre (elegido).** El plan sugiere y el registro guarda lo que se hace.
2. **Agenda actual con botón «Cambiar».** Menos trabajo, pero sigue pareciendo una lista cerrada.
3. **Registro sin propuesta.** Máxima libertad, pero obliga a pensar cada día qué toca.

Para el supervisor se descartó usar Claude por API: cuesta dinero, exige una clave y envía datos fuera.

## 1. Hoy

De arriba abajo:

1. **Tu objetivo:** cuánto peso llevas perdido y cuánto falta, semanas que quedan, sesiones de esta semana (3 de 4 de gimnasio, 1 de 2 carreras) y racha. Es lo primero y lo más grande.
2. **Entreno**, **Comida** y **Pasos:** qué se propone, qué se ha hecho y como mucho dos botones cada una.
3. **Universidad:** una tarjeta más discreta y separada, con lo próximo de los estudios y los días que faltan.
4. Peso, sueño y demás hábitos, como ahora.

Desaparecen de «Hoy» la agenda por horas y «Ahora / siguiente». Las clases de hoy, si el calendario está conectado, se ven en la tarjeta de Universidad.

La barra inferior queda en Hoy, Semana, Compra, Físico y Más. «Universidad» se abre desde su tarjeta y desde Más.

## 2. Físico

- **Propuesta:** «Te tocaría tren superior». Es la primera sesión del plan semanal que aún no se ha hecho. Si repite el grupo principal de ayer, propone la siguiente de otro grupo, si queda alguna.
- **Elegir:** tren superior, tren inferior, core, o correr y otros (rodaje, series, tirada larga, tenis o pádel). Cada grupo dice cuándo se trabajó por última vez.
- **Lista de ejercicios:** unos 45, con series, repeticiones y descanso por defecto. El peso sale de la última vez o del plan. Si no hay ninguno, queda vacío.
- **Mi sesión:** añadir, quitar, reordenar y cambiar series. Se puede partir de la propuesta y modificarla, añadir ejercicios a mitad de sesión y crear ejercicios propios.
- **Entrenar:** abre el modo gimnasio actual con esa sesión. En carrera se apuntan minutos y, si se quiere, kilómetros.

Si se repite un grupo entrenado el día anterior, la app lo avisa una vez y deja seguir.

## 3. Cuándo cuenta una sesión

El objetivo semanal sale del plan, por ejemplo 4 de gimnasio y 2 de carrera, en los días que se quiera.

| Sesión | Completa | Mínima |
|---|---|---|
| Gimnasio | 10 series o más | De 3 a 9 series |
| Carrera, tenis o pádel | 20 minutos o más | De 10 a 19 minutos |

- Una sesión mínima cuenta, con un tope de una por semana. El plan puede subirlo en exámenes.
- Cuenta una sesión de cada tipo por día.
- Entrenar de más se registra y no se guarda para la semana siguiente.
- **Hoy no puedo con todo** ofrece el mínimo: un ejercicio, 3 series, y 10 minutos andando.
- **Estoy enfermo o me duele algo** resta una sesión al objetivo de la semana por cada día marcado. Al tercer día seguido recomienda consultar a un médico.
- Si quedan tantas sesiones como días libres, «Hoy» avisa: «Te quedan 2 sesiones y 2 días».

## 4. Comida

- La semana trae platos con raciones: «Pollo con arroz, quedan 2». Se elige cualquiera, en cualquier orden, y la ración se descuenta.
- «He comido otra cosa» pide un nombre y un tamaño (ligera, normal o grande) y si llevaba proteína. La app estima kcal y proteína, y lo marca como estimado.
- La tarjeta suma kcal y proteína del día.
- **Día de comida bueno:** proteína al 90 % del objetivo o más, y kcal entre el 75 % y el 110 %. Al cerrar el día el usuario puede corregirlo y su respuesta manda.
- **Compra** sigue saliendo de los platos planificados.

## 5. Universidad

Es un calendario de recordatorios, no una exigencia más.

- **Próximo:** entregas, exámenes y clases de los estudios por fecha, con los días que faltan. Lo que vence en 3 días o menos se destaca.
- **Apuntar tiempo:** +15, +30 o +60 minutos, una cifra, o el temporizador actual con la asignatura elegida.
- **Cumplido por hoy:** lo marca el usuario, con el tiempo que sea. Se ve en «Semana» y no rompe ninguna racha.

## 6. Rachas y cierre del día

- **Racha de días:** comida buena. Un día enfermo ni suma ni corta. Hoy no corta mientras esté pendiente.
- **Racha de semanas:** objetivo de entreno cumplido.
- Los pasos y la universidad se registran, pero no rompen ninguna racha.
- Se ven siempre la mejor racha y el total de días buenos. Tras un fallo, el mensaje es «No dos seguidos».
- Las rachas cuentan desde la fecha de inicio del plan.

Desde las 22:00, «Cierra el día» repasa en unos 30 segundos lo que falte: comidas, universidad, pasos y energía. Si no se cierra, a la mañana siguiente lo primero es «Cierra ayer».

## 7. Motivación

Solo con datos reales, sin frases hechas:

- **Hitos:** cada kilo perdido según la media de 7 días, cada marca personal en un ejercicio, cada semana de entreno cumplida y cada 7 días de racha. Se celebran una vez y quedan en «Progreso».
- **Mi porqué:** el usuario escribe una frase propia y la app la enseña cuando lleva un día sin cumplir.
- **Cintura:** una medida cada dos semanas. Si el peso se para pero la cintura baja, la app lo dice, porque eso es progreso.

## 8. Semana

Muestra el plan como guía (sesiones, platos y entregas) y, al lado, lo realmente hecho cada día. Un día pasado se puede abrir y corregir, y todo se recalcula.

## 9. Revisión semanal

Desde el domingo a las 22:00 y hasta aceptarla: sesiones hechas, días buenos, peso medio frente a la línea, fuerza y **una** decisión con botón «Aplicar». Gana la primera regla que se cumple:

1. **Pocos datos:** menos de 4 pesos en la semana o en la anterior. Pide pesarse y no toca la comida.
2. **Baja demasiado rápido:** más del 1 % del peso por semana, dos semanas seguidas. +150 kcal.
3. **Pierde fuerza:** la fuerza estimada de los ejercicios repetidos cae más de un 5 % en 3 semanas mientras baja el peso. +150 kcal.
4. **Menos de 6 días de comida buena:** no baja kcal. Primero, cumplir el plan actual.
5. **Estancado:** baja menos de 0,2 kg por semana, dos semanas seguidas, con la comida cumplida y sin que baje la cintura. −150 kcal.
6. **Todo bien:** se mantiene.

Límites: un cambio de kcal cada 2 semanas como máximo y nunca por debajo del mínimo del plan. Las reglas 2 y 5 no actúan en las 3 primeras semanas, porque la vuelta y la creatina mueven agua. El cambio modifica un ingrediente ajustable de los platos de mediodía y la lista de la compra.

En «Progreso», la gráfica de peso añade la línea hasta el objetivo. Con 5 días o menos de plan, un aviso recuerda pedir el siguiente.

## Datos

Todo es opcional y compatible con planes, registros y copias actuales.

- **Plan:** `objetivos.fechaInicio`, `objetivos.kcalMinimo`, `semana.objetivo: { gimnasio, carrera, minimos }` y `ajustable: { ingrediente, cantidad }` en una comida, donde `cantidad` son los gramos que equivalen a 150 kcal. Sin `semana.objetivo`, se cuentan las sesiones de la semana del plan. Los platos y sesiones se obtienen de los días del plan actual, así que el ya publicado sirve.
- **Registro del día:** `sesion` (ejercicios elegidos), `cardio` (tipo, minutos y km), `platos` (elegidos o estimados), `estudioLibre` (asignatura y minutos), `uniCumplida`, `cintura`, `comidaBuena`, `enfermo` y `cerrado`.
- **Datos generales:** `ejerciciosPropios`, `porque`, `hitos`, `ajusteKcal` y `revisiones`. Entran en la copia de seguridad y en su validación.
- **Registros antiguos:** un día sin campos nuevos se interpreta con las reglas y el plan de entonces.

Módulos nuevos de funciones puras: `js/ejercicios.js` (lista y grupos), `js/sesion.js` (propuesta y montaje), `js/platos.js` (raciones y estimaciones) y `js/supervisor.js` (objetivo semanal, rachas y revisión). «Copiar para Claude» pasa a contar lo real frente a lo propuesto.

## Límites que el usuario debe conocer

- La app no puede avisar si está cerrada. Para el cierre nocturno hace falta una alarma del móvil.
- Los pasos se escriben a mano: una web no puede leer Salud del iPhone.
- Los registros no se sincronizan: hay que apuntar siempre en el mismo dispositivo.
- El aviso de copia de seguridad pasa de 14 a 7 días.

## Orden de construcción

1. Físico, objetivo semanal y tarjeta «Tu objetivo».
2. Hoy sin horas y elección de platos.
3. Rachas, hitos, cintura y cierre del día.
4. Universidad como calendario y Semana.
5. Revisión semanal, ajustes y línea de peso.

Cada parte se puede usar por separado.

## Pruebas

- Propuesta con sesiones hechas en otro orden, dos sesiones el mismo día y cambio de semana.
- Topes, enfermedad y semanas incompletas.
- Raciones agotadas, comida estimada y días corregidos.
- Cada regla semanal, su orden y sus límites.
- Planes, registros y copias antiguos.
- Sesión que cruza la medianoche.
- Repaso en móvil con modo claro y oscuro, contraste y botones de 44 px.
