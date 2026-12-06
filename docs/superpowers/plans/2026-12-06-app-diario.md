# App Diario: plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir una web app para el móvil (PWA) en la que su dueño vea y apunte cada día su comida, entreno, estudio y hábitos. Lleva cuatro robots y un resumen semanal «Copiar para Claude»; el plan llega cifrado desde GitHub Pages.

**Architecture:** HTML, CSS y JavaScript con módulos ES, sin compilación ni dependencias. La lógica son módulos puros en `js/` y se prueba con Node:
- fechas;
- plan;
- cifrado;
- almacén;
- robots;
- resumen.

Las pantallas (`js/pantallas/`) solo pintan y llaman a esa lógica. El plan se publica cifrado (AES-GCM + PBKDF2) en un repositorio público de GitHub Pages. Los registros viven en `localStorage` del móvil.

**Tech Stack:** HTML/CSS/JS (ES2022, módulos ES), WebCrypto (`crypto.subtle`, igual en navegador y en Node ≥ 22), service worker, Node 26 para herramientas y pruebas (solo librería estándar), `security` de macOS (Llavero), git y `gh`.

**Spec:** `docs/superpowers/specs/2026-12-06-app-diario-design.md`

## Global Constraints

- **Idioma:** todo en español (código, nombres de funciones y archivos, textos y comentarios), como el otro proyecto.
- **Sin dependencias:**
  - en la app, sin frameworks, sin npm y sin paso de compilación;
  - en herramientas y pruebas, solo la librería estándar de Node.
- **`package.json` en la raíz** con `"type": "module"` y sin dependencias, para que Node importe `js/*.js`.
- **Funcionamiento:** la app y el último plan funcionan sin conexión, en iPhone (Safari, «Añadir a pantalla de inicio») y en Android.
- **Cifrado del plan:** AES-GCM; clave derivada con PBKDF2-SHA-256 y **600.000 iteraciones**. El sobre lleva número de versión.
- **Seguridad:** `plan/plan.json` (el plan en claro) **nunca** se sube. Va en `.gitignore`, y `publicar-plan.js` se niega a continuar si git lo tiene en el índice.
- **Copia de seguridad:** exportación en JSON **sin cifrar**. Aviso si pasan **más de 14 días** sin copia.
- **Robots:**
  - Aviso de ritmo de peso si el cambio semanal de la media de 7 días supera el **1 %**.
  - Progresión de peso: **+2,5 kg** en ejercicios compuestos y **+1 kg** en aislamiento (configurable con `incremento`). Tras **2** sesiones seguidas fallidas, propone bajar alrededor de un **10 %**.
  - Aviso por hábito o comida que lleve **3** días o más sin cumplirse.
  - «Mañana» esconde el aviso hasta las **7:00** del día siguiente.
- **Tono:** los avisos informan y proponen, nunca riñen.
- **Fechas:** siempre en fecha **local** `AAAA-MM-DD`. Nunca `toISOString()`, porque da la fecha UTC.

## Review Focus

1. **Fecha local frente a UTC:** entre las 0:00 y las 1:00 (o las 2:00 en verano) en España, la fecha UTC aún es la de ayer. «Hoy» debe ser el día local. Prueba en Task 1.
2. **Coma decimal:** en el móvil español se escribe `78,4`; debe guardarse como `78.4`, nunca como `NaN` ni como `784`. Prueba en Task 4.
3. **Contraseña incorrecta o sal nueva:** no se borra ningún registro, se sigue usando la última copia del plan y se vuelve a pedir la contraseña. Prueba en Task 3 (descifrado) y Task 10 (carga).
4. **Sesiones sin apuntar:** el robot de progresión no debe contarlas como fallos. Solo cuentan los días con series apuntadas. Prueba en Task 6.
5. **Copia de seguridad corrupta o de otra versión al importar:** se rechaza con un mensaje y no se toca nada. Prueba en Task 4.

---

## Modelos de datos (referencia común a todas las tareas)

**Plan** (`plan/plan.json`, `plan/ejemplo.json`):

```js
{
  version: 1,
  actualizado: "2026-12-05",              // fecha en que Claude lo publicó
  notaEntrenador: "texto",
  objetivos: { pesoInicial: 82, pesoObjetivo: 76, fechaObjetivo: "2027-04-01", kcal: 2200, proteina: 150, metas: ["…"] },
  habitos: [{ id: "agua", nombre: "Agua", tipo: "cantidad" | "si-no", meta: 2, unidad: "L" }],
  examenes: [{ id: "fis1", asignatura: "Física", fecha: "2027-01-20",
               temas: [{ id: "fis1-t1", nombre: "Cinemática", limite: "2026-12-20" }] }],
  ingredientes: { "avena": { seccion: "Despensa" } },        // clave en minúsculas
  ejercicios: { "sentadilla": { nombre: "Sentadilla", tipo: "compuesto" | "aislamiento", incremento?: 2.5 } },
  semanas: [{
    inicio: "2026-12-07",                   // siempre lunes
    dias: { "2026-12-07": {
      comidas: [{ id: "d1", momento: "desayuno"|"comida"|"merienda"|"cena"|"snack", nombre, ingredientes: [{ nombre, cantidad, unidad: "g"|"kg"|"ml"|"l"|"ud" }], receta, kcal, proteina }],
      entreno: null | { nombre, ejercicios: [{ ejercicio: "sentadilla", series: 4, reps: 8, peso: 60, descanso: 120, nota }],
                         cardio: [{ nombre, minutos?, km? }] },
      estudio: [{ id: "e1", asignatura, examen?: "fis1", tema?: "fis1-t1", minutos: 90, tipo: "teoria"|"ejercicios"|"repaso"|"simulacro" }]
    } }
  }]
}
```

