/* Arranque de la app: almacén, carga del plan, enrutado por #pantalla y barra inferior. */
import { crearAlmacen } from './datos.js';
import { cargarPlan } from './carga-plan.js';
import { relojDe, usarServiceWorker, hayQueRepintar } from './entorno.js';
import { el } from './ui.js';
import * as hoy from './pantallas/hoy.js';
import * as semana from './pantallas/semana.js';
import * as compra from './pantallas/compra.js';
import * as entreno from './pantallas/entreno.js';
import * as estudios from './pantallas/estudios.js';
import * as progreso from './pantallas/progreso.js';
import * as ajustes from './pantallas/ajustes.js';
import * as contraseña from './pantallas/contraseña.js';

const PANTALLAS = { hoy, semana, compra, entreno, estudios, progreso, ajustes, contraseña };
// Las que no tienen pestaña propia se encienden en «Más».
const SECCION = { estudios: 'mas', progreso: 'mas', ajustes: 'mas', contraseña: 'mas' };

const contenedor = document.getElementById('pantalla');
const barra = document.getElementById('barra');
const hojaMas = document.getElementById('hoja-mas');
const almacen = crearAlmacen(localStorage);
const fetchApp = (...a) => fetch(...a);

let carga = null;            // { plan, origen, pideContraseña, error? }
let reloj = relojDe(location.href);
let ultimaPantalla = null;

function rutaActual() {
  let nombre = location.hash.slice(1);
  try { nombre = decodeURIComponent(nombre); } catch { /* se queda tal cual */ }
  return PANTALLAS[nombre] ? nombre : 'hoy';
}

function pideContraseña() {
  return carga && carga.pideContraseña && !almacen.leerAjuste('usarEjemplo');
}

function ir(pantalla) {
  if (rutaActual() === pantalla && location.hash) pintar();
  else location.hash = pantalla;
}

function contexto() {
  return {
    plan: carga.plan, origen: carga.origen, error: carga.error || null, pideContraseña: !!carga.pideContraseña,
    almacen, fetch: fetchApp, hoy: reloj.hoy, ahora: reloj.ahora,
    ir, refrescar: pintar, recargarPlan
  };
}

function pintar() {
  if (!carga) return;
  const ruta = pideContraseña() ? 'contraseña' : rutaActual();
  const nueva = ruta !== ultimaPantalla;
  ultimaPantalla = ruta;
  barra.hidden = pideContraseña();
  for (const enlace of barra.querySelectorAll('[data-seccion]')) {
    const activa = enlace.dataset.seccion === (SECCION[ruta] || ruta);
    enlace.classList.toggle('activa', activa);
    if (activa) enlace.setAttribute('aria-current', 'page'); else enlace.removeAttribute('aria-current');
  }
  try {
    PANTALLAS[ruta].pintar(contenedor, contexto());
  } catch (e) {
    console.error(e);
    contenedor.replaceChildren(el('div', { class: 'vacio' },
      el('h1', null, 'Esta pantalla no se ha podido mostrar'),
      el('p', null, 'Tus registros siguen guardados. Vuelve a «Hoy» o recarga la app.'),
      el('a', { class: 'boton', href: '#hoy' }, 'Ir a Hoy')));
  }
  if (nueva) window.scrollTo(0, 0);
}

async function recargarPlan() {
  try {
    carga = await cargarPlan({ fetch: fetchApp, almacen });
  } catch (e) {
    // cargarPlan no debería lanzar; si aun así lo hace, la app arranca con lo que tenía.
    console.error(e);
    carga = { plan: carga?.plan ?? null, origen: carga?.origen ?? 'copia', pideContraseña: false, error: 'No se pudo cargar el plan: ' + e.message };
  }
  pintar();
}

window.addEventListener('hashchange', () => {
  if (hojaMas.open) hojaMas.close();
  pintar();
});

document.getElementById('boton-mas').addEventListener('click', () => hojaMas.showModal());
hojaMas.addEventListener('click', e => { if (e.target === hojaMas) hojaMas.close(); });

// Al salir de la app se suelta el campo activo para que guarde lo escrito (los campos guardan
// en «change»). Al volver se recalcula «hoy»; solo se repinta si cambió el día o venció un «Mañana».
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    return;
  }
  const nuevo = relojDe(location.href);
  const repintar = hayQueRepintar(reloj, nuevo, almacen.instantanea().resueltos);
  reloj = nuevo;
  if (repintar) pintar();
});

if ('serviceWorker' in navigator && usarServiceWorker(location.href)) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker no registrado:', e));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

recargarPlan();
