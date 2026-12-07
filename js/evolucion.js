/* Series para las gráficas de «Progreso»: peso con su media de 7 días y máximo kg por sesión. Puras. */
import { sumarDias, diasEntre } from './fechas.js';
import { media7 } from './robots/peso-habitos.js';
import { numero } from './formato.js';

const DIAS_PESO = 90;

/* { diarios: [{ x, y }], medias: [{ x, y|null }] } de los últimos 90 días hasta hoy.
   La media se calcula cada día entre el primer y el último peso; null si hay menos de 3. */
export function seriePeso(datos, hoy) {
  const desde = sumarDias(hoy, -(DIAS_PESO - 1));
  const diarios = Object.keys(datos.dias || {})
    .filter(f => f >= desde && f <= hoy && typeof datos.dias[f].peso === 'number')
    .sort()
    .map(f => ({ x: f, y: datos.dias[f].peso }));
  const medias = [];
  if (diarios.length) {
    for (let f = diarios[0].x; f <= diarios.at(-1).x; f = sumarDias(f, 1)) medias.push({ x: f, y: media7(datos, f) });
  }
  return { diarios, medias };
}

/* Máximo kg de cada sesión (días hasta hoy con alguna serie apuntada) de un ejercicio. */
export function serieEjercicio(datos, ejercicio, hoy) {
  return Object.keys(datos.dias || {})
    .filter(f => f <= hoy && datos.dias[f].series?.[ejercicio]?.hechas?.length > 0)
    .sort()
    .map(f => ({ x: f, y: Math.max(...datos.dias[f].series[ejercicio].hechas.map(s => s.kg || 0)) }));
}

/* Ejercicios con alguna serie apuntada hasta hoy: [{ clave, nombre }] por nombre. */
export function ejerciciosConSeries(plan, datos, hoy) {
  const claves = new Set();
  for (const [f, reg] of Object.entries(datos.dias || {})) {
    if (f > hoy) continue;
    for (const [clave, s] of Object.entries(reg.series || {})) if (s?.hechas?.length) claves.add(clave);
  }
  return [...claves]
    .map(clave => ({ clave, nombre: plan?.ejercicios?.[clave]?.nombre ?? clave }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/* "Peso: 78,4 → 77,9 kg en 10 días" (días contados de principio a fin) o "… en 5 sesiones". */
export function textoEvolucion(nombre, puntos, unidad, contar = 'dias') {
  if (!puntos.length) return nombre + ': sin datos';
  const primero = puntos[0], ultimo = puntos.at(-1);
  if (puntos.length === 1) return `${nombre}: ${numero(primero.y)} ${unidad} (un solo registro)`;
  const cuantos = contar === 'sesiones' ? puntos.length : diasEntre(primero.x, ultimo.x) + 1;
  const palabra = contar === 'sesiones' ? 'sesiones' : 'días';
  return `${nombre}: ${numero(primero.y)} → ${numero(ultimo.y)} ${unidad} en ${cuantos} ${palabra}`;
}