**Datos del móvil** (instantánea que reciben robots y resumen; la persiste `js/datos.js`):

```js
{
  dias: { "2026-12-07": {
    peso?: 78.4, energia?: 1..5, nota?: "texto",
    comidas: { [comidaId]: { estado: "hecha"|"saltada"|"cambiada", nota? } },
    series: { [ejercicio]: { objetivo: { series, reps, peso }, hechas: [{ kg, reps }] } },
    estudio: { [bloqueId]: { hecho: true|false, minutos, nota? } },
    habitos: { [habitoId]: true | número }
  } },
  temasEstudiados: { [temaId]: true },
  ajustesEntreno: { [ejercicio]: { peso, fecha } },     // peso aceptado de un aviso de progresión
  resueltos: { [avisoId]: { estado: "hecho" } | { estado: "manana", hasta: "2026-12-08T07:00" } },
  compraTachada: { [inicioSemana]: { [claveItem]: true } },
  ultimaCopia: "2026-12-01" | null
}
```

**Aviso** (lo que devuelve cada robot):

```js
{ id: "progresion:sentadilla:2026-12-07", robot: "progresion"|"examenes"|"peso-habitos"|"copia",
  nivel: "info"|"atencion", titulo, texto, accion?: { tipo: "ajustar-peso", ejercicio, peso } | { tipo: "ir", pantalla } }
```

---

### Task 1: Andamiaje del proyecto y fechas

**Files:**
- Create: `package.json`, `.gitignore`, `js/fechas.js`, `pruebas/prueba-fechas.js`, `pruebas/todas.sh`

**Interfaces:**
- Produces (todas reciben y devuelven `"AAAA-MM-DD"` salvo que se indique otra cosa):
  - `hoyISO(ahora?: Date) -> string`, con la fecha local;
  - `ahoraLocal(ahora?: Date) -> "AAAA-MM-DDTHH:MM"`;
  - `sumarDias(fecha, n) -> string`;
  - `lunesDe(fecha) -> string`;
  - `diasEntre(a, b) -> número` (b − a, en días);
  - `nombreDia(fecha) -> "lunes"…"domingo"`;
  - `fechaLarga(fecha) -> "lunes 7 de diciembre"`.

- [ ] **Step 1:** `git init` en `App Diario`. Crea `.gitignore` con `plan/plan.json` y `.DS_Store`. Crea `package.json` con `{ "name": "app-diario", "private": true, "type": "module" }`.
- [ ] **Step 2:** Escribe `pruebas/prueba-fechas.js` en el estilo del otro proyecto: script plano con `node:assert/strict` y `ok()` que imprime `✓`. Debe comprobar:
  - `hoyISO(new Date(2026, 11, 7, 0, 30)) === "2026-12-07"` (Review Focus 1: a las 0:30 locales sigue siendo el 7);
  - `sumarDias("2026-12-31", 1) === "2027-01-01"`;
  - `sumarDias("2027-03-28", 1) === "2027-03-29"` (cambio de hora);
  - `lunesDe("2026-12-13") === "2026-12-07"` (domingo) y `lunesDe("2026-12-07") === "2026-12-07"`;
  - `diasEntre("2026-12-07", "2027-01-20") === 44`;
  - `nombreDia("2026-12-07") === "lunes"`;
  - `fechaLarga("2026-12-07") === "lunes 7 de diciembre"`.
- [ ] **Step 3:** Ejecuta `node pruebas/prueba-fechas.js`. Esperado: falla porque el módulo no existe.
- [ ] **Step 4:** Implementa `js/fechas.js`. Opera con `new Date(a, m-1, d)` y getters locales, nunca con `toISOString`.
- [ ] **Step 5:** Crea `pruebas/todas.sh`, que ejecuta `node` sobre cada `pruebas/prueba-*.js`, se detiene en el primer fallo e imprime «Todas las pruebas pasan». Ejecuta `sh pruebas/todas.sh`. Esperado: todo ✓.
- [ ] **Step 6:** Commit `inicio: andamiaje y fechas locales`.

### Task 2: El plan (validación, semana actual y siguiente, plan de ejemplo)

**Files:**
- Create: `js/plan.js`, `plan/ejemplo.json`, `pruebas/prueba-plan.js`

**Interfaces:**
- Consumes: `lunesDe`, `sumarDias` y `diasEntre` (Task 1).
- Produces:
  - `validarPlan(plan) -> { ok: boolean, errores: string[] }`;
  - `diaDelPlan(plan, fecha) -> { dia, semanaInicio, repetida: boolean } | null`;
  - `semanaSiguiente(plan, fecha) -> semana | null`;
  - `pesoObjetivoEfectivo(plan, ejercicioPlan, ajustesEntreno) -> número`.

