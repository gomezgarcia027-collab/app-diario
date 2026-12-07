# App Diario — Mejoras de uso: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn «Hoy» into an hourly agenda with now/next, a progress ring, a streak and quick logging, and add a study timer, colours by area, a Google Calendar bridge, and improved Semana, Modo gimnasio, Estudios and Compra screens.

**Architecture:** Same vanilla PWA. The new pure logic goes into small modules with Node tests: `js/agenda.js`, `js/calendario.js`, `js/temporizador.js` and prices in `js/robots/compra.js`. The screens in `js/pantallas/` only paint and save. The plan gains optional fields (`hora`, `duracion`, `precio`). The calendar comes from an Apps Script web app that the user deploys. The app downloads it with `fetch` and keeps a copy in localStorage.

**Tech Stack:** HTML, CSS and JavaScript ES modules with no dependencies and no build step. Node 26 for the tests (`node:assert/strict`) and Google Apps Script for the bridge.

**Spec:** `docs/superpowers/specs/2026-12-07-app-diario-mejoras-design.md`. Its section «Decisiones tomadas por el entrenador» is binding. The base project is `docs/superpowers/specs/2026-12-06-app-diario-design.md`.

## Global Constraints

- **Language and dependencies:** Spanish in code, names, comments and on-screen text. No npm dependencies, no frameworks, no build step.
- **DOM:** never use `innerHTML`; build it with `el(etiqueta, atributos, ...hijos)` from `js/ui.js`.
- **Tests:** one `pruebas/prueba-<módulo>.js` per module, in the existing style (`node:assert/strict` plus `ok(texto)`, which prints `✓`). `sh pruebas/todas.sh` must end with «Todas las pruebas pasan».
- **Service worker:** every new file goes into `ARCHIVOS` in `sw.js`. The last task bumps `VERSION` from "3" to "4".
- **Compatibility:**
  - All new plan fields are optional; `plan/ejemplo.json` without the new fields must still be valid.
  - Records under `diario:datos` keep their format; you may only add keys.
  - The «Copiar para Claude» summary and the robots keep producing the same output.
- **Dates and times:**
  - Local dates only, never `toISOString()` for days.
  - Every duration is computed from saved timestamps (`Date.now()`), never by counting `setInterval` ticks, because iOS freezes the app in the background.
- **Private settings:** `clavePlan`, `calendarioEnlace` and `calendarioCopia` are never exported in the backup or imported from one.
- **Area colours:** comida orange, entreno red, estudio blue, hábitos green (the current pine). Each gets a `-tenue` variant and a dark-mode version. Text on colour must reach AA contrast (4.5:1).
- **Touch targets:** at least 44 px, and 56 px in Modo gimnasio. Animations respect `prefers-reduced-motion`.

## Review Focus

1. **An old plan or the example without `hora`.** The agenda shows everything under «Sin hora». «Ahora / siguiente» shows the first pending item without a time, or hides if there is none. Nothing breaks.
2. **Calendar not configured, invalid, or offline.** «Hoy» works and shows no errors. Only Ajustes shows the state. The saved copy is still used offline.
3. **Timer and app closure.** Reloading or closing the app mid-block resumes with the correct remaining time. If time ran out while closed, opening the app marks the block done.
4. **Quick logging.** The water buttons and the weight stepper write the same fields as before (`habitos[id]` and `peso`), so the robots and the summary keep working.
5. **Multi-day and all-day events, and events crossing midnight.** They appear on every day they cover and never as a timed item at 00:00.

---

### Task 1: Plan format (hora, duracion, precio) and example plan

**Files:**
- Modify: `js/plan.js` (`validarPlan`, `validarEntreno`)
- Modify: `plan/ejemplo.json`, adding `hora` to comidas, estudio and entreno, `duracion` where it fits, and `precio` to every ingredient
- Modify: `LEEME.md`, section «Reglas para escribir plan.json»
- Test: `pruebas/prueba-plan.js`

**Interfaces:**
- Produces:
  - `hora` is a string `"HH:MM"` (00:00–23:59). It is valid on `comidas[i]`, `estudio[i]` and `entreno`.
  - `entreno.duracion` is a number of minutes greater than 0.
  - `ingredientes[clave].precio` is `{ euros > 0, cantidad > 0, unidad ∈ UNIDADES }`.
  - `export const esHora = h => …`, exported from `js/plan.js`.

