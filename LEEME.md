# App Diario

Diario personal para el móvil: comidas, entreno, estudio, peso y hábitos, con un plan semanal que prepara Claude. Es una web instalable (PWA) en JavaScript sin dependencias. Funciona sin conexión y los registros se guardan solo en el móvil.

URL de la app: https://gomezgarcia027-collab.github.io/app-diario/

## Qué hace
- **Tu objetivo**, lo primero de Hoy: cuánto peso falta, las semanas que quedan, las sesiones de la semana y qué tocaría entrenar.
- **Físico** propone una sesión y deja montar otra con la lista de ejercicios por grupos. Se registra lo que se hace, no lo previsto.
- **Hoy** es una agenda hora por hora, con un color por área: comidas en naranja, entreno en rojo, estudio en azul y hábitos en verde. Una línea roja marca la hora actual.
- Arriba ves el avance del día en un anillo y tu racha («🔥 N días»). La tarjeta **Ahora / siguiente** te dice qué toca ya y qué viene después.
- El **temporizador de estudio** cuenta el rato de cada bloque, aunque cierres la app.
- **Semana** muestra un día por fila, con barras pequeñas por área y las etiquetas del calendario.
- El **modo gimnasio** te guía ejercicio a ejercicio, con botones grandes y el descanso entre series.
- **Estudios** tiene una tarjeta por examen o entrega, con cuenta atrás y progreso por tema.
- **Compra** ordena la lista por pasillos de Mercadona y calcula cuánto llevas gastado.
- Si lo conectas, **Google Calendar** aporta tus eventos (ver «Conectar Google Calendar», más abajo).

## Cómo se usa
Pestañas: **Hoy**, **Semana**, **Compra**, **Físico** y **Más** (Estudios, Progreso y Ajustes).

### Hoy
- Para dar algo por hecho, toca el círculo de su fila. Si tocas la fila, se abren sus detalles.
- La nota del entrenador se pliega a dos líneas. Los avisos de los robots van agrupados en una sola fila; cada uno se puede dar por «Hecho» o dejar para «Mañana» (reaparece a las 7:00).
- Apuntar rápido, sin salir de Hoy:
  - **Peso**: botones − y +, y **Guardar**.
  - Los **hábitos del plan** (agua, pasos…): los de litros, con +0,25 L y +0,5 L y «Deshacer» por si te pasas; los de cantidad, escribiendo la cifra; los de sí o no, tocando su etiqueta.
  - La **energía** (las caritas) y la **nota del día**.
- Cuando está todo hecho aparece «¡Día completo!».

### Temporizador de estudio
En un bloque de estudio, pulsa **Empezar**. Puedes pausarlo, y **Terminar ya** lo cierra antes de tiempo. Si cierras o recargas la app, sigue contando; al acabar el tiempo marca el bloque como hecho.

### Semana
Cada día es una fila con barras pequeñas por área (comida, entreno, estudio, hábitos). Las etiquetas del calendario son ámbar para exámenes, entregas y plazos, y grises para festivos y eventos de todo el día. Al tocar un día se abre su agenda ahí mismo, para apuntar en él.

### Físico
- **Hacer la propuesta** empieza la sesión sugerida; **Cambiarla** la carga para quitar, añadir u ordenar ejercicios. También puedes empezar de cero o crear ejercicios propios.
- El objetivo es semanal: cuentan las sesiones, no el día. Una sesión de gimnasio cuenta entera desde 10 series y como mínima desde 3; una carrera (o tenis o pádel), desde 20 y desde 10 minutos. Solo suma una sesión mínima por semana, salvo que el plan diga otra cosa.
- En **¿Un mal día?** están la sesión mínima y la marca de enfermo, que quita una sesión del objetivo de la semana.

### Modo gimnasio
Se abre al empezar una sesión en Físico. Muestra «Ejercicio N de M» con una barra de progreso y «La última vez», con lo que hiciste en la sesión anterior. Los botones son grandes. Al acabar una serie sale el anillo de descanso, con «+15 s» para alargarlo y «Saltar» para seguir ya. «Siguiente» te enseña el próximo ejercicio.

### Estudios (Más)
Una tarjeta por examen o entrega. La cuenta atrás se pone ámbar cuando faltan 3 días o menos. Dentro ves el progreso por tema; lo ya terminado queda en «Pasados».

### Compra
La lista sale ordenada por pasillos de Mercadona, con los envases a comprar y un precio estimado por producto. Si el plan trae precios, arriba verás «Llevas X € de ~Y €»: lo que llevas tachado frente al total estimado. Se puede copiar como texto.

### Más
- **Progreso**: gráficas de peso (con media de 7 días y objetivo) y de máximo kg por sesión de cada ejercicio.
- **Ajustes**: «Copiar para Claude», copia de seguridad (exportar e importar), enlace del calendario y ajustes del plan.

### Calendario
Para ver tus eventos en Hoy y Semana, conecta Google Calendar con el enlace de Apps Script en **Más → Ajustes → Calendario**. Los pasos están en «Conectar Google Calendar».

