# App Diario: diseño

*6 de diciembre de 2026*

## Qué es y por qué

Una app personal para el móvil. Su dueño la abre cada día y ve **qué le toca hoy** en cuatro áreas:

- **Comida:** menú del día y lista de la compra.
- **Entreno y deporte:** rutina con series, repeticiones y pesos.
- **Estudios:** bloques de estudio por asignatura y exámenes.
- **Hábitos:** sueño, agua, pasos, etc.

Mientras lo hace, **apunta lo que ha hecho**: peso, comidas hechas o saltadas, kilos levantados, horas de estudio y hábitos.

El "entrenador" es Claude, en el chat de Claude Code de este proyecto, no una IA dentro de la app. Funciona así:

1. Claude prepara los planes detallados.
2. La app los muestra y recoge los registros.
3. Cada semana la app genera un resumen («Copiar para Claude»).
4. El usuario lo pega en el chat.
5. Claude ajusta el plan de la semana siguiente con datos reales y lo publica.

El objetivo de fondo es que el usuario **cumpla** sus metas: peso y físico, entreno, alimentación, estudios y exámenes. No basta con planificarlas.

Toma como modelo otro proyecto del propio usuario, del que hereda varias cosas:

- la pantalla **«Tu día»**, con tarjetas que se resuelven con «Hecho» o «Mañana»;
- los **robots**, revisiones automáticas que dejan avisos en lenguaje llano;
- el patrón **«Copiar para Claude»**, para usar la suscripción sin pagar API;
- una interfaz web sin frameworks, con el código, los textos y los comentarios en español;
- pruebas como scripts de Node en una carpeta `pruebas/`.

## Objetivos

- Abrir la app en el móvil y ver en un vistazo qué toca hoy, con todo el detalle necesario para hacerlo sin pensar:
  - en las comidas: ingredientes, cantidades y una receta breve;
  - en el entreno: ejercicios, series, repeticiones, peso objetivo, descanso y notas de técnica;
  - en el estudio: asignatura, tema, duración y tipo de bloque.
- Apuntar lo hecho en segundos, incluso en el gimnasio o en el súper, sin conexión.
- Ciclo semanal sin fricción: resumen → chat → plan nuevo cargado solo al abrir la app.
- Que los robots detecten lo que un entrenador vería (progresión, atrasos, tendencias) y lo digan.
- Coste cero.

## No objetivos (por ahora)

- IA dentro de la app o llamadas a la API de Claude.
- Sincronización entre dispositivos o cuentas de usuario.
- Varios usuarios: de momento es solo el dueño. El modelo de datos no debe impedir añadir otro perfil más adelante, pero no se construye ahora.
- Notificaciones push: en iOS exigirían un servidor de push.
- App nativa o publicación en tiendas.
- Contador de calorías al estilo MyFitnessPal (buscar alimentos, escanear códigos).

## Anti-objetivos (sería un fracaso aunque funcione)

- **Apuntar cuesta tanto que se deja de hacer.** Cada registro diario debe ser de uno o dos toques, con los valores del plan ya rellenados.
- **El plan o los datos personales quedan visibles en internet.**
- **Se pierden los registros** (al cambiar de móvil o porque iOS borre los datos).
- **Tono culpabilizador.** Los avisos de los robots informan y proponen; no riñen.
- **Consejos de salud imprudentes.** Las metas de peso respetan ritmos sensatos, como máximo alrededor del 1 % del peso corporal por semana. La app no es consejo médico.

## Restricciones

- **Plataforma:** web app instalable (PWA) en el móvil. Debe funcionar bien en iPhone (Safari, «Añadir a pantalla de inicio») y en Android.
- **Sin conexión:** la app y el último plan funcionan offline mediante un service worker.
- **Alojamiento:** GitHub Pages, gratis, desde un repositorio **público** en la cuenta `gomezgarcia027-collab`, que ya tiene sesión iniciada con `gh` en este Mac.
- **Sin paso de compilación:** HTML, CSS y JavaScript con módulos ES servidos tal cual, como en `web/` del otro proyecto. No se usan dependencias npm en la app. Las herramientas de Node (cifrar el plan, pruebas) pueden usar solo la librería estándar.