- [ ] **Step 1: Write the failing tests** in `pruebas/prueba-plan.js`:
  - The example plan with times and prices is valid.
  - `hora: "7:30"`, `"24:00"` and `"12:60"` each give an error whose text includes `hora`.
  - `entreno.duracion: 0` gives an error.
  - `precio: { euros: 0, … }`, a negative `cantidad`, and `unidad: "paquete"` each give an error.
  - A copy of the plan stripped of every `hora`, `duracion` and `precio` is still valid.
  - `esHora("09:30") === true` and `esHora("9:30") === false`.
- [ ] **Step 2: Run the tests and confirm they fail.**
  - Run: `node pruebas/prueba-plan.js`
  - Expected: FAIL on the new tests.
- [ ] **Step 3: Implement `esHora` and the checks.** Error messages in plain Spanish, in the style of the existing ones (who, which day, what is wrong).
- [ ] **Step 4: Update `plan/ejemplo.json`.**
  - Times: desayuno 08:45, comida 14:15, merienda 18:00, snack 11:00, cena 21:30.
  - Study blocks: start at 09:30, one after another with 10 minutes between them.
  - Entreno at 12:30.
  - Approximate Mercadona prices for every ingredient.
- [ ] **Step 5: Update the rules in LEEME.** Explain the three fields and their formats.
- [ ] **Step 6: Run the tests and confirm they pass.**
  - Run: `sh pruebas/todas.sh`
  - Expected: «Todas las pruebas pasan». The other tests use `ejemplo.json`: adjust them only if a number changes because of the new data, never their logic.
- [ ] **Step 7: Commit** with the message `feat: horas, duración y precios opcionales en el plan`.

### Task 2: Agenda logic (agenda, now/next, items and streak)

**Files:**
- Create: `js/agenda.js`
- Test: `pruebas/prueba-agenda.js`

**Interfaces:**
- **Consumes:**
  - `diaDelPlan(plan, fecha)` from `js/plan.js`;
  - `comidasHechas`, `hayEntrenoHecho` and `cumpleHabito` from `js/cumplimiento.js`;
  - calendar events as `js/calendario.js` defines them (Task 3): `{ id, calendario, color, titulo, inicio, fin, todoElDia }`.
- **Produces:**
  - `construirAgenda(plan, datos, fecha, eventos = []) -> { items: Item[], sinHora: Item[], todoElDia: Evento[] }`.
    - `Item = { clave, area: 'comida'|'estudio'|'entreno'|'calendario', inicio: 'HH:MM', fin: 'HH:MM', titulo, detalle, hecho: boolean, ref }`.
    - `ref` is the plan object: the comida, the estudio block, the entreno, or the event.
    - `items` is sorted by `inicio`. Ties go in this order: entreno, estudio, comida, calendario.
  - `DURACION_COMIDA = 30`, `DURACION_GIMNASIO = 75`.
  - `ahoraYSiguiente(agenda, ahoraHHMM) -> { ahora: Item|null, siguiente: Item|null }`.
  - `elementosDia(plan, datos, fecha) -> { hechos, total }`.
  - `rachaDias(plan, datos, hoy) -> number`.
  - `compactarAvisos(avisos) -> { principal: Aviso|null, resto: Aviso[], entregas: Aviso|null }`.

- [ ] **Step 1: Write the failing tests** in `pruebas/prueba-agenda.js`. Use small hand-built plans.
  - **Order:** an agenda with breakfast 08:45, study 09:30 (55 min), gym 12:30 and an event from 16:00 to 21:00 comes out in that order. The study `fin` is `"10:25"`. The gym `fin` is `"13:45"`, or `entreno.duracion` if given. For a cardio-only workout, `fin` adds up its `minutos`. A meal ends 30 minutes after it starts.
  - **Missing times:** items without `hora` go to `sinHora`, in the order breakfast…dinner, then study in plan order, then workout.
  - **Calendar events:**
    - An all-day event, or one over several days, goes to `todoElDia` on every day it covers (`fin` is exclusive).
    - A timed event that crosses midnight appears from its start until 23:59 on the first day, and from 00:00 until its end on the next.
    - Events from other days are not included.
  - **Done state:** a meal is `hecho` only with `estado: 'hecha'`, a block only with `hecho: true`, and the workout follows `hayEntrenoHecho`.
  - **`ahoraYSiguiente`:**
    - At 10:00, `ahora` is the study block and `siguiente` is the gym.
    - At 16:30, with a meal at 16:00 and class from 16:00 to 21:00, `ahora` is the meal (plan beats calendar).
    - Once the meal is done, `ahora` is the class.
    - At 23:00 with everything finished, both are `null`.
    - Done items are never `ahora`.
    - With no item covering «ahora», `ahora` is `null` and `siguiente` is the next one.
    - With an empty agenda and items in `sinHora`, `siguiente` is the first pending item without a time.
  - **`elementosDia`:** 3 meals, 2 blocks, 1 workout and 4 habits give `total` 10. Marking 2 meals, 1 block and 1 habit gives `hechos` 4. A rest day does not count the workout.
  - **`rachaDias`:**
    - Three days in a row at ≥80 % before today gives 3.
    - A day at 79 % in the middle cuts the streak.
    - Today counts only once it reaches ≥80 %.
    - Days without a plan neither count nor cut, so a day without a plan between two good days gives 2.
    - It looks back at most 60 days.
  - **`compactarAvisos`:**
    - Avisos whose `id` starts with `examen:pronto:` merge into `entregas`, with the title «Próximas entregas» and text listing «asignatura (día abreviado y número)» in date order.
    - `principal` is the first remaining aviso with nivel `atencion`, or the first remaining one if none has it.
    - `resto` holds all the others.
