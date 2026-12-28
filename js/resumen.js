/* Resumen semanal en texto plano para pegar en el chat con el entrenador («Copiar para Claude»).
   Función pura: lleva datos crudos, no solo porcentajes. */
import { sumarDias, nombreDia, fechaLarga } from './fechas.js';
import { diaDelPlan, pesoObjetivoEfectivo } from './plan.js';
import { todosLosAvisos } from './robots/index.js';
import { media7 } from './robots/peso-habitos.js';
import { estadoExamenes } from './robots/examenes.js';
import { cumplimientoFechas, minutosHechos } from './cumplimiento.js';
import { entrenoReal } from './sesion.js';
import { progresoSemana } from './objetivo.js';
import { AREAS_TAREA, listaTareas } from './tareas.js';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Número con coma decimal y sin ",0" final.
const num = (x, decimales = 2) => String(Number(x.toFixed(decimales))).replace('.', ',');
const esNumero = x => typeof x === 'number' && Number.isFinite(x);
const numODash = x => (esNumero(x) ? num(x) : '—');
const positivo = x => esNumero(x) && x > 0;
const dia3 = fecha => nombreDia(fecha).slice(0, 3);
const diaDelMes = fecha => Number(fecha.slice(8));
const mesDe = fecha => MESES[Number(fecha.slice(5, 7)) - 1];
const pct = (a, b) => (b > 0 ? ` (${Math.round(a / b * 100)} %)` : '');

function duracion(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return m + ' min';
  return m === 0 ? h + ' h' : h + ' h ' + m;
}

function cabecera(inicio, hoy) {
  const domingo = sumarDias(inicio, 6);
  const rango = mesDe(inicio) === mesDe(domingo)
    ? `del ${diaDelMes(inicio)} al ${diaDelMes(domingo)} de ${mesDe(domingo)}`
    : `del ${diaDelMes(inicio)} de ${mesDe(inicio)} al ${diaDelMes(domingo)} de ${mesDe(domingo)}`;
  const hasta = hoy < domingo ? ` (hasta el ${nombreDia(hoy)} ${diaDelMes(hoy)})` : '';
  return `RESUMEN APP DIARIO · semana ${rango}${hasta}`;
}

const registro = (datos, fecha) => datos.dias?.[fecha] || {};

function seccionPeso(datos, fechas) {
  const porDia = fechas.map(f => `${dia3(f)} ${numODash(registro(datos, f).peso)}`).join(' · ');
  const ultimo = fechas[fechas.length - 1];
  const m = media7(datos, ultimo), previa = media7(datos, sumarDias(ultimo, -7));
  return `${porDia} | media 7 días: ${m === null ? '—' : num(m, 1)} (semana anterior: ${previa === null ? '—' : num(previa, 1)})`;
}

function seccionCumplimiento(plan, datos, fechas) {
  const { comidas, entreno, estudio, habitos } = cumplimientoFechas(plan, datos, fechas);
  return `Comidas ${comidas.hecho}/${comidas.plan}${pct(comidas.hecho, comidas.plan)} · ` +
    `Entreno ${entreno.hecho}/${entreno.plan} sesiones · ` +
    (estudio.plan ? `Estudio ${duracion(estudio.hecho)} de ${duracion(estudio.plan)}${pct(estudio.hecho, estudio.plan)} · ` : '') +
    `Hábitos ${habitos.hecho}/${habitos.plan}${pct(habitos.hecho, habitos.plan)}`;
}

function seccionComidas(plan, datos, fechas) {
  const lineas = [];
  for (const f of fechas) {
    for (const c of diaDelPlan(plan, f)?.dia.comidas || []) {
      const r = registro(datos, f).comidas?.[c.id];
      if (r?.estado !== 'saltada' && r?.estado !== 'cambiada') continue;
      lineas.push(`${dia3(f)} ${c.momento}: ${r.estado}${r.nota ? ` — «${r.nota}»` : ''}`);
    }
  }
  return lineas.length ? lineas : ['(ninguna)'];
}