- [ ] **Step 1:** Escribe `pruebas/prueba-plan.js`. Debe comprobar:
  - `validarPlan(ejemplo).ok === true`;
  - un plan con `version: 2` da un error que contiene `"versión"`;
  - una semana cuyo `inicio` no es lunes da un error que contiene `"lunes"`;
  - una comida con unidad `"taza"` da un error que nombra la comida;
  - un ejercicio que no está en `plan.ejercicios` da un error con su clave;
  - un bloque de estudio con `tema` inexistente da error;
  - dos ids de comida repetidos en el mismo día dan error;
  - `diaDelPlan(ejemplo, <fecha de su primera semana>)` devuelve `repetida: false`;
  - con una fecha 3 semanas posterior a la última semana, devuelve el día con el mismo `nombreDia` de la **última** semana y `repetida: true`;
  - con una fecha anterior a todas las semanas, devuelve `null`;
  - `semanaSiguiente` devuelve la semana cuyo `inicio === sumarDias(lunesDe(fecha), 7)`, o `null` si no existe;
  - `pesoObjetivoEfectivo`:
    - usa `ajustesEntreno[e].peso` si `ajuste.fecha >= plan.actualizado`;
    - si el ajuste es anterior a `plan.actualizado`, usa el peso del plan.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Escribe `plan/ejemplo.json` con un plan ficticio realista y válido:
  - **semanas:** 2, desde `2026-12-07`;
  - **comidas:** 5 al día con ingredientes de varias secciones;
  - **entreno:** 3 días de pesas, 1 de cardio y 3 de descanso;
  - **ejercicios:** compuestos y de aislamiento;
  - **exámenes:** 2, con 4 temas cada uno y fechas límite repartidas;
  - **estudio:** bloques diarios;
  - **hábitos:** 4 (agua, pasos, sueño y lectura);
  - una `notaEntrenador`.
- [ ] **Step 4:** Implementa `js/plan.js`. `validarPlan` acumula todos los errores en frases en español (no se detiene en el primero).
- [ ] **Step 5:** Ejecuta `sh pruebas/todas.sh`. Esperado: todo ✓.
- [ ] **Step 6:** Commit `plan: validación, semanas y plan de ejemplo`.

### Task 3: Cifrado y herramienta de publicación

**Files:**
- Create: `js/cifrado.js`, `herramientas/publicar-plan.js`, `pruebas/prueba-cifrado.js`

**Interfaces:**
- Consumes: `validarPlan` (Task 2).
- Produces (en `js/cifrado.js`, funciona igual en navegador y en Node con `globalThis.crypto.subtle`):
  - `ITERACIONES = 600000`;
  - `cifrarPlan(objeto, contraseña, salB64?) -> Promise<Sobre>`;
  - `derivarClave(contraseña, salB64) -> Promise<claveB64>`;
  - `descifrarConClave(sobre, claveB64) -> Promise<objeto>`, que lanza `Error("clave")` si la clave no vale;
  - `descifrarConContraseña(sobre, contraseña) -> Promise<{ plan, claveB64 }>`.
- Formato del sobre (`plan/plan.cifrado.json`): `{ "formato": "app-diario-plan", "version": 1, "iteraciones": 600000, "sal": b64, "iv": b64, "datos": b64 }`.

- [ ] **Step 1:** Escribe `pruebas/prueba-cifrado.js`. Para que la prueba sea rápida usa `ITERACIONES` reducidas mediante un parámetro opcional de prueba. Debe comprobar:
  - ida y vuelta de `ejemplo.json` con contraseña;
  - `descifrarConClave` con la `claveB64` devuelta da el mismo plan;
  - con otra contraseña lanza un error con `message === "clave"`;
  - un sobre con un byte de `datos` alterado lanza `"clave"`;
  - `cifrarPlan` con la misma `salB64` produce la misma `claveB64` y un `iv` distinto;
  - un sobre con `version: 9` lanza un error que contiene `"versión"`.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa `js/cifrado.js`:
  - sal de 16 bytes;
  - IV de 12 bytes;
  - clave AES-256-GCM importada como `raw` y exportable, para poder guardarla en base64;
  - base64 con `btoa`/`atob`, disponibles en los dos entornos.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Implementa `herramientas/publicar-plan.js` (Node, `import` de `../js/cifrado.js` y `../js/plan.js`). En orden:
  1. Si `git ls-files --error-unmatch plan/plan.json` tiene éxito, aborta con el mensaje «plan/plan.json está en git: quítalo con git rm --cached».
  2. Lee `plan/plan.json` y lo valida con `validarPlan`; si hay errores, los imprime y sale con código 1.
  3. Lee la contraseña del Llavero con `security find-generic-password -s app-diario-plan -a plan -w`. Si no existe, la pide por la terminal dos veces, sin eco, y la guarda con `security add-generic-password -s app-diario-plan -a plan -w <contraseña>`.
  4. Reutiliza la `sal` del `plan/plan.cifrado.json` anterior si existe, para que el móvil no tenga que volver a pedir la contraseña.
  5. Escribe `plan/plan.cifrado.json`.
  6. Imprime las semanas incluidas y el siguiente paso (`git add plan/plan.cifrado.json && git commit && git push`).

  Con la opción `--nueva-contraseña`, borra la entrada del Llavero, pide otra contraseña y genera sal nueva.
- [ ] **Step 6:** Prueba manual: copia `ejemplo.json` a `plan/plan.json` y ejecuta `node herramientas/publicar-plan.js`. Esperado: se crea `plan/plan.cifrado.json` y `git status` no muestra `plan/plan.json`.
- [ ] **Step 7:** Commit `cifrado del plan y herramienta de publicación`. Este commit no incluye `plan.cifrado.json` de prueba.

### Task 4: Almacén de registros, números y copia de seguridad

**Files:**
- Create: `js/datos.js`, `pruebas/prueba-datos.js`

