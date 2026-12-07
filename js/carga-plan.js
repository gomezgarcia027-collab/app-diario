/* Carga del plan: red -> copia guardada -> plan de ejemplo.
   Nunca toca los registros del móvil; solo escribe los ajustes
   «clavePlan», «planCache», «planesAnteriores» y «usarEjemplo».
   El plan que reciben las pantallas lleva además las semanas anteriores guardadas
   (historial), para que lo ya hecho no pierda su plan cuando el entrenador publica otro. */

import { descifrarConClave, descifrarConContraseña } from './cifrado.js';
import { validarPlan } from './plan.js';

const URL_SOBRE = 'plan/plan.cifrado.json';
const URL_EJEMPLO = 'plan/ejemplo.json';

// Descarga el sobre cifrado. Devuelve { sobre, desdeCache } (desdeCache: lo sirvió el
// service worker desde su caché por falta de red) o { sinPlan: true, error? }.
async function pedirSobre(fetch) {
  let respuesta;
  try {
    respuesta = await fetch(URL_SOBRE, { cache: 'no-store' });
  } catch {
    return { sinPlan: true, error: 'No se pudo descargar el plan (sin conexión).' };
  }
  if (respuesta.status === 404) return { sinPlan: true };
  if (!respuesta.ok) return { sinPlan: true, error: 'No se pudo descargar el plan (error ' + respuesta.status + ').' };
  const dañado = { sinPlan: true, error: 'El plan descargado está dañado.' };
  try {
    const desdeCache = !!respuesta.headers && respuesta.headers.get('X-Desde-Cache') === '1';
    const sobre = await respuesta.json();
    if (sobre === null || typeof sobre !== 'object' || Array.isArray(sobre)) return dañado;
    return { sobre, desdeCache };
  } catch {
    return dañado;
  }
}

function guardarPlan(almacen, plan) {
  almacen.guardarAjuste('planCache', plan);
  const anteriores = { ...(almacen.leerAjuste('planesAnteriores') || {}) };
  for (const semana of plan.semanas || []) anteriores[semana.inicio] = semana;
  almacen.guardarAjuste('planesAnteriores', anteriores);
}

const esSemana = s => s !== null && typeof s === 'object' && typeof s.inicio === 'string' &&
  s.dias !== null && typeof s.dias === 'object';

/* El plan actual más las semanas guardadas anteriores a su primera semana. Manda el plan actual:
   no se añade ninguna semana que él traiga ni ninguna posterior a su comienzo. */
function conSemanasAnteriores(plan, anteriores) {
  if (!plan || !Array.isArray(plan.semanas) || !plan.semanas.length || !anteriores || typeof anteriores !== 'object') return plan;
  const primera = plan.semanas.map(s => s.inicio).sort()[0];
  const viejas = Object.values(anteriores).filter(s => esSemana(s) && s.inicio < primera)
    .sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  return viejas.length ? { ...plan, semanas: [...viejas, ...plan.semanas] } : plan;
}

const conHistorial = (plan, almacen) => conSemanasAnteriores(plan, almacen.leerAjuste('planesAnteriores'));

function textoInvalido(validacion) {
  return 'El plan recibido no es válido: ' + validacion.errores.slice(0, 3).join(' ');
}

// Plan de reserva: la copia guardada o, si no hay, el de ejemplo.
async function reserva(fetch, almacen, extra) {
  const copia = almacen.leerAjuste('planCache');
  if (copia) return { plan: conHistorial(copia, almacen), origen: 'copia', pideContraseña: false, ...extra };
  try {
    const respuesta = await fetch(URL_EJEMPLO);
    if (respuesta.ok) return { plan: await respuesta.json(), origen: 'ejemplo', pideContraseña: false, ...extra };
  } catch { /* se informa abajo */ }
  return { plan: null, origen: 'ejemplo', pideContraseña: false, error: 'No se pudo cargar ningún plan.', ...extra };
}

/* Nunca lanza: si algo inesperado falla, sigue con la copia guardada (o sin plan) y lo dice,
   para que la app siempre arranque y deje exportar la copia de seguridad. */
export async function cargarPlan({ fetch, almacen }) {
  try {
    return await cargar(fetch, almacen);
  } catch (e) {
    let copia = null;
    try { copia = conHistorial(almacen.leerAjuste('planCache'), almacen); } catch { /* sin copia */ }
    return { plan: copia, origen: copia ? 'copia' : 'ejemplo', pideContraseña: false, error: 'No se pudo cargar el plan: ' + e.message };
  }
}

async function cargar(fetch, almacen) {
  const { sobre, sinPlan, error, desdeCache } = await pedirSobre(fetch);
  if (sinPlan) return reserva(fetch, almacen, error ? { error } : {});

  const clave = almacen.leerAjuste('clavePlan');
  if (!clave || clave.sal !== sobre.sal) return reserva(fetch, almacen, { pideContraseña: true });

  let plan;
  try {
    plan = await descifrarConClave(sobre, clave.claveB64);
  } catch (e) {
    if (e.message === 'clave') return reserva(fetch, almacen, { pideContraseña: true });
    return reserva(fetch, almacen, { error: 'No se pudo leer el plan: ' + e.message });
  }
  const validacion = validarPlan(plan);
  if (!validacion.ok) return reserva(fetch, almacen, { error: textoInvalido(validacion) });

  const carga = { plan, origen: desdeCache ? 'copia' : 'red', pideContraseña: false };
  try {
    guardarPlan(almacen, plan);
  } catch (e) {
    // Móvil lleno: se usa el plan nuevo igualmente, pero sin copia para la próxima vez.
    carga.error = 'El plan nuevo se ve, pero no se ha podido guardar una copia en el móvil. ' + e.message;
  }
  carga.plan = conHistorial(plan, almacen);
  return carga;
}

export async function introducirContraseña({ fetch, almacen }, contraseña) {
  const { sobre, sinPlan, error } = await pedirSobre(fetch);
  if (sinPlan) return { ok: false, error: error || 'Todavía no hay un plan publicado.' };

  let resultado;
  try {
    resultado = await descifrarConContraseña(sobre, contraseña);
  } catch (e) {
    return { ok: false, error: e.message === 'clave' ? 'Contraseña incorrecta' : 'No se pudo leer el plan: ' + e.message };
  }
  const validacion = validarPlan(resultado.plan);
  if (!validacion.ok) return { ok: false, error: textoInvalido(validacion) };

  almacen.guardarAjuste('clavePlan', { sal: sobre.sal, claveB64: resultado.claveB64 });
  guardarPlan(almacen, resultado.plan);
  almacen.guardarAjuste('usarEjemplo', false);
  return { ok: true };
}