## Enfoques considerados

1. **Como el otro proyecto, pero app de móvil (elegido).** PWA en GitHub Pages con la forma de trabajar del otro proyecto; los robots se ejecutan al abrir la app. Es la que funciona donde se usa (gimnasio, súper, báscula), sin conexión y gratis.
2. **App de Mac igual que el otro proyecto** (Swift, Node y SQLite). Descartado: desde el móvil solo funcionaría en casa con el Mac encendido.
3. **Mac como servidor y móvil por VPN (Tailscale).** Descartado: requiere el Mac encendido, más montaje y contradice la decisión de guardar los datos en el móvil.

Antes se descartaron también una app nativa de iPhone (99 €/año de cuenta de desarrollador sin ventaja real) y una IA propia dentro de la app (coste de API y servidor).

## Decisiones tomadas

### Decididas por el usuario

- **Áreas:** comida y compra, entreno y deporte, estudios y hábitos.
- **Modo de uso:** consultar y apuntar, con resumen semanal para Claude.
- **Datos:** se guardan en el móvil, con copia de seguridad exportable.
- **Usuarios:** solo él por ahora.
- **Enfoque:** como el otro proyecto, pero como app de móvil.
- **Robots:** lista de la compra, entrenador de progresión, vigilante de exámenes y vigilante de peso y hábitos.

- **Compra:** la grande se hace el fin de semana para la semana siguiente.
- **Plan cifrado:** lo confirmó después de proponérselo.

### Decididas por Claude

Quedan a revisión del usuario:

- **El plan se publica cifrado** (confirmado por el usuario). El repositorio es público, pero el archivo del plan va cifrado con AES-GCM y una clave derivada de una contraseña (PBKDF2 con 600.000 iteraciones o más, SHA-256), usando WebCrypto en el navegador y `node:crypto` en la herramienta.
  - La primera vez el usuario escribe la contraseña en el móvil.
  - La app guarda la clave derivada, no la contraseña, y no la vuelve a pedir.
  - En el Mac, la contraseña vive en el Llavero (comando `security`) para que la herramienta de cifrado no la pida cada semana.
  - El plan en claro (`plan/plan.json`) **nunca se sube**: está en `.gitignore`.
  - La primera vez que se publique, la herramienta comprueba que el plan en claro no está en el índice de git.

## Cómo funciona

### Archivos del proyecto (propuesta)

```
index.html, estilos.css, manifest.webmanifest, sw.js, iconos/
js/          app.js (pantallas), datos.js (registros en el móvil), plan.js (cargar y descifrar),
             robots/*.js (uno por robot, funciones puras), resumen.js, cifrado.js
plan/        plan.json (en claro, NO se sube) · plan.cifrado.json (se sube)
herramientas/publicar-plan.js   valida plan.json, lo cifra y lo deja listo para commit y push
pruebas/     prueba-robots.js, prueba-cifrado.js, prueba-resumen.js, …
LEEME.md     al estilo del otro proyecto
```

### El plan (lo escribe Claude)

Un JSON con esquema validado por `publicar-plan.js`. Contiene:

- **Objetivos:**
  - peso actual y objetivo, con fecha;
  - kcal y proteína diarias aproximadas;
  - metas de entreno y de estudio.
- **Semana:** fecha de inicio (lunes) y, para cada día:
  - **Comidas:** nombre, momento (desayuno, comida, merienda, cena, snack), ingredientes con cantidad y unidad, receta breve y kcal/proteína aproximadas.
  - **Entreno:** nombre de la sesión o «descanso». Cada ejercicio lleva series, repeticiones objetivo, peso objetivo, descanso y nota de técnica. También admite cardio o deporte por duración o distancia.
  - **Estudio:** bloques con asignatura, tema, duración y tipo (teoría, ejercicios, repaso, simulacro).