## Los 4 robots (solo informan y proponen, nunca riñen)
- **Entrenador de progresión**: propone subir el peso (+2,5 kg en compuestos, +1 kg en aislamiento) y, tras 2 sesiones seguidas falladas, bajar alrededor de un 10 %. Las sesiones sin series apuntadas no cuentan como fallo.
- **Vigilante de exámenes**: avisa de temas atrasados, del ritmo de estudio y de la cuenta atrás.
- **Vigilante de peso y hábitos**: avisa si el peso cambia a más del 1 % semanal (media de 7 días), si se estanca, o si un hábito o comida lleva 3 días o más sin cumplirse.
- **Compra**: suma los ingredientes de la semana en la lista, por secciones.

(Hay además un aviso de copia de seguridad cuando pasan más de 14 días sin exportar.)

## Instalarla en el móvil
- **iPhone**: abre la URL en **Safari** → botón **Compartir** → **Añadir a pantalla de inicio**. Ábrela siempre desde ese icono: así los datos se conservan. iOS puede borrar los datos de las webs que no están instaladas.
- **Android**: abre la URL en **Chrome** → menú (tres puntos) → **Instalar app**.

La primera vez pide la contraseña del plan (solo una vez por móvil).

## Flujo semanal
Viernes o sábado:
1. En la app: **Más → Ajustes → Copiar para Claude**.
2. Pega el resumen en el chat con Claude y pídele el plan de la semana siguiente. Guarda su respuesta (JSON) como `plan/plan.json`.
3. Publícalo, desde esta carpeta:
   ```
   node herramientas/publicar-plan.js
   git add plan/plan.cifrado.json
   git commit -m "Plan de la semana"
   git push
   ```
4. El móvil descarga el plan nuevo al abrir la app, o al volver a ella si ha cambiado el día o ha pasado más de media hora (si hay conexión).

Notas:
- El plan va **cifrado** (AES-GCM). Todo `plan/` está en `.gitignore` salvo `ejemplo.json` y `plan.cifrado.json`, así que `plan/plan.json` (el plan en claro) y cualquier borrador nunca se suben; el script se niega además a continuar si git tiene `plan/plan.json` en el índice.
- La contraseña vive en el Llavero de macOS. La primera vez, el script la pide.
- Si cambias **código de la app** (no el plan), sube el número de `VERSION` en `sw.js` antes del commit; si no, los móviles seguirán con los archivos antiguos en caché.

## Reglas para escribir plan.json
`publicar-plan.js` rechaza el plan (y dice por qué) si no cumple esto:
- **Obligatorio**: `version: 1`; `actualizado` (fecha `AAAA-MM-DD` de publicación); `habitos`, `examenes` (listas, pueden ir vacías); `ingredientes`, `ejercicios` (objetos); `semanas` (al menos una).
- **Hábitos**: `id` único, `nombre`, `tipo` `"cantidad"` o `"si-no"`; con `"cantidad"`, `meta` mayor que 0. Opcional: `unidad`.
- **Exámenes**: `id` único, `asignatura`, `fecha`. Temas (opcional): `id` único entre todos los exámenes y `limite` (fecha); conviene poner `nombre`.
- **Catálogos**: cada ingrediente (clave en minúsculas) con `seccion` y, opcional, `precio` (lo que cuesta un envase: `{ "euros": 1.15, "cantidad": 500, "unidad": "g" }`, con `euros` y `cantidad` mayores que 0 y `unidad` entre `g`, `kg`, `ml`, `l`, `ud`; usa una unidad de la misma familia que la de las comidas); cada ejercicio con `nombre` y `tipo` `"compuesto"` o `"aislamiento"` (opcional `incremento`).
- **Semanas**: `inicio` en lunes y sin repetir; `dias` con fechas de esa semana. Opcional: `objetivo` con `gimnasio`, `carrera` y `minimos` (enteros de 0 a 7); sin él se cuentan las sesiones de la semana.
- **Comidas** (opcional): `id` único en el día, `momento` (`desayuno`, `comida`, `merienda`, `cena`, `snack`); cada ingrediente con `nombre`, `cantidad` mayor que 0 y `unidad` (`g`, `kg`, `ml`, `l`, `ud`).
- **Entreno**: `null` (descanso) u objeto. `ejercicios` (lista): `ejercicio` del catálogo, `series` y `reps` enteros mayores que 0; opcionales `peso` (kg, 0 o más; sin peso = con el propio cuerpo), `descanso` (segundos) y `nota`. `cardio` (lista): `nombre`; opcionales `minutos` y `km` (números).
- **Estudio** (opcional): `id` único en el día; `examen` y `tema`, si van, deben existir; `tipo` (`teoria`, `ejercicios`, `repaso`, `simulacro`).
- **Horas y duración** (todo opcional): `hora` es un texto `"HH:MM"` de 00:00 a 23:59 con dos cifras (`"08:45"`, no `"8:45"`) y vale en cada comida, cada bloque de estudio y en el `entreno`; `duracion` del entreno son los minutos (número mayor que 0). Sin ellos el plan sigue siendo válido.
- Basta con la semana actual y la siguiente: el móvil guarda las semanas pasadas que el plan nuevo ya no trae.
- Un plan nuevo anula los pesos aceptados en los avisos de progresión del plan anterior: manda el peso que traiga el plan.

