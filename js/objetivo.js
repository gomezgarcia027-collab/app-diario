/* El objetivo de la semana (sesiones, en los días que se quiera), qué tocaría hoy, la racha de
   semanas y el camino hasta el peso objetivo. Funciones puras: sin DOM. */
import { sumarDias, lunesDe, diasEntre } from './fechas.js';
import { diaDelPlan } from './plan.js';
import { media7 } from './robots/peso-habitos.js';
import { catalogo } from './ejercicios.js';
import { cardioDe, grupoDe, grupoHecho, totalSeries } from './sesion.js';

export const SERIES = { completa: 10, minima: 3 };
export const MINUTOS = { completa: 20, minima: 10 };
const MINIMOS_POR_SEMANA = 1;
const TIPOS = ['gimnasio', 'carrera'];
const registro = (datos, fecha) => datos.dias?.[fecha] || {};
const semanaDe = fecha => Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(fecha), i));
const nivel = (valor, { completa, minima }) => (valor >= completa ? 'completa' : valor >= minima ? 'minima' : null);

/* { gimnasio, carrera }: 'completa', 'minima' o null. Los días anteriores a esta versión (series sin
   sesión propia, o «Hecho» en una carrera del plan) cuentan como entonces: hechos. */
export function clasificarDia(plan, datos, fecha) {
  const reg = registro(datos, fecha);
  const series = totalSeries(reg);
  const cardio = cardioDe(reg);
  const total = cardio.filter(c => c.tipo !== 'andar').reduce((t, c) => t + c.minutos, 0);
  const andando = cardio.filter(c => c.tipo === 'andar').reduce((t, c) => t + c.minutos, 0);
  const delPlan = plan ? diaDelPlan(plan, fecha)?.dia.entreno : null;
  const carreraMarcada = reg.entrenoHecho === true && delPlan && !delPlan.ejercicios?.length;
  return {
    gimnasio: !reg.sesion && series > 0 ? 'completa' : nivel(series, SERIES),
    // Andar vale como mínimo, nunca como carrera completa.
    carrera: carreraMarcada ? 'completa' : nivel(total, MINUTOS) || (total + andando >= MINUTOS.minima ? 'minima' : null)
  };
}

/* Sesiones que propone el plan esa semana, en orden: [{ origen, tipo, grupo, entreno }]. */
export function sesionesPlan(plan, fecha, cat) {
  if (!plan) return [];
  return semanaDe(fecha).flatMap(f => {
    const e = diaDelPlan(plan, f)?.dia.entreno;
    if (!e) return [];
    if (e.ejercicios?.length) return [{ origen: f, tipo: 'gimnasio', grupo: grupoDe(e.ejercicios, cat), entreno: e }];
    return e.cardio?.length ? [{ origen: f, tipo: 'carrera', grupo: 'cardio', entreno: e }] : [];
  });
}

/* Objetivo de la semana: el que fija el plan o, si no lo trae, sus sesiones. */
export function metaSemana(plan, fecha) {
  const delPlan = sesionesPlan(plan, fecha, {});
  const inicio = semanaDe(fecha).map(f => (plan ? diaDelPlan(plan, f)?.semanaInicio : null)).find(Boolean);
  const o = plan?.semanas?.find(s => s.inicio === inicio)?.objetivo || {};
  const contar = tipo => delPlan.filter(s => s.tipo === tipo).length;
  return {
    gimnasio: o.gimnasio ?? contar('gimnasio'), carrera: o.carrera ?? contar('carrera'),
    minimos: o.minimos ?? MINIMOS_POR_SEMANA
  };
}

/* Cómo va la semana de esa fecha, contando hasta ese día:
   { gimnasio: { meta, hechas }, carrera: { meta, hechas }, minimas: { usadas, tope }, enfermos,
     sinMeta, faltan, dias, cumplida, aviso: null | 'justo' | 'imposible' }. */
export function progresoSemana(plan, datos, fecha) {
  const { minimos, ...original } = metaSemana(plan, fecha);
  const meta = { ...original };
  const hechas = { gimnasio: 0, carrera: 0 };
  const fechas = semanaDe(fecha);
  let usadas = 0, enfermos = 0;
  for (const f of fechas.filter(f => f <= fecha)) {
    const dia = clasificarDia(plan, datos, f);
    for (const t of TIPOS) {
      if (dia[t] === 'completa') hechas[t]++;
      else if (dia[t] === 'minima' && usadas < minimos) { hechas[t]++; usadas++; }
    }
    if (registro(datos, f).enfermo === true) enfermos++;
  }
  // Cada día enfermo quita una sesión: la del tipo que más falte.
  for (let i = 0; i < enfermos; i++) {
    const t = meta.carrera - hechas.carrera > meta.gimnasio - hechas.gimnasio ? 'carrera' : 'gimnasio';
    if (meta[t] > hechas[t]) meta[t]--;
  }
  const falta = t => Math.max(0, meta[t] - hechas[t]);
  const faltan = falta('gimnasio') + falta('carrera');
  // Días en los que aún cabe cada tipo (hoy, si no se ha hecho ya ni se está enfermo).
  const hoy = clasificarDia(plan, datos, fecha);
  const siguientes = fechas.filter(f => f > fecha).length;
  const caben = t => siguientes + (!hoy[t] && registro(datos, fecha).enfermo !== true ? 1 : 0);
  const dias = Math.max(caben('gimnasio'), caben('carrera'));
  const sinMeta = original.gimnasio + original.carrera === 0;
  return {
    gimnasio: { meta: meta.gimnasio, hechas: hechas.gimnasio },
    carrera: { meta: meta.carrera, hechas: hechas.carrera },
    minimas: { usadas, tope: minimos }, enfermos, sinMeta, faltan, dias,
    cumplida: !sinMeta && faltan === 0,
    aviso: faltan === 0 ? null
      : TIPOS.some(t => falta(t) > caben(t)) ? 'imposible' : faltan >= dias ? 'justo' : null
  };
}

