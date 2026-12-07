# App Diario

Diario personal para el móvil: comidas, entreno, estudio, peso y hábitos, con un plan semanal que prepara Claude. Es una web instalable (PWA) en JavaScript sin dependencias. Funciona sin conexión y los registros se guardan solo en el móvil.

URL de la app: https://gomezgarcia027-collab.github.io/app-diario/

## Qué hay en cada pestaña
- **Hoy**: el día con sus tarjetas (comidas, entreno, estudio, peso, energía, hábitos, nota) y arriba los avisos de los robots. Cada aviso se puede dar por «Hecho» o dejar para «Mañana» (reaparece a las 7:00).
- **Semana**: los siete días con lo hecho frente a lo planificado. Tocar un día lo abre para apuntar en él.
- **Compra**: la lista de la semana que viene (o de esta) por secciones del súper, con casillas para tachar. Se puede copiar como texto.
- **Entreno**: modo gimnasio. Un ejercicio por pantalla, series ya rellenadas con el objetivo y temporizador de descanso.
- **Más**:
  - **Estudios**: cada examen con su cuenta atrás y sus temas (estudiado, pendiente, vencido).
  - **Progreso**: gráficas de peso (con media de 7 días y objetivo) y de máximo kg por sesión de cada ejercicio.
  - **Ajustes**: «Copiar para Claude», copia de seguridad (exportar e importar) y ajustes del plan.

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
- **Semanas**: `inicio` en lunes y sin repetir; `dias` con fechas de esa semana.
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
- `js/pantallas/`: una pantalla por archivo (hoy, semana, compra, entreno, estudios, progreso, ajustes, contraseña).
- `js/robots/`: los robots y `index.js`, que junta sus avisos.
- `js/carga-plan.js`: red → copia guardada → plan de ejemplo.
- `js/cifrado.js`: cifrado y descifrado del plan.
- `js/plan.js`: validación del plan y búsqueda de día y semana.
- `js/datos.js`: almacén de registros y copia de seguridad.
- `js/fechas.js`, `js/formato.js`: fechas locales y números con coma decimal.
- `js/cumplimiento.js`, `js/evolucion.js`, `js/sesiones.js`, `js/gimnasio.js`: cálculos de cumplimiento, series de las gráficas, historial por ejercicio y lógica del modo gimnasio.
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
