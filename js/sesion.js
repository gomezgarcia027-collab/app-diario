/* La sesión que el usuario monta y hace de verdad, separada de la que propone el plan.
   dias[f].sesion = { nombre?, origen?, calentamiento?, empezada, ejercicios: [...] };
   dias[f].cardio = [{ tipo, minutos, km?, origen? }]. Funciones puras: sin DOM. */
import { lunesDe } from './fechas.js';
import { diaDelPlan } from './plan.js';
import { ultimasSesiones } from './sesiones.js';
import { ACTIVIDADES, GRUPOS } from './ejercicios.js';

const registro = (datos, fecha) => datos.dias?.[fecha] || {};
const entero = x => Number.isInteger(x) && x > 0;
const hechasDe = (reg, clave) => reg.series?.[clave]?.hechas?.length || 0;

/* Series apuntadas ese día, sean del ejercicio que sean. */
export const totalSeries = reg => Object.keys(reg.series || {}).reduce((t, k) => t + hechasDe(reg, k), 0);

/* Ejercicios válidos de la sesión guardada (una copia importada puede traer algo dañado). */
export function ejerciciosDe(reg) {
  const lista = reg.sesion?.ejercicios;
  return Array.isArray(lista)
    ? lista.filter(e => e && typeof e.ejercicio === 'string' && entero(e.series) && entero(e.reps)) : [];
}

/* Actividades de carrera y otras apuntadas ese día. */
export function cardioDe(reg) {
  return Array.isArray(reg.cardio) ? reg.cardio.filter(c => c && typeof c.tipo === 'string' && c.minutos > 0) : [];
}

/* Grupo con más series: 'superior', 'inferior' o 'core' (null si no hay ejercicios conocidos).
   items: [{ ejercicio, series }]. */
export function grupoDe(items, cat) {
  const suma = {};
  for (const { ejercicio, series } of items) {
    const g = cat[ejercicio]?.grupo;
    if (g) suma[g] = (suma[g] || 0) + series;
  }
  const orden = Object.keys(GRUPOS).filter(g => suma[g] > 0).sort((a, b) => suma[b] - suma[a]);
  return orden[0] || null;
}

/* Grupo trabajado ese día según las series apuntadas. */
export function grupoHecho(datos, fecha, cat) {
  const reg = registro(datos, fecha);
  return grupoDe(Object.keys(reg.series || {}).map(ejercicio => ({ ejercicio, series: hechasDe(reg, ejercicio) })), cat);
}

/* Lo que se hace en el modo gimnasio ese día: la sesión empezada o, si ya había series apuntadas
   sin sesión propia (versión anterior de la app), la del plan. null si no hay ninguna en marcha. */
export function entrenoGimnasio(plan, datos, fecha, cat = plan?.ejercicios || {}) {
  const reg = registro(datos, fecha);
  if (reg.sesion) {
    const ejercicios = ejerciciosDe(reg);
    if (!reg.sesion.empezada || !ejercicios.length) return null;
    return {
      nombre: reg.sesion.nombre || GRUPOS[grupoDe(ejercicios, cat)] || 'Mi sesión',
      ejercicios, cardio: [], calentamiento: reg.sesion.calentamiento || null
    };
  }
  const delPlan = plan ? diaDelPlan(plan, fecha)?.dia.entreno : null;
  return delPlan?.ejercicios?.some(e => hechasDe(reg, e.ejercicio) > 0) ? delPlan : null;
}

/* El entreno de ese día tal como fue: lo elegido por el usuario o, si no eligió nada, el del plan. */
export function entrenoReal(plan, datos, fecha) {
  const reg = registro(datos, fecha);
  const delPlan = (plan ? diaDelPlan(plan, fecha)?.dia.entreno : null) || null;
  const gimnasio = reg.sesion ? entrenoGimnasio(plan, datos, fecha) : null;
  const cardio = cardioDe(reg).map(c => ({ nombre: ACTIVIDADES[c.tipo] || c.tipo, minutos: c.minutos, ...(c.km > 0 ? { km: c.km } : {}), real: true }));
  if (!gimnasio && !cardio.length) return delPlan;
  const base = gimnasio || (delPlan?.ejercicios?.some(e => hechasDe(reg, e.ejercicio) > 0) ? delPlan : null);
  return {
    nombre: base?.nombre || cardio.map(c => c.nombre).join(' y '),
    ejercicios: base?.ejercicios || [], cardio,
    ...(delPlan?.hora ? { hora: delPlan.hora } : {})
  };
}

/* Un ejercicio de la lista listo para la sesión. Peso: el aviso de progresión aceptado, el de la
   última vez o el del plan; si no hay ninguno y lleva carga, sinPeso (el campo sale vacío). */
