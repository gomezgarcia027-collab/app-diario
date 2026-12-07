/* Temporizador de estudio: cuenta atrás con anillo para un bloque del plan de hoy.
   El estado vive en el ajuste «temporizador» (ver js/temporizador.js); aquí solo se pinta. */
import { el, aviso } from '../ui.js';
import { diaDelPlan } from '../plan.js';
import { crearTemporizador, restanteMs, pausar, seguir, minutosHechos, terminado } from '../temporizador.js';

const RADIO = 88;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

let reloj = null;
let recienHecho = null; // { fecha, bloque, minutos } del último bloque terminado en esta sesión de la app
let confirmando = false; // «Cancelar» pide una segunda pulsación

const mmss = ms => {
  const s = Math.ceil(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

/* Apunta el bloque como hecho (misma forma que la casilla manual de Hoy). */
export function apuntarBloque(almacen, fecha, bloque, minutos) {
  almacen.actualizar(d => {
    const r = d.dias[fecha] ??= { comidas: {}, series: {}, estudio: {}, habitos: {} };
    for (const k of ['comidas', 'series', 'estudio', 'habitos']) r[k] ??= {};
    r.estudio[bloque] = { hecho: true, minutos };
  });
}

/* Si el temporizador guardado ya se agotó (la app estaba cerrada o en segundo plano), apunta el bloque
   con sus minutos y lo borra. Devuelve el temporizador completado o null. Lo llama app.js antes de pintar. */
export function completarVencido(almacen, ahoraMs) {
  const t = almacen.leerAjuste('temporizador');
  if (!t || !terminado(t, ahoraMs)) return null;
  try {
    apuntarBloque(almacen, t.fecha, t.bloque, t.minutos);
  } catch (e) {
    console.error(e);
    return null;
  }
  almacen.guardarAjuste('temporizador', null);
  return t;
}

function pitido() {
  try {
    if (document.visibilityState !== 'visible') return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const ctxAudio = new Audio();
    const t0 = ctxAudio.currentTime;
    for (const [i, frecuencia] of [660, 880].entries()) {
      const osc = ctxAudio.createOscillator();
      const vol = ctxAudio.createGain();
      osc.frequency.value = frecuencia;
      vol.gain.setValueAtTime(0.0001, t0 + i * 0.25);
      vol.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.25 + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.25 + 0.22);
      osc.connect(vol).connect(ctxAudio.destination);
      osc.start(t0 + i * 0.25);
      osc.stop(t0 + i * 0.25 + 0.25);
    }
    setTimeout(() => ctxAudio.close().catch(() => {}), 1000);
  } catch { /* sin sonido no pasa nada */ }
}

function anillo() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'temp-anillo');
  svg.setAttribute('aria-hidden', 'true');
  const circulo = (clase, atributos = {}) => {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '100'); c.setAttribute('cy', '100'); c.setAttribute('r', String(RADIO));
    c.setAttribute('class', clase);
    for (const [k, v] of Object.entries(atributos)) c.setAttribute(k, v);
    svg.append(c);
    return c;
  };
  circulo('temp-pista');
  const avance = circulo('temp-avance', { id: 'temp-avance', 'stroke-dasharray': String(CIRCUNFERENCIA), transform: 'rotate(-90 100 100)' });
  return { svg, avance };
}

const desfase = (t, ahoraMs) => CIRCUNFERENCIA * (1 - restanteMs(t, ahoraMs) / (t.minutos * 60000));

function mensaje(ctx, titulo, texto, boton = 'Volver') {
  return el('div', { class: 'vacio' },
    el('h1', null, titulo),
    texto ? el('p', { class: 'suave' }, texto) : null,
    el('button', { type: 'button', class: 'boton', onclick: () => ctx.ir('hoy') }, boton));
}

function nombreDe(plan, fecha, bloque) {
  const b = plan ? diaDelPlan(plan, fecha)?.dia.estudio?.find(x => x.id === bloque) : null;
  let tema = null;
  if (b?.tema) for (const x of plan.examenes || []) for (const tm of x.temas || []) if (tm.id === b.tema) tema = tm.nombre;
  return { asignatura: b?.asignatura || 'Estudio', tema };
}

function pantallaHecho(ctx, hecho) {
  const { asignatura } = nombreDe(ctx.plan, hecho.fecha, hecho.bloque);
  return el('div', { class: 'temp temp-hecho' },
    el('h1', { class: 'temp-hecho-titulo' }, '¡Bloque hecho!'),
    el('p', { class: 'temp-asignatura' }, asignatura),
    el('p', { class: 'suave' }, hecho.minutos + ' min apuntados'),
    el('button', { type: 'button', class: 'boton ancho', onclick: () => ctx.ir('hoy') }, 'Volver a Hoy'));
}

function terminar(ctx, t, ahoraMs, completo) {
  const minutos = completo ? t.minutos : minutosHechos(t, ahoraMs);
  try {
    apuntarBloque(ctx.almacen, t.fecha, t.bloque, minutos);
  } catch (e) {
    aviso(e.message);
    return;
  }
  ctx.almacen.guardarAjuste('temporizador', null);
  recienHecho = { fecha: t.fecha, bloque: t.bloque, minutos };
  confirmando = false;
  if (completo) pitido();
  ctx.refrescar();
}

