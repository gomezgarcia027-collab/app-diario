/* Modo gimnasio sin interfaz: a qué día pertenece la sesión, cómo se apunta una serie
   y con qué valores viene rellenada la serie siguiente. */
import { entrenoGimnasio } from './sesion.js';
import { numero } from './formato.js';

/* Tiempo máximo desde la última serie para seguir en la sesión de un día ya pasado. */
export const MARGEN_SESION_MS = 3 * 60 * 60 * 1000;

/* Todas las series de la sesión de ese día apuntadas (un día sin sesión empezada cuenta como completo). */
export function sesionCompleta(plan, datos, fecha) {
  const ejercicios = entrenoGimnasio(plan, datos, fecha)?.ejercicios || [];
  const series = datos.dias?.[fecha]?.series || {};
  return ejercicios.every(e => (series[e.ejercicio]?.hechas?.length || 0) >= e.series);
}

/* Día en el que se apunta. Una sesión a medias que cruza la medianoche sigue en su día
   mientras no se termine ni pasen más de 3 horas desde la última serie.
   sesion = { fecha, ultimaSerie: ms, terminada } o null. */
export function fechaDeSesion(plan, datos, sesion, hoy, ahoraMs) {
  if (!sesion || !sesion.fecha || sesion.fecha === hoy || sesion.terminada) return hoy;
  if (!sesion.ultimaSerie || ahoraMs - sesion.ultimaSerie > MARGEN_SESION_MS) return hoy;
  return sesionCompleta(plan, datos, sesion.fecha) ? hoy : sesion.fecha;
}

/* Añade una serie hecha. La primera del ejercicio fija también su objetivo. Muta datos. */
export function apuntarSerie(datos, fecha, ejercicio, objetivo, serie) {
  datos.dias ??= {};
  const r = datos.dias[fecha] ??= {};
  for (const k of ['comidas', 'series', 'estudio', 'habitos']) r[k] ??= {};
  const s = r.series[ejercicio] ??= { objetivo: { ...objetivo }, hechas: [] };
  s.objetivo ??= { ...objetivo };
  s.hechas ??= [];
  s.hechas.push({ kg: serie.kg, reps: serie.reps });
}

const claveObjetivo = o => o.series + '|' + o.reps + '|' + (o.peso || 0);

/* Lo tocado a mano solo vale para esa serie y ese objetivo; si no, se empieza de cero. */
export function edicionVigente(edicion, objetivo, indice) {
  const clave = claveObjetivo(objetivo);
  if (edicion && edicion.indice === indice && edicion.clave === clave) return edicion;
  return { indice, clave, objetivo: { ...objetivo } };
}

/* Textos de los campos de la serie: lo tocado o, si no, el objetivo. */
export function valoresSerie(edicion) {
  return {
    // sinPeso: aún no se sabe cuánto; el campo sale vacío para escribirlo.
    kg: edicion.kg ?? (edicion.objetivo.sinPeso ? '' : numero(edicion.objetivo.peso || 0)),
    reps: edicion.reps ?? String(edicion.objetivo.reps)
  };
}