**Interfaces:**
- Produces:
  - `crearAlmacen(storage)`, que recibe un objeto con `getItem`, `setItem` y `removeItem` (en la app, `localStorage`; en las pruebas, uno falso con `Map`). Devuelve:
    - `instantanea() -> Datos`, con la forma de «Datos del móvil»;
    - `leerDia(fecha) -> registro` (vacío y con la forma completa si no existe);
    - `guardarDia(fecha, registro)`;
    - `actualizar(fn: (datos) => void)`, que aplica la función, guarda y dispara los cambios;
    - `alCambiar(fn)`;
    - `exportar(hoy) -> string`, que también fija `ultimaCopia = hoy`;
    - `importar(texto) -> { ok, error? }`;
    - `leerAjuste(clave)` y `guardarAjuste(clave, valor)`, para la clave del plan, el plan en caché, los planes anteriores y la sal.
  - `leerNumero(texto) -> número | null`.
- Todo se guarda bajo claves que empiezan por `diario:`. El formato exportado es `{ formato: "app-diario-copia", version: 1, exportado: fecha, datos, ajustes }`.

- [ ] **Step 1:** Escribe `pruebas/prueba-datos.js`. Debe comprobar:
  - `leerNumero` (Review Focus 2):
    - `leerNumero("78,4") === 78.4`;
    - `leerNumero("78.4") === 78.4`;
    - `leerNumero(" 80 ") === 80`;
    - `leerNumero("")`, `leerNumero("abc")` y `leerNumero("7,8,1")` devuelven `null`;
  - `guardarDia` + `leerDia` hacen la ida y vuelta;
  - `exportar` + `importar` en un almacén nuevo reproducen `instantanea()`, y `exportar` fija `ultimaCopia`;
  - copias rechazadas (Review Focus 5), en todos los casos con el almacén sin cambios:
    - texto que no es JSON: `ok: false` y el error contiene `"no es una copia"`;
    - `formato` distinto: `ok: false`;
    - `version: 2`: `ok: false` y el error contiene `"versión"`;
  - `alCambiar` se llama tras `actualizar`.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa `js/datos.js`. Al importar, valida antes de escribir nada.
- [ ] **Step 4:** Ejecuta `sh pruebas/todas.sh`. Esperado: todo ✓.
- [ ] **Step 5:** Commit `almacén de registros y copia de seguridad`.

### Task 5: Robot de la lista de la compra

**Files:**
- Create: `js/robots/compra.js`, `pruebas/prueba-compra.js`

**Interfaces:**
- Consumes: el plan (Task 2).
- Produces:
  - `listaCompra(plan, inicioSemana) -> [{ seccion, items: [{ clave, nombre, cantidad, unidad, texto }] }]`, o `null` si esa semana no existe;
  - `textoCompra(lista, tachados) -> string`, para compartir. Solo incluye lo no tachado: una sección por bloque y una línea por item, con el formato `- Avena: 500 g`.
- Orden de secciones: `["Fruta y verdura", "Carne y pescado", "Lácteos y huevos", "Panadería", "Despensa", "Congelados", "Bebidas"]`. Las desconocidas van después, por orden alfabético, y al final va `"Otros"` (ingredientes fuera del catálogo). Los items se ordenan alfabéticamente.
- Normalización:
  - `kg` → `g` (×1000) y `l` → `ml` (×1000);
  - se suma por `(nombre en minúsculas, unidad normalizada)`;
  - `clave = nombre + "|" + unidad`;
  - `texto` muestra `g ≥ 1000` como kg y `ml ≥ 1000` como L, con coma decimal y como máximo 2 decimales (`"1,25 kg"`).

- [ ] **Step 1:** Escribe la prueba con un plan pequeño hecho a mano. Debe comprobar:
  - 200 g + 0,3 kg de pollo en dos días dan un item `"500 g"`;
  - 600 ml + 0,6 l de leche dan `"1,2 L"`;
  - «Avena» y «avena» se suman juntas;
  - un ingrediente fuera de `plan.ingredientes` sale en `"Otros"`;
  - el orden de las secciones es el definido;
  - una semana inexistente da `null`;
  - `textoCompra` omite lo tachado.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa el robot.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Commit.

### Task 6: Robot entrenador de progresión

**Files:**
- Create: `js/robots/progresion.js`, `pruebas/prueba-progresion.js`

**Interfaces:**
- Consumes: plan, Datos y `sumarDias` (Task 1).
- Produces: `robotProgresion(plan, datos, hoy) -> Aviso[]`.

**Reglas:**
- **Sesión de un ejercicio:** un día `< hoy` con `datos.dias[d].series[e].hechas.length > 0`. Los días sin series apuntadas no existen para el robot (Review Focus 4).
- **Sesión completa:** `hechas.length >= objetivo.series` y todas las series con `reps >= objetivo.reps` y `kg >= objetivo.peso`.
- **Subir:** si la **última** sesión está completa, genera un aviso `nivel: "info"`.
  - `id: "progresion:<e>:<fecha sesión>"`.
  - `accion: { tipo: "ajustar-peso", ejercicio: e, peso: objetivo.peso + incremento }`.
  - Incremento: `plan.ejercicios[e].incremento`, o `2.5` si es compuesto o `1` si es aislamiento.
  - Texto en este estilo: «Completaste las 4×8 de Sentadilla con 60 kg. La próxima vez prueba con 62,5 kg».
- **Bajar:** si las **dos** últimas sesiones están incompletas y tienen el mismo `objetivo.peso`, genera un aviso `nivel: "atencion"`.
  - Peso nuevo: `objetivo.peso × 0,9` redondeado al 0,5 más cercano hacia abajo.
  - Texto que propone, no riñe: «Sentadilla se te ha resistido dos sesiones con 60 kg. Baja a 54 kg, afianza la técnica y vuelve a subir».
