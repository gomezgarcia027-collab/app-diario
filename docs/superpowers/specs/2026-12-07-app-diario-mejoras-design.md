# App Diario — Mejoras de uso (agenda, interacción y calendario)

Fecha: 2026-12-07 · Estado: borrador para aprobar · Parte de: `2026-12-06-app-diario-design.md`

## Por qué

El usuario ya tiene la app publicada con su plan real y pide que sea **más interactiva, más clara y más fácil de usar**. Al revisarla en el móvil con su plan:

- En «Hoy» lo que toca hacer queda al final. Antes van la nota del entrenador (unas 10 líneas) y 5 avisos con dos botones cada uno, unas cinco pantallas de scroll.
- Las tarjetas del día (Peso, Comidas, Entreno, Estudio, Hábitos y Energía) están cerradas. Hay que abrirlas para ver o marcar algo.
- No hay noción de hora. No dice qué toca ahora ni enseña las clases, aunque el usuario tiene un día muy pautado, con estudio, gimnasio, comidas y clases a horas fijas.
- Todo tiene el mismo color, así que no se distingue de un vistazo qué es comida, entreno o estudio.

**Éxito:** al abrir la app el usuario ve en una pantalla qué toca ahora, qué viene después y cuánto lleva del día. Marca cada cosa de un toque y apunta agua, peso y pasos sin abrir nada.

## Decisiones del usuario

- **Pantalla Hoy:** agenda por horas, con la nota y los avisos resumidos arriba.
- **Extras:** progreso y rachas, temporizador de estudio, botones rápidos y el bloque «Ahora / siguiente».
- **Estilo:** claro y con un color por área (comida naranja, entreno rojo, estudio azul, hábitos verde). El modo oscuro automático actual se mantiene con los mismos colores por área.
- **Otras pantallas que mejorar ya:** Semana, Modo gimnasio, Estudios y Compra.
- **Calendario:** la app lee Google Calendar a través de un puente con Apps Script. Calendarios: varios calendarios personales (por ejemplo «Calendario A», «Calendario B») y Festivos en España.
- **Compra:** con precio aproximado por producto y el total de la compra.

## Objetivos, no objetivos y antiobjetivos

**Objetivos:** lo de «Decisiones del usuario», más mantener todo lo que funciona hoy: robots, resumen «Copiar para Claude», cifrado, modo sin conexión y copia de seguridad.

**No objetivos:**
- Notificaciones push o recordatorios del sistema (en el iPhone, una PWA no puede programarlas sin servidor).
- Escribir en el calendario.
- Sincronizar los registros entre el Mac y el móvil.
- Cambiar el cifrado o el flujo de publicación.

**Antiobjetivos** (aunque funcione, sería un fracaso):
- Que apuntar algo cueste más toques que ahora.
- Perder o romper registros ya guardados.
- Que el enlace secreto del calendario acabe en el repositorio público o en la copia de seguridad.
- Que la app deje de abrir sin conexión, o que se rompa si el calendario no responde.

## Restricciones

- Igual que el proyecto base:
  - HTML, CSS y JavaScript sin dependencias ni paso de compilación;
  - todo en español;
  - pruebas en Node con `node:assert` en `pruebas/`;
  - sin `innerHTML` (se usa `el()` de `js/ui.js`).
- **Service worker:** cada archivo nuevo va a `ARCHIVOS` en `sw.js` y hay que subir `VERSION`.
- **iPhone (Safari, PWA instalada):**
  - no hay API de vibración;
  - los temporizadores se paran en segundo plano, así que todo tiempo se calcula a partir de marcas de hora guardadas y no de `setInterval`.
- **Compatibilidad:**
  - Todo campo nuevo del plan es opcional, para que los planes anteriores sigan siendo válidos.
  - El formato de los registros (`diario:datos`) no cambia de forma incompatible: solo se añaden claves.

## Enfoques considerados

Para saber «a qué hora va cada cosa y cuándo hay clase»:

1. **Horas escritas en el plan por el entrenador** (Claude lee el calendario cada semana). Es simple y gratis, pero las clases solo se actualizan cuando se rehace el plan.
2. **La app lee Google Calendar con un puente de Apps Script (elegido).** Un script en la cuenta de Google del usuario devuelve sus eventos en JSON mediante un enlace secreto. No caduca, no pide iniciar sesión en el móvil y funciona en la PWA instalada. El usuario tiene que configurarlo una vez, en unos 5 minutos.
3. **Iniciar sesión con Google (OAuth en el navegador).** Descartado: hace falta un proyecto en Google Cloud, el token caduca cada hora y la ventana de inicio de sesión falla a menudo en la PWA instalada del iPhone.
4. **Horario fijo en Ajustes.** Descartado: no refleja festivos, exámenes ni cambios de clase.

Las horas de lo que pone el propio plan (comidas, bloques de estudio y entreno) **las escribe el entrenador en el plan** (campo `hora`). El calendario aporta todo lo demás: clases, exámenes, reuniones y festivos.

## Diseño

### 1. Cambios en el formato del plan (todos opcionales)

- **Horas:**
  - `hora: "HH:MM"` en cada comida, en cada bloque de estudio y en `entreno`.
  - `entreno.duracion` (minutos), opcional. Si falta, la agenda estima 75 minutos para gimnasio y los minutos del cardio para carrera.
- **Precios:** `ingredientes[clave].precio = { euros, cantidad, unidad }` es el precio de un envase típico en Mercadona. Por ejemplo, `{ "euros": 1.25, "cantidad": 500, "unidad": "g" }`.
- **Validación:** `validarPlan` acepta y comprueba estos campos.
  - `hora` debe tener el formato 00:00–23:59.
  - Los números de `precio` deben ser mayores que 0.
  - La `unidad` de `precio` debe ser una de las de los ingredientes y convertible (`g`↔`kg`, `ml`↔`l`, `ud`).
- **Documentación:** LEEME, en «Reglas para escribir plan.json».
- **Plan real:** el entrenador regenera el plan actual con horas y precios (`plan/generar-plan.mjs`, solo local).

### 2. Puente con Google Calendar

**Script** (`herramientas/calendario.gs`, en el repo y sin secretos). El usuario lo pega en script.google.com y lo despliega como «Aplicación web», con «Ejecutar como: yo» y «Acceso: cualquiera».
- `doGet(e)` exige `e.parameter.clave` igual a la propiedad de script `CLAVE`. El usuario la genera la primera vez con una función `crearClave()` que la escribe en el registro de ejecución. Si no coincide, devuelve `{ error: "clave" }`.
- Devuelve los eventos desde 7 días antes hasta 28 días después de hoy, de todos los calendarios visibles del usuario (sin ocultos ni rechazados):
  `{ formato: "app-diario-calendario", version: 1, generado: ISO, eventos: [{ id, calendario, color, titulo, inicio, fin, todoElDia }] }`.
  - `inicio` y `fin` van en hora local `AAAA-MM-DDTHH:MM`.
  - En los eventos de todo el día van como `AAAA-MM-DD`, con `fin` exclusivo.
- No hay nombres de calendario escritos en el repositorio.

**En la app:**
- **Ajustes → Calendario:** un campo para pegar el enlace (la URL `/exec?clave=…`), un botón «Probar» y el estado («Actualizado hace 5 min», «Sin conexión: usando lo de hace 2 h» o «La clave no es válida»).
- **Almacenamiento:**
  - El enlace se guarda en el ajuste `calendarioEnlace`.
  - La última respuesta buena se guarda en `calendarioCopia`.
  - Ninguno de los dos va en la copia de seguridad. Mismo criterio que `clavePlan`: el coste es volver a pegar el enlace tras restaurar.
- **Cuándo se descarga:**
  - al abrir la app y al volver a ella, como mucho cada 15 minutos;
  - con un tiempo límite de 10 segundos;
  - si falla, la app sigue con la copia y no muestra errores en «Hoy», solo en Ajustes.
