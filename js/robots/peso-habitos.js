/* Robot vigilante de peso y hábitos: ritmo de peso, estancamiento y rachas sin cumplir. */
import { sumarDias, lunesDe } from '../fechas.js';
import { diaDelPlan } from '../plan.js';

const UMBRAL_RITMO = 0.01;       // 1 % de cambio semanal de la media de 7 días
const UMBRAL_ESTANCADO = 0.2;    // kg de cambio en 3 semanas
const MARGEN_OBJETIVO = 0.5;     // kg: por debajo se considera que ya está en su objetivo
const DIAS_RACHA = 3;
const DIAS_BUSQUEDA = 7;

const num = x => String(x).replace('.', ',');
const ARTICULO = { desayuno: 'el desayuno', comida: 'la comida', merienda: 'la merienda', cena: 'la cena', snack: 'el snack' };

/* Media de los pesos de [fecha−6, fecha], o null si hay menos de 3. */
export function media7(datos, fecha) {
  const pesos = [];
  for (let i = 0; i < 7; i++) {
    const p = datos.dias?.[sumarDias(fecha, -i)]?.peso;
    if (typeof p === 'number' && Number.isFinite(p)) pesos.push(p);
  }
  return pesos.length < 3 ? null : pesos.reduce((s, p) => s + p, 0) / pesos.length;
}

function avisosPeso(plan, datos, hoy) {
  const avisos = [];
  const actual = media7(datos, hoy);
  if (actual === null) return avisos;
  const semana = lunesDe(hoy);

  const hace7 = media7(datos, sumarDias(hoy, -7));
  if (hace7 !== null) {
    const r = (actual - hace7) / hace7;
    if (Math.abs(r) > UMBRAL_RITMO) {
      const baja = r < 0;
      const pct = num((Math.abs(r) * 100).toFixed(1)) + ' %';
      avisos.push({
        id: `peso:ritmo:${semana}`, robot: 'peso-habitos', nivel: 'atencion',
        titulo: baja ? 'El peso baja deprisa' : 'El peso sube deprisa',
        texto: baja
          ? `Vas más rápido de lo sano (−${pct} esta semana). Subamos un poco la comida`
          : `Vas subiendo más rápido de lo previsto (+${pct} esta semana). Ajustemos un poco la comida`
      });
    }
  }

  const hace21 = media7(datos, sumarDias(hoy, -21));
  const objetivo = plan.objetivos?.pesoObjetivo;
  if (hace21 !== null && typeof objetivo === 'number' &&
      Math.abs(actual - hace21) < UMBRAL_ESTANCADO && Math.abs(actual - objetivo) > MARGEN_OBJETIVO) {
    avisos.push({
      id: `peso:estancado:${semana}`, robot: 'peso-habitos', nivel: 'info',
      titulo: 'El peso se ha quedado quieto',
      texto: `Llevas tres semanas con el peso casi igual (${num(actual.toFixed(1))} kg) y el objetivo es ${num(objetivo)} kg. ` +
        'Es normal que haya mesetas: coméntalo con el entrenador en el resumen'
    });
  }
  return avisos;
}

// Los 3 días anteriores a hoy con registro, mirando como mucho 7 días atrás. [] si hay menos de 3.
function diasConRegistro(datos, hoy) {
  const fechas = [];
  for (let i = 1; i <= DIAS_BUSQUEDA && fechas.length < DIAS_RACHA; i++) {
    const f = sumarDias(hoy, -i);
    if (datos.dias?.[f]) fechas.push(f);
  }
  return fechas.length === DIAS_RACHA ? fechas : [];
}

const incumple = (habito, valor) =>
  habito.tipo === 'cantidad' ? typeof valor !== 'number' || valor < habito.meta : valor !== true;

function avisosHabitos(plan, datos, hoy, fechas) {
  const avisos = [];
  for (const h of plan.habitos || []) {
    if (!fechas.every(f => incumple(h, datos.dias[f].habitos?.[h.id]))) continue;
    const texto = h.tipo === 'cantidad'
      ? `Llevas 3 días sin llegar a ${num(h.meta)}${h.unidad ? ' ' + h.unidad : ''} de ${h.nombre.toLowerCase()}. Un recordatorio a la vista puede ayudar`
      : `Llevas 3 días sin marcar «${h.nombre}». ¿Probamos a hacerlo hoy a una hora fija?`;
    avisos.push({
      id: `habito:${h.id}:${hoy}`, robot: 'peso-habitos', nivel: 'info',
      titulo: `${h.nombre}: retomar el hábito`, texto
    });
  }
  return avisos;
}

// Momentos en los que, un día, alguna comida registrada se saltó o se cambió.
function momentosFallidos(plan, datos, fecha) {
  const comidas = diaDelPlan(plan, fecha)?.dia.comidas || [];
  const fallidos = new Set();
  for (const c of comidas) {
    const estado = datos.dias[fecha].comidas?.[c.id]?.estado;
    if (estado === 'saltada' || estado === 'cambiada') fallidos.add(c.momento);
  }
  return fallidos;
}

function avisosComidas(plan, datos, hoy, fechas) {
  const porDia = fechas.map(f => momentosFallidos(plan, datos, f));
  return [...porDia[0]].filter(m => porDia.every(s => s.has(m))).map(momento => ({
    id: `comida:${momento}:${hoy}`, robot: 'peso-habitos', nivel: 'info',
    titulo: `${momento[0].toUpperCase() + momento.slice(1)}: ajustar el plan`,
    texto: `Llevas 3 días sin seguir el plan en ${ARTICULO[momento] || momento}. ` +
      'Si no te encaja, coméntalo en el resumen y lo adaptamos'
  }));
}

export function robotPesoHabitos(plan, datos, hoy) {
  const fechas = diasConRegistro(datos, hoy);
  return [
    ...avisosPeso(plan, datos, hoy),
    ...(fechas.length ? avisosHabitos(plan, datos, hoy, fechas) : []),
    ...(fechas.length ? avisosComidas(plan, datos, hoy, fechas) : [])
  ];
}