- Los ejercicios con `objetivo.peso === 0` (peso corporal) se ignoran.
- Solo se genera un aviso por ejercicio, el de su última sesión.

- [ ] **Step 1:** Escribe la prueba. Debe comprobar:
  - última sesión 4×8 completa con 60 kg en sentadilla (compuesto): aviso con `peso: 62.5`;
  - lo mismo con curl (aislamiento) a 10 kg: `peso: 11`;
  - `incremento: 5` en el plan: `peso: 65`;
  - dos sesiones incompletas seguidas a 60 kg: `peso: 54`, `nivel: "atencion"`;
  - una incompleta, después tres días sin apuntar y después hoy: ningún aviso de bajar (Review Focus 4);
  - una sesión de hoy no cuenta todavía;
  - peso 0: sin avisos.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa el robot.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Commit.

### Task 7: Vigilante de exámenes

**Files:**
- Create: `js/robots/examenes.js`, `pruebas/prueba-examenes.js`

**Interfaces:**
- Consumes: plan, Datos, `diasEntre`, `sumarDias` y `lunesDe`.
- Produces:
  - `robotExamenes(plan, datos, hoy) -> Aviso[]`;
  - `estadoExamenes(plan, datos, hoy) -> [{ examen, dias, temas: [{ tema, estudiado, vencido }] }]`, que usa la pantalla Estudios.

**Reglas:**
- **Tema estudiado** si se cumple alguna de estas condiciones:
  - `datos.temasEstudiados[id]`;
  - existe al menos un bloque del plan con ese `tema` en fechas `<= hoy` y todos ellos tienen `datos.dias[f].estudio[bloque].hecho === true`.
- **Aviso por tema vencido:** `limite < hoy`, no estudiado y examen no pasado.
  - `nivel: "atencion"`, `id: "examen:tema:<temaId>"`.
  - Texto: «"Cinemática" (Física) debía estar listo el 20 de diciembre. Quedan 31 días para el examen: recupéralo esta semana».
  - `accion: { tipo: "ir", pantalla: "estudios" }`.
- **Aviso de ritmo:** si en los 7 días anteriores a hoy se hicieron menos del 70 % de los minutos planificados de una asignatura con examen futuro.
  - `nivel: "atencion"`, `id: "examen:ritmo:<examenId>:<lunesDe(hoy)>"`.
- **Aviso de cuenta atrás:** si el examen es en 14 días o menos, `nivel: "info"`, `id: "examen:pronto:<examenId>"`.
- Los exámenes pasados no generan nada.

- [ ] **Step 1:** Escribe la prueba. Debe comprobar:
  - tema con límite ayer y sin bloques hechos: aviso;
  - el mismo tema marcado en `temasEstudiados`: sin aviso;
  - el mismo tema con todos sus bloques pasados hechos: sin aviso;
  - 300 minutos planificados y 180 hechos (60 %): aviso de ritmo;
  - 210 hechos (70 %): sin aviso;
  - examen en 14 días: aviso `pronto`; en 15 días: no;
  - examen ya pasado: nada;
  - `estadoExamenes` devuelve `dias` correcto.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa el robot.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Commit.

### Task 8: Vigilante de peso y hábitos y coordinador de robots

**Files:**
- Create: `js/robots/peso-habitos.js`, `js/robots/index.js`, `pruebas/prueba-peso-habitos.js`, `pruebas/prueba-robots.js`

**Interfaces:**
- Consumes: plan, Datos, fechas y los robots de las Tasks 6 y 7.
- Produces:
  - `media7(datos, fecha) -> número | null`: media de los pesos de `[fecha−6, fecha]`, o `null` si hay menos de 3;
  - `robotPesoHabitos(plan, datos, hoy) -> Aviso[]`;
  - `ejecutarRobots(plan, datos, hoy, ahora) -> Aviso[]`: une los tres robots y el aviso de copia, quita los resueltos y ordena primero `atencion` y después `info`;
  - `resolverAviso(datos, id, "hecho" | "manana", hoy) -> void`: con «Mañana» guarda `hasta: sumarDias(hoy, 1) + "T07:00"`.

**Reglas del peso:**
- **Ritmo:** `r = (media7(hoy) − media7(hoy−7)) / media7(hoy−7)`. Si `|r| > 0.01`:
  - `nivel: "atencion"`, `id: "peso:ritmo:<lunesDe(hoy)>"`;
  - si se va bajando, texto como «Vas más rápido de lo sano (−1,3 % esta semana). Subamos un poco la comida»;
  - si se va subiendo, el texto equivalente.
- **Estancado:** `|media7(hoy) − media7(hoy−21)| < 0.2` y `|media7(hoy) − objetivos.pesoObjetivo| > 0.5`.
  - `nivel: "info"`, `id: "peso:estancado:<lunesDe(hoy)>"`, con el texto «coméntalo con el entrenador en el resumen».

**Reglas de hábitos y comidas:**
- Se miran los 3 días anteriores a hoy **que tengan registro** (`datos.dias[f]` existe), buscando hacia atrás un máximo de 7 días.
- **Hábito incumplido:** en `si-no`, valor distinto de `true`; en `cantidad`, valor menor que `meta`.
- **Comida:** mismo `momento` con estado `"saltada"` o `"cambiada"`.
- Si los 3 días incumplen, genera un aviso `nivel: "info"`.
  - `id: "habito:<id>:<hoy>"` o `"comida:<momento>:<hoy>"`.
  - Texto como «Llevas 3 días sin llegar a 2 L de agua. ¿Una botella a la vista en el escritorio?».