- **Módulo** `js/calendario.js`, con funciones puras y probadas:
  - `validarCalendario(json)`;
  - `eventosDelDia(copia, fecha)`, que incluye los eventos de varios días y los de todo el día;
  - `estadoCalendario(copia, ahoraMs)`.
- **Si no hay enlace configurado:** la agenda funciona igual, sin eventos de calendario. Un aviso discreto en Ajustes explica cómo conectarlo.
- **LEEME:** paso a paso para crear el script, con capturas en texto.

### 3. Pantalla «Hoy» (agenda)

De arriba abajo:

1. **Cabecera:**
   - la fecha;
   - un **anillo de progreso** del día con «X de Y», donde cuentan comidas, bloques de estudio, entreno y hábitos;
   - la **racha**: «🔥 N días», el número de días seguidos, hasta ayer, con al menos el 80 % del día cumplido según `cumplimiento.js`; hoy suma en cuanto llega a ese 80 %.
2. **Ahora / siguiente:** una tarjeta con lo que toca según la hora (el elemento cuyo intervalo contiene «ahora» o, si no hay ninguno, el siguiente) y una línea con lo que viene después. Lleva su acción principal:
   - «Empezar» en estudio abre el temporizador;
   - «Empezar» en entreno abre el modo gimnasio;
   - «Hecha» en una comida la marca.

   Si es un evento de calendario, la tarjeta solo informa: «En clase hasta las 19:00».
3. **Nota del entrenador:** dos líneas y «Ver más». Cuando llega un plan nuevo con una nota distinta, aparece abierta una vez.
4. **Avisos:** una sola fila compacta con el aviso más importante y «y N más». Al tocarla se despliega la lista actual, con los mismos «Hecho», «Mañana» y acciones. Los avisos de cuenta atrás de exámenes se agrupan en uno: «Próximas entregas: Entrega A (lun 14), Examen B y Trabajo C (mié 16), Examen D (jue 17)».
5. **Agenda:** una línea de tiempo con los elementos del plan con hora y los eventos del calendario, ordenados por hora.
   - Cada elemento del plan lleva una franja y un icono del color de su área, la hora, el título y un dato (kcal, minutos o «7 ejercicios»), con un **círculo grande para marcar de un toque**.
   - Tocar el resto de la fila abre el detalle: receta e ingredientes, o «saltada / cambiada» con nota, como ahora.
   - Los eventos del calendario van en gris, con el punto de color de su calendario, y no se marcan.
   - Los eventos de todo el día y los festivos van como etiquetas bajo la cabecera.
   - Lo que no tiene hora va en una sección final, «Sin hora».
   - La hora actual se marca con una línea.
6. **Registro rápido**, siempre visible al final de la agenda:
   - **Peso:** botones −/+ de 0,1 kg, que empiezan en el último peso apuntado, y «Guardar».
   - **Agua:** barra hacia la meta, con +0,25 L y +0,5 L (y deshacer el último toque).
   - **Pasos:** un campo numérico.
   - **Hábitos sí/no:** como etiquetas que se activan con un toque.
   - **Energía:** cinco caras del 1 al 5.
7. **Celebración:** al completar todo el día, una animación CSS breve (confeti y «¡Día completo!»), una vez por día. Se respeta `prefers-reduced-motion`.

`pintarDia` se mantiene como componente reutilizable, que ahora pinta la agenda, para que Semana lo siga usando.

### 4. Temporizador de estudio

- **Dónde se abre:** con «Empezar» en un bloque de estudio, que lleva a la ruta `#estudio/<fecha>/<id>`. Muestra una cuenta atrás grande de los minutos del bloque con un anillo, el tema y la asignatura, y los botones «Pausa/Seguir», «Terminar ya» y «Cancelar».
- **Estado:** se guarda en el ajuste `temporizador` como `{ fecha, bloque, inicioMs, pausadoMs, pausaDesdeMs|null, minutos }`. Así sobrevive a cerrar la app: al volver se recalcula con la hora real. Solo hay un temporizador a la vez.
- **Al terminar:**
  - al llegar a cero, el bloque se marca hecho con sus minutos y sale «¡Bloque hecho!»;
  - con «Terminar ya» se apuntan los minutos reales (redondeados, mínimo 1).