function seccionEntreno(plan, datos, fechas) {
  const ejercicios = new Map(); // clave -> { plan, dias: [{ fecha, hechas }] } en orden de aparición
  const cardio = [];
  for (const f of fechas) {
    const entreno = entrenoReal(plan, datos, f); // lo hecho o, si no eligió nada, lo previsto
    if (!entreno) continue;
    const reg = registro(datos, f);
    for (const e of entreno.ejercicios || []) {
      if (!ejercicios.has(e.ejercicio)) {
        const objetivo = reg.series?.[e.ejercicio]?.objetivo ||
          { series: e.series, reps: e.reps, peso: pesoObjetivoEfectivo(plan, e, datos.ajustesEntreno) };
        ejercicios.set(e.ejercicio, { objetivo, dias: [] });
      }
      ejercicios.get(e.ejercicio).dias.push({ fecha: f, hechas: reg.series?.[e.ejercicio]?.hechas || [] });
    }
    for (const c of entreno.cardio || []) {
      const medida = [positivo(c.minutos) ? num(c.minutos) + ' min' : '', positivo(c.km) ? num(c.km) + ' km' : ''].filter(Boolean).join(' · ');
      cardio.push(`Cardio ${c.nombre}${medida ? ' ' + medida : ''} — ${dia3(f)}: ${c.real || reg.entrenoHecho === true ? 'hecho' : 'sin apuntar'}`);
    }
  }
  const lineas = [];
  const p = progresoSemana(plan, datos, fechas.at(-1));
  if (!p.sinMeta) {
    lineas.push(`Objetivo semanal: gimnasio ${p.gimnasio.hechas}/${p.gimnasio.meta} · carrera ${p.carrera.hechas}/${p.carrera.meta}` +
      (p.minimas.usadas ? ` · mínimas ${p.minimas.usadas}` : '') + (p.enfermos ? ` · días enfermo ${p.enfermos}` : ''));
  }
  for (const [clave, { objetivo, dias }] of ejercicios) {
    const nombre = plan.ejercicios?.[clave]?.nombre || clave;
    const sesiones = dias.map(({ fecha, hechas }) => `${dia3(fecha)}: ` +
      (hechas.length ? hechas.map(s => `${numODash(s.kg)}×${s.reps}`).join(', ') : 'sin apuntar')).join(' · ');
    // Sin peso (ejercicio con el propio cuerpo) no se escribe «@ … kg», como en la pantalla.
    const peso = positivo(objetivo.peso) ? ` @ ${num(objetivo.peso)} kg` : '';
    lineas.push(`${nombre} — plan ${objetivo.series}×${objetivo.reps}${peso} — ${sesiones}`);
  }
  lineas.push(...cardio);
  return lineas.length ? lineas : ['(sin entreno esta semana)'];
}

function seccionEstudio(plan, datos, fechas, hoy) {
  const porAsignatura = new Map();
  for (const f of fechas) {
    for (const b of diaDelPlan(plan, f)?.dia.estudio || []) {
      const a = porAsignatura.get(b.asignatura) || { plan: 0, hechos: 0 };
      a.plan += b.minutos || 0;
      a.hechos += minutosHechos(registro(datos, f), b);
      porAsignatura.set(b.asignatura, a);
    }
  }
  if (porAsignatura.size === 0) return ['(sin estudio esta semana)'];
  const examenes = estadoExamenes(plan, datos, hoy);
  return [...porAsignatura].map(([asignatura, a]) => {
    const temas = examenes.filter(e => e.examen.asignatura === asignatura)
      .flatMap(e => e.temas).map(({ tema, estudiado, vencido }) => {
        if (estudiado) return `${tema.nombre} ✓`;
        const limite = `${diaDelMes(tema.limite)} ${MESES_CORTOS[Number(tema.limite.slice(5, 7)) - 1]}`;
        return `${tema.nombre} (límite ${limite}) ${vencido ? 'vencido' : 'pendiente'}`;
      });
    return `${asignatura}: ${duracion(a.hechos)} de ${duracion(a.plan)}` + (temas.length ? ' · temas: ' + temas.join(', ') : '');
  });
}