**Aviso de copia:** si `ultimaCopia` es `null` o tiene más de 14 días, `id: "copia:<hoy>"` y `accion: { tipo: "ir", pantalla: "ajustes" }`.

- [ ] **Step 1:** Escribe `prueba-peso-habitos.js`. Debe comprobar:
  - `media7` con 2 pesos da `null`; con 80, 79 y 78 da `79`;
  - de 80 a 78,9 en una semana (−1,4 %): aviso de ritmo; de 80 a 79,5: no;
  - 21 días planos a 80 con objetivo 76: aviso de estancado; con objetivo 80: no;
  - 3 días con registro y agua 1,5 < 2: aviso;
  - 2 días sin registro en medio: siguen contando 3 días con registro;
  - solo 2 días con registro en la última semana: sin aviso;
  - 3 cenas saltadas: aviso de comida.
- [ ] **Step 2:** Escribe `prueba-robots.js`. Debe comprobar:
  - un aviso resuelto con `"hecho"` no reaparece;
  - uno con `"manana"` no aparece a las `ahora = mañana T06:59` y sí a las `T07:00`;
  - el orden es `atencion` y después `info`;
  - aviso de copia con `ultimaCopia` a 15 días; sin aviso a 14 días.
- [ ] **Step 3:** Ejecuta las pruebas. Esperado: fallan.
- [ ] **Step 4:** Implementa los dos módulos.
- [ ] **Step 5:** Ejecuta `sh pruebas/todas.sh`. Esperado: todo ✓.
- [ ] **Step 6:** Commit.

### Task 9: Resumen semanal «Copiar para Claude»

**Files:**
- Create: `js/resumen.js`, `pruebas/prueba-resumen.js`

**Interfaces:**
- Consumes: plan, Datos, `diaDelPlan`, `media7`, `ejecutarRobots` y fechas.
- Produces: `generarResumen(plan, datos, inicioSemana, hoy, comentarios) -> string`. Recorre de `inicioSemana` hasta `min(hoy, domingo)`.

Formato fijo, en texto plano. Esta es la copia exacta de los encabezados:

```
RESUMEN APP DIARIO · semana del 7 al 13 de diciembre (hasta el viernes 11)
== Peso ==
lun 78,4 · mar 78,1 · mié — · … | media 7 días: 78,2 (semana anterior: 78,9)
== Cumplimiento ==
Comidas 30/35 (86 %) · Entreno 2/3 sesiones · Estudio 9 h 30 de 12 h (79 %) · Hábitos 21/28 (75 %)
== Comidas saltadas o cambiadas ==
mar cena: cambiada — «cené fuera, pizza»
== Entreno ==
Sentadilla — plan 4×8 @ 60 kg — lun: 60×8, 60×8, 60×8, 60×7
== Estudio ==
Física: 5 h de 6 h · temas: Cinemática ✓, Dinámica (límite 20 dic) pendiente
== Hábitos ==
Agua (meta 2 L): lun 2, mar 1,5, … · Pasos …
== Energía y notas ==
media 3,6/5 · mié: «dormí mal»
== Avisos de los robots ==
[hecho] Sube Sentadilla a 62,5 kg
== Comentarios para el entrenador ==
<comentarios o "(ninguno)">
```

- [ ] **Step 1:** Escribe la prueba con `ejemplo.json` y unos registros fijos. Debe comprobar:
  - empieza por `"RESUMEN APP DIARIO"`;
  - contiene las 9 cabeceras `"== … =="` en ese orden;
  - el peso lleva coma decimal;
  - un día sin peso sale como `"—"`;
  - una comida cambiada aparece con su nota;
  - las series hechas aparecen como `60×8`;
  - con `hoy` igual a miércoles solo cuenta de lunes a miércoles (`"hasta el miércoles 9"`);
  - con comentarios vacíos aparece `"(ninguno)"`.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa el resumen.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Commit.

### Task 10: Carga del plan, sin conexión e instalación

**Files:**
- Create: `js/carga-plan.js`, `sw.js`, `manifest.webmanifest`, `herramientas/iconos.js`, `iconos/` (PNG generados), `pruebas/prueba-carga.js`

**Interfaces:**
- Consumes:
  - `descifrarConClave` y `descifrarConContraseña` (Task 3);
  - `validarPlan` (Task 2);
  - el almacén (Task 4), con las claves de ajuste `"clavePlan"` (`{ sal, claveB64 }`), `"planCache"`, `"planesAnteriores"` (por `inicio` de semana) y `"usarEjemplo"`.
- Produces: `cargarPlan({ fetch, almacen }) -> Promise<{ plan, origen: "red"|"copia"|"ejemplo", pideContraseña: boolean, error? }>`.

**Comportamiento:**
- Pide `plan/plan.cifrado.json` con `cache: "no-store"`.
- Si hay clave guardada **y** su `sal` coincide con la del sobre, descifra, valida y guarda en `planCache`. También guarda cada semana en `planesAnteriores`.
- Si no hay clave, la sal es distinta o la clave falla:
  - devuelve `pideContraseña: true` con el `planCache` (si existe) como plan;
  - si no hay caché, usa `plan/ejemplo.json`.
