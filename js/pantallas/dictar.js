/* Pantalla «Dictar»: un cuadro para hablar con el micrófono del teclado (o escribir), Claude lo ordena,
   la app lo aplica y enseña lo que ha entendido, con «Deshacer». Nada se aplica a medias. */
import { el, aviso } from '../ui.js';
import { catalogo } from '../ejercicios.js';
import { preguntar } from '../claude.js';
import { ESQUEMA, TEXTO_MAXIMO, instrucciones, mensaje, leerRespuesta, aplicar, cambiosEntre, deshacer } from '../dictado.js';

// Se conserva mientras la app sigue abierta; el texto, además, se guarda por si se cierra.
const estado = {
  fase: 'escribir',     // 'escribir' | 'pensando' | 'pregunta' | 'confirmar' | 'hecho'
  aclaraciones: [],     // [{ pregunta, respuesta }] de este dictado
  respuesta: null,      // lo que contestó Claude, ya leído
  hoy: null,            // el día en que se envió
  peligros: [],
  resultado: null,      // { hechos, avisos }
  cambios: null,        // para «Deshacer»
  error: null           // { texto, ajustes }
};
let turno = 0;          // cada envío tiene el suyo: una respuesta cancelada se ignora

const leerTexto = almacen => almacen.leerAjuste('dictadoPendiente') || '';
export const hayDictadoPendiente = almacen => leerTexto(almacen).trim() !== '';

function guardarTexto(almacen, texto) {
  try { almacen.guardarAjuste('dictadoPendiente', texto || null); } catch (e) { console.error(e); }
}

const enPantalla = () => !!document.querySelector('[data-pantalla="dictar"]');

/* Cambia de fase y repinta. Si ya se está en otra pantalla, lo dice con un aviso y no estorba. */
function pasar(ctx, fase, cambios = {}) {
  Object.assign(estado, { fase, error: null }, cambios);
  if (enPantalla()) {
    ctx.refrescar();
    document.getElementById('titulo-dictar')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return;
  }
  if (fase === 'hecho') aviso('Dictado organizado');
  else if (fase !== 'pensando') aviso('El dictado te espera en «Dictar»');
  ctx.refrescarSiLibre();
}

const fallo = (ctx, texto, ajustes = false) => pasar(ctx, 'escribir', { error: { texto, ajustes }, aclaraciones: [] });

async function enviar(ctx) {
  const { almacen, plan, hoy } = ctx;
  const texto = leerTexto(almacen).trim();
  if (!texto) return fallo(ctx, 'Dicta o escribe algo antes de organizarlo.');
  const clave = almacen.leerAjuste('claveClaude');
  if (!clave) return fallo(ctx, 'Falta tu clave de Claude. Se pone una vez en Ajustes. Lo que has escrito sigue aquí.', true);
  const mio = ++turno;
  const datos = almacen.instantanea();
  estado.hoy = hoy;
  pasar(ctx, 'pensando');
  const r = await preguntar({
    fetch: ctx.fetch, clave, modelo: almacen.leerAjuste('modeloClaude'), esquema: ESQUEMA,
    sistema: instrucciones(catalogo(plan, datos)), mensaje: mensaje(plan, datos, hoy, texto, estado.aclaraciones)
  });
  if (mio !== turno) return;
  if (!r.ok) return fallo(ctx, r.error + ' Lo que has escrito sigue aquí.', r.motivo === 'clave');
  const respuesta = leerRespuesta(r.texto);
  if (!respuesta) return fallo(ctx, 'No he entendido la respuesta de Claude. Prueba otra vez: lo que has escrito sigue aquí.');
  if (respuesta.pregunta) return pasar(ctx, 'pregunta', { respuesta });
  if (!respuesta.acciones.length) return fallo(ctx, respuesta.aviso || 'No he encontrado nada que organizar. Prueba a decirlo de otra forma.');
  // Primero sobre una copia: si algo pide confirmación, no se toca nada todavía.
  const { peligros } = aplicar(almacen.instantanea(), respuesta.acciones, { plan, hoy });
  if (peligros.length) return pasar(ctx, 'confirmar', { respuesta, peligros });
  aplicarTodo(ctx, respuesta);
}