- [ ] **Step 2: Run the tests and confirm they fail.**
  - Run: `node pruebas/prueba-agenda.js`
  - Expected: FAIL (the module does not exist).
- [ ] **Step 3: Implement `js/agenda.js`.**
  - Times are `HH:MM` strings, added up with helpers that convert to minutes.
  - For the countdown aviso, the date comes from `plan.examenes` by id (`examen:pronto:<id>`).
- [ ] **Step 4: Run the tests and confirm they pass.**
  - Run: `sh pruebas/todas.sh`
  - Expected: «Todas las pruebas pasan».
- [ ] **Step 5: Add the file to the service worker.** Add `js/agenda.js` to `ARCHIVOS`.
- [ ] **Step 6: Commit** with the message `feat: lógica de agenda, ahora/siguiente, racha y avisos compactos`.

### Task 3: Calendar bridge (Apps Script, module, Ajustes and loading)

**Files:**
- Create: `herramientas/calendario.gs`
- Create: `js/calendario.js`
- Modify: `js/datos.js` (`AJUSTE_PRIVADO` becomes a list)
- Modify: `js/pantallas/ajustes.js` (Calendario section)
- Modify: `js/app.js` (download when the app opens and when it resumes)
- Modify: `LEEME.md` (step-by-step setup)
- Test: `pruebas/prueba-calendario.js`, `pruebas/prueba-datos.js`

**Interfaces:**
- **Produces:**
  - `validarCalendario(json) -> { ok, copia?, error? }`:
    - It requires `formato: 'app-diario-calendario'`, `version: 1` and `eventos` as an array.
    - It discards any event without `id`, `titulo` or a valid `inicio`.
    - An `{ error: 'clave' }` response maps to the error text «La clave del enlace no es válida».
  - `eventosDelDia(copia, fecha) -> Evento[]`, which Task 2 uses.
  - `estadoCalendario(copia, ahoraMs) -> { texto, viejo: boolean }`:
    - «Actualizado hace 5 min»;
    - «Sin conexión: usando lo de hace 3 h»;
    - `viejo` is `true` after 24 h.
  - `hayQueDescargar(copia, ahoraMs) -> boolean`: true if there is no copy or it is older than 15 minutes.
  - `descargarCalendario({ fetch, enlace, ahoraMs, tiempoMs = 10000 }) -> Promise<{ copia } | { error }>`:
    - It uses `AbortController` for the time limit.
    - It never throws.
    - It saves `descargado: ahoraMs` inside the copy.
  - `esEnlaceValido(texto) -> boolean`: `https://script.google.com/macros/s/…/exec?…clave=…`.
- **Settings:** `calendarioEnlace` (string) and `calendarioCopia` (the validated copy).
- **`js/datos.js`:** `AJUSTE_PRIVADO` becomes `['clavePlan', 'calendarioEnlace', 'calendarioCopia']`, and the existing behaviour (not exporting, not importing) applies to all three.
- **`ctx` gains `calendario`:** the copy, or `null`.

