/* Modo gimnasio: un ejercicio por pantalla, series rellenadas con el objetivo y temporizador de descanso. */
import { el, aviso } from '../ui.js';
import { fechaLarga } from '../fechas.js';
import { diaDelPlan, pesoObjetivoEfectivo } from '../plan.js';
import { leerNumero } from '../datos.js';
import { numero, textoObjetivo, textoCardio, resumenSesion } from '../formato.js';
import { ultimasSesiones } from '../sesiones.js';
import { fechaDeSesion, apuntarSerie, edicionVigente, valoresSerie } from '../gimnasio.js';

const DESCANSO_POR_DEFECTO = 90;

// Se conserva al repintar o al cambiar de pestaña mientras la app sigue abierta.
const estado = {
  dia: null,          // fecha de la sesión que se está mostrando (puede ser ayer tras la medianoche)
  indice: 0,          // ejercicio en pantalla
  edicion: {},        // { [ejercicio]: edicionVigente(...) } lo tocado a mano en la serie siguiente
  descanso: null,     // { fin: ms, total: s }
  ultimaSerie: 0,     // ms de la última serie apuntada
  terminada: false    // se pulsó «Terminar»
};
let reloj = null;

const registroVacio = () => ({ comidas: {}, series: {}, estudio: {}, habitos: {} });

/* Lista de cardio con el botón «Hecho» (entrenoHecho). La usa también «Tu día». */
export function cardioConHecho(ctx, entreno, reg, fecha = ctx.hoy) {
  const hecho = reg.entrenoHecho === true;
  const alternar = () => {
    ctx.almacen.actualizar(d => {
      const r = d.dias[fecha] ??= registroVacio();
      if (hecho) delete r.entrenoHecho; else r.entrenoHecho = true;
    });
    if (!hecho) aviso('Entreno apuntado');
    ctx.refrescar();
  };
  return el('div', { class: 'pila' },
    el('ul', { class: 'lista lista-simple' }, (entreno.cardio || []).map(c => el('li', null, textoCardio(c)))),
    el('button', { type: 'button', class: 'boton ancho' + (hecho ? ' secundario' : ''), 'aria-pressed': String(hecho), onclick: alternar },
      hecho ? 'Hecho ✓' : 'Hecho'));
}

const minSeg = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const restante = () => Math.max(0, Math.ceil((estado.descanso.fin - Date.now()) / 1000));

function arrancarReloj() {
  if (reloj) return;
  reloj = setInterval(() => {
    if (!estado.descanso) { clearInterval(reloj); reloj = null; return; }
    const s = restante();
    const tiempo = document.getElementById('descanso-tiempo');
    const barra = document.getElementById('descanso-barra');
    if (tiempo) tiempo.textContent = minSeg(s);
    if (barra) barra.style.transform = 'scaleX(' + (s / estado.descanso.total) + ')';
    if (s <= 0) terminarDescanso(true);
  }, 250);
}

function terminarDescanso(acabado) {
  estado.descanso = null;
  clearInterval(reloj);
  reloj = null;
  document.getElementById('descanso')?.remove();
  if (acabado) {
    // Chrome bloquea (y lo apunta en la consola) vibrar sin un toque previo del usuario.
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate([200, 100, 200]);
    aviso('Descanso terminado: a por la siguiente');
  }
}

