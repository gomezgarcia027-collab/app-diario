/* Tarjetas de Hoy con lo que pone el usuario: su entreno, para marcarlo ejercicio a ejercicio,
   y sus tareas pendientes. También el botón «Dictar». */
import { el, aviso } from '../ui.js';
import { fechaLarga, sumarDias } from '../fechas.js';
import { leerNumero } from '../datos.js';
import { numero, textoObjetivo } from '../formato.js';
import { pesoObjetivoEfectivo } from '../plan.js';
import { ACTIVIDADES, GRUPOS, catalogo } from '../ejercicios.js';
import { cardioDe, desmarcarEjercicio, ejerciciosDe, entrenoGimnasio, grupoDe, marcarEjercicio } from '../sesion.js';
import { AREAS_TAREA, NOMBRE_MAXIMO, crearTarea, historial, marcarTarea, quitarTarea, tareasDelDia, textoTarea } from '../tareas.js';

const AREA_COLOR = { entreno: 'area-entreno', master: 'area-estudio', estudio: 'area-estudio', otra: 'area-calendario' };
const HISTORIAL_MAXIMO = 20;

// Lo desplegado y lo escrito se recuerda mientras la app sigue abierta.
const abiertas = new Set();
const borrador = { nombre: '', cuando: 'abierta' };

const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

function guardar(ctx, cambio) {
  try {
    ctx.almacen.actualizar(cambio);
    return true;
  } catch (e) {
    aviso(e.message);
    return false;
  }
}

function microfono() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const trazo = document.createElementNS(ns, 'path');
  trazo.setAttribute('d', 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21');
  svg.append(trazo);
  return svg;
}

/* El enlace a «Dictar». flotante: siempre a mano, encima de la barra. */
export const botonDictar = (flotante = false) =>
  el('a', { class: 'boton boton-dictar' + (flotante ? ' flotante' : ''), href: '#dictar' }, microfono(), 'Dictar');

const circulo = (hecha, etiqueta, onclick) => el('button', {
  type: 'button', class: 'marcar', 'aria-pressed': String(hecha), 'aria-label': 'Hecho: ' + etiqueta, 'data-foco': etiqueta, onclick
}, el('span', { class: 'marcar-circulo', 'aria-hidden': 'true' }));

/* Al repintar, el círculo tocado es otro nodo: se le devuelve el foco. */
function refrescarCon(ctx, foco) {
  ctx.refrescar();
  document.querySelector('[data-foco="' + CSS.escape(foco) + '"]')?.focus({ preventScroll: true });
}

/* ---------- Tu entreno ---------- */

/* El entreno puesto para hoy (dictado o elegido en Físico) y las actividades hechas. null si no hay. */
export function tarjetaEntreno(ctx, datos) {
  const { plan, hoy } = ctx;
  const cat = catalogo(plan, datos);
  const reg = datos.dias[hoy] || {};
  const enMarcha = entrenoGimnasio(plan, datos, hoy, cat);
  const ejercicios = enMarcha?.ejercicios || ejerciciosDe(reg);
  const cardio = cardioDe(reg);
  if (!ejercicios.length && !cardio.length) return null;
  const hechasDe = clave => reg.series?.[clave]?.hechas?.length || 0;
  const completos = ejercicios.filter(e => hechasDe(e.ejercicio) >= e.series).length;
  const alguna = ejercicios.some(e => hechasDe(e.ejercicio) > 0);

  function fila(e) {
    const nombre = cat[e.ejercicio]?.nombre ?? e.ejercicio;
    const hechas = hechasDe(e.ejercicio);
    const hecho = hechas >= e.series;
    const peso = plan ? pesoObjetivoEfectivo(plan, e, datos.ajustesEntreno) : e.peso;
    const alternar = () => {
      let quitadas = true;
      const bien = guardar(ctx, d => {
        if (hecho) { quitadas = desmarcarEjercicio(d, hoy, e.ejercicio); return; }
        marcarEjercicio(d, hoy, e, peso);
        if (d.dias[hoy].sesion) d.dias[hoy].sesion.empezada = true;
      });
      if (!bien) return;
      if (!quitadas) aviso('Esas series las apuntaste una a una: cámbialas en el entreno');
      else if (!hecho) aviso(!(peso > 0) && !cat[e.ejercicio]?.corporal ? 'Hecho, sin kilos apuntados' : nombre + ': hecho');
      refrescarCon(ctx, nombre);
    };
    return el('li', { class: 'agenda-fila area-entreno' + (hecho ? ' hecha' : '') },
      circulo(hecho, nombre, alternar),
      el('div', { class: 'agenda-texto' },
        el('span', { class: 'agenda-titulo' }, nombre),
        el('span', { class: 'agenda-dato' }, textoObjetivo({ ...e, peso: peso || 0 }) + (hechas && !hecho ? ' · ' + hechas + ' de ' + plural(e.series, 'serie', 'series') : ''))));
  }

  return el('section', { class: 'tarjeta-hoy', 'aria-labelledby': 'titulo-entreno-hoy' },
    el('h2', { class: 'agenda-seccion', id: 'titulo-entreno-hoy' }, 'Tu entreno'),
    ejercicios.length ? el('p', { class: 'tarjeta-hoy-dato' },
      el('strong', null, enMarcha?.nombre || GRUPOS[grupoDe(ejercicios, cat)] || 'Mi sesión'), ' · ' + completos + ' de ' + plural(ejercicios.length, 'ejercicio', 'ejercicios')) : null,
    el('ul', { class: 'agenda' },
      ejercicios.map(fila),
      cardio.map(c => el('li', { class: 'agenda-fila area-entreno hecha' },
        el('span', { class: 'marcar', role: 'img', 'aria-label': 'Hecho' }, el('span', { class: 'marcar-circulo', 'aria-hidden': 'true' })),
        el('div', { class: 'agenda-texto' },
          el('span', { class: 'agenda-titulo' }, ACTIVIDADES[c.tipo] || c.tipo),
          el('span', { class: 'agenda-dato' }, numero(c.minutos) + ' min' + (c.km > 0 ? ' · ' + numero(c.km) + ' km' : '')))))),
    ejercicios.length ? el('div', { class: 'tarjeta-hoy-botones' },
      completos < ejercicios.length ? el('button', {
        type: 'button', class: 'boton boton-area area-entreno',
        onclick: () => {
          if (!enMarcha && !guardar(ctx, d => { d.dias[hoy].sesion.empezada = true; })) return;
          ctx.ir('entreno');
        }
      }, alguna ? 'Seguir entreno' : 'Empezar entreno') : null,
      el('button', { type: 'button', class: 'boton secundario', onclick: () => ctx.ir('fisico') }, 'Cambiar')) : null);
}