/* Las tareas que puso el usuario: las que marcó esa semana y las que siguen abiertas. */
function seccionTareas(datos, fechas) {
  const corta = f => `${diaDelMes(f)} ${MESES_CORTOS[Number(f.slice(5, 7)) - 1]}`;
  const ultimo = fechas.at(-1);
  const lineas = [];
  for (const t of listaTareas(datos)) {
    if (t.hecha ? t.hecha < fechas[0] : t.creada > ultimo) continue;
    const hecha = t.hecha && t.hecha <= ultimo;
    lineas.push(`${hecha ? '✓' : '·'} ${t.nombre} [${AREAS_TAREA[t.area]}] — ` + (hecha ? `hecha ${dia3(t.hecha)}`
      : ['pendiente', t.creada ? `desde el ${corta(t.creada)}` : null].filter(Boolean).join(' ')) + (t.limite ? ` · plazo ${corta(t.limite)}` : ''));
  }
  return lineas.length ? lineas : ['(ninguna)'];
}

function seccionHabitos(plan, datos, fechas) {
  const habitos = plan.habitos || [];
  if (!habitos.length) return ['(sin hábitos)'];
  return habitos.map(h => {
    const valores = fechas.map(f => {
      const v = registro(datos, f).habitos?.[h.id];
      const texto = h.tipo === 'cantidad' ? numODash(v) : v === true ? 'sí' : v === false ? 'no' : '—';
      return `${dia3(f)} ${texto}`;
    }).join(', ');
    const meta = h.tipo === 'cantidad' ? ` (meta ${num(h.meta)}${h.unidad ? ' ' + h.unidad : ''})` : '';
    return `${h.nombre}${meta}: ${valores}`;
  });
}

function seccionEnergia(datos, fechas) {
  const niveles = fechas.map(f => registro(datos, f).energia).filter(e => typeof e === 'number');
  const media = niveles.length ? num(niveles.reduce((s, e) => s + e, 0) / niveles.length, 1) : '—';
  const notas = fechas.filter(f => registro(datos, f).nota).map(f => ` · ${dia3(f)}: «${registro(datos, f).nota}»`);
  return `media ${media}/5${notas.join('')}`;
}

function seccionAvisos(plan, datos, hoy) {
  const marca = id => {
    const estado = datos.resueltos?.[id]?.estado;
    return estado === 'hecho' ? '[hecho]' : estado === 'manana' ? '[mañana]' : '[pendiente]';
  };
  const avisos = todosLosAvisos(plan, datos, hoy);
  return avisos.length ? avisos.map(a => `${marca(a.id)} ${a.titulo}`) : ['(ninguno)'];
}

export function generarResumen(plan, datos, inicioSemana, hoy, comentarios) {
  const domingo = sumarDias(inicioSemana, 6);
  const ultimo = hoy < domingo ? hoy : domingo;
  const fechas = [];
  for (let f = inicioSemana; f <= ultimo; f = sumarDias(f, 1)) fechas.push(f);

  const bloque = (titulo, lineas) => [`== ${titulo} ==`, ...(Array.isArray(lineas) ? lineas : [lineas])];
  return [
    cabecera(inicioSemana, hoy),
    ...bloque('Peso', seccionPeso(datos, fechas)),
    ...bloque('Cumplimiento', seccionCumplimiento(plan, datos, fechas)),
    ...bloque('Comidas saltadas o cambiadas', seccionComidas(plan, datos, fechas)),
    ...bloque('Entreno', seccionEntreno(plan, datos, fechas)),
    ...bloque('Estudio', seccionEstudio(plan, datos, fechas, hoy)),
    ...bloque('Tareas', seccionTareas(datos, fechas)),
    ...bloque('Hábitos', seccionHabitos(plan, datos, fechas)),
    ...bloque('Energía y notas', seccionEnergia(datos, fechas)),
    ...bloque('Avisos de los robots', seccionAvisos(plan, datos, hoy)),
    ...bloque('Comentarios para el entrenador', (comentarios || '').trim() || '(ninguno)')
  ].join('\n');
}