- [ ] **Step 1: Write the failing tests** in `pruebas/prueba-calendario.js`:
  - `validarCalendario` accepts a valid response.
  - It rejects a wrong `formato`, or `eventos` that is not a list.
  - `{ error: 'clave' }` gives the key error.
  - Invalid events are dropped, and the rest are kept.
  - `eventosDelDia` filters by date, including all-day events with exclusive `fin` and multi-day events.
  - `estadoCalendario` gives each text for 5 min, 3 h and 30 h.
  - `hayQueDescargar` is true at 16 minutes and false at 14.
  - `descargarCalendario` with a fake `fetch`:
    - a good response gives `copia`;
    - a 500 response gives `error`;
    - a `fetch` that never resolves gives `error` once `tiempoMs` runs out (use `tiempoMs: 50`);
    - a `fetch` that throws gives `error`.
  - `esEnlaceValido` with good and bad examples.
- [ ] **Step 2: Extend `pruebas/prueba-datos.js`.** `exportar` does not include `calendarioEnlace` or `calendarioCopia`, and `importar` ignores them if they come in the file.
- [ ] **Step 3: Run the tests and confirm they fail.**
  - Run: `node pruebas/prueba-calendario.js && node pruebas/prueba-datos.js`
  - Expected: FAIL.
- [ ] **Step 4: Implement `js/calendario.js` and the change to `datos.js`.**
- [ ] **Step 5: Write `herramientas/calendario.gs`.**
  - `crearClave()` generates 32 random characters with `Utilities.getUuid()` (no hyphens), saves them in `PropertiesService.getScriptProperties()` as `CLAVE`, and writes them to the log with `Logger.log`.
  - `doGet(e)`:
    - Checks the key. If it does not match, it returns `{ error: 'clave' }`.
    - Takes all calendars from `CalendarApp.getAllCalendars()` that are not hidden (`isHidden() === false`).
    - Collects events from 7 days before to 28 days after, skipping those the user declined (`getMyStatus() === CalendarApp.GuestStatus.NO`).
    - Formats them with `Utilities.formatDate` in the calendar's time zone.
    - Answers `ContentService.createTextOutput(JSON.stringify(r)).setMimeType(JSON)`.
    - With `e.parameter.callback`, it answers `callback(json)` with mime type JAVASCRIPT.
  - Each event: `{ id, calendario: cal.getName(), color: cal.getColor(), titulo, inicio, fin, todoElDia }`.
  - No real calendar names in the file.
- [ ] **Step 6: Ajustes, «Calendario» section.**
  - A field to paste the link, with the buttons «Guardar y probar» and «Quitar».
  - The state from `estadoCalendario`, or the download error.
  - A link to the LEEME instructions.
  - Saving validates with `esEnlaceValido`, downloads, and shows the result («12 eventos descargados» or the error).
- [ ] **Step 7: `js/app.js`.**
  - When the app opens and on `visibilitychange` back to visible: if there is a link and `hayQueDescargar`, call `descargarCalendario` in the background.
  - If it returns a copy, save it in `calendarioCopia` and repaint only if the route is `hoy` or `semana`.
  - Errors are silent; they only show up in Ajustes.
  - `contexto()` adds `calendario: almacen.leerAjuste('calendarioCopia')`.
- [ ] **Step 8: LEEME, «Conectar Google Calendar».**
  1. Open script.google.com → New project → paste `herramientas/calendario.gs`.
  2. Run `crearClave` → accept the permissions → copy the key from the log.
  3. Deploy → New deployment → Web app, «Ejecutar como: yo», «Acceso: cualquier usuario» → copy the URL.
  4. Add `?clave=LA_CLAVE` to the end of the URL and paste it in Ajustes → Calendario.
  5. What the user sees if something fails, and how to revoke it: delete the deployment or run `crearClave` again.
- [ ] **Step 9: Run the tests and confirm they pass.**
  - Run: `sh pruebas/todas.sh`
  - Expected: «Todas las pruebas pasan».
- [ ] **Step 10: Add the file to the service worker.** Add `js/calendario.js` to `ARCHIVOS`; `.gs` files are not cached.
- [ ] **Step 11: Commit** with the message `feat: puente con Google Calendar (Apps Script) y ajustes del calendario`.

### Task 4: Study timer

**Files:**
- Create: `js/temporizador.js`
- Create: `js/pantallas/temporizador.js`
- Modify: `js/app.js` (routes with parameters: `#estudio/<fecha>/<id>` opens the `temporizador` screen and `ctx.parametros = [fecha, id]`)
- Modify: `estilos.css`
- Test: `pruebas/prueba-temporizador.js`, `pruebas/prueba-entorno.js` (if route parsing goes in `entorno.js`)