## Copia de seguridad
- **Más → Ajustes → Exportar**: guarda un archivo JSON con todos tus registros. Hazlo cada 2 semanas (la app avisa a los 14 días).
- La copia **no está cifrada y no incluye la contraseña** del plan. Guárdala en un sitio privado.
- **Importar** restaura una copia; si el archivo está dañado o es de otra versión, lo rechaza con un mensaje y no toca nada.

## Conectar Google Calendar
Opcional. La app lee tus calendarios a través de un pequeño script tuyo en Google; el enlace y la clave solo se guardan en este móvil y no van en la copia de seguridad.
1. Abre [script.google.com](https://script.google.com) → **Proyecto nuevo** y pega todo el contenido de `herramientas/calendario.gs`.
2. Elige la función `crearClave` y pulsa **Ejecutar**. Acepta los permisos de Calendar y copia la clave que aparece en el **Registro de ejecución**.
3. **Implementar → Nueva implementación → Aplicación web**, con «Ejecutar como: yo» y «Quién tiene acceso: cualquier usuario». Copia la URL que termina en `/exec`.
4. Añade `?clave=LA_CLAVE` al final de esa URL y pégala en **Más → Ajustes → Calendario**; pulsa «Guardar y probar».
5. Si falla, Ajustes muestra el motivo (por ejemplo «La clave del enlace no es válida»); en Hoy no aparece ningún error y la app sigue con la última copia. Para revocar el acceso, borra la implementación en Google o vuelve a ejecutar `crearClave` (la clave anterior deja de valer).

## Si se olvida la contraseña
```
node herramientas/publicar-plan.js --nueva-contraseña
```
Pide una contraseña nueva, vuelve a cifrar el plan con una sal nueva. Después sube el cambio con commit y push y, en el móvil, escribe la contraseña nueva cuando la app la pida. Mientras tanto la app sigue con la última copia del plan y no se borra ningún registro.

## Sin conexión
La app y el último plan descargado se abren sin conexión. Entonces Hoy muestra «Sin conexión: usando la última copia del plan» y todo lo que apuntes se guarda igualmente en el móvil.

## Dónde está cada cosa
- `index.html`, `estilos.css`, `manifest.webmanifest`: la página, el aspecto y los datos de instalación.
- `sw.js`: service worker (caché y modo sin conexión). Aquí está `VERSION`.
- `js/app.js`: arranque, rutas por `#pantalla` y barra inferior.
- `js/pantallas/`: una pantalla por archivo (hoy, semana, compra, fisico, entreno, estudios, progreso, ajustes, contraseña, temporizador).
- `js/ejercicios.js`, `js/sesion.js`, `js/objetivo.js`: lista de ejercicios, sesión elegida y objetivo semanal.
- `js/robots/`: los robots y `index.js`, que junta sus avisos.
- `js/carga-plan.js`: red → copia guardada → plan de ejemplo.
- `js/cifrado.js`: cifrado y descifrado del plan.
- `js/plan.js`: validación del plan y búsqueda de día y semana.
- `js/datos.js`: almacén de registros y copia de seguridad.
- `js/fechas.js`, `js/formato.js`: fechas locales y números con coma decimal.
- `js/cumplimiento.js`, `js/evolucion.js`, `js/sesiones.js`, `js/gimnasio.js`: cálculos de cumplimiento, series de las gráficas, historial por ejercicio y lógica del modo gimnasio.
- `js/agenda.js`: arma la agenda del día (horas, áreas, ahora/siguiente, qué eventos cubren una fecha).
- `js/temporizador.js`: los cálculos del temporizador de estudio, con la hora guardada; la pantalla está en `js/pantallas/temporizador.js`.
- `js/calendario.js`: validación y consulta de la copia del calendario de Google.
- `js/resumen.js`: el texto de «Copiar para Claude».
- `js/ui.js`, `js/grafica.js`: ayudantes de interfaz y gráficas SVG.
- `js/entorno.js`: reloj y atajos de desarrollo.
- `plan/`: `ejemplo.json` (plan de ejemplo), `plan.cifrado.json` (lo único que se sube) y `plan.json` (en claro, solo local).
- `herramientas/`: `publicar-plan.js` (cifra y publica), `codificar-llavero.js`, `iconos.js` (genera los iconos), `calendario.gs` (script de Google Calendar que se pega en Apps Script).
- `iconos/`: iconos de la app.
- `pruebas/`: pruebas en Node, una por módulo.

## Pruebas
```
sh pruebas/todas.sh
```
Debe terminar con «Todas las pruebas pasan».

## Consejos de desarrollo
- Servir en local: `python3 -m http.server 8080` y abrir `http://localhost:8080/`.
- En localhost el service worker está apagado para que no sirva archivos viejos. Para probarlo (y el modo sin conexión) abre `http://localhost:8080/?sw=1`.
- `?hoy=AAAA-MM-DD` simula otro día, solo en localhost (por ejemplo `http://localhost:8080/?hoy=2026-12-14`).