function aplicarTodo(ctx, respuesta, saltar = new Set()) {
  const { almacen, plan } = ctx;
  const antes = almacen.instantanea();
  // Se prueba antes en una copia para no guardar nada si todo se queda en avisos.
  const prueba = aplicar(almacen.instantanea(), respuesta.acciones, { plan, hoy: estado.hoy, saltar });
  if (!prueba.hechos.length) return fallo(ctx, prueba.avisos.join(' ') || 'No ha quedado nada que organizar.');
  let resultado;
  try {
    almacen.actualizar(d => { resultado = aplicar(d, respuesta.acciones, { plan, hoy: estado.hoy, saltar }); });
  } catch (e) {
    return fallo(ctx, e.message);
  }
  if (respuesta.aviso) resultado.avisos.push(respuesta.aviso);
  const texto = leerTexto(almacen);
  guardarTexto(almacen, '');
  pasar(ctx, 'hecho', { resultado, aclaraciones: [], cambios: { lista: cambiosEntre(antes, almacen.instantanea()), texto } });
}

function deshacerUltimo(ctx) {
  const { lista, texto } = estado.cambios;
  let hecho = false;
  try {
    // Con un cambio posterior no se toca nada: se corrige a mano.
    if (deshacer(ctx.almacen.instantanea(), lista)) ctx.almacen.actualizar(d => { hecho = deshacer(d, lista); });
  } catch (e) {
    return aviso(e.message);
  }
  if (!hecho) return aviso('Ya has cambiado algo de eso: corrígelo en Hoy o Físico');
  if (!leerTexto(ctx.almacen).trim()) guardarTexto(ctx.almacen, texto);
  aviso('Deshecho');
  pasar(ctx, 'escribir', { cambios: null, resultado: null });
}

/* ---------- Las fases ---------- */

const boton = (texto, onclick, clase = '') => el('button', { type: 'button', class: ('boton ancho ' + clase).trim(), onclick }, texto);

function escribir(ctx) {
  const { almacen } = ctx;
  const campo = el('textarea', {
    id: 'dictado', class: 'campo dictado-campo', rows: 7, maxlength: TEXTO_MAXIMO, 'aria-describedby': 'dictado-ayuda',
    placeholder: 'Hoy entreno pecho: press de banca cuatro series de ocho con 60 kilos y aperturas. Estoy con la actividad 2 del máster, recuérdamela hasta que la acabe.'
  });
  campo.value = leerTexto(almacen);
  campo.addEventListener('input', () => guardarTexto(almacen, campo.value));
  return [
    el('p', { id: 'dictado-ayuda' }, 'Toca el cuadro, pulsa el micrófono del teclado y cuéntame qué vas a hacer o qué has hecho.'),
    estado.error ? el('div', { class: 'rotulo rotulo-error', role: 'alert' },
      el('p', null, estado.error.texto),
      estado.error.ajustes ? el('a', { class: 'enlace', href: '#ajustes' }, 'Ir a Ajustes') : null) : null,
    el('label', { for: 'dictado', class: 'oculto' }, 'Lo que quieres organizar'),
    campo,
    boton('Organizar', () => { guardarTexto(almacen, campo.value); estado.aclaraciones = []; enviar(ctx); }),
    estado.cambios ? el('button', { type: 'button', class: 'enlace', onclick: () => deshacerUltimo(ctx) }, 'Deshacer lo último que dictaste') : null,
    el('p', { class: 'suave' }, 'Al organizar, este texto, tus tareas y tus entrenos de estos días se envían a Claude. Tu peso corporal, las comidas, las notas y el calendario no.')
  ];
}

const cita = ctx => el('blockquote', { class: 'dictado-cita' }, leerTexto(ctx.almacen));