- **Hábitos:** la lista y la meta diaria de cada uno (por ejemplo, agua 2 L, 8.000 pasos o dormir antes de las 0:00).
- **Exámenes:** asignatura, fecha y temas que entran. Cada tema lleva su **fecha límite** para tenerlo estudiado, y los bloques de estudio de cada semana indican qué tema trabajan.
  - El reparto lo hace Claude al escribir el plan; la app no programa nada.
  - Así el vigilante puede avisar con semanas de antelación (decisión de Claude).
- **Catálogo de ingredientes:** a qué sección del súper pertenece cada uno, para la lista de la compra.
- **Notas del entrenador:** un mensaje de Claude para la semana, que se muestra arriba en «Tu día».

**Comportamiento al abrir la app:**

- Siempre intenta descargar el plan más reciente. Si no hay conexión, usa la última copia.
- El archivo publicado puede contener **dos semanas**: la actual y la siguiente, identificadas por su fecha de inicio. Claude publica la semana siguiente antes del fin de semana de compra, y la app guarda las dos a la vez. `publicar-plan.js` acepta semanas futuras.
- Si la semana del plan ya pasó y no llega uno nuevo, repite la última semana y lo avisa.
- Guarda localmente los planes anteriores para que el resumen pueda comparar lo planificado con lo hecho.

### Los registros (los apunta el usuario, se quedan en el móvil)

Se guardan por día:

- **Peso.**
- **Cada comida:** hecha, saltada o cambiada, con una nota opcional («cené fuera»).
- **Cada serie:** kilos y repeticiones hechas, rellenadas con los valores del plan. Si se hizo tal cual, basta un toque.
- **Cada bloque de estudio:** hecho o no, minutos reales y nota.
- **Hábitos:** marcado o cantidad.
- **El día en general:** energía o ánimo (1–5) y una nota libre.

**Almacenamiento:**

- Usa IndexedDB o localStorage, a criterio del constructor; el volumen es pequeño.
- Al arrancar se pide `navigator.storage.persist()`.
- **Copia de seguridad:** botón para exportar todo a un archivo JSON **sin cifrar**, para que no se pierda si se olvida la contraseña (decisión de Claude) (compartible con la hoja de compartir de iOS) y para importarlo. Aviso suave si pasan más de 14 días sin copia.

### Pantallas

- **Tu día** (inicio): nota del entrenador, avisos de los robots y las tarjetas de hoy (peso, comidas, entreno, estudio, hábitos). Cada tarjeta se despliega para ver el detalle y apuntar.
- **Semana:** los siete días de un vistazo, con lo hecho y lo pendiente.
- **Compra:** la lista generada por el robot, agrupada por sección del súper, con casillas para tachar.
- **Entreno:** la sesión de hoy en modo gimnasio (letras grandes, apuntar serie a serie) y el historial por ejercicio.
- **Estudios:** exámenes con cuenta atrás y avance de temas por asignatura.
- **Progreso:** gráfica de peso (diario y media de 7 días), marcas por ejercicio y porcentaje de cumplimiento semanal por área.
- **Ajustes:** contraseña del plan, copia de seguridad, «Copiar para Claude» (también accesible desde Tu día los domingos) y ayuda.

### Robots

Son funciones puras: reciben el plan y los registros y devuelven avisos. Se ejecutan al abrir la app y al apuntar algo. Cada aviso va en lenguaje llano, propone algo concreto y se resuelve con «Hecho» o «Mañana», como en el otro proyecto.

1. **Lista de la compra.** Por defecto muestra la de la **semana siguiente**, porque la compra grande se hace el fin de semana. Si aún no ha llegado el plan siguiente, lo dice y ofrece la de la semana actual. Cambia entre «Esta semana · Próxima semana» con un toque. Suma los ingredientes, unifica unidades, agrupa por sección y permite tachar; lo tachado se recuerda. También permite compartir la lista como texto.
2. **Entrenador de progresión.**
   - Si en la última sesión de un ejercicio se completaron todas las series con las repeticiones objetivo, propone subir peso la próxima vez. El incremento es configurable por ejercicio en el plan; por defecto, +2,5 kg en compuestos y +1 kg en aislamiento.
   - Si falla el objetivo en dos sesiones seguidas, propone bajar alrededor de un 10 %.
   - Si el usuario acepta, la app ajusta el objetivo localmente hasta que llegue el siguiente plan.