**Interfaces:**
- **Produces:**
  - `crearTemporizador(fecha, bloque, minutos, ahoraMs) -> T`, where `T = { fecha, bloque, minutos, inicioMs, pausadoMs: 0, pausaDesdeMs: null }`.
  - `restanteMs(t, ahoraMs)`.
  - `pausar(t, ahoraMs)` and `seguir(t, ahoraMs)`, which return a new `T`.
  - `minutosHechos(t, ahoraMs)`, rounded, with a minimum of 1.
  - `terminado(t, ahoraMs)`.
  - `rutaDe(hash) -> { nombre, parametros }`. For example, `'#estudio/2026-12-07/e1'` gives `{ nombre: 'temporizador', parametros: ['2026-12-07', 'e1'] }`; `'#hoy'` gives `{ nombre: 'hoy', parametros: [] }`.
- **Setting:** `temporizador` holds `T` or `null`.
- **On finishing:** the block in `datos.dias[fecha].estudio[id]` is saved as `{ hecho: true, minutos }`, the same shape as the manual check.

- [ ] **Step 1: Write the failing tests.**
  - **Remaining time:** 55 minutes started at t0 leaves 50 min at t0+5 min.
  - **Pauses:** paused at +5 and resumed at +15, it still leaves 50 min at +15; it is paused at +10 too.
  - **Finishing:** `terminado` is true at +55 (with no pauses). `minutosHechos` at +20 gives 20; at +10 s it gives 1.
  - **Closing the app:** a `T` rebuilt from JSON gives the same results.
  - **`rutaDe`:** covers the cases above plus an unknown hash, which goes to `hoy`.
- [ ] **Step 2: Run the tests and confirm they fail.**
  - Run: `node pruebas/prueba-temporizador.js`
  - Expected: FAIL.
- [ ] **Step 3: Implement the module.**
- [ ] **Step 4: Change routing in `app.js` to use `rutaDe`.** Keep the existing routes and the «Más» section for `temporizador`.
- [ ] **Step 5: Build the screen `js/pantallas/temporizador.js`.**
  - **What it shows:** the subject and topic, a large countdown `MM:SS`, and an SVG ring in the study colour.
  - **Buttons:** «Pausa/Seguir», «Terminar ya» and «Cancelar».
  - **Refresh:** it repaints every second with `setInterval`, but always computes from `T`.
  - **When time runs out:**
    - it marks the block done;
    - it plays a short WebAudio beep, inside a try/catch;
    - it shows «¡Bloque hecho!» with a button «Volver a Hoy»;
    - it clears `temporizador`.
  - **Opening the route on another day, on a block that is already done, or with an id that does not exist:** it shows the matching message from the spec, with a button «Volver».
  - **Another timer already running:** it offers «Seguir con el otro» or «Cambiar a este».
  - **Coming back to an expired timer:** when the app opens or resumes, if a `temporizador` has run out, it marks the block with its `minutos` and clears the timer. Do this in `app.js` before painting.
- [ ] **Step 6: Run the tests and check in the browser.**
  - Run: `sh pruebas/todas.sh`
  - In the browser at 375 px, with `?hoy=` and the example plan: start, pause, reload halfway (the time is kept), and finish.
- [ ] **Step 7: Add the files to the service worker.** Add `js/temporizador.js` and `js/pantallas/temporizador.js` to `ARCHIVOS`.
- [ ] **Step 8: Commit** with the message `feat: temporizador de estudio que sobrevive al cierre de la app`.

### Task 5: Area colours and the agenda inside `pintarDia`

**Files:**
- Modify: `estilos.css` (area variables, light and dark; agenda, timeline, current-time line, big check circle)
- Modify: `js/pantallas/hoy.js` (`pintarDia` now paints the agenda)

**Interfaces:**
- **Consumes:**
  - `construirAgenda` from Task 2;
  - `eventosDelDia` from Task 3, through `ctx.calendario`;
  - the `#estudio/<fecha>/<id>` route from Task 4.
- **Produces:** `pintarDia(contenedor, ctx, fecha)` keeps its signature. Semana keeps using it.

- [ ] **Step 1: CSS variables.**
  - `--comida`, `--comida-tenue`, `--entreno`, `--entreno-tenue`, `--estudio`, `--estudio-tenue`, `--habitos`, `--habitos-tenue`, in the light theme and inside `prefers-color-scheme: dark`.
  - Check the AA contrast of white text on each strong colour and of `--tinta` on each `-tenue` one. Note the ratios in the commit.