function pantallaTemporizador(ctx, t) {
  const { asignatura, tema } = nombreDe(ctx.plan, t.fecha, t.bloque);
  const pausado = t.pausaDesdeMs !== null;
  const ahoraMs = Date.now();
  const { svg, avance } = anillo();
  avance.setAttribute('stroke-dashoffset', String(desfase(t, ahoraMs)));
  const tiempo = el('div', { class: 'temp-tiempo', id: 'temp-tiempo', role: 'timer', 'aria-label': 'Tiempo restante' }, mmss(restanteMs(t, ahoraMs)));

  const guardar = nuevo => { ctx.almacen.guardarAjuste('temporizador', nuevo); ctx.refrescar(); };

  clearInterval(reloj);
  reloj = setInterval(() => {
    const nodo = document.getElementById('temp-tiempo');
    if (!nodo || !nodo.isConnected) { clearInterval(reloj); reloj = null; return; } // se salió de la pantalla
    const actual = ctx.almacen.leerAjuste('temporizador');
    if (!actual) { clearInterval(reloj); reloj = null; return; }
    const ahora = Date.now();
    if (terminado(actual, ahora)) { clearInterval(reloj); reloj = null; terminar(ctx, actual, ahora, true); return; }
    nodo.textContent = mmss(restanteMs(actual, ahora));
    document.getElementById('temp-avance')?.setAttribute('stroke-dashoffset', String(desfase(actual, ahora)));
  }, 1000);

  return el('div', { class: 'temp' },
    el('p', { class: 'temp-asignatura' }, asignatura),
    tema ? el('p', { class: 'suave' }, tema) : null,
    el('div', { class: 'temp-reloj' }, svg, tiempo),
    pausado ? el('p', { class: 'temp-pausa' }, 'En pausa') : null,
    el('div', { class: 'temp-botones' },
      el('button', { type: 'button', class: 'boton', onclick: () => guardar(pausado ? seguir(t, Date.now()) : pausar(t, Date.now())) },
        pausado ? 'Seguir' : 'Pausa'),
      el('button', { type: 'button', class: 'boton secundario', onclick: () => terminar(ctx, t, Date.now(), false) }, 'Terminar ya')),
    el('button', {
      type: 'button', class: 'enlace',
      onclick: () => {
        if (!confirmando) { confirmando = true; ctx.refrescar(); return; }
        confirmando = false;
        ctx.almacen.guardarAjuste('temporizador', null);
        ctx.ir('hoy');
      }
    }, confirmando ? 'Seguro: se pierde el tiempo. Pulsa otra vez' : 'Cancelar'));
}

export function pintar(contenedor, ctx) {
  clearInterval(reloj);
  reloj = null;
  const [fecha, id] = ctx.parametros || [];
  const guardado = ctx.almacen.leerAjuste('temporizador');
  let contenido;

  if (recienHecho && (!fecha || (fecha === recienHecho.fecha && id === recienHecho.bloque)) && !guardado) {
    contenido = pantallaHecho(ctx, recienHecho);
  } else if (!fecha) {
    contenido = guardado ? pantallaTemporizador(ctx, guardado)
      : mensaje(ctx, 'No hay ningún temporizador en marcha', 'Empieza uno desde un bloque de estudio de Hoy.');
  } else if (guardado && guardado.fecha === fecha && guardado.bloque === id) {
    contenido = pantallaTemporizador(ctx, guardado);
  } else if (fecha !== ctx.hoy) {
    contenido = mensaje(ctx, 'Solo se puede cronometrar hoy');
  } else {
    const bloque = ctx.plan ? diaDelPlan(ctx.plan, fecha)?.dia.estudio?.find(x => x.id === id) : null;
    const hecho = ctx.almacen.instantanea().dias[fecha]?.estudio?.[id]?.hecho === true;
    if (!bloque) contenido = mensaje(ctx, 'No encuentro ese bloque en el plan');
    else if (hecho) contenido = mensaje(ctx, 'Este bloque ya está hecho');
    else if (guardado) {
      const otro = nombreDe(ctx.plan, guardado.fecha, guardado.bloque).asignatura;
      contenido = el('div', { class: 'vacio' },
        el('h1', null, 'Ya hay un temporizador en marcha'),
        el('p', { class: 'suave' }, 'Estás cronometrando «' + otro + '». Solo puede haber uno a la vez.'),
        el('div', { class: 'temp-botones' },
          el('button', { type: 'button', class: 'boton', onclick: () => ctx.ir('estudio/' + guardado.fecha + '/' + guardado.bloque) }, 'Seguir con el otro'),
          el('button', {
            type: 'button', class: 'boton secundario',
            onclick: () => {
              ctx.almacen.guardarAjuste('temporizador', crearTemporizador(fecha, id, bloque.minutos, Date.now()));
              ctx.refrescar();
            }
          }, 'Cambiar a este')));
    } else {
      // Abrir la ruta de un bloque pendiente de hoy lo empieza.
      const nuevo = crearTemporizador(fecha, id, bloque.minutos, Date.now());
      ctx.almacen.guardarAjuste('temporizador', nuevo);
      contenido = pantallaTemporizador(ctx, nuevo);
    }
  }
  contenedor.replaceChildren(contenido);
}