export function ejercicioNuevo(plan, datos, clave, hoy, cat) {
  const ficha = cat[clave];
  const semanas = [...(plan?.semanas || [])].sort((a, b) => (a.inicio < b.inicio ? 1 : -1));
  // Primero la semana de hoy; luego, de la más nueva a la más antigua.
  const lunes = lunesDe(hoy);
  semanas.sort((a, b) => (b.inicio === lunes) - (a.inicio === lunes));
  const delPlan = semanas.flatMap(s => Object.values(s.dias || {}))
    .flatMap(d => d?.entreno?.ejercicios || []).find(e => e.ejercicio === clave);
  const ultima = ultimasSesiones(datos, clave, hoy, 1)[0];
  const ajuste = datos.ajustesEntreno?.[clave];
  const e = {
    ejercicio: clave, series: delPlan?.series ?? ficha.series, reps: delPlan?.reps ?? ficha.reps,
    descanso: delPlan?.descanso ?? ficha.descanso
  };
  const nota = delPlan?.nota || (ficha.unidad ? 'Las repeticiones son ' + ficha.unidad + '.' : null);
  if (nota) e.nota = nota;
  const deLaUltima = ultima ? Math.max(...ultima.hechas.map(h => h.kg || 0)) : 0;
  if (ajuste && plan && ajuste.plan === plan.actualizado) e.peso = ajuste.peso;
  else if (deLaUltima > 0) e.peso = deLaUltima;
  else if (delPlan?.peso > 0) e.peso = delPlan.peso;
  else if (!ficha.corporal && !delPlan) e.sinPeso = true;
  return e;
}

/* La sesión del plan copiada al día en que se hace. */
export function sesionDesdePlan(entreno, origen, empezada = true) {
  const calentamiento = (entreno.cardio || []).map(c => c.nombre).filter(Boolean).join('. ');
  return {
    ...(entreno.nombre ? { nombre: entreno.nombre } : {}), origen, empezada,
    ...(calentamiento ? { calentamiento } : {}),
    ejercicios: entreno.ejercicios.map(e => ({ ...e }))
  };
}

/* Versión mínima para un mal día: un ejercicio y 3 series (el primero de la propuesta). */
export function sesionMinima(plan, datos, propuesta, hoy, cat) {
  const primero = propuesta?.entreno?.ejercicios?.[0];
  const ejercicio = primero ? { ...primero } : ejercicioNuevo(plan, datos, 'flexiones', hoy, cat);
  return {
    nombre: 'Sesión mínima', empezada: true,
    ...(propuesta?.origen ? { origen: propuesta.origen } : {}),
    ejercicios: [{ ...ejercicio, series: 3 }]
  };
}

/* Última fecha (antes de hoy) en que se trabajó un grupo con 3 series o más, o una actividad
   si el grupo es 'cardio'. null si nunca. */
export function ultimaVezGrupo(datos, grupo, hoy, cat) {
  const fechas = Object.keys(datos.dias || {}).filter(f => f < hoy).sort().reverse();
  return fechas.find(f => {
    const reg = datos.dias[f];
    if (grupo === 'cardio') return cardioDe(reg).length > 0 || (reg.entrenoHecho === true && !totalSeries(reg));
    return Object.keys(reg.series || {}).filter(k => cat[k]?.grupo === grupo).reduce((t, k) => t + hechasDe(reg, k), 0) >= 3;
  }) || null;
}

/* Actividad que corresponde a una carrera del plan, por su nombre. */
export function tipoCardio(nombre) {
  const t = String(nombre || '').toLowerCase();
  return /tirada/.test(t) ? 'tirada' : /series|intervalos/.test(t) ? 'series'
    : /^tenis/.test(t) ? 'tenis' : /^p[aá]del/.test(t) ? 'padel' : 'rodaje';
}

/* Da por hecho un ejercicio de un toque: apunta las series que falten tal como estaban previstas.
   Llevan tic: true para distinguirlas de las apuntadas una a una. Muta datos. */
export function marcarEjercicio(datos, fecha, e, peso = e.peso) {
  datos.dias ??= {};
  const r = datos.dias[fecha] ??= { comidas: {}, series: {}, estudio: {}, habitos: {} };
  r.series ??= {};
  const s = r.series[e.ejercicio] ??= { hechas: [] };
  s.objetivo ??= { series: e.series, reps: e.reps, ...(peso > 0 ? { peso } : {}) };
  s.hechas ??= [];
  while (s.hechas.length < e.series) s.hechas.push({ kg: peso > 0 ? peso : 0, reps: e.reps, tic: true });
}

/* Quita solo las series apuntadas de un toque; las escritas a mano se quedan. true si quitó alguna. */
export function desmarcarEjercicio(datos, fecha, clave) {
  const series = datos.dias?.[fecha]?.series;
  const hechas = series?.[clave]?.hechas;
  if (!hechas?.some(h => h.tic)) return false;
  series[clave].hechas = hechas.filter(h => !h.tic);
  if (!series[clave].hechas.length) delete series[clave];
  return true;
}
