/* Pantalla «Físico»: cómo va la semana, qué tocaría hoy, la lista de ejercicios por grupos para montar
   la sesión, y el registro de carreras y otras actividades. Todo se guarda en el día en curso. */
import { el, aviso } from '../ui.js';
import { diasEntre, sumarDias } from '../fechas.js';
import { leerNumero } from '../datos.js';
import { numero, textoObjetivo } from '../formato.js';
import { GRUPOS, ACTIVIDADES, catalogo, claveNueva, mismoNombre } from '../ejercicios.js';
import {
  ejerciciosDe, cardioDe, entrenoGimnasio, ejercicioNuevo, sesionDesdePlan, sesionMinima, ultimaVezGrupo, grupoHecho,
  grupoDe, totalSeries, tipoCardio
} from '../sesion.js';
import { progresoSemana, propuesta, sesionesPlan, diasEnfermo } from '../objetivo.js';
import { fechaEnCurso } from './entreno.js';
import { botonDictar } from './tarjetas-hoy.js';

// Se conserva al repintar mientras la app sigue abierta.
const estado = {
  fecha: null,
  grupo: null,        // 'superior' | 'inferior' | 'core' | 'cardio'
  creando: false,     // formulario de ejercicio propio abierto
  malDia: false,      // «¿Un mal día?» desplegado
  cardio: null        // { tipo, minutos, km, origen } escrito y aún sin guardar
};

const OPCIONES = [['superior', GRUPOS.superior], ['inferior', GRUPOS.inferior], ['core', GRUPOS.core], ['cardio', 'Correr y otros']];
const TITULO = { superior: 'tren superior', inferior: 'tren inferior', core: 'core', cardio: 'correr' };
const SERIES_MAXIMAS = 12;

const registroVacio = () => ({ comidas: {}, series: {}, estudio: {}, habitos: {} });
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

export function haceCuanto(fecha, hoy) {
  if (!fecha) return 'Sin registros';
  const n = diasEntre(fecha, hoy);
  return n === 1 ? 'Última vez: ayer' : 'Última vez: hace ' + n + ' días';
}

/* Contadores de la semana. También los enseña la tarjeta «Tu objetivo» de Hoy. */
export function contadoresSemana(p) {
  const uno = (nombre, { hechas, meta }) => (meta === 0 && hechas === 0 ? null : el('div', { class: 'contador' + (hechas >= meta ? ' cumplido' : '') },
    el('p', { class: 'contador-cifra' }, el('strong', null, String(hechas)), ' de ' + meta, hechas >= meta ? el('span', { 'aria-hidden': 'true' }, ' ✓') : null),
    el('p', { class: 'contador-nombre' }, nombre),
    el('span', { class: 'mini-barra area-entreno', 'aria-hidden': 'true' },
      el('span', { class: 'mini-relleno', style: 'width:' + (meta ? Math.min(100, Math.round(100 * hechas / meta)) : 100) + '%' }))));
  return el('div', { class: 'contadores' }, uno('Gimnasio', p.gimnasio), uno('Carreras', p.carrera));
}

/* Una frase sobre lo que falta esta semana. */
export function fraseSemana(p) {
  if (p.sinMeta) return 'Esta semana no tiene objetivo en el plan. Lo que entrenes queda registrado igual.';
  if (p.cumplida) return 'Objetivo de la semana cumplido.';
  if (p.aviso === 'imposible') return 'Ya no caben todas las sesiones de esta semana. Cada una que hagas suma igual.';
  const quedan = p.faltan === 1 ? 'Te queda 1 sesión' : 'Te quedan ' + p.faltan + ' sesiones';
  return quedan + ' y ' + plural(p.dias, 'día', 'días') + (p.aviso === 'justo' ? ': vas justo, no dejes pasar hoy.' : '.');
}

