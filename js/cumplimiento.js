/* Cumplimiento: lo hecho frente a lo planificado, por área. Las mismas reglas para el resumen
   «Copiar para Claude», la pantalla «Semana» y las barras de «Progreso». Funciones puras. */
import { sumarDias, lunesDe } from './fechas.js';
import { diaDelPlan } from './plan.js';
import { numero } from './formato.js';
import { cardioDe, totalSeries } from './sesion.js';

const AREAS = ['comidas', 'entreno', 'estudio', 'habitos'];
const registro = (datos, fecha) => datos.dias?.[fecha] || {};
const vacio = () => Object.fromEntries(AREAS.map(a => [a, { hecho: 0, plan: 0 }]));

/* Hay entreno si se apuntó alguna serie, una actividad o la marca «Hecho» (solo cardio), sea o no
   lo que proponía el plan ese día. */
export const hayEntrenoHecho = reg =>
  reg.entrenoHecho === true || totalSeries(reg) > 0 || cardioDe(reg).length > 0;

/* Comidas de una lista marcadas «hecha» (las saltadas o cambiadas no cuentan). */
export const comidasHechas = (reg, comidas) =>
  comidas.filter(c => reg.comidas?.[c.id]?.estado === 'hecha').length;

/* Misma regla que el robot de peso y hábitos. */
export const cumpleHabito = (habito, valor) =>
  habito.tipo === 'cantidad' ? typeof valor === 'number' && valor >= habito.meta : valor === true;

/* Minutos de un bloque de estudio marcado como hecho (los apuntados o, si no, los del plan). */
export function minutosHechos(reg, bloque) {
  const r = reg.estudio?.[bloque.id];
  if (r?.hecho !== true) return 0;
  return typeof r.minutos === 'number' ? r.minutos : (bloque.minutos || 0);
}

/* { conPlan, comidas, entreno, estudio, habitos }, cada área { hecho, plan }.
   Entreno: 1 sesión planificada o 0, y hecho aunque ese día no tocara (en la semana se compensa);
   estudio en minutos. */
export function cumplimientoDia(plan, datos, fecha) {
  const reg = registro(datos, fecha);
  const d = plan ? diaDelPlan(plan, fecha)?.dia : null;
  const c = { conPlan: !!d, ...vacio() };
  c.comidas.plan = (d?.comidas || []).length;
  c.comidas.hecho = comidasHechas(reg, d?.comidas || []);
  if (d?.entreno) c.entreno.plan = 1;
  if (hayEntrenoHecho(reg)) c.entreno.hecho = 1;
  for (const b of d?.estudio || []) {
    c.estudio.plan += b.minutos || 0;
    c.estudio.hecho += minutosHechos(reg, b);
  }
  for (const h of plan?.habitos || []) {
    c.habitos.plan++;
    if (cumpleHabito(h, reg.habitos?.[h.id])) c.habitos.hecho++;
  }
  return c;
}

/* Suma de varios días: { comidas, entreno, estudio, habitos }. */
export function cumplimientoFechas(plan, datos, fechas) {
  const total = vacio();
  for (const f of fechas) {
    const c = cumplimientoDia(plan, datos, f);
    for (const a of AREAS) {
      total[a].hecho += c[a].hecho;
      total[a].plan += c[a].plan;
    }
  }
  return total;
}

/* Las n últimas semanas (la actual solo hasta hoy), de la más antigua a la actual.
   conPlan: false si ningún día de esa semana estaba en el plan. */
export function cumplimientoSemanas(plan, datos, hoy, n = 8) {
  const salida = [];
  for (let k = n - 1; k >= 0; k--) {
    const inicio = sumarDias(lunesDe(hoy), -7 * k);
    const fechas = [];
    for (let i = 0; i < 7 && sumarDias(inicio, i) <= hoy; i++) fechas.push(sumarDias(inicio, i));
    const conPlan = fechas.some(f => plan && diaDelPlan(plan, f));
    salida.push({ inicio, conPlan, ...cumplimientoFechas(plan, datos, fechas) });
  }
  return salida;
}

/* Porcentaje entero de un área, o null si no había nada planificado. */
export function porcentaje({ hecho, plan }) {
  return plan > 0 ? Math.min(100, Math.round(hecho / plan * 100)) : null;
}

/* Una línea por día para «Semana»: "4/5 comidas · entreno ✓ · 90/120 min · 3/4 hábitos".
   De un día futuro solo se dice lo planificado. */
export function textoDia(c, futuro) {
  const partes = [];
  if (!c.conPlan) partes.push('sin plan');
  if (c.comidas.plan) partes.push(futuro ? c.comidas.plan + ' comidas' : c.comidas.hecho + '/' + c.comidas.plan + ' comidas');
  if (c.conPlan || c.entreno.hecho) partes.push(c.entreno.hecho ? 'entreno ✓' : !c.entreno.plan ? 'descanso' : futuro ? 'entreno' : 'entreno pendiente');
  if (c.estudio.plan) partes.push(futuro ? numero(c.estudio.plan) + ' min' : numero(c.estudio.hecho) + '/' + numero(c.estudio.plan) + ' min');
  if (c.habitos.plan && !futuro) partes.push(c.habitos.hecho + '/' + c.habitos.plan + ' hábitos');
  return partes.join(' · ');
}
