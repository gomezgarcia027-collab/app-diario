/* Arranque de la app: almacén, carga del plan, enrutado por #pantalla y barra inferior. */
import { crearAlmacen } from './datos.js';
import { cargarPlan } from './carga-plan.js';
import {
  relojDe, usarServiceWorker, hayQueRepintar, hayQueRecargarPlan, cambioLaCarga, escribiendoEn, trasDescargarCalendario
} from './entorno.js';
import { el } from './ui.js';
import { hayQueDescargar, descargarCalendario } from './calendario.js';
import { rutaDe, completarVencido } from './temporizador.js';
import { planConCatalogo } from './ejercicios.js';
import * as hoy from './pantallas/hoy.js';
import * as semana from './pantallas/semana.js';
import * as compra from './pantallas/compra.js';
import * as dictar from './pantallas/dictar.js';
import * as fisico from './pantallas/fisico.js';
import * as entreno from './pantallas/entreno.js';
import * as estudios from './pantallas/estudios.js';
import * as progreso from './pantallas/progreso.js';
import * as ajustes from './pantallas/ajustes.js';
import * as contraseña from './pantallas/contraseña.js';
import * as temporizador from './pantallas/temporizador.js';

const PANTALLAS = { hoy, dictar, semana, compra, fisico, entreno, estudios, progreso, ajustes, contraseña, temporizador };
// Las que no tienen pestaña propia se encienden en «Más».
const SECCION = { estudios: 'mas', progreso: 'mas', ajustes: 'mas', contraseña: 'mas', temporizador: 'hoy', dictar: 'hoy', entreno: 'fisico' };

const contenedor = document.getElementById('pantalla');
const barra = document.getElementById('barra');
const hojaMas = document.getElementById('hoja-mas');
const almacen = crearAlmacen(localStorage);
const fetchApp = (...a) => fetch(...a);

let carga = null;            // { plan, origen, pideContraseña, error? }
let reloj = relojDe(location.href);
let ultimaPantalla = null;
let ultimoPintado = 0;       // Date.now() del último pintado
let ultimaCarga = 0;         // Date.now() de la última carga del plan
let recargando = false;
let descargandoCalendario = false;

// '#estudio/<fecha>/<id>' abre el temporizador con sus parámetros; el resto, por nombre.
const rutaCompleta = () => rutaDe(location.hash, Object.keys(PANTALLAS));
const rutaActual = () => rutaCompleta().nombre;
// Hay un campo de la pantalla con el foco: no se repinta en segundo plano (ver js/entorno.js).
const escribiendo = () => escribiendoEn(contenedor, document.activeElement);

function pideContraseña() {
  return carga && carga.pideContraseña && !almacen.leerAjuste('usarEjemplo');
}

function ir(pantalla) {
  if (rutaActual() === pantalla && location.hash) pintar();
  else location.hash = pantalla;
}

function contexto() {
  return {
    plan: planConCatalogo(carga.plan, almacen.instantanea()), origen: carga.origen, error: carga.error || null, pideContraseña: !!carga.pideContraseña,
    almacen, fetch: fetchApp, calendario: almacen.leerAjuste('calendarioCopia'), hoy: reloj.hoy, ahora: reloj.ahora,
    parametros: rutaCompleta().parametros, ir, refrescar: pintar,
    // Para lo que termina en segundo plano: no quita de delante un campo en el que se está escribiendo.
    refrescarSiLibre: () => { if (!escribiendo()) pintar(); }, recargarPlan
  };
}

function pintar() {
  if (!carga) return;
  // Un temporizador que se agotó con la app cerrada o dormida se apunta antes de pintar.
  completarVencido(almacen, Date.now());
  const ruta = pideContraseña() ? 'contraseña' : rutaActual();
  const nueva = ruta !== ultimaPantalla;
  if (nueva && ultimaPantalla === 'temporizador') temporizador.salir();
  ultimaPantalla = ruta;
  ultimoPintado = Date.now();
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

async function cargar() {
  try {
    return await cargarPlan({ fetch: fetchApp, almacen });
  } catch (e) {
    // cargarPlan no debería lanzar; si aun así lo hace, la app arranca con lo que tenía.
    console.error(e);
    return { plan: carga?.plan ?? null, origen: carga?.origen ?? 'copia', pideContraseña: false, error: 'No se pudo cargar el plan: ' + e.message };
  } finally {
    ultimaCarga = Date.now();
  }
}

async function recargarPlan() {
  carga = await cargar();
  pintar();
  actualizarCalendario();
}

/* Descarga el calendario en segundo plano si hay enlace y la copia tiene más de 15 minutos.
   Nunca bloquea ni rompe el pintado: los errores se quedan en silencio (solo se ven en Ajustes).
   Al terminar, trasDescargarCalendario decide si se guarda y si se repinta. Si no se repinta,
   el siguiente pintado ya lee la copia nueva (contexto()). */
async function actualizarCalendario() {
  if (descargandoCalendario) return;
  try {
    const enlace = almacen.leerAjuste('calendarioEnlace');
    if (!enlace || !hayQueDescargar(almacen.leerAjuste('calendarioCopia'), Date.now())) return;
    descargandoCalendario = true;
    const r = await descargarCalendario({ fetch: fetchApp, enlace, ahoraMs: Date.now() });
    const { guardar, repintar } = trasDescargarCalendario({
      enlace, enlaceActual: almacen.leerAjuste('calendarioEnlace'), antes: almacen.leerAjuste('calendarioCopia'),
      copia: r.copia, ruta: ultimaPantalla, escribiendo: escribiendo()
    });
    if (guardar) almacen.guardarAjuste('calendarioCopia', r.copia);
    if (repintar) pintar();
  } catch (e) {
    console.warn('Calendario no actualizado:', e);
  } finally {
    descargandoCalendario = false;
  }
}

window.addEventListener('hashchange', () => {
  if (hojaMas.open) hojaMas.close();
  pintar();
});

document.getElementById('boton-mas').addEventListener('click', () => hojaMas.showModal());
hojaMas.addEventListener('click', e => { if (e.target === hojaMas) hojaMas.close(); });

// Al salir de la app se suelta el campo activo para que guarde lo escrito (los campos guardan
// en «change»). Al volver se recalcula «hoy» y solo se repinta si hayQueRepintar lo pide: cambió
// el día, venció un «Mañana», se completó un temporizador o, en Hoy, pasaron 5 minutos.
// Si cambió el día o pasó más de media hora, además se busca un plan nuevo, y solo se repinta
// otra vez si llegó otro plan (o cambió su origen) y no se está escribiendo.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    return;
  }
  const nuevo = relojDe(location.href);
  const recargar = carga && !recargando && hayQueRecargarPlan(reloj, nuevo, ultimaCarga, Date.now());
  // pintar() ya completa un temporizador vencido; si no se repinta, se completa aquí (Hoy lo refleja al repintar).
  const vencido = !!completarVencido(almacen, Date.now());
  const repintar = hayQueRepintar(reloj, nuevo, almacen.instantanea().resueltos, {
    ruta: ultimaPantalla, msDesdePintado: Date.now() - ultimoPintado, vencido, escribiendo: escribiendo()
  });
  reloj = nuevo;
  if (repintar) pintar();
  actualizarCalendario();
  if (!recargar) return;
  recargando = true;
  try {
    const antes = carga;
    carga = await cargar();
    if (cambioLaCarga(antes, carga) && !escribiendo()) pintar();
  } finally {
    recargando = false;
  }
});

if ('serviceWorker' in navigator && usarServiceWorker(location.href)) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker no registrado:', e));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

recargarPlan();
