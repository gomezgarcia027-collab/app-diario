/* Service worker: la app y el último plan funcionan sin conexión.
   Cambia VERSION en cada despliegue para renovar la caché. */

const VERSION = "6";
const CACHE = "app-diario-" + VERSION;
const URL_PLAN = "plan/plan.cifrado.json";

// Las tareas siguientes añaden aquí sus archivos (js/pantallas/*.js, js/ui.js, js/grafica.js)
const ARCHIVOS = [
  "./",
  "index.html",
  "estilos.css",
  "manifest.webmanifest",
  "js/agenda.js",
  "js/app.js",
  "js/calendario.js",
  "js/carga-plan.js",
  "js/cifrado.js",
  "js/claude.js",
  "js/cumplimiento.js",
  "js/datos.js",
  "js/dictado.js",
  "js/ejercicios.js",
  "js/entorno.js",
  "js/evolucion.js",
  "js/fechas.js",
  "js/formato.js",
  "js/gimnasio.js",
  "js/grafica.js",
  "js/objetivo.js",
  "js/plan.js",
  "js/resumen.js",
  "js/robots/compra.js",
  "js/robots/examenes.js",
  "js/robots/index.js",
  "js/robots/peso-habitos.js",
  "js/robots/progresion.js",
  "js/sesion.js",
  "js/sesiones.js",
  "js/tareas.js",
  "js/temporizador.js",
  "js/ui.js",
  "js/pantallas/ajustes.js",
  "js/pantallas/compra.js",
  "js/pantallas/contraseña.js",
  "js/pantallas/dictar.js",
  "js/pantallas/entreno.js",
  "js/pantallas/estudios.js",
  "js/pantallas/fisico.js",
  "js/pantallas/hoy.js",
  "js/pantallas/progreso.js",
  "js/pantallas/semana.js",
  "js/pantallas/tarjetas-hoy.js",
  "js/pantallas/temporizador.js",
  "iconos/icono-180.png",
  "iconos/icono-192.png",
  "iconos/icono-512.png",
  "plan/ejemplo.json",
];

self.addEventListener("install", evento => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Uno a uno: si falta un archivo, la instalación no se rompe.
    await Promise.all(ARCHIVOS.map(a => cache.add(new Request(a, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", evento => {
  evento.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter(n => n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function primeroLaRed(peticion) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok) await cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch (e) {
    const copia = await cache.match(peticion);
    if (!copia) throw e;
    // Marca la respuesta para que la app sepa que es una copia sin conexión.
    const cabeceras = new Headers(copia.headers);
    cabeceras.set("X-Desde-Cache", "1");
    return new Response(copia.body, { status: copia.status, statusText: copia.statusText, headers: cabeceras });
  }
}

async function primeroLaCache(peticion) {
  const cache = await caches.open(CACHE);
  // Las páginas se buscan sin la consulta (?sw=1, ?hoy=…): index.html es el mismo.
  const copia = await cache.match(peticion, { ignoreSearch: peticion.mode === "navigate" });
  if (copia) return copia;
  const respuesta = await fetch(new Request(peticion, { cache: "reload" }));
  if (respuesta.ok) await cache.put(peticion, respuesta.clone());
  return respuesta;
}

self.addEventListener("fetch", evento => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/" + URL_PLAN)) {
    evento.respondWith(primeroLaRed(peticion));
  } else {
    evento.respondWith(primeroLaCache(peticion));
  }
});