/* Qué tocaría hoy: { tipo: 'gimnasio' | 'carrera', grupo, origen, entreno } o
   { tipo: 'descanso', motivo: 'enfermo' | 'hecho' | 'cumplida' | 'sin-plan' }. */
export function propuesta(plan, datos, hoy) {
  const cat = catalogo(plan, datos);
  const progreso = progresoSemana(plan, datos, hoy);
  if (registro(datos, hoy).enfermo === true) return { tipo: 'descanso', motivo: 'enfermo' };
  const deHoy = clasificarDia(plan, datos, hoy);
  if (deHoy.gimnasio || deHoy.carrera) return { tipo: 'descanso', motivo: 'hecho' };
  if (progreso.sinMeta) return { tipo: 'descanso', motivo: 'sin-plan' };
  if (!progreso.faltan) return { tipo: 'descanso', motivo: 'cumplida' };

  // Cada sesión hecha tacha la suya del plan: la de la que partió o la primera del mismo grupo.
  const pendientes = sesionesPlan(plan, hoy, cat);
  const tachar = (tipo, grupo, origen) => {
    let i = pendientes.findIndex(s => s.tipo === tipo && s.origen === origen && s.grupo === grupo);
    if (i < 0) i = pendientes.findIndex(s => s.tipo === tipo && s.grupo === grupo);
    if (i >= 0) pendientes.splice(i, 1);
  };
  for (const f of semanaDe(hoy).filter(f => f < hoy)) {
    const reg = registro(datos, f);
    const dia = clasificarDia(plan, datos, f);
    if (dia.gimnasio) tachar('gimnasio', grupoHecho(datos, f, cat), reg.sesion?.origen ?? f);
    if (dia.carrera) tachar('carrera', 'cardio', cardioDe(reg).find(c => c.origen)?.origen ?? f);
  }
  // Nunca más de las que faltan para el objetivo.
  const quedan = { gimnasio: progreso.gimnasio.meta - progreso.gimnasio.hechas, carrera: progreso.carrera.meta - progreso.carrera.hechas };
  const candidatas = pendientes.filter(s => quedan[s.tipo]-- > 0);
  const ayer = grupoHecho(datos, sumarDias(hoy, -1), cat);
  if (!candidatas.length) {
    // El objetivo pide más sesiones de las que detalla el plan.
    const grupo = ayer === 'superior' ? 'inferior' : 'superior';
    return progreso.gimnasio.meta > progreso.gimnasio.hechas
      ? { tipo: 'gimnasio', grupo, origen: null, entreno: null }
      : { tipo: 'carrera', grupo: 'cardio', origen: null, entreno: null };
  }
  const primera = candidatas[0];
  if (primera.tipo === 'gimnasio' && primera.grupo === ayer) {
    return candidatas.find(s => s.grupo !== ayer) || primera;
  }
  return primera;
}

/* Semanas seguidas con el objetivo cumplido. La actual solo suma si ya lo está y nunca corta;
   una semana entera de baja por enfermedad ni suma ni corta. */
export function rachaSemanas(plan, datos, hoy) {
  const primera = (plan?.semanas || []).map(s => s.inicio).sort()[0];
  if (!primera) return 0;
  let racha = progresoSemana(plan, datos, hoy).cumplida ? 1 : 0;
  for (let f = sumarDias(lunesDe(hoy), -1); f >= primera; f = sumarDias(f, -7)) {
    const p = progresoSemana(plan, datos, f);
    if (p.sinMeta || p.gimnasio.meta + p.carrera.meta === 0) continue;
    if (!p.cumplida) break;
    racha++;
  }
  return racha;
}

/* Días seguidos marcados como enfermo hasta hoy. */
export function diasEnfermo(datos, hoy) {
  let n = 0;
  while (registro(datos, sumarDias(hoy, -n)).enfermo === true) n++;
  return n;
}

/* Camino hasta el peso objetivo, o null si el plan no lo trae:
   { inicial, meta, actual, avance, falta, fraccion, semanas }. actual es la media de 7 días o, si hay
   pocos pesos, el último; avance puede ser negativo. Sin pesos apuntados, actual es null. */
export function resumenPeso(plan, datos, hoy) {
  const o = plan?.objetivos;
  if (!(o?.pesoObjetivo > 0)) return null;
  const fechas = Object.keys(datos.dias || {}).filter(f => f <= hoy && typeof datos.dias[f].peso === 'number').sort();
  const ultimo = fechas.length ? datos.dias[fechas.at(-1)].peso : null;
  const actual = media7(datos, hoy) ?? ultimo;
  const inicial = o.pesoInicial > 0 ? o.pesoInicial : fechas.length ? datos.dias[fechas[0]].peso : null;
  const semanas = o.fechaObjetivo ? Math.max(0, Math.ceil(diasEntre(hoy, o.fechaObjetivo) / 7)) : null;
  const base = { inicial, meta: o.pesoObjetivo, actual, semanas };
  if (actual === null || inicial === null) return { ...base, avance: null, falta: null, fraccion: 0 };
  const redondo = x => Math.round(x * 10) / 10;
  const signo = o.pesoObjetivo <= inicial ? 1 : -1;
  const total = Math.abs(inicial - o.pesoObjetivo);
  const avance = signo * (inicial - actual);
  return {
    ...base, avance: redondo(avance), falta: Math.max(0, redondo(signo * (actual - o.pesoObjetivo))),
    fraccion: total > 0 ? Math.min(1, Math.max(0, avance / total)) : 1
  };
}