- [ ] **Step 2: Rewrite the body of `pintarDia`.**
  - **Top:** all-day events as tags.
  - **Timeline (`items`):** each item is a row with a colour stripe, the time `inicio–fin`, the title and the detail. There is a check circle of at least 44 px on the left, except for calendar items.
  - **What the circle does:**
    - a meal toggles `estado: 'hecha'`;
    - a study block toggles `{ hecho, minutos }` with the plan's minutes;
    - the workout toggles `entrenoHecho` if it is cardio only, and otherwise opens `#entreno`.
  - **Tapping the rest of the row** expands its current detail, reusing the existing code:
    - meal: recipe, ingredients, Saltada/Cambiada and the note;
    - study: minutes, the «Empezar» button for today's pending blocks, and the topic;
    - workout: exercises and «Empezar entreno».
  - **Current time:** a red line between items, only when `fecha === ctx.hoy`.
  - **«Sin hora» section** at the end, with the same rows.
  - **Below the agenda:** the habit and energy cards stay as they are; Task 6 replaces them with quick logging.
  - **Remove** the old Peso, Comidas, Entreno and Estudio cards; everything they did moves into the rows.
  - **Past and future days:** the same as before (future dates are read-only, if that is how it works today).
- [ ] **Step 3: Check in the browser** at 375 px with the example plan and `?hoy=2026-12-07`:
  - the order;
  - that ticking a meal, a block and a cardio session saves and repaints;
  - that the expanded detail is still there;
  - that a plan without `hora` shows everything under «Sin hora»;
  - dark mode.
- [ ] **Step 4: Run the tests.**
  - Run: `sh pruebas/todas.sh`
  - Expected: «Todas las pruebas pasan».
- [ ] **Step 5: Commit** with the message `feat: colores por área y agenda por horas en el día`.

### Task 6: «Hoy» header, now/next, note, avisos, quick logging and celebration

**Files:**
- Modify: `js/pantallas/hoy.js` (`pintar` and the end of `pintarDia`)
- Modify: `estilos.css`

**Interfaces:**
- **Consumes:**
  - `elementosDia`, `rachaDias`, `ahoraYSiguiente` and `compactarAvisos` (Task 2);
  - the `temporizador` setting (Task 4);
  - `resolverAviso` and `ejecutarRobots`, which already exist.
- **Settings:** `notaVista` holds the text of the last note shown open; `celebrado` holds the date it was last celebrated.

- [ ] **Step 1: Header.**
  - The date.
  - An SVG ring with the share of `elementosDia`, labelled «X de Y».
  - «🔥 N días» if `rachaDias > 0`.
- [ ] **Step 2: Now/next card.**
  - **If a `temporizador` is running for today:** it shows the time left (recomputed when painting) and «Volver al temporizador».
  - **Otherwise it uses `ahoraYSiguiente`, and the action depends on the area:**
    - estudio → «Empezar» (to `#estudio/…`);
    - entreno → «Empezar entreno» (`#entreno`);
    - comida → «Hecha»;
    - calendario → no button, with the text «En clase hasta las 21:00» (that is, «<título> hasta las <fin>»).
  - **Below:** «Después: <hora> <título>».
  - **If there is no plan or nothing left:** «Todo hecho por hoy» or «Nada más previsto».
- [ ] **Step 3: Coach's note.**
  - Two lines with `line-clamp`, plus «Ver más» and «Ver menos».
  - It shows open if `notaVista !== plan.notaEntrenador`, and on showing it saves `notaVista`.
- [ ] **Step 4: Avisos.**
  - One compact row: `principal` plus «y N más».
  - Tapping it expands `entregas` and `resto` with today's cards: «Hecho», «Mañana», the actions and «Aplicar kg».
  - Resolving `entregas` with «Hecho» or «Mañana» resolves every grouped countdown aviso.
  - The labels (example plan, offline, password, repeated week) are kept above.
  - The «Copiar para Claude» card (Fri–Sun) is kept.