- Si la red falla, devuelve `planCache` con `origen: "copia"`.
- **Nunca** borra registros (Review Focus 3).
- Produces también: `introducirContraseña({ fetch, almacen }, contraseña) -> Promise<{ ok, error? }>`.

- [ ] **Step 1:** Escribe `prueba-carga.js` con `fetch` falso, almacén en memoria y sobres cifrados con iteraciones bajas. Debe comprobar:
  - primera vez sin clave: `pideContraseña: true`, origen `"ejemplo"`;
  - `introducirContraseña` correcta: después `origen: "red"`;
  - contraseña incorrecta: `ok: false`, `error: "Contraseña incorrecta"`, y los registros siguen intactos;
  - sobre con sal nueva: `pideContraseña: true` y plan = `planCache` anterior;
  - `fetch` que lanza error: `origen: "copia"`.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: falla.
- [ ] **Step 3:** Implementa `js/carga-plan.js`.
- [ ] **Step 4:** Ejecuta la prueba. Esperado: ✓.
- [ ] **Step 5:** Crea `sw.js`:
  - lleva una constante `VERSION` que se cambia en cada despliegue;
  - precachea `index.html`, `estilos.css`, todos los `js/**`, `manifest.webmanifest`, `iconos/*` y `plan/ejemplo.json`;
  - para `plan/plan.cifrado.json` usa primero la red y, si falla, la caché;
  - para el resto, primero la caché.

  Crea `manifest.webmanifest`: `name` «App Diario», `display: "standalone"`, `start_url: "./"`, `scope: "./"`, iconos de 192 y 512.

  Crea `herramientas/iconos.js`: genera PNG de 180 (`apple-touch-icon`), 192 y 512 sin dependencias (codificador PNG mínimo con `node:zlib`). El dibujo es una forma simple con el color principal.
- [ ] **Step 6:** Commit.

### Task 11: Estructura de la app, «Tu día» y modo gimnasio

**Files:**
- Create: `index.html`, `estilos.css`, `js/app.js`, `js/ui.js`, `js/pantallas/hoy.js`, `js/pantallas/entreno.js`, `js/pantallas/contraseña.js`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces:
  - `js/ui.js`:
    - `el(etiqueta, atributos, ...hijos) -> HTMLElement`, un ayudante de DOM como el del otro proyecto;
    - `aviso(texto)`, un mensaje flotante breve.
  - Cada pantalla exporta `pintar(contenedor, ctx)`.
  - `ctx = { plan, origen, almacen, hoy, ahora, ir(pantalla), refrescar() }`.
  - `js/app.js`:
    - registra el service worker y pide `navigator.storage.persist()`;
    - llama a `cargarPlan`;
    - enruta por `location.hash` (`#hoy`, `#semana`, `#compra`, `#entreno`, `#estudios`, `#progreso`, `#ajustes`) con una barra inferior de 5 pestañas: Hoy · Semana · Compra · Entreno · Más (Estudios, Progreso, Ajustes);
    - recalcula `hoy` al volver a la app (`visibilitychange`) para que el cambio de día con la app abierta funcione.

**Tu día:**
- Arriba, de arriba abajo:
  - `fechaLarga(hoy)`;
  - la `notaEntrenador`;
  - un rótulo si el plan es de ejemplo, es una copia sin conexión o es una semana repetida;
  - los avisos de `ejecutarRobots` con «Hecho», «Mañana» y el botón de su `accion` («Aplicar 62,5 kg» guarda `ajustesEntreno`);
  - los domingos, y también viernes y sábado, una tarjeta «Copiar para Claude».
- Después, las tarjetas plegables. Cada una apunta con uno o dos toques y guarda al momento:
  - **Peso:** campo numérico con `inputmode="decimal"` y `leerNumero`.
  - **Comidas:** al desplegar, ingredientes y receta. Botones Hecha / Saltada / Cambiada; las dos últimas piden una nota opcional.
  - **Entreno:** resumen y botón «Empezar» que abre el modo gimnasio.
  - **Estudio:** cada bloque con casilla; los minutos vienen rellenados del plan y se pueden editar.
  - **Hábitos:** `si-no` con casilla; `cantidad` con − y +.
  - **Energía:** de 1 a 5, y nota del día.

**Modo gimnasio:**
- Un ejercicio por pantalla, con letra grande: nombre, nota de técnica y `series × reps @ pesoObjetivoEfectivo`.
- Cada serie viene rellenada con el objetivo. «✓» la guarda tal cual; tocar los números permite cambiar kg y reps.
- Temporizador de descanso (`descanso` segundos) que arranca al marcar una serie.
- Al guardar la primera serie se escribe también `series[e].objetivo`.
- Historial corto: últimas 3 sesiones del ejercicio.

**Contraseña:** pantalla que llama a `introducirContraseña`, con un enlace «Seguir con el plan de ejemplo». Es la que se muestra si `pideContraseña`.

**Estética:** cómoda con una mano, botones de 44 px o más, modo oscuro con `prefers-color-scheme` y paleta propia. El resto queda a criterio del constructor.

- [ ] **Step 1:** Implementa `index.html`, `estilos.css`, `js/ui.js` y `js/app.js` con el enrutado y la barra inferior.
- [ ] **Step 2:** Implementa `hoy.js`, `entreno.js` y `contraseña.js`.
- [ ] **Step 3:** Sirve la carpeta en local (`.claude/launch.json` con `python3 -m http.server 8080`) y ábrela en el navegador integrado a 375×812 con el plan de ejemplo. Comprueba:
  - apuntar el peso `78,4`, recargar y ver que sigue `78,4`;
  - marcar una comida como cambiada con nota;
  - completar una sesión entera en modo gimnasio;
  - al día siguiente simulado, ver el aviso de progresión, pulsar «Aplicar» y comprobar que el objetivo cambia;
  - con «Mañana», el aviso desaparece;
  - sin errores en la consola.
