/* Agenda del día: plan y calendario en una sola línea de tiempo, «ahora / siguiente», elementos
   del día, racha y avisos compactos. Funciones puras: sin DOM. Las horas son "HH:MM". */
import { sumarDias, nombreDia } from './fechas.js';
import { diaDelPlan } from './plan.js';
import { comidasHechas, hayEntrenoHecho, cumpleHabito } from './cumplimiento.js';
import { entrenoReal } from './sesion.js';

export const DURACION_COMIDA = 30;
export const DURACION_GIMNASIO = 75;

const UMBRAL_DIA = 0.8;
const DIAS_RACHA = 60;
const FIN_DEL_DIA = 23 * 60 + 59;
// Orden de las áreas cuando empiezan a la vez, y de las comidas sin hora.
const ORDEN_AREA = { entreno: 0, estudio: 1, comida: 2, calendario: 3 };
const ORDEN_MOMENTO = ['desayuno', 'comida', 'merienda', 'snack', 'cena'];

const aMinutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const aHora = min => {
  const m = Math.min(Math.max(min, 0), FIN_DEL_DIA);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
const sumarMinutos = (hora, minutos) => aHora(aMinutos(hora) + minutos);
const registro = (datos, fecha) => datos.dias?.[fecha] || {};

/* ¿Cubre el evento alguna parte de ese día local? Con hora: se solapa [inicio, fin) con el día.
   De todo el día: inicio <= fecha < fin (fin exclusivo). */
export function cubreFecha(evento, fecha) {
  if (evento.todoElDia) {
    const inicio = evento.inicio.slice(0, 10);
    const fin = evento.fin ? evento.fin.slice(0, 10) : sumarDias(inicio, 1);
    return inicio <= fecha && fecha < fin;
  }
  const finEvento = evento.fin || evento.inicio;
  return evento.inicio < sumarDias(fecha, 1) + 'T00:00' && finEvento > fecha + 'T00:00';
}

function duracionEntreno(entreno) {
  if (entreno.duracion > 0) return entreno.duracion;
  if ((entreno.ejercicios || []).length === 0) {
    const cardio = (entreno.cardio || []).reduce((t, c) => t + (c.minutos || 0), 0);
    if (cardio > 0) return cardio;
  }
  return DURACION_GIMNASIO;
}

function detalleEntreno(entreno) {
  const n = (entreno.ejercicios || []).length;
  if (n > 0) return n + (n === 1 ? ' ejercicio' : ' ejercicios');
  const cardio = (entreno.cardio || []).reduce((t, c) => t + (c.minutos || 0), 0);
  return cardio > 0 ? cardio + ' min' : 'Cardio';
}

// Item del plan: con hora lleva inicio y fin; sin hora, null en ambos.
function itemPlan(clave, area, ref, hora, minutos, titulo, detalle, hecho) {
  return {
    clave, area, inicio: hora || null, fin: hora ? sumarMinutos(hora, minutos) : null,
    titulo, detalle, hecho, ref
  };
}

function itemEvento(evento, fecha) {
  const sigue = (evento.fin || evento.inicio).slice(0, 10) > fecha;
  const antes = evento.inicio.slice(0, 10) < fecha;
  return {
    clave: 'cal:' + evento.id, area: 'calendario',
    inicio: antes ? '00:00' : evento.inicio.slice(11, 16),
    fin: sigue ? '23:59' : (evento.fin || evento.inicio).slice(11, 16),
    titulo: evento.titulo, detalle: '', hecho: false, ref: evento
  };
}

const porInicio = (a, b) =>
  a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : ORDEN_AREA[a.area] - ORDEN_AREA[b.area];

/* { items, sinHora, todoElDia }: items con hora ordenados por inicio; sinHora son los del plan sin
   hora (comidas, estudio, entreno); todoElDia, los eventos de todo el día que cubren la fecha. */
export function construirAgenda(plan, datos, fecha, eventos = []) {
  const reg = registro(datos, fecha);
  const dia = plan ? diaDelPlan(plan, fecha)?.dia : null;
  const delPlan = [];

  const comidas = (dia?.comidas || [])
    .map((c, i) => ({ c, i }))
    .sort((a, b) => ORDEN_MOMENTO.indexOf(a.c.momento) - ORDEN_MOMENTO.indexOf(b.c.momento) || a.i - b.i);
  for (const { c } of comidas) {
    delPlan.push(itemPlan('comida:' + c.id, 'comida', c, c.hora, DURACION_COMIDA, c.nombre,
      c.kcal ? c.kcal + ' kcal' : c.momento, comidasHechas(reg, [c]) === 1));
  }
  for (const b of dia?.estudio || []) {
    delPlan.push(itemPlan('estudio:' + b.id, 'estudio', b, b.hora, b.minutos || 0, b.asignatura,
      (b.minutos || 0) + ' min' + (b.tipo ? ' · ' + b.tipo : ''), reg.estudio?.[b.id]?.hecho === true));
  }
  // Lo que se hizo de verdad o, si aún no se eligió nada, lo que propone el plan.
  const e = entrenoReal(plan, datos, fecha);
  if (e) {
    delPlan.push(itemPlan('entreno', 'entreno', e, e.hora, duracionEntreno(e), e.nombre || 'Entreno',
      detalleEntreno(e), hayEntrenoHecho(reg)));
  }

  const items = delPlan.filter(i => i.inicio);
  const delCalendario = eventos.filter(e => cubreFecha(e, fecha));
  for (const e of delCalendario) if (!e.todoElDia) items.push(itemEvento(e, fecha));
  items.sort(porInicio);

  // sinHora: comidas, luego estudio, luego entreno (ya vienen en ese orden).
  return {
    items,
    sinHora: delPlan.filter(i => !i.inicio),
    todoElDia: delCalendario.filter(e => e.todoElDia)
  };
}

/* Ahora: lo pendiente que cubre esa hora (inicio <= ahora < fin). Gana el plan sobre el calendario
   y, entre iguales, el que empezó más tarde. Siguiente: lo pendiente que empieza después de ahora
   o, si no queda nada con hora, lo primero pendiente sin hora. */
export function ahoraYSiguiente(agenda, ahoraHHMM) {
  const pendientes = agenda.items.filter(i => !i.hecho);
  const cubren = pendientes.filter(i => i.inicio <= ahoraHHMM && ahoraHHMM < i.fin);
  let ahora = null;
  for (const i of cubren) {
    const mejor = !ahora ||
      (i.area === 'calendario') < (ahora.area === 'calendario') ||
      ((i.area === 'calendario') === (ahora.area === 'calendario') && i.inicio >= ahora.inicio);
    if (mejor) ahora = i;
  }
  const siguiente = pendientes.find(i => i.inicio > ahoraHHMM) || agenda.sinHora.find(i => !i.hecho) || null;
  return { ahora, siguiente };
}

/* { hechos, total } con las reglas de «hecho» de cumplimiento.js. Cuenta elementos, no minutos:
   cada comida, cada bloque de estudio, el entreno (si hay) y cada hábito. Sin plan: 0 de 0. */
export function elementosDia(plan, datos, fecha) {
  const dia = plan ? diaDelPlan(plan, fecha)?.dia : null;
  if (!dia) return { hechos: 0, total: 0 };
  const reg = registro(datos, fecha);
  const comidas = dia.comidas || [];
  const estudio = dia.estudio || [];
  const habitos = plan.habitos || [];
  return {
    hechos: comidasHechas(reg, comidas) +
      estudio.filter(b => reg.estudio?.[b.id]?.hecho === true).length +
      (hayEntrenoHecho(reg) ? 1 : 0) +
      habitos.filter(h => cumpleHabito(h, reg.habitos?.[h.id])).length,
    total: comidas.length + estudio.length + (dia.entreno || hayEntrenoHecho(reg) ? 1 : 0) + habitos.length
  };
}

const cumplido = ({ hechos, total }) => total > 0 && hechos / total >= UMBRAL_DIA;

/* Días seguidos cumplidos (>= 80 % de los elementos). Hoy suma solo si ya llega al 80 % y, si no,
   no corta. Los días sin plan ni suman ni cortan. Mira hasta 60 días atrás. */
export function rachaDias(plan, datos, hoy) {
  let racha = cumplido(elementosDia(plan, datos, hoy)) ? 1 : 0;
  for (let i = 1; i <= DIAS_RACHA; i++) {
    const e = elementosDia(plan, datos, sumarDias(hoy, -i));
    if (e.total === 0) continue;
    if (!cumplido(e)) break;
    racha++;
  }
  return racha;
}

const PREFIJO_EXAMEN = 'examen:pronto:';

/* Junta las cuentas atrás de exámenes en un solo aviso «Próximas entregas» (con las fechas del
   plan, ordenadas) y separa el aviso principal (el primero de atención, o el primero) del resto. */
export function compactarAvisos(avisos, plan = null) {
  const cuentas = avisos.filter(a => a.id.startsWith(PREFIJO_EXAMEN));
  const otros = avisos.filter(a => !a.id.startsWith(PREFIJO_EXAMEN));

  let entregas = null;
  if (cuentas.length > 0) {
    const lista = cuentas.map(a => {
      const examen = (plan?.examenes || []).find(e => e.id === a.id.slice(PREFIJO_EXAMEN.length));
      const nombre = examen?.asignatura || a.titulo.split(':')[0];
      return { id: a.id, nombre, fecha: examen?.fecha || null };
    }).sort((a, b) => (a.fecha || '9') < (b.fecha || '9') ? -1 : (a.fecha || '9') > (b.fecha || '9') ? 1 : 0);
    entregas = {
      id: 'examen:proximas', robot: 'examenes', nivel: 'info', titulo: 'Próximas entregas',
      texto: lista.map(({ nombre, fecha }) =>
        fecha ? nombre + ' (' + nombreDia(fecha).slice(0, 3) + ' ' + Number(fecha.slice(8)) + ')' : nombre).join(', '),
      ids: lista.map(x => x.id),
      accion: { tipo: 'ir', pantalla: 'estudios' }
    };
  }

  const principal = otros.find(a => a.nivel === 'atencion') || otros[0] || null;
  return { principal, resto: otros.filter(a => a !== principal), entregas };
}

/* Etiqueta de un evento del calendario para la fila de «Semana»:
   'aviso' (ámbar) si el título empieza por Examen, Entrega o Vencimiento (gana aunque dure todo el día);
   'dia' (gris) si dura todo el día o es de un calendario de «Festivos»; si no, null. */
export function etiquetaEvento(evento) {
  const titulo = String(evento?.titulo || '').trim().toLowerCase();
  if (/^(examen|entrega|vencimiento)/.test(titulo)) return 'aviso';
  if (evento?.todoElDia === true || String(evento?.calendario || '').toLowerCase().includes('festivos')) return 'dia';
  return null;
}