/* ---------- Pendiente ---------- */

export function tarjetaPendiente(ctx, datos) {
  const { hoy } = ctx;
  const { pendientes, hechas, proximas } = tareasDelDia(datos, hoy);
  const terminadas = historial(datos).filter(t => t.hecha !== hoy);

  function detalle(t) {
    const pista = el('p', { class: 'pista', role: 'alert', hidden: true });
    const borrar = el('button', {
      type: 'button', class: 'enlace', 'aria-label': 'Borrar la tarea ' + t.nombre,
      onclick: () => {
        if (!confirm('¿Borrar «' + t.nombre + '»? No se puede deshacer.')) return;
        if (guardar(ctx, d => { quitarTarea(d, t.id); })) { aviso('Tarea borrada'); ctx.refrescar(); }
      }
    }, 'Borrar la tarea');
    if (!t.actividad || t.hecha) return borrar;
    const campo = (id, valor, modo) => el('input', { class: 'campo', id: id + t.id, type: 'text', inputmode: modo, enterkeyhint: 'done', autocomplete: 'off', value: valor > 0 ? numero(valor) : '' });
    const minutos = campo('minutos-', t.actividad.minutos, 'numeric');
    const km = campo('km-', t.actividad.km, 'decimal');
    const enviar = e => {
      e.preventDefault();
      const m = leerNumero(minutos.value), k = km.value.trim() === '' ? 0 : leerNumero(km.value);
      if (m === null || m <= 0 || m > 600 || k === null || k < 0 || k > 200) {
        pista.textContent = 'Escribe los minutos con números, por ejemplo 35. Los kilómetros son opcionales.';
        pista.hidden = false;
        return;
      }
      abiertas.delete(t.id);
      if (guardar(ctx, d => { marcarTarea(d, t.id, true, hoy, { minutos: m, km: k }); })) { aviso('Apuntado: ' + numero(m) + ' min'); refrescarCon(ctx, t.nombre); }
    };
    return [
      el('form', { class: 'pila', onsubmit: enviar },
        el('div', { class: 'dos-campos' },
          el('div', null, el('label', { class: 'campo-titulo', for: 'minutos-' + t.id }, 'Minutos hechos'), minutos),
          el('div', null, el('label', { class: 'campo-titulo', for: 'km-' + t.id }, 'Km (opcional)'), km)),
        pista,
        el('button', { type: 'submit', class: 'boton boton-area ancho' }, 'Guardar y marcar')),
      borrar
    ];
  }

  function fila(t) {
    const abierta = abiertas.has(t.id);
    const id = 'tarea-' + t.id;
    const panel = el('div', { class: 'agenda-detalle', id, hidden: !abierta }, detalle(t));
    const abrir = ver => {
      panel.hidden = !ver;
      texto.setAttribute('aria-expanded', String(ver));
      if (ver) abiertas.add(t.id); else abiertas.delete(t.id);
    };
    const texto = el('button', { type: 'button', class: 'agenda-texto', 'aria-expanded': String(abierta), 'aria-controls': id, onclick: () => abrir(panel.hidden) },
      el('span', { class: 'agenda-hora' }, AREAS_TAREA[t.area]),
      el('span', { class: 'agenda-titulo' }, t.nombre),
      el('span', { class: 'agenda-dato' }, t.hecha ? 'Hecha hoy' : textoTarea(t, hoy)));
    const alternar = () => {
      // Una carrera sin minutos no se puede apuntar: se preguntan.
      if (!t.hecha && t.actividad && !(t.actividad.minutos > 0)) {
        abrir(true);
        document.getElementById('minutos-' + t.id)?.focus();
        return;
      }
      if (!guardar(ctx, d => { marcarTarea(d, t.id, !t.hecha, hoy); })) return;
      if (!t.hecha) aviso('Hecha: ' + t.nombre);
      refrescarCon(ctx, t.nombre);
    };
    return el('li', { class: 'agenda-fila ' + AREA_COLOR[t.area] + (t.hecha ? ' hecha' : '') }, circulo(!!t.hecha, t.nombre, alternar), texto, panel);
  }

  function aMano() {
    const nombre = el('input', { id: 'tarea-nombre', class: 'campo', type: 'text', maxlength: NOMBRE_MAXIMO, autocomplete: 'off', enterkeyhint: 'done', value: borrador.nombre });
    nombre.addEventListener('input', () => { borrador.nombre = nombre.value; });
    const cuando = el('select', { id: 'tarea-cuando', class: 'campo', onchange: e => { borrador.cuando = e.target.value; } },
      [['abierta', 'Cada día hasta que la marque'], ['hoy', 'Solo para hoy'], ['mañana', 'Para mañana']].map(([v, t]) => el('option', { value: v, selected: borrador.cuando === v }, t)));
    const enviar = e => {
      e.preventDefault();
      if (!nombre.value.trim()) return nombre.focus();
      const dia = { hoy, mañana: sumarDias(hoy, 1) }[cuando.value] || null;
      let repetida = false;
      if (!guardar(ctx, d => { repetida = crearTarea(d, { nombre: nombre.value, dia }, hoy).repetida; })) return;
      Object.assign(borrador, { nombre: '', cuando: 'abierta' });
      abiertas.delete('escribir');
      aviso(repetida ? 'Ya la tenías pendiente' : 'Tarea añadida');
      ctx.refrescar();
    };
    return desplegable('escribir', 'Escribir una tarea', el('form', { class: 'pila', onsubmit: enviar },
      el('label', { class: 'campo-titulo', for: 'tarea-nombre' }, 'Qué tienes que hacer'), nombre,
      el('label', { class: 'campo-titulo', for: 'tarea-cuando' }, 'Cuándo te la recuerdo'), cuando,
      el('button', { type: 'submit', class: 'boton ancho' }, 'Añadir')));
  }

  function desplegable(clave, titulo, ...cuerpo) {
    return el('details', {
      class: 'desplegable', open: abiertas.has(clave),
      ontoggle: e => { if (e.target.open) abiertas.add(clave); else abiertas.delete(clave); }
    }, el('summary', null, titulo), cuerpo);
  }

  return el('section', { class: 'tarjeta-hoy', 'aria-labelledby': 'titulo-pendiente' },
    el('h2', { class: 'agenda-seccion', id: 'titulo-pendiente' }, 'Pendiente'),
    pendientes.length + hechas.length
      ? el('ul', { class: 'agenda' }, [...pendientes, ...hechas].map(fila))
      : el('p', { class: 'vacio' }, 'Nada pendiente. Dicta lo que tengas entre manos y te lo recordaré aquí cada día hasta que lo marques.'),
    aMano(),
    proximas.length ? desplegable('proximas', 'Más adelante (' + proximas.length + ')', el('ul', { class: 'agenda' }, proximas.map(fila))) : null,
    terminadas.length ? desplegable('hechas', 'Hechas (' + terminadas.length + ')', el('ul', { class: 'lista' }, terminadas.slice(0, HISTORIAL_MAXIMO).map(t =>
      el('li', null, el('p', { class: 'casilla-titulo' }, t.nombre), el('p', { class: 'suave' }, 'Hecha el ' + fechaLarga(t.hecha)))))) : null);
}