- [ ] **Step 4:** Commit.

### Task 12: Semana, Compra, Estudios, Progreso y Ajustes

**Files:**
- Create: `js/pantallas/semana.js`, `compra.js`, `estudios.js`, `progreso.js`, `ajustes.js`, `js/grafica.js`

**Interfaces:**
- Consumes: `listaCompra`, `textoCompra`, `estadoExamenes`, `media7`, `generarResumen`, el almacén y `semanaSiguiente`.
- Produces: `graficaLinea(series: [{ nombre, puntos: [{ x: fecha, y }] }], opciones) -> SVGElement` en `js/grafica.js` (SVG a mano).

**Pantallas:**
- **Semana:** 7 filas (lunes a domingo). Cada una muestra un resumen de lo hecho frente a lo planificado por área (por ejemplo, `4/5 comidas · entreno ✓ · 90/120 min`). Tocar un día lo abre en modo lectura y edición, con la misma interfaz de tarjetas de Tu día.
- **Compra:**
  - Selector «Esta semana · Próxima semana», con la próxima por defecto.
  - Si la próxima no existe: «Aún no ha llegado el plan de la semana que viene; te enseño la de esta semana», y se cambia sola.
  - Secciones con casillas para tachar (`compraTachada`) y botón «Compartir» con `navigator.share({ text })`. Si no hay `share`, copia al portapapeles.
- **Estudios:** cada examen con cuenta atrás en días y sus temas (✓ estudiado / pendiente / vencido en rojo). Se puede marcar un tema a mano (`temasEstudiados`).
- **Progreso:**
  - gráfica de peso diario y `media7`, con la línea del objetivo;
  - un selector de ejercicio con la gráfica del máximo kg por sesión;
  - cumplimiento semanal por área de las últimas 8 semanas, en barras.
- **Ajustes:**
  - «Copiar para Claude»: área de texto «Comentarios para el entrenador», botón que genera el resumen de la semana actual (o de la anterior si hoy es lunes) y lo copia, más una vista previa del texto;
  - «Exportar copia de seguridad»: descarga o comparte el archivo `app-diario-AAAA-MM-DD.json`;
  - «Importar copia», con confirmación;
  - «Cambiar contraseña del plan»;
  - ayuda breve del flujo semanal.

- [ ] **Step 1:** Implementa `grafica.js` y las 5 pantallas.
- [ ] **Step 2:** Verifica en el navegador integrado a 375×812:
  - la compra de la próxima semana suma bien un ingrediente comparado a mano con el ejemplo;
  - tachar y recargar conserva lo tachado;
  - «Compartir» o copiar produce el texto;
  - marcar un tema a mano quita su aviso;
  - la gráfica de peso pinta con 10 días de datos simulados;
  - exportar, borrar `localStorage` e importar devuelve los mismos datos;
  - importar un archivo cualquiera muestra el error sin tocar nada;
  - el resumen copiado tiene todas las cabeceras.
- [ ] **Step 3:** Commit.

### Task 13: Sin conexión, LEEME y verificación final

**Files:**
- Create: `LEEME.md`
- Modify: lo que falle en la verificación

- [ ] **Step 1:** En el navegador integrado:
  - carga la app;
  - comprueba con `navigator.serviceWorker.controller` que el service worker está activo;
  - simula sin conexión (servidor parado) y recarga: la app abre con el último plan y el rótulo «copia sin conexión»;
  - apunta algo y verifica que se guarda.
- [ ] **Step 2:** Ejecuta `sh pruebas/todas.sh`. Esperado: «Todas las pruebas pasan».
- [ ] **Step 3:** Escribe `LEEME.md` al estilo del otro proyecto, en español llano:
  - qué hace cada pantalla y cada robot;
  - cómo instalarla en el iPhone (Safari → Compartir → Añadir a pantalla de inicio) y en Android;
  - el flujo semanal: viernes o sábado, Copiar para Claude → chat → `node herramientas/publicar-plan.js` → commit y push;
  - qué hacer si se olvida la contraseña (`--nueva-contraseña`);
  - la copia de seguridad;
  - dónde está cada cosa en el código;
  - cómo pasar las pruebas.
- [ ] **Step 4:** Commit.

### Task 14: Publicar en GitHub Pages (requiere el visto bueno del usuario)

- [ ] **Step 1:** Propón al usuario el nombre del repositorio `app-diario` (URL `https://gomezgarcia027-collab.github.io/app-diario/`) y recuérdale que será **público**: el código sí, el plan va cifrado. **Espera su sí.**
- [ ] **Step 2:** Comprueba `git ls-files` y verifica que **no** aparece `plan/plan.json`.
- [ ] **Step 3:** Ejecuta `gh repo create app-diario --public --source . --push` y activa Pages desde la rama principal con `gh api -X POST repos/{owner}/app-diario/pages -f "source[branch]=main" -f "source[path]=/"`.
- [ ] **Step 4:** Espera el despliegue y abre la URL en el navegador integrado. Comprueba que carga y que `plan/plan.json` da 404.
- [ ] **Step 5:** Da al usuario la URL y los pasos de instalación en su móvil.

Después de esta tarea, fuera de este plan, viene la entrevista inicial para preparar el primer plan real.