function panelDescanso() {
  if (!estado.descanso) return null;
  const s = restante();
  arrancarReloj();
  return el('div', { class: 'descanso', id: 'descanso', role: 'timer', 'aria-label': 'Descanso' },
    el('div', { class: 'descanso-barra', id: 'descanso-barra', style: 'transform: scaleX(' + (s / estado.descanso.total) + ')' }),
    el('span', { class: 'descanso-texto' }, 'Descanso'),
    el('span', { class: 'descanso-tiempo', id: 'descanso-tiempo' }, minSeg(s)),
    el('button', { type: 'button', class: 'boton secundario', onclick: () => terminarDescanso(false) }, 'Saltar'));
}

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const datos = almacen.instantanea();
  // Una sesión a medias que cruza la medianoche se sigue apuntando en su día.
  const sesion = estado.dia ? { fecha: estado.dia, ultimaSerie: estado.ultimaSerie, terminada: estado.terminada } : null;
  const fecha = fechaDeSesion(plan, datos, sesion, hoy, Date.now());
  if (estado.dia !== fecha) {
    Object.assign(estado, { dia: fecha, indice: 0, edicion: {}, ultimaSerie: 0, terminada: false });
  }
  const delPlan = plan ? diaDelPlan(plan, fecha) : null;
  const entreno = delPlan ? delPlan.dia.entreno : null;
  const ejercicios = entreno?.ejercicios || [];
  const reg = { ...registroVacio(), ...(datos.dias[fecha] || {}) };

  if (!ejercicios.length) {
    contenedor.replaceChildren(
      el('h1', { class: 'titulo' }, entreno?.nombre || 'Entreno'),
      !entreno
        ? el('div', { class: 'vacio' },
          el('p', null, delPlan ? 'Hoy toca descanso.' : 'Hoy no hay entreno en el plan.'),
          el('p', { class: 'suave' }, delPlan
            ? 'El cuerpo también progresa mientras recupera.'
            : 'Cuando llegue el plan nuevo verás aquí la sesión del día.'))
        : cardioConHecho(ctx, entreno, reg, fecha));
    return;
  }

  estado.indice = Math.min(Math.max(estado.indice, 0), ejercicios.length - 1);
  const ep = ejercicios[estado.indice];
  const e = ep.ejercicio;
  const nombre = plan.ejercicios?.[e]?.nombre ?? e;
  const serie = reg.series[e];
  const hechas = serie?.hechas || [];
  const efectivo = pesoObjetivoEfectivo(plan, ep, datos.ajustesEntreno);
  const objetivo = serie?.objetivo || { series: ep.series, reps: ep.reps, peso: efectivo };
  const completos = ejercicios.filter(x => (reg.series[x.ejercicio]?.hechas?.length || 0) >= x.series).length;
  const pista = el('p', { class: 'pista', role: 'alert', hidden: true });

  const guardar = cambio => {
    try {
      almacen.actualizar(cambio);
      return true;
    } catch (err) {
      aviso(err.message);
      return false;
    }
  };
  // Corregir o deshacer series ya apuntadas de este ejercicio.
  const cambiarHechas = cambio => guardar(d => {
    const hechasGuardadas = d.dias[fecha]?.series?.[e]?.hechas;
    if (hechasGuardadas) cambio(hechasGuardadas);
  });

  const leerSerie = (kgTexto, repsTexto) => {
    const kg = leerNumero(String(kgTexto));
    const reps = leerNumero(String(repsTexto));
    if (kg === null || kg < 0 || kg > 1000 || reps === null || reps < 0 || reps > 200 || !Number.isInteger(reps)) return null;
    return { kg, reps };
  };

  // Serie siguiente: rellenada con el objetivo; lo tocado a mano solo vale para esa serie.
  const edicion = estado.edicion[e] = edicionVigente(estado.edicion[e], objetivo, hechas.length);
  const valores = valoresSerie(edicion);

  function marcar() {
    const actuales = valoresSerie(edicion);
    const s = leerSerie(actuales.kg, actuales.reps);
    if (!s) {
      pista.textContent = 'Revisa los kilos y las repeticiones: solo números, por ejemplo 62,5 y 8.';
      pista.hidden = false;
      return;
    }
    if (!guardar(d => apuntarSerie(d, fecha, e, objetivo, s))) return;
    estado.ultimaSerie = Date.now();
    estado.terminada = false;
    const descanso = ep.descanso ?? DESCANSO_POR_DEFECTO;
    if (descanso > 0) estado.descanso = { fin: Date.now() + descanso * 1000, total: descanso };
    ctx.refrescar();
  }

  function campoNumero(valor, etiqueta, modo, alCambiar) {
    const c = el('input', {
      class: 'num', type: 'text', inputmode: modo, enterkeyhint: 'done', autocomplete: 'off',
      value: valor, 'aria-label': etiqueta
    });
    c.addEventListener('focus', () => c.select());
    c.addEventListener('keydown', ev => { if (ev.key === 'Enter') c.blur(); });
    alCambiar(c);
    return c;
  }

  const filas = [];
  const total = Math.max(objetivo.series, hechas.length);
  for (let i = 0; i < total; i++) {
    const n = i + 1;
    if (i < hechas.length) {
      // Hecha: se puede corregir tocando los números.
      const h = hechas[i];
      const kg = campoNumero(numero(h.kg), 'Kilos de la serie ' + n, 'decimal', c => c.addEventListener('change', () => corregir(i, c, 'kg')));
      const reps = campoNumero(String(h.reps), 'Repeticiones de la serie ' + n, 'numeric', c => c.addEventListener('change', () => corregir(i, c, 'reps')));
      filas.push(el('li', { class: 'serie hecha' },
        el('span', { class: 'serie-n' }, n), kg, el('span', { class: 'por' }, 'kg ×'), reps,
        el('span', { class: 'serie-ok', 'aria-label': 'Serie ' + n + ' hecha' }, '✓')));
    } else if (i === hechas.length) {
      const kg = campoNumero(valores.kg, 'Kilos de la serie ' + n, 'decimal', c => c.addEventListener('input', () => { edicion.kg = c.value; }));
      const reps = campoNumero(valores.reps, 'Repeticiones de la serie ' + n, 'numeric', c => c.addEventListener('input', () => { edicion.reps = c.value; }));
      filas.push(el('li', { class: 'serie actual' },
        el('span', { class: 'serie-n' }, n), kg, el('span', { class: 'por' }, 'kg ×'), reps,
        el('button', { type: 'button', class: 'serie-marcar', 'aria-label': 'Guardar la serie ' + n, onclick: marcar }, '✓')));
    } else {
      filas.push(el('li', { class: 'serie pendiente', 'aria-hidden': 'true' },
        el('span', { class: 'serie-n' }, n),
        el('span', { class: 'num' }, numero(objetivo.peso || 0)), el('span', { class: 'por' }, 'kg ×'),
        el('span', { class: 'num' }, String(objetivo.reps)), el('span', { class: 'serie-ok' })));
    }
  }

  function corregir(i, campo, que) {
    const h = hechas[i];
    const s = leerSerie(que === 'kg' ? campo.value : h.kg, que === 'reps' ? campo.value : h.reps);
    if (!s) {
      pista.textContent = 'Revisa ese número: no se ha cambiado la serie ' + (i + 1) + '.';
      pista.hidden = false;
      campo.value = que === 'kg' ? numero(h.kg) : String(h.reps);
      return;
    }
    pista.hidden = true;
    if (cambiarHechas(x => { x[i] = s; })) {
      hechas[i] = s;
      aviso('Serie ' + (i + 1) + ' corregida');
    }
  }

  function deshacer() {
    if (cambiarHechas(x => { x.pop(); })) {
      aviso('Última serie borrada');
      ctx.refrescar();
    }
  }

  const ir = paso => { estado.indice += paso; ctx.refrescar(); window.scrollTo(0, 0); };
  const ejercicioHecho = hechas.length >= objetivo.series;
  const ultimo = estado.indice === ejercicios.length - 1;
  const historial = ultimasSesiones(datos, e, fecha);

  contenedor.replaceChildren(el('div', { class: 'gimnasio' },
    el('header', { class: 'gimnasio-cabecera' },
      el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Ejercicio anterior', disabled: estado.indice === 0, onclick: () => ir(-1) }, '‹'),
      el('p', null,
        el('strong', null, entreno.nombre || 'Entreno'),
        el('span', { class: 'suave' }, 'Ejercicio ' + (estado.indice + 1) + ' de ' + ejercicios.length)),
      el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Ejercicio siguiente', disabled: ultimo, onclick: () => ir(1) }, '›')),
    fecha !== hoy ? el('p', { class: 'rotulo' }, 'Sigues con la sesión del ' + fechaLarga(fecha) + '. Al terminarla pasarás a la de hoy.') : null,
    completos === ejercicios.length ? el('p', { class: 'rotulo rotulo-bien' }, 'Sesión completa. Buen trabajo.') : null,
    el('h1', { class: 'gimnasio-nombre' }, nombre),
    el('p', { class: 'gimnasio-objetivo' }, textoObjetivo(objetivo)),
    !serie?.objetivo && efectivo !== ep.peso ? el('p', { class: 'suave' }, 'Ajustado por ti; el plan decía ' + numero(ep.peso) + ' kg.') : null,
    ep.nota ? el('p', { class: 'gimnasio-nota' }, ep.nota) : null,
    el('ol', { class: 'series', 'aria-label': 'Series' }, filas),
    pista,
    hechas.length ? el('button', { type: 'button', class: 'enlace', onclick: deshacer }, 'Deshacer la última serie') : null,
    ejercicioHecho
      ? (ultimo
        ? el('button', { type: 'button', class: 'boton ancho', onclick: () => { estado.terminada = true; terminarDescanso(false); ctx.ir('hoy'); } }, 'Terminar')
        : el('button', { type: 'button', class: 'boton ancho', onclick: () => ir(1) }, 'Siguiente ejercicio'))
      : null,
    historial.length ? el('section', { class: 'historial' },
      el('h2', null, 'Últimas sesiones'),
      el('ul', { class: 'lista lista-simple' }, historial.map(s => el('li', null,
        el('span', null, fechaLarga(s.fecha)), el('span', { class: 'suave' }, resumenSesion(s.hechas)))))) : null,
    (entreno.cardio || []).length && ultimo ? el('section', { class: 'historial' },
      el('h2', null, 'Cardio'),
      cardioConHecho(ctx, entreno, reg, fecha)) : null,
    panelDescanso()));
}