- **Aviso al llegar a cero:** se intenta un sonido corto, generado con WebAudio y sin archivos, solo si la app está en primer plano.
- **Desde Hoy:** mientras hay un temporizador activo, «Ahora» lo muestra con el tiempo restante y un botón para volver a él.
- **Lógica:** pura, en `js/temporizador.js` (`restanteMs`, `pausar`, `seguir`, `terminar`), con pruebas.

### 5. Colores por área

- **Variables nuevas:**
  - `--comida` (naranja), `--entreno` (rojo), `--estudio` (azul) y `--habitos` (verde, el pino actual);
  - una versión `-tenue` de cada una para fondos;
  - una versión para el modo oscuro.
- **Uso:**
  - en la agenda, en la Semana y en el modo gimnasio, con el rojo como acento;
  - en Estudios, con el azul;
  - en las barras de cumplimiento.
- **Contraste:** el texto sobre color debe tener al menos un contraste AA, de 4,5:1.

### 6. Semana

- Una fila por día con el nombre, la fecha y cuatro mini barras de color (una por área, de `cumplimientoDia`). Debajo, las etiquetas del día: entreno, exámenes y entregas del calendario, y festivo.
- Hoy va resaltado y los días futuros en tono apagado.
- Al tocar un día se abre su agenda (`pintarDia`) para ver o marcar, como ahora.

### 7. Modo gimnasio

- Arriba: «Ejercicio N de M», con una barra.
- Debajo del ejercicio: «La última vez: 75 × 6, 6, 6, 5», sacado de `ultimasSesiones`.
- Objetivos táctiles de al menos 56 px y números más grandes.
- El descanso se muestra como un anillo grande con +15 s y «Saltar».
- Al pie, «Siguiente: Dominadas con lastre».
- El temporizador de descanso también se calcula con marcas de hora, como ya hace.

### 8. Estudios

- Tarjetas de examen o entrega ordenadas por fecha, con:
  - una insignia de cuenta atrás: «hoy», «mañana» o «en 7 días», en ámbar si faltan 3 días o menos;
  - una barra de progreso de temas estudiados sobre el total;
  - la lista de temas, con una casilla para marcarlos a mano (ya existe) y su fecha límite.
- Los exámenes pasados se pliegan en «Pasados».

### 9. Compra

- **Orden:** los productos se agrupan por sección y las secciones siguen el orden de un recorrido típico de Mercadona: Frutería, Panadería, Carnicería, Pescadería, Huevos, Lácteos, Despensa, Conservas, Aceites, Congelados y Otros. Las secciones que no estén en esa lista van al final, por orden alfabético.
- **Cada línea:** el nombre, la cantidad necesaria, los envases que hay que comprar (`⌈necesario / envase⌉`, convirtiendo unidades) y su precio aproximado. Se tacha de un toque, con animación.
- **Arriba:** el total estimado y lo tachado: «Llevas 23,40 € de ~58 €».
- **Productos sin precio:** cuentan como «sin precio» y no suman.
- **Lógica:** pura, en `js/robots/compra.js` (o en un `js/precios.js`), con pruebas de la conversión y del redondeo a envases.

## Pruebas y verificación

- **Pruebas en Node para toda la lógica nueva:**
  - validación de `hora` y `precio`;
  - construcción y orden de la agenda, incluidos los elementos sin hora y los eventos de varios días y de todo el día;
  - «Ahora / siguiente» según la hora;
  - la racha;
  - el temporizador, con pausas y con cierres de la app;
  - el formato y la validación del calendario;
  - los envases y el total de la compra.