3. **Vigilante de exámenes.** Muestra la cuenta atrás de cada examen. Un tema cuenta como estudiado cuando se completan sus bloques; el usuario también puede marcarlo a mano. Avisa cuando un tema pasa su fecha límite sin estar estudiado, o cuando los bloques hechos van por detrás de lo planificado, y sugiere recuperar.
4. **Vigilante de peso y hábitos.**
   - Calcula la media de 7 días y el ritmo semanal frente al objetivo.
   - Avisa si el ritmo es demasiado rápido (más del 1 % por semana) o si lleva tres semanas sin moverse.
   - Avisa si un hábito o una comida lleva tres días o más sin cumplirse.

### Resumen semanal: «Copiar para Claude»

Genera un texto compacto y legible para pegarlo en el chat. Incluye:

- semana y fechas;
- pesos diarios y media;
- porcentaje de cumplimiento por área;
- comidas saltadas o cambiadas, con sus notas;
- cada ejercicio con lo planificado frente a lo hecho;
- horas de estudio por asignatura frente a las planificadas;
- hábitos;
- energía media y notas del día;
- avisos de los robots y qué se respondió;
- un campo final «Comentarios para el entrenador», que el usuario rellena antes de copiar.

Debe caber cómodamente en un mensaje y llevar los datos crudos necesarios para ajustar el plan, no solo porcentajes.

### Flujo semanal

1. Viernes o sábado, antes de la compra: el usuario pulsa «Copiar para Claude» y lo pega en este chat. El resumen puede estar incompleto porque la semana aún no ha terminado; el domingo puede enviar un resumen final si quiere.
2. Claude analiza, comenta los avances y edita `plan/plan.json` con la semana siguiente.
3. `node herramientas/publicar-plan.js` valida, cifra y genera `plan/plan.cifrado.json`. Después se hace commit y push a GitHub Pages.
4. Al abrir la app, el plan nuevo ya está ahí.

### Primer plan

Cuando la app esté construida, Claude hará con el usuario una entrevista inicial para preparar el primer plan real, con opciones para elegir:

- datos físicos y objetivo;
- dónde entrena y con qué material;
- deporte que practica;
- preferencias, alergias y presupuesto para comer;
- asignaturas, fechas de examen y horario.

Mientras tanto, la app incluye un **plan de ejemplo** para probarla.

## Calidad

- **Pruebas con Node sin dependencias,** al estilo de `pruebas/` del otro proyecto:
  - robots, con casos de progresión, atrasos y ritmo de peso;
  - cifrado de ida y vuelta, comprobando que el formato es compatible entre `node:crypto` y WebCrypto;
  - validación del plan;
  - generación del resumen.
- **Comprobación en el navegador** con tamaño de móvil antes de dar nada por terminado: «Tu día», apuntar una sesión completa de entreno, lista de la compra, resumen, uso sin conexión y exportar e importar.
- **`LEEME.md`** en español llano, como el del otro proyecto: qué hace, cómo instalarla en el iPhone y el flujo semanal.

## Lo que queda al constructor

- El aspecto visual concreto: colores, tipografía y modo oscuro. Debe ser cómodo con una mano y con letra grande en modo gimnasio.
- IndexedDB o localStorage, y la estructura interna de los registros.
- Cómo dibujar las gráficas: SVG a mano, sin librerías.
- El formato exacto del archivo cifrado (sal, IV, versión), siempre que lleve un número de versión.
- El nombre del repositorio y la URL de GitHub Pages; se proponen al usuario antes de crear el repositorio.
- El contenido del plan de ejemplo.
