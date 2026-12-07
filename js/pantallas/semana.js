/* Pantalla «Semana»: los siete días con barras por área y etiquetas del calendario. Tocar un día
   despliega debajo las mismas tarjetas de «Tu día», que guardan solo en ese día. */
import { el } from '../ui.js';
import { lunesDe, sumarDias, nombreDia } from '../fechas.js';
import { diaDelPlan } from '../plan.js';
import { cumplimientoDia, textoDia } from '../cumplimiento.js';
import { eventosDelDia } from '../calendario.js';
import { etiquetaEvento } from '../agenda.js';
import { pintarDia } from './hoy.js';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Se conserva mientras se está en «Semana» (al guardar se repinta); al llegar de otra pantalla se empieza de cero.
const estado = { semanas: 0, abierto: null };

const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const diaMes = f => Number(f.slice(8));
const mes = f => MESES[Number(f.slice(5, 7)) - 1];

function rango(inicio) {
  const fin = sumarDias(inicio, 6);
  return mes(inicio) === mes(fin)
    ? diaMes(inicio) + '–' + diaMes(fin) + ' de ' + mes(fin)
    : diaMes(inicio) + ' de ' + mes(inicio) + ' – ' + diaMes(fin) + ' de ' + mes(fin);
}

export function pintar(contenedor, ctx) {
  if (!contenedor.querySelector('[data-pantalla="semana"]')) Object.assign(estado, { semanas: 0, abierto: null });
  pintarLista(contenedor, ctx);
}

function abrir(ctx, fecha) {
  estado.abierto = estado.abierto === fecha ? null : fecha;
  ctx.refrescar();
  // El repintado sustituye el botón: se devuelve el foco a la fila del día tocado.
  document.querySelector('[data-fecha="' + fecha + '"]')?.focus({ preventScroll: true });
}

const AREAS_BARRAS = [['comidas', 'area-comida', 'Comidas'], ['entreno', 'area-entreno', 'Entreno'],
  ['estudio', 'area-estudio', 'Estudio'], ['habitos', 'area-habitos', 'Hábitos']];

function barras(c) {
  const visibles = AREAS_BARRAS.filter(([a]) => c[a].plan > 0);
  if (!visibles.length) return null;
  return el('span', { class: 'dia-barras', 'aria-hidden': 'true' }, visibles.map(([a, clase]) =>
    el('span', { class: 'mini-barra ' + clase },
      el('span', { class: 'mini-relleno', style: 'width:' + Math.min(100, Math.round(100 * c[a].hecho / c[a].plan)) + '%' }))));
}

function etiquetas(plan, ctx, f) {
  const entreno = plan ? diaDelPlan(plan, f)?.dia?.entreno : null;
  const lista = [];
  if (entreno) lista.push(el('span', { class: 'etiqueta etiqueta-entreno' }, entreno.nombre || 'Entreno'));
  for (const e of eventosDelDia(ctx.calendario, f)) {
    const tipo = etiquetaEvento(e);
    if (tipo) lista.push(el('span', { class: 'etiqueta etiqueta-' + tipo }, e.titulo));
  }
  return lista.length ? el('span', { class: 'dia-etiquetas' }, lista) : null;
}

function pintarLista(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const datos = almacen.instantanea();
  const inicio = sumarDias(lunesDe(hoy), 7 * estado.semanas);
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(inicio, i));
  const repetida = plan && fechas.some(f => diaDelPlan(plan, f)?.repetida);
  const cual = estado.semanas === 0 ? 'Esta semana' : estado.semanas === -1 ? 'Semana pasada'
    : estado.semanas === 1 ? 'Semana que viene' : null;
  const mover = n => { estado.semanas += n; ctx.refrescar(); };

  contenedor.replaceChildren(...[
    el('h1', { class: 'titulo', 'data-pantalla': 'semana' }, 'Semana'),
    el('div', { class: 'navegador' },
      el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Semana anterior', onclick: () => mover(-1) }, '‹'),
      el('p', null, el('strong', null, rango(inicio)), cual ? el('span', { class: 'suave' }, cual) : null),
      el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Semana siguiente', onclick: () => mover(1) }, '›')),
    !plan ? el('div', { class: 'vacio' }, el('p', null, 'Todavía no hay ningún plan cargado.')) : null,
    repetida ? el('p', { class: 'rotulo' }, 'Esta semana repite la anterior: aún no ha llegado su plan') : null,
    el('ul', { class: 'dias', 'aria-label': 'Días de la semana' }, fechas.map(f => {
      const futuro = f > hoy;
      const abierto = estado.abierto === f;
      const c = cumplimientoDia(plan, datos, f);
      const zona = abierto ? el('div', { class: 'dia dia-abierto', id: 'dia-' + f }) : null;
      const li = el('li', null, el('button', {
        type: 'button', class: 'dia-fila' + (f === hoy ? ' hoy' : '') + (futuro ? ' futuro' : '') + (abierto ? ' abierto' : ''),
        'aria-current': f === hoy ? 'date' : null, 'aria-expanded': abierto ? 'true' : 'false', 'aria-controls': 'dia-' + f, 'data-fecha': f, onclick: () => abrir(ctx, f)
      },
        el('span', { class: 'dia-nombre' }, mayuscula(nombreDia(f)) + ' ' + diaMes(f), f === hoy ? el('span', { class: 'dia-hoy' }, 'Hoy') : null),
        el('span', { class: 'dia-resumen' }, textoDia(c, futuro)),
        barras(c), etiquetas(plan, ctx, f)), zona);
      if (zona) pintarDia(zona, ctx, f);
      return li;
    })),
    estado.semanas !== 0 ? el('button', { type: 'button', class: 'enlace', onclick: () => mover(-estado.semanas) }, 'Volver a esta semana') : null
  ].filter(Boolean));
}