- [ ] **Step 5: Quick logging (end of `pintarDia`, only when `fecha <= hoy`).**
  - **Peso:** −/+ of 0.1. The starting value is the weight already logged that day, otherwise the last earlier one, otherwise empty with the field. «Guardar» writes `reg.peso`.
  - **`cantidad` habits:**
    - A bar showing the value against the `meta`.
    - For `unidad` 'L', the buttons are +0,25 and +0,5. Otherwise there is a numeric field (steps) that saves on `change`.
    - «Deshacer» undoes the last tap of this session.
  - **`si-no` habits:** tags that toggle with one tap.
  - **Energía:** five faces 😫😕😐🙂😄 writing `reg.energia` 1–5 (tap the same face again to clear it). Keep the day's note field.
  - Keys and value formats exactly as today, so the robots and the summary do not change.
- [ ] **Step 6: Celebration.**
  - When `elementosDia` reaches 100 % on today's date and `celebrado !== hoy`:
    - a CSS confetti overlay with «¡Día completo!» for 2.5 s;
    - save `celebrado`.
  - Under `prefers-reduced-motion`, only the message.
- [ ] **Step 7: Check in the browser** at 375 px with `?hoy=2026-12-07`:
  - The first screen shows the header, now/next and the start of the agenda without scrolling.
  - The water +0.5 button adds to the bar.
  - The weight stepper saves.
  - Completing everything fires the celebration once.
  - Avisos expand and resolve.
- [ ] **Step 8: Run the tests.**
  - Run: `sh pruebas/todas.sh`
  - Expected: all pass (summary and robots unchanged).
- [ ] **Step 9: Commit** with the message `feat: Hoy con anillo, racha, ahora/siguiente, registro rápido y celebración`.

### Task 7: Semana

**Files:**
- Modify: `js/pantallas/semana.js`
- Modify: `estilos.css`

**Interfaces:**
- **Consumes:** `cumplimientoDia` (it already exists), `eventosDelDia` (Task 3) and `pintarDia` (Task 5).

- [ ] **Step 1: One row per day.**
  - It shows the day name and date, four mini bars coloured by area (done/plan from `cumplimientoDia`; a bar with plan 0 is hidden), and tags.
  - **Tags:**
    - the workout name;
    - calendar events whose title starts with «Examen», «Entrega» or «Vencimiento» (case-insensitive), with an amber tag;
    - all-day events and holidays, with a grey tag.
  - **Look:** today is highlighted, and future days are dimmed.
  - Tapping a row expands that day's agenda (`pintarDia`) below it. Keep the week selector (previous/next) as it is today.
- [ ] **Step 2: Check in the browser** at 375 px with the example plan, with and without a calendar copy.
  - To fake a copy, load one by hand in localStorage, `diario:ajuste:calendarioCopia`.
- [ ] **Step 3: Run the tests and commit.**
  - Run: `sh pruebas/todas.sh`
  - Commit message: `feat: semana con barras por área y etiquetas del calendario`.

### Task 8: Modo gimnasio

**Files:**
- Modify: `js/pantallas/entreno.js`
- Modify: `estilos.css`

**Interfaces:**
- **Consumes:** `ultimasSesiones(datos, ejercicio, hoy, 1)` from `js/sesiones.js`, and `resumenSesion` from `js/formato.js`.

- [ ] **Step 1: Header.** «Ejercicio N de M» with a progress bar in the workout colour.
- [ ] **Step 2: Under the exercise name**, «La última vez: 75 × 6, 6, 6, 5» from the most recent session, or nothing if there is none.
- [ ] **Step 3: Touch targets and numbers.**
  - Targets are at least 56 px.
  - The weight and reps numbers are bigger.
  - The steppers of the set being logged are clear.
- [ ] **Step 4: Rest.**
  - A big ring with the remaining seconds, «+15 s» and «Saltar».
  - Compute from the timestamp saved by the existing timer, without changing its logic.
- [ ] **Step 5: Footer.** «Siguiente: <ejercicio>», or «Último ejercicio».
- [ ] **Step 6: Check in the browser** at 375 px: a full session with the example plan and two sessions in a row (the second shows «La última vez»). Then run `sh pruebas/todas.sh`.
- [ ] **Step 7: Commit** with the message `feat: modo gimnasio más claro (progreso, última vez, descanso grande)`.

### Task 9: Estudios

**Files:**
- Modify: `js/pantallas/estudios.js`
- Modify: `estilos.css`

**Interfaces:**
- **Consumes:** `estadoExamenes(plan, datos, hoy)` from `js/robots/examenes.js`. It already returns `{ examen, dias, temas: [{ tema, estudiado, vencido }] }`.