- **En el navegador, a 375 px:**
  - un día completo con `?hoy=`;
  - sin conexión;
  - sin enlace de calendario;
  - con un enlace inválido;
  - el temporizador recargando la página a mitad;
  - el modo oscuro.
- **Regresión:** las pruebas que ya hay siguen pasando; el resumen «Copiar para Claude» y los robots no cambian.

## Decisiones tomadas por el entrenador (revisión del constructor)

Son decisiones mías, de Claude, tomadas al revisar el diseño. El usuario no las ha decidido.

1. **Exámenes y entregas.** La lista `examenes` del plan sigue siendo la única fuente para los robots, Estudios y «Próximas entregas». El calendario solo añade eventos a la agenda y etiquetas a la Semana. En la Semana se resaltan como «examen/entrega» los eventos cuyo título empieza por «Examen», «Entrega» o «Vencimiento» (sin distinguir mayúsculas). El resto de eventos de todo el día salen como etiqueta normal.
2. **Anillo, 80 % y racha.** Se cuentan **elementos**, no minutos:
   - cada comida cuenta 1;
   - cada bloque de estudio cuenta 1;
   - el entreno cuenta 1, si lo hay;
   - cada hábito cuenta 1.

   Una función nueva, `elementosDia(plan, datos, fecha) → { hechos, total }`, usa las mismas reglas de «hecho» que `cumplimiento.js`.
   - **Día cumplido:** al menos el 80 % de los elementos hechos.
   - **Día completo (celebración):** el 100 %.
   - **Días sin plan:** no rompen la racha ni suman.
3. **Plan real.** Regenerar el plan con horas y precios es trabajo del entrenador, fuera de las tareas de código. Las horas reales las fija el entrenador en el plan local (no se publican); el ejemplo usa horas de muestra.

   Las pruebas y la verificación usan un plan de prueba con horas (`plan/ejemplo.json` también se actualiza con horas y precios).
4. **Duraciones y solapes.**
   - **Duraciones por defecto:** 30 minutos para una comida; los `minutos` para un bloque de estudio; `entreno.duracion` o la estimación del punto 1 para el entreno.
   - **«Ahora»:** si a la vez hay un elemento del plan y un evento del calendario, gana el del plan, porque se puede marcar. Entre varios del mismo tipo, gana el que empezó más tarde.
   - **«Siguiente»:** el primer elemento que empieza después de «ahora».
   - **Hechos:** los elementos ya hechos no cuentan para «Ahora».
5. **Temporizador.**
   - El círculo para marcar a mano sigue funcionando; con él se apuntan los minutos del plan.
   - «Empezar» solo aparece en los bloques **de hoy** que no estén hechos, en Hoy y en la Semana el día de hoy.
   - Si se abre la ruta de un bloque ya hecho o de otro día, se muestra «Este bloque ya está hecho» o «Solo se puede cronometrar hoy», con un botón para volver.
6. **Compra.**
   - Se usan las cadenas `seccion` que ya hay en el plan, sin mapear. Las que no están en el orden de Mercadona van al final, por orden alfabético.
   - El total cuenta envases enteros: `⌈necesario / envase⌉ × euros`.
7. **Llamada al puente.**
   - Es un `fetch` GET simple, sin cabeceras personalizadas (y por tanto sin preflight), que sigue la redirección a googleusercontent.com, que responde con `Access-Control-Allow-Origin: *`.
   - El script acepta además `?callback=nombre` y entonces responde JSONP. La app solo lo usa si el `fetch` falla por CORS en «Probar».
   - No hay iframes.

## Lo que se deja al constructor

- El detalle visual: tamaños, sombras, iconos (SVG en línea o emoji) y animaciones, siempre dentro de los colores fijados.
- El reparto en archivos y componentes. Probablemente `js/agenda.js` para la lógica y `js/pantallas/hoy.js` para pintarla.
- Las horas por defecto cuando el plan no las trae: los elementos van a «Sin hora». Si el plan trae horas, se usan.