function pensando(ctx) {
  return [
    el('p', { role: 'status', class: 'dictado-pensando' }, 'Suele tardar unos segundos.'),
    cita(ctx),
    boton('Cancelar', () => { turno++; pasar(ctx, 'escribir', { aclaraciones: [] }); }, 'secundario')
  ];
}

function pregunta(ctx) {
  const { pregunta: texto, opciones } = estado.respuesta;
  const contestar = respuesta => {
    estado.aclaraciones = [...estado.aclaraciones, { pregunta: texto, respuesta }];
    enviar(ctx);
  };
  const otra = el('input', { id: 'otra-respuesta', class: 'campo', type: 'text', maxlength: 300, autocomplete: 'off', enterkeyhint: 'send' });
  return [
    el('p', { class: 'dictado-pregunta' }, texto),
    opciones.length ? el('div', { class: 'pila' }, opciones.map(o => boton(o, () => contestar(o), 'secundario'))) : null,
    el('form', { class: 'pila', onsubmit: e => { e.preventDefault(); if (otra.value.trim()) contestar(otra.value.trim()); else otra.focus(); } },
      el('label', { for: 'otra-respuesta', class: 'campo-titulo' }, opciones.length ? 'O dilo con tus palabras' : 'Tu respuesta'),
      otra,
      el('button', { type: 'submit', class: 'boton ancho' }, 'Responder')),
    el('button', { type: 'button', class: 'enlace', onclick: () => pasar(ctx, 'escribir', { aclaraciones: [] }) }, 'Volver al texto')
  ];
}

function confirmar(ctx) {
  const { respuesta, peligros } = estado;
  const indices = new Set(peligros.map(p => p.indice));
  const hayMas = respuesta.acciones.length > indices.size;
  return [
    el('p', null, 'Esto necesita tu confirmación:'),
    el('ul', { class: 'lista' }, peligros.map(p => el('li', null, p.texto))),
    boton('Sí, hazlo', () => aplicarTodo(ctx, respuesta)),
    hayMas ? boton('Hacer todo menos eso', () => aplicarTodo(ctx, respuesta, indices), 'secundario') : null,
    boton('No hacer nada', () => pasar(ctx, 'escribir', { aclaraciones: [] }), 'secundario')
  ];
}

function hecho(ctx) {
  const { hechos, avisos } = estado.resultado;
  return [
    el('ul', { class: 'lista dictado-hechos' }, hechos.map(h => el('li', null,
      el('p', { class: 'casilla-titulo' }, h.texto),
      (h.detalle || []).map(d => el('p', { class: 'suave' }, d))))),
    avisos.length ? el('div', { class: 'rotulo' }, avisos.map(a => el('p', null, a))) : null,
    boton('Ver en Hoy', () => ctx.ir('hoy')),
    boton('Deshacer', () => deshacerUltimo(ctx), 'secundario'),
    el('button', { type: 'button', class: 'enlace', onclick: () => pasar(ctx, 'escribir') }, 'Dictar otra cosa')
  ];
}

const FASES = {
  escribir: ['Dictar', escribir], pensando: ['Organizando…', pensando], pregunta: ['Una duda', pregunta],
  confirmar: ['¿Lo hago?', confirmar], hecho: ['Organizado', hecho]
};

export function pintar(contenedor, ctx) {
  const llega = !contenedor.querySelector('[data-pantalla="dictar"]');
  // Al volver a entrar, lo ya organizado no estorba.
  if (llega && estado.fase === 'hecho') Object.assign(estado, { fase: 'escribir', resultado: null });
  const [titulo, cuerpo] = FASES[estado.fase];
  contenedor.replaceChildren(
    el('h1', { class: 'titulo', id: 'titulo-dictar', tabindex: '-1', 'data-pantalla': 'dictar' }, titulo),
    el('section', { class: 'bloque', 'aria-labelledby': 'titulo-dictar' }, cuerpo(ctx)));
  if (llega && estado.fase === 'escribir') document.getElementById('dictado')?.focus();
}