- [ ] **Step 1: One card per upcoming exam or delivery, in date order.**
  - It shows the subject and a countdown badge: «hoy», «mañana» or «en N días», amber when N ≤ 3.
  - A progress bar in the study colour shows topics studied over the total, with the number.
  - The topic list keeps the manual checkbox (as today), the deadline, and the label «atrasado» if `vencido`.
  - Exams without topics show only the countdown.
- [ ] **Step 2: Past exams.** They fold into «Pasados» (`<details>`), using `plan.examenes` with a date before today.
- [ ] **Step 3: Check in the browser** at 375 px. Then run `sh pruebas/todas.sh`.
- [ ] **Step 4: Commit** with the message `feat: estudios con cuenta atrás y progreso por tema`.

### Task 10: Compra with Mercadona order and prices

**Files:**
- Modify: `js/robots/compra.js`
- Modify: `js/pantallas/compra.js`
- Modify: `estilos.css`
- Test: `pruebas/prueba-compra.js`

**Interfaces:**
- **Produces:**
  - `SECCIONES` changes to `['Frutería', 'Panadería', 'Carnicería', 'Pescadería', 'Huevos', 'Lácteos', 'Despensa', 'Conservas', 'Aceites', 'Congelados']`. Unknown sections go after them, in alphabetical order, then `Otros`.
  - Each item of `listaCompra` gains `envases` (an integer, or null) and `euros` (a number, or null).
    - Both are null if the ingredient has no `precio` or its unit cannot be converted (g/kg ↔ g, ml/l ↔ ml, ud ↔ ud).
  - `totalCompra(lista, tachados = {}) -> { total, tachado, sinPrecio }`.
    - `total` and `tachado` are euros rounded to cents.
    - `sinPrecio` is the number of items without a price.
  - `textoCompra` stays the same.

- [ ] **Step 1: Write the failing tests.**
  - **Packs:** 1500 g needed with a 500 g pack at 1.25 € gives `envases` 3 and `euros` 3.75. 1.2 kg needed with a 500 g pack gives 3 packs. 7 ud with a 12 ud pack gives 1. 
  - **Unknown unit:** a pack in ml for an ingredient measured in g gives null.
  - **Section order:** the order of `SECCIONES`, then an unknown section such as «Verduras», then «Otros».
  - **`totalCompra`:** the total with some items ticked off, and `sinPrecio` counted.
  - Update the existing tests that depended on the old order.
- [ ] **Step 2: Run the tests and confirm they fail.**
  - Run: `node pruebas/prueba-compra.js`
  - Expected: FAIL.
- [ ] **Step 3: Implement it.**
- [ ] **Step 4: Screen.**
  - **Top:** «Llevas 23,40 € de ~58 €», or, if there are items without a price, «… (N sin precio)».
  - **Each line:** the name, the quantity needed and, if known, «2 envases · 2,50 €». It ticks off with one tap and a strike-through animation.
  - **Sections:** headers in the shopping order.
  - Keep the current week selector, the note, «Copiar lista» and the existing ticks (`compraTachada`).
- [ ] **Step 5: Check in the browser** at 375 px with the example plan, then run `sh pruebas/todas.sh`.
- [ ] **Step 6: Commit** with the message `feat: compra por pasillos de Mercadona con envases y precio estimado`.

### Task 11: Close-out — service worker, LEEME and full check

**Files:**
- Modify: `sw.js` (`VERSION` "4"; check that `ARCHIVOS` includes every new file)
- Modify: `LEEME.md` («Qué hace» and «Cómo se usa» sections, describing the agenda, timer, quick logging and calendar)

- [ ] **Step 1: Service worker.**
  - Set `VERSION = "4"`.
  - Check that every `js/**/*.js` file in the repo is in `ARCHIVOS`, with `comm` between `git ls-files 'js/*.js' 'js/**/*.js'` and the list.
- [ ] **Step 2: LEEME.** Update the user sections.
- [ ] **Step 3: Full check in the browser at 375 px.**
  - A complete day with `?hoy=2026-12-07`.
  - The `?sw=1` mode, then offline (DevTools offline or by stopping the server): it opens and shows the agenda.
  - No calendar link.
  - An invalid link: an error only in Ajustes.
  - The timer reloading the page halfway.
  - Dark mode.
  - No errors in the console.
- [ ] **Step 4: Run the tests.**
  - Run: `sh pruebas/todas.sh`
  - Expected: «Todas las pruebas pasan».
- [ ] **Step 5: Commit** with the message `chore: versión 4 del service worker y LEEME de las mejoras`.
