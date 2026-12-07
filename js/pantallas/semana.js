/* Pantalla «Semana»: los siete días con lo hecho frente a lo planificado. Tocar un día lo abre
   con las mismas tarjetas de «Tu día», que guardan solo en ese día. */
import { el } from '../ui.js';
import { lunesDe, sumarDias, fechaLarga, nombreDia } from '../fechas.js';
import { diaDelPlan } from '../plan.js';
import { cumplimientoDia, textoDia } from '../cumplimiento.js';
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
  if (estado.abierto) pintarAbierto(contenedor, ctx, estado.abierto);
  else pintarLista(contenedor, ctx);
}

function abrir(ctx, fecha) {
  estado.abierto = fecha;
  ctx.refrescar();
  window.scrollTo(0, 0);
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
      return el('li', null, el('button', {
        type: 'button', class: 'dia-fila' + (f === hoy ? ' hoy' : '') + (futuro ? ' futuro' : ''),
        'aria-current': f === hoy ? 'date' : null, onclick: () => abrir(ctx, f)
      },
        el('span', { class: 'dia-nombre' }, mayuscula(nombreDia(f)) + ' ' + diaMes(f), f === hoy ? el('span', { class: 'dia-hoy' }, 'Hoy') : null),
        el('span', { class: 'dia-resumen' }, textoDia(cumplimientoDia(plan, datos, f), futuro))));
    })),
    estado.semanas !== 0 ? el('button', { type: 'button', class: 'enlace', onclick: () => mover(-estado.semanas) }, 'Volver a esta semana') : null
  ].filter(Boolean));
}

function pintarAbierto(contenedor, ctx, fecha) {
  const zona = el('div', { class: 'dia' });
  const explicacion = fecha === ctx.hoy ? 'Es hoy: lo mismo que en «Hoy».'
    : fecha > ctx.hoy ? 'Día por venir: puedes ver lo planificado.'
      : 'Puedes corregir lo que apuntaste ese día.';
  contenedor.replaceChildren(
    el('button', { type: 'button', class: 'volver', onclick: () => abrir(ctx, null) }, '‹ Semana'),
    el('header', { class: 'cabecera-dia' },
      el('h1', { class: 'titulo', 'data-pantalla': 'semana' }, mayuscula(fechaLarga(fecha))),
      el('p', { class: 'suave' }, explicacion)),
    zona);
  pintarDia(zona, ctx, fecha);
}