export function textoPropuesta(p) {
  if (p.tipo === 'descanso') {
    return {
      enfermo: 'Hoy toca recuperarte', hecho: 'Ya has entrenado hoy', cumplida: 'Semana cumplida: hoy puedes descansar',
      'sin-plan': 'Elige qué quieres entrenar'
    }[p.motivo];
  }
  return 'Te tocaría ' + TITULO[p.grupo];
}

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const datos = almacen.instantanea();
  // Si hay una sesión a medias que cruzó la medianoche, se edita esa.
  const fecha = fechaEnCurso(plan, datos, hoy);
  const cat = catalogo(plan, datos);
  const reg = { ...registroVacio(), ...(datos.dias[fecha] || {}) };
  const semana = progresoSemana(plan, datos, fecha);
  const toca = propuesta(plan, datos, fecha);
  const enMarcha = entrenoGimnasio(plan, datos, fecha, cat);
  const lista = enMarcha ? enMarcha.ejercicios : ejerciciosDe(reg);
  const enfermo = reg.enfermo === true;
  if (estado.fecha !== fecha) Object.assign(estado, { fecha, grupo: null, creando: false, malDia: false, cardio: null });
  estado.grupo ??= grupoDe(lista, cat) || toca.grupo || 'superior';

  const hechas = clave => reg.series[clave]?.hechas?.length || 0;

  /* ---------- Escrituras ---------- */

  function guardar(cambio) {
    try {
      almacen.actualizar(d => {
        const r = d.dias[fecha] ??= registroVacio();
        r.series ??= {};
        cambio(r, d);
      });
      return true;
    } catch (e) {
      aviso(e.message);
      return false;
    }
  }

  // Cambia la sesión de hoy. Si venía de la versión anterior (series sobre el plan), primero la copia.
  function cambiarSesion(cambio) {
    const ok = guardar(r => {
      r.sesion ??= enMarcha ? sesionDesdePlan(enMarcha, fecha) : { empezada: false, ejercicios: [] };
      r.sesion.ejercicios = ejerciciosDe(r);
      cambio(r.sesion);
      if (!r.sesion.ejercicios.length && !totalSeries(r)) delete r.sesion;
    });
    if (ok) ctx.refrescar();
  }

  function ponerSesion(sesion) {
    if (!guardar(r => { r.sesion = sesion; })) return;
    if (sesion.empezada) ctx.ir('entreno');
    else { estado.grupo = grupoDe(sesion.ejercicios, cat) || estado.grupo; ctx.refrescar(); }
  }

  const alternarEjercicio = clave => cambiarSesion(s => {
    const i = s.ejercicios.findIndex(e => e.ejercicio === clave);
    if (i >= 0) s.ejercicios.splice(i, 1);
    else s.ejercicios.push(ejercicioNuevo(plan, datos, clave, fecha, cat));
  });

  /* Tras repintar, el botón tocado es otro nodo: se devuelve el foco al que ocupa su lugar. */
  const conFoco = (clave, accion) => () => {
    accion();
    contenedor.querySelector('[data-foco="' + clave + '"]')?.focus({ preventScroll: true });
  };

  /* ---------- Tarjetas ---------- */

  function tarjetaSemana() {
    return el('section', { class: 'bloque', 'aria-labelledby': 'titulo-semana-fisico' },
      el('h2', { id: 'titulo-semana-fisico' }, 'Esta semana'),
      semana.sinMeta ? null : contadoresSemana(semana),
      el('p', { class: semana.aviso === 'justo' ? 'rotulo' : 'suave' }, fraseSemana(semana)),
      semana.minimas.usadas ? el('p', { class: 'suave' }, 'Has usado ' + semana.minimas.usadas + ' de ' + plural(semana.minimas.tope, 'sesión mínima', 'sesiones mínimas') + ' de esta semana.') : null);
  }

  function tarjetaHoy() {
    const caja = (titulo, dato, ...botones) => el('section', { class: 'ahora area-entreno', 'aria-label': 'Hoy' },
      el('p', { class: 'ahora-cuando' }, 'Hoy'),
      el('h2', { class: 'ahora-titulo' }, titulo),
      dato ? el('p', { class: 'ahora-dato' }, dato) : null,
      botones.length ? el('div', { class: 'ahora-acciones' }, botones) : null);
    const boton = (texto, onclick, clase = 'boton-area') => el('button', { type: 'button', class: 'boton ' + clase, onclick }, texto);

    if (enMarcha) {
      const total = totalSeries(reg);
      const previstas = lista.reduce((t, e) => t + e.series, 0);
      return caja(enMarcha.nombre || 'Mi sesión', total + ' de ' + plural(previstas, 'serie hecha', 'series hechas'),
        boton(total >= previstas ? 'Ver la sesión' : total ? 'Seguir entreno' : 'Empezar entreno', () => ctx.ir('entreno')));
    }
    if (toca.tipo === 'descanso') {
      const dias = diasEnfermo(datos, fecha);
      return caja(textoPropuesta(toca), toca.motivo === 'enfermo'
        ? 'Hoy no cuenta y el objetivo de la semana baja en una sesión.' + (dias >= 3 ? ' Llevas ' + dias + ' días así: consulta a un médico.' : '')
        : toca.motivo === 'hecho' ? 'Si te apetece más, puedes añadirlo abajo.' : 'Abajo tienes todos los ejercicios por si quieres hacer algo.');
    }
    if (toca.tipo === 'carrera') {
      const c = toca.entreno?.cardio?.[0];
      return caja(textoPropuesta(toca), c ? c.nombre + (c.minutos ? ' · ' + c.minutos + ' min' : '') : null,
        boton('Apuntar la carrera', () => {
          estado.grupo = 'cardio';
          estado.cardio = { tipo: tipoCardio(c?.nombre), minutos: c?.minutos ? String(c.minutos) : '', km: '', origen: toca.origen };
          ctx.refrescar();
          document.getElementById('formulario-cardio')?.scrollIntoView({ block: 'center' });
        }));
    }
    if (!toca.entreno) return caja(textoPropuesta(toca), 'Elige abajo los ejercicios que quieras.');
    // Con ejercicios ya elegidos, la propuesta no los pisa sin querer: solo se enseña.
    return caja(textoPropuesta(toca),
      toca.entreno.nombre + ' · ' + plural(toca.entreno.ejercicios.length, 'ejercicio', 'ejercicios'),
      lista.length ? null : boton('Hacer la propuesta', () => ponerSesion(sesionDesdePlan(toca.entreno, toca.origen))),
      lista.length ? null : boton('Cambiarla', () => ponerSesion(sesionDesdePlan(toca.entreno, toca.origen, false)), 'secundario'));
  }

  function grupos() {
    return el('div', { class: 'grupos', role: 'group', 'aria-label': 'Qué quieres entrenar' }, OPCIONES.map(([g, nombre]) => el('button', {
      type: 'button', class: 'grupo', 'aria-pressed': String(estado.grupo === g), 'data-foco': 'grupo-' + g,
      onclick: conFoco('grupo-' + g, () => { estado.grupo = g; estado.creando = false; ctx.refrescar(); })
    },
      el('strong', null, nombre, estado.grupo === g ? el('span', { 'aria-hidden': 'true' }, ' ✓') : null),
      el('small', null, toca.grupo === g ? 'Te tocaría hoy' : haceCuanto(ultimaVezGrupo(datos, g, fecha, cat), fecha)))));
  }

  function filaEjercicio(clave, ficha) {
    const dentro = lista.some(e => e.ejercicio === clave);
    const conSeries = hechas(clave) > 0;
    const nuevo = dentro ? lista.find(e => e.ejercicio === clave) : ejercicioNuevo(plan, datos, clave, fecha, cat);
    const usado = ficha.propio && !dentro && !Object.values(datos.dias).some(r => r.series?.[clave]?.hechas?.length);
    return el('li', { class: 'fila-ejercicio' },
      el('div', { class: 'fila-ejercicio-texto' },
        el('span', { class: 'fila-ejercicio-nombre' }, ficha.nombre),
        el('span', { class: 'suave' }, textoObjetivo({ ...nuevo, peso: nuevo.peso || 0 }) + (ficha.unidad ? ' ' + ficha.unidad : ''))),
      usado ? el('button', {
        type: 'button', class: 'enlace', 'aria-label': 'Borrar ' + ficha.nombre + ' de tu lista',
        onclick: () => { if (guardar((r, d) => { delete d.ejerciciosPropios[clave]; })) { aviso('Ejercicio borrado'); ctx.refrescar(); } }
      }, 'Borrar') : null,
      conSeries ? el('span', { class: 'etiqueta-hecha' }, plural(hechas(clave), 'serie', 'series') + ' ✓')
        : el('button', {
          type: 'button', class: 'boton-añadir', 'aria-pressed': String(dentro), 'data-foco': 'ej-' + clave,
          'aria-label': (dentro ? 'Quitar ' : 'Añadir ') + ficha.nombre, onclick: conFoco('ej-' + clave, () => alternarEjercicio(clave))
        }, dentro ? 'Añadido ✓' : 'Añadir'));
  }

  function formularioPropio(grupo) {
    if (!estado.creando) {
      return el('button', { type: 'button', class: 'enlace', onclick: () => { estado.creando = true; ctx.refrescar(); document.getElementById('nombre-propio')?.focus(); } },
        '¿No está el tuyo? Créalo');
    }
    const nombre = el('input', { id: 'nombre-propio', class: 'campo', type: 'text', maxlength: 60, autocomplete: 'off', enterkeyhint: 'done' });
    const corporal = el('input', { type: 'checkbox' });
    const pista = el('p', { class: 'pista', role: 'alert', hidden: true });
    const enviar = e => {
      e.preventDefault();
      const texto = nombre.value.trim();
      const error = !texto ? 'Escribe el nombre del ejercicio.' : mismoNombre(texto, cat) ? 'Ese ejercicio ya está en la lista.' : null;
      if (error) { pista.textContent = error; pista.hidden = false; nombre.focus(); return; }
      const clave = claveNueva(texto, cat);
      if (!guardar((r, d) => {
        (d.ejerciciosPropios ??= {})[clave] = { nombre: texto, grupo, tipo: 'compuesto', ...(corporal.checked ? { corporal: true } : {}) };
      })) return;
      estado.creando = false;
      aviso('Ejercicio creado');
      ctx.refrescar();
    };
    return el('form', { class: 'pila', onsubmit: enviar },
      el('label', { class: 'campo-titulo', for: 'nombre-propio' }, 'Nombre del ejercicio (' + GRUPOS[grupo].toLowerCase() + ')'),
      nombre,
      el('label', { class: 'casilla' }, corporal, el('span', null, 'Se hace sin peso')),
      pista,
      el('div', { class: 'ahora-acciones' },
        el('button', { type: 'submit', class: 'boton' }, 'Crear'),
        el('button', { type: 'button', class: 'boton secundario', onclick: () => { estado.creando = false; ctx.refrescar(); } }, 'Cancelar')));
  }

  function bloqueEjercicios(grupo) {
    const musculos = new Map();
    for (const [clave, ficha] of Object.entries(cat)) {
      if (ficha.grupo !== grupo) continue;
      if (!musculos.has(ficha.musculo)) musculos.set(ficha.musculo, []);
      musculos.get(ficha.musculo).push([clave, ficha]);
    }
    const repite = !enMarcha && grupo !== 'core' && grupoHecho(datos, sumarDias(fecha, -1), cat) === grupo;
    return el('section', { class: 'bloque', 'aria-label': 'Ejercicios de ' + TITULO[grupo] },
      repite ? el('p', { class: 'rotulo' }, 'Ayer ya entrenaste ' + TITULO[grupo] + '. Puedes repetir, pero recuperas mejor si cambias.') : null,
      [...musculos].map(([musculo, fichas]) => el('div', null,
        el('h3', { class: 'musculo' }, musculo),
        el('ul', { class: 'lista' }, fichas.map(([clave, ficha]) => filaEjercicio(clave, ficha))))),
      formularioPropio(grupo));
  }

  function bloqueCardio() {
    const c = estado.cardio ??= { tipo: 'rodaje', minutos: '', km: '', origen: null };
    const pista = el('p', { class: 'pista', role: 'alert', hidden: true });
    const tipo = el('select', { class: 'campo', id: 'cardio-tipo', onchange: e => { c.tipo = e.target.value; } },
      Object.entries(ACTIVIDADES).map(([k, nombre]) => el('option', { value: k, selected: c.tipo === k }, nombre)));
    const campo = (clave, id, modo) => {
      const i = el('input', { class: 'campo', id, type: 'text', inputmode: modo, enterkeyhint: 'done', autocomplete: 'off', value: c[clave] });
      i.addEventListener('input', () => { c[clave] = i.value; });
      return i;
    };
    const minutos = campo('minutos', 'cardio-minutos', 'numeric');
    const km = campo('km', 'cardio-km', 'decimal');
    const enviar = e => {
      e.preventDefault();
      const m = leerNumero(minutos.value), k = km.value.trim() === '' ? 0 : leerNumero(km.value);
      const error = m === null || m <= 0 || m > 600 ? 'Escribe los minutos con números, por ejemplo 35.'
        : k === null || k < 0 || k > 200 ? 'Escribe los kilómetros con números, por ejemplo 5,2, o déjalos en blanco.' : null;
      if (error) { pista.textContent = error; pista.hidden = false; return; }
      if (!guardar(r => { r.cardio = [...cardioDe(r), { tipo: c.tipo, minutos: m, ...(k > 0 ? { km: k } : {}), ...(c.origen ? { origen: c.origen } : {}) }]; })) return;
      estado.cardio = null;
      aviso(ACTIVIDADES[c.tipo] + ' apuntado: ' + numero(m) + ' min');
      ctx.refrescar();
    };
    const hechos = cardioDe(reg);
    return el('section', { class: 'bloque', 'aria-label': 'Correr y otros' },
      hechos.length ? el('ul', { class: 'lista' }, hechos.map((x, i) => el('li', { class: 'fila-ejercicio' },
        el('div', { class: 'fila-ejercicio-texto' },
          el('span', { class: 'fila-ejercicio-nombre' }, (ACTIVIDADES[x.tipo] || x.tipo) + ' ✓'),
          el('span', { class: 'suave' }, numero(x.minutos) + ' min' + (x.km > 0 ? ' · ' + numero(x.km) + ' km' : ''))),
        el('button', {
          type: 'button', class: 'enlace', 'aria-label': 'Borrar ' + (ACTIVIDADES[x.tipo] || x.tipo),
          onclick: () => { if (guardar(r => { r.cardio = cardioDe(r).filter((_, j) => j !== i); })) { aviso('Borrado'); ctx.refrescar(); } }
        }, 'Borrar')))) : null,
      el('form', { class: 'pila', id: 'formulario-cardio', onsubmit: enviar },
        el('label', { class: 'campo-titulo', for: 'cardio-tipo' }, 'Qué has hecho'), tipo,
        el('div', { class: 'dos-campos' },
          el('div', null, el('label', { class: 'campo-titulo', for: 'cardio-minutos' }, 'Minutos'), minutos),
          el('div', null, el('label', { class: 'campo-titulo', for: 'cardio-km' }, 'Km (opcional)'), km)),
        pista,
        el('button', { type: 'submit', class: 'boton boton-area area-entreno ancho' }, 'Guardar')),
      el('p', { class: 'suave' }, 'Desde 20 minutos cuenta como carrera de la semana, también el tenis y el pádel. Entre 10 y 19, o andando, como mínima.'));
  }

  function miSesion() {
    if (!lista.length) return null;
    const mover = (i, a) => cambiarSesion(s => { const [x] = s.ejercicios.splice(i, 1); s.ejercicios.splice(a, 0, x); });
    const series = (i, delta) => cambiarSesion(s => {
      const e = s.ejercicios[i];
      e.series = Math.min(SERIES_MAXIMAS, Math.max(1, hechas(e.ejercicio), e.series + delta));
    });
    return el('section', { class: 'bloque', id: 'mi-sesion', 'aria-labelledby': 'titulo-mi-sesion' },
      el('h2', { id: 'titulo-mi-sesion' }, 'Mi sesión de hoy'),
      el('ol', { class: 'lista' }, lista.map((e, i) => {
        const nombre = cat[e.ejercicio]?.nombre ?? e.ejercicio;
        const boton = (texto, etiqueta, foco, accion, disabled = false) => el('button', {
          type: 'button', class: 'boton-mini', 'aria-label': etiqueta + ': ' + nombre, disabled, 'data-foco': foco + e.ejercicio, onclick: conFoco(foco + e.ejercicio, accion)
        }, texto);
        const n = hechas(e.ejercicio);
        return el('li', { class: 'mi-ejercicio' },
          el('p', { class: 'fila-ejercicio-nombre' }, nombre),
          el('p', { class: 'suave' }, e.reps + ' ' + (cat[e.ejercicio]?.unidad || 'reps') + (e.peso > 0 ? ' con ' + numero(e.peso) + ' kg' : '') + (n ? ' · ' + plural(n, 'serie hecha', 'series hechas') : '')),
          el('div', { class: 'mi-ejercicio-botones' },
            boton('−', 'Una serie menos', 'menos-', () => series(i, -1), e.series <= Math.max(1, n)),
            el('span', { class: 'mi-ejercicio-series' }, plural(e.series, 'serie', 'series')),
            boton('+', 'Una serie más', 'mas-', () => series(i, 1), e.series >= SERIES_MAXIMAS),
            el('span', { class: 'hueco' }),
            boton('↑', 'Subir', 'subir-', () => mover(i, i - 1), i === 0),
            boton('↓', 'Bajar', 'bajar-', () => mover(i, i + 1), i === lista.length - 1),
            // Con series apuntadas no se quita: lo hecho no se pierde.
            boton('✕', 'Quitar', 'quitar-', () => alternarEjercicio(e.ejercicio), n > 0)));
      })),
      totalSeries(reg) ? null : el('button', {
        type: 'button', class: 'enlace', onclick: () => { if (guardar(r => { delete r.sesion; })) { aviso('Sesión vaciada'); ctx.refrescar(); } }
      }, 'Vaciar la sesión'));
  }

  function pieSesion() {
    if (!lista.length || (enMarcha && totalSeries(reg) >= lista.reduce((t, e) => t + e.series, 0))) return null;
    return el('div', { class: 'pie-sesion' },
      el('button', {
        type: 'button', class: 'boton boton-area area-entreno ancho',
        onclick: () => {
          if (!enMarcha && !guardar(r => { r.sesion.empezada = true; })) return;
          ctx.ir('entreno');
        }
      }, (totalSeries(reg) ? 'Seguir entreno' : 'Empezar entreno') + ' · ' + plural(lista.length, 'ejercicio', 'ejercicios')));
  }

  function malDia() {
    const gimnasio = toca.tipo === 'gimnasio' ? toca : sesionesPlan(plan, fecha, cat).find(s => s.tipo === 'gimnasio');
    const puedeMinima = !enfermo && !lista.length;
    return el('details', { class: 'bloque mal-dia', open: estado.malDia || enfermo, ontoggle: e => { estado.malDia = e.target.open; } },
      el('summary', null, '¿Un mal día?'),
      puedeMinima ? el('div', { class: 'pila' },
        el('p', null, 'Haz lo mínimo: un ejercicio, 3 series, y 10 minutos andando. Son unos 20 minutos y no rompes la semana.'),
        el('p', { class: 'suave' }, semana.minimas.usadas >= semana.minimas.tope
          ? 'Ya has usado la sesión mínima de esta semana. Esta queda registrada, pero no suma al objetivo.'
          : 'Suma al objetivo una vez por semana.'),
        el('button', { type: 'button', class: 'boton secundario', onclick: () => ponerSesion(sesionMinima(plan, datos, toca.tipo === 'gimnasio' ? toca : { entreno: gimnasio?.entreno }, fecha, cat)) },
          'Hoy no puedo con todo')) : null,
      el('div', { class: 'pila' },
        el('p', null, enfermo ? 'Has marcado hoy como día enfermo o con dolor.' : 'Con fiebre o dolor no se entrena. Ese día quita una sesión del objetivo de la semana.'),
        el('button', {
          type: 'button', class: 'boton secundario', 'aria-pressed': String(enfermo), onclick: () => {
            if (guardar(r => { if (enfermo) delete r.enfermo; else r.enfermo = true; })) ctx.refrescar();
          }
        }, enfermo ? 'Ya estoy bien: quitar la marca' : 'Estoy enfermo o me duele algo')));
  }

  contenedor.replaceChildren(...[
    el('h1', { class: 'titulo', 'data-pantalla': 'fisico' }, 'Físico'),
    botonDictar(),
    tarjetaHoy(),
    tarjetaSemana(),
    el('h2', { class: 'agenda-seccion' }, 'Elige qué entrenar'),
    grupos(),
    estado.grupo === 'cardio' ? bloqueCardio() : bloqueEjercicios(estado.grupo),
    miSesion(),
    malDia(),
    pieSesion()
  ].filter(Boolean));
}
