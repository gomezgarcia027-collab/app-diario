/* Pantalla «Tu día»: cabecera con anillo y racha, «ahora / siguiente», nota del entrenador, rótulos,
   avisos compactos y la agenda de hoy con el registro rápido.
   pintarDia pinta la agenda de cualquier fecha (también la usa «Semana») y solo escribe en esa fecha.
   Cada toque se guarda al momento. Los campos de texto guardan al salir de ellos sin repintar,
   para no quitar de debajo del dedo el botón que se toca justo después. */
import { el, aviso } from '../ui.js';
import { fechaLarga, nombreDia } from '../fechas.js';
import { diaDelPlan, pesoObjetivoEfectivo, ajusteAceptado } from '../plan.js';
import { leerNumero } from '../datos.js';
import { ejecutarRobots, resolverAviso } from '../robots/index.js';
import { numero, cantidad, textoObjetivo, textoCardio, resumenSesion } from '../formato.js';
import { construirAgenda, ahoraYSiguiente, elementosDia, rachaDias, compactarAvisos } from '../agenda.js';
import { cumpleHabito } from '../cumplimiento.js';
import { eventosDelDia } from '../calendario.js';
import { restanteMs } from '../temporizador.js';
import { cardioDe } from '../sesion.js';
import { progresoSemana, propuesta, rachaSemanas, resumenPeso } from '../objetivo.js';
import { contadoresSemana, fraseSemana, textoPropuesta } from './fisico.js';

const MOMENTO = { desayuno: 'Desayuno', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', snack: 'Snack' };
const TIPO_ESTUDIO = { teoria: 'teoría', ejercicios: 'ejercicios', repaso: 'repaso', simulacro: 'simulacro' };
const ESTADOS_COMIDA = [['hecha', 'Hecha'], ['saltada', 'Saltada'], ['cambiada', 'Cambiada']];
const BOTON_IR = { ajustes: 'Ir a Ajustes', estudios: 'Ver estudios', progreso: 'Ver progreso', compra: 'Ver la compra', entreno: 'Ir al entreno', semana: 'Ver la semana' };
const DIAS_RESUMEN = ['viernes', 'sábado', 'domingo'];
const CARAS = [['😫', 'sin fuerzas'], ['😕', 'floja'], ['😐', 'normal'], ['🙂', 'bien'], ['😄', 'a tope']];
const SUMAS_LITROS = [0.25, 0.5];
const PASO_PESO = 0.1;
const EJEMPLO_PESO = 78.4; // el del campo vacío y la base de −/+ si aún no hay ningún peso
const DURACION_CELEBRACION = 2500;
const AREAS_ANILLO = ['comida', 'estudio', 'entreno', 'habitos'];
const SVG = 'http://www.w3.org/2000/svg';

// Lo desplegado y lo escrito sin guardar se recuerda mientras la app sigue abierta, aunque se repinte.
const abiertas = new Set();          // 'avisos' y 'nota'
const filasAbiertas = new Set();     // "fecha|clave" de las filas de la agenda desplegadas
const borradorPeso = new Map();      // fecha → texto del campo de peso aún sin guardar
const deshacer = new Map();          // "fecha|hábito" → valores anteriores a cada toque (el último, al final)

const seleccionar = e => e.target.select();
const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
// El color de un calendario solo se usa si es un color hexadecimal.
const colorSeguro = c => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : null);
const esLitros = h => /^l(itros?)?$/i.test(String(h.unidad || '').trim());

/* ---------- Escrituras compartidas por la cabecera y la agenda ---------- */

/* Escribe en el registro de esa fecha (sin repintar). false si no se pudo guardar. */
function escribirDia(almacen, fecha, cambio) {
  try {
    almacen.actualizar(d => {
      const r = d.dias[fecha] ??= { comidas: {}, series: {}, estudio: {}, habitos: {} };
      for (const k of ['comidas', 'series', 'estudio', 'habitos']) r[k] ??= {};
      cambio(r, d);
    });
  } catch (e) {
    aviso(e.message);
    return false;
  }
  return true;
}

/* Si se marca a mano un bloque cuyo temporizador está en marcha, el temporizador se quita:
   si no, al vencer volvería a apuntar el bloque con sus propios minutos. */
function soltarTemporizador(almacen, fecha, bloque) {
  const t = almacen.leerAjuste('temporizador');
  if (!t || t.fecha !== fecha || t.bloque !== bloque) return;
  try { almacen.guardarAjuste('temporizador', null); } catch (e) { console.error(e); }
}

function alternarComida(ctx, fecha, c) {
  if (escribirDia(ctx.almacen, fecha, rr => {
    if (rr.comidas[c.id]?.estado === 'hecha') delete rr.comidas[c.id];
    else rr.comidas[c.id] = { estado: 'hecha' };
  })) ctx.refrescar();
}

// Se apuntan los minutos del plan; si ya había unos escritos a mano en el detalle, esos.
function alternarBloque(ctx, fecha, b) {
  let marcado = false;
  const ok = escribirDia(ctx.almacen, fecha, rr => {
    const antes = rr.estudio[b.id];
    marcado = !antes?.hecho;
    rr.estudio[b.id] = antes?.hecho
      ? { ...antes, hecho: false }
      : { ...(antes || {}), hecho: true, minutos: antes?.minutos ?? b.minutos ?? 0 };
  });
  if (!ok) return;
  if (marcado) soltarTemporizador(ctx.almacen, fecha, b.id);
  ctx.refrescar();
}

/* ---------- Cabecera: fecha, racha y anillo ---------- */

function nodoSvg(etiqueta, atributos) {
  const n = document.createElementNS(SVG, etiqueta);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
  return n;
}

/* Anillo del día: un tramo del color de cada área por lo hecho, sobre una pista gris. */
function anilloDia(partes, { hechos, total }) {
  const radio = 26;
  const vuelta = 2 * Math.PI * radio;
  const dibujo = nodoSvg('svg', { viewBox: '0 0 64 64', class: 'anillo-svg', 'aria-hidden': 'true', focusable: 'false' });
  dibujo.append(nodoSvg('circle', { cx: 32, cy: 32, r: radio, class: 'anillo-pista' }));
  let desde = 0;
  for (const [area, n] of partes) {
    if (!n) continue;
    const largo = vuelta * n / total;
    dibujo.append(nodoSvg('circle', {
      cx: 32, cy: 32, r: radio, class: 'anillo-tramo area-' + area,
      'stroke-dasharray': largo.toFixed(2) + ' ' + vuelta.toFixed(2),
      'stroke-dashoffset': (-desde).toFixed(2), transform: 'rotate(-90 32 32)'
    }));
    desde += largo;
  }
  return el('div', { class: 'anillo' + (hechos === total ? ' completo' : ''), role: 'img', 'aria-label': hechos + ' de ' + total + ' hechos hoy' },
    dibujo,
    el('span', { class: 'anillo-texto', 'aria-hidden': 'true' },
      el('strong', null, String(hechos)), el('span', null, 'de ' + total)));
}

function cabecera(ctx, datos, agenda, cuenta) {
  const { plan, hoy } = ctx;
  const reg = datos.dias[hoy] || {};
  const racha = rachaDias(plan, datos, hoy);
  const delPlan = [...agenda.items, ...agenda.sinHora];
  const partes = AREAS_ANILLO.map(area => [area, area === 'habitos'
    ? (plan?.habitos || []).filter(h => cumpleHabito(h, reg.habitos?.[h.id])).length
    : delPlan.filter(i => i.area === area && i.hecho).length]);
  return el('header', { class: 'cabecera-hoy' },
    el('div', { class: 'cabecera-textos' },
      el('h1', { class: 'titulo' }, mayuscula(fechaLarga(hoy))),
      racha > 0 ? el('p', { class: 'racha' },
        el('span', { class: 'oculto' }, 'Racha: '),
        el('span', { 'aria-hidden': 'true' }, '🔥 '),
        racha + (racha === 1 ? ' día' : ' días')) : null),
    cuenta.total > 0 ? anilloDia(partes, cuenta) : null);
}

/* ---------- Tu objetivo ---------- */

/* Lo primero de Hoy: el camino hasta el peso objetivo, las sesiones de la semana y qué tocaría hoy. */
function tarjetaObjetivo(ctx, datos) {
  const { plan, hoy } = ctx;
  if (!plan) return null;
  const peso = resumenPeso(plan, datos, hoy);
  const semana = progresoSemana(plan, datos, hoy);
  if (!peso && semana.sinMeta) return null;
  const racha = rachaSemanas(plan, datos, hoy);
  const toca = propuesta(plan, datos, hoy);
  const porEntrenar = toca.tipo !== 'descanso';

  function camino() {
    if (!peso) return null;
    const plazo = peso.semanas > 0 ? ' · ' + peso.semanas + (peso.semanas === 1 ? ' semana' : ' semanas') : '';
    if (peso.actual === null) {
      return [el('p', { class: 'objetivo-cifra' }, 'Meta: ' + numero(peso.meta) + ' kg'),
        el('p', null, 'Apunta tu peso abajo para ver cuánto te falta.')];
    }
    const total = Math.round(Math.abs(peso.inicial - peso.meta) * 10) / 10;
    const verbo = peso.meta <= peso.inicial ? 'perdidos' : 'ganados';
    const texto = numero(Math.max(0, peso.avance)) + ' de ' + numero(total) + ' kg ' + verbo;
    return [
      el('p', { class: 'objetivo-cifra' }, peso.falta === 0 ? 'Objetivo de peso conseguido' : 'Te faltan ' + numero(peso.falta) + ' kg'),
      el('div', {
        class: 'progreso objetivo-barra', role: 'progressbar', 'aria-label': 'Camino hasta ' + numero(peso.meta) + ' kg',
        'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(peso.fraccion * 100)), 'aria-valuetext': texto
      }, el('span', { class: 'progreso-relleno', style: 'width:' + Math.round(peso.fraccion * 100) + '%' })),
      el('p', { class: 'objetivo-dato' }, texto + plazo),
      peso.avance < 0 ? el('p', { class: 'objetivo-dato' }, 'Ahora estás ' + numero(-peso.avance) + ' kg ' + (peso.meta <= peso.inicial ? 'por encima' : 'por debajo') + ' del inicio.') : null
    ];
  }

  return el('section', { class: 'objetivo', 'aria-labelledby': 'titulo-objetivo' },
    el('h2', { id: 'titulo-objetivo', class: 'objetivo-titulo' }, 'Tu objetivo'),
    camino(),
    semana.sinMeta ? null : contadoresSemana(semana),
    semana.sinMeta ? null : el('p', { class: 'objetivo-dato' }, fraseSemana(semana)),
    racha > 0 ? el('p', { class: 'objetivo-dato' }, el('strong', null, racha + (racha === 1 ? ' semana cumplida' : ' semanas seguidas cumplidas'))) : null,
    el('div', { class: 'objetivo-hoy' },
      el('p', null, el('span', { class: 'objetivo-etiqueta' }, 'Hoy'), el('strong', null, textoPropuesta(toca))),
      el('button', { type: 'button', class: 'boton ' + (porEntrenar ? 'boton-area area-entreno' : 'secundario'), onclick: () => ctx.ir('fisico') },
        porEntrenar ? 'Entrenar' : 'Ver Físico')));
}

/* ---------- Ahora / siguiente ---------- */

const horario = i => (i.inicio ? i.inicio + '–' + i.fin : '');

function datoBreve(item) {
  if (item.area === 'comida') return [MOMENTO[item.ref.momento], item.ref.kcal ? item.ref.kcal + ' kcal' : null].filter(Boolean).join(' · ');
  if (item.area === 'estudio') return [(item.ref.minutos || 0) + ' min', TIPO_ESTUDIO[item.ref.tipo]].filter(Boolean).join(' · ');
  if (item.area === 'calendario') return item.ref.calendario || '';
  return item.detalle;
}

function tarjetaAhora(ctx, agenda, cuenta) {
  const { hoy } = ctx;
  const parte = (clase, ...hijos) => el('p', { class: clase }, ...hijos);

  // Un temporizador en marcha hoy manda: se enseña lo que le queda (calculado al pintar).
  const t = ctx.almacen.leerAjuste('temporizador');
  if (t && t.fecha === hoy) {
    const bloque = [...agenda.items, ...agenda.sinHora].find(i => i.area === 'estudio' && i.ref.id === t.bloque);
    const restante = restanteMs(t, Date.now());
    const pausado = t.pausaDesdeMs !== null && t.pausaDesdeMs !== undefined;
    return el('section', { class: 'ahora area-estudio', 'aria-label': 'Ahora' },
      parte('ahora-cuando', pausado ? 'Temporizador en pausa' : 'Estudiando ahora'),
      parte('ahora-titulo', bloque?.titulo || 'Estudio'),
      parte('ahora-dato', restante > 0 ? 'Quedan ' + Math.ceil(restante / 60000) + ' min' : 'Terminado'),
      el('div', { class: 'ahora-acciones' },
        el('button', { type: 'button', class: 'boton boton-area', onclick: () => ctx.ir('estudio/' + t.fecha + '/' + encodeURIComponent(t.bloque)) }, 'Volver al temporizador')));
  }

  const hora = ctx.ahora.slice(11, 16);
  const { ahora, siguiente } = ahoraYSiguiente(agenda, hora);
  const principal = ahora || siguiente;
  if (!principal) {
    const todo = cuenta.total > 0 && cuenta.hechos === cuenta.total;
    return el('section', { class: 'ahora ahora-vacia', 'aria-label': 'Ahora' },
      parte('ahora-titulo', todo ? 'Todo hecho por hoy' : 'Nada más previsto'));
  }

  // Después: lo que sigue al principal (si «ahora» es algo, es el siguiente; si no, el de detrás).
  let despues = siguiente;
  if (!ahora) {
    const pendientes = [...agenda.items.filter(i => !i.hecho && i.inicio > hora), ...agenda.sinHora.filter(i => !i.hecho)];
    despues = pendientes[pendientes.indexOf(siguiente) + 1] || null;
  }

  const enCurso = principal === ahora;
  const calendario = principal.area === 'calendario';
  const cuando = enCurso ? 'Ahora' : principal.inicio ? 'Siguiente · ' + horario(principal) : 'Siguiente';
  const titulo = calendario && enCurso ? principal.titulo + ' hasta las ' + principal.fin : principal.titulo;
  const acciones = [];
  if (principal.area === 'estudio') {
    const b = principal.ref;
    acciones.push(
      el('button', { type: 'button', class: 'boton boton-area', 'aria-label': 'Empezar: ' + principal.titulo,
        onclick: () => ctx.ir('estudio/' + hoy + '/' + encodeURIComponent(b.id)) }, 'Empezar'),
      el('button', { type: 'button', class: 'boton secundario', 'aria-label': 'Hecho: ' + principal.titulo,
        onclick: () => alternarBloque(ctx, hoy, b) }, 'Hecho'));
  } else if (principal.area === 'entreno') {
    acciones.push(el('button', { type: 'button', class: 'boton boton-area', onclick: () => ctx.ir('entreno') }, 'Empezar entreno'));
  } else if (principal.area === 'comida') {
    acciones.push(el('button', { type: 'button', class: 'boton boton-area', 'aria-label': 'Hecha: ' + principal.titulo,
      onclick: () => alternarComida(ctx, hoy, principal.ref) }, 'Hecha'));
  }
  const dato = datoBreve(principal);
  return el('section', { class: 'ahora area-' + principal.area, 'aria-label': enCurso ? 'Ahora' : 'Siguiente' },
    parte('ahora-cuando', enCurso && principal.inicio && !calendario ? cuando + ' · ' + horario(principal) : cuando),
    parte('ahora-titulo', titulo),
    dato ? parte('ahora-dato', dato) : null,
    acciones.length ? el('div', { class: 'ahora-acciones' }, acciones) : null,
    despues ? parte('ahora-despues', 'Después: ' + [despues.inicio, despues.titulo].filter(Boolean).join(' ')) : null);
}

/* ---------- Nota del entrenador ---------- */

/* Dos líneas y «Ver más». Una nota nueva (distinta de la última vista) aparece abierta. */
function notaEntrenador(ctx) {
  const nota = ctx.plan?.notaEntrenador;
  if (!nota) return null;
  if (ctx.almacen.leerAjuste('notaVista') !== nota) {
    abiertas.add('nota');
    try { ctx.almacen.guardarAjuste('notaVista', nota); } catch (e) { console.error(e); }
  }
  const abierta = abiertas.has('nota');
  const texto = el('p', { class: 'nota-texto', id: 'nota-texto' }, nota);
  const boton = el('button', {
    type: 'button', class: 'nota-boton', 'aria-expanded': String(abierta), 'aria-controls': 'nota-texto',
    onclick: () => {
      const abrir = !figura.classList.contains('abierta');
      figura.classList.toggle('abierta', abrir);
      boton.setAttribute('aria-expanded', String(abrir));
      boton.textContent = abrir ? 'Ver menos' : 'Ver más';
      if (abrir) abiertas.add('nota'); else abiertas.delete('nota');
    }
  }, abierta ? 'Ver menos' : 'Ver más');
  const figura = el('figure', { class: 'nota-entrenador' + (abierta ? ' abierta' : '') },
    el('blockquote', null, texto),
    el('figcaption', null, el('span', null, 'Nota del entrenador'), boton));
  // Ya en pantalla: si la nota cabe en dos líneas, «Ver más» sobra.
  figura.medir = () => {
    if (!abierta && texto.scrollHeight > 0 && texto.scrollHeight <= texto.clientHeight + 1) boton.hidden = true;
  };
  return figura;
}

/* ---------- Celebración ---------- */

function confeti() {
  return Array.from({ length: 28 }, (_, i) => el('span', {
    class: 'confeti',
    style: '--x: ' + (Math.random() * 100).toFixed(1) + '%; --retraso: ' + (Math.random() * 0.6).toFixed(2) + 's; ' +
      '--giro: ' + Math.round(Math.random() * 720 - 360) + 'deg; --deriva: ' + Math.round(Math.random() * 80 - 40) + 'px; ' +
      'background-color: var(--' + AREAS_ANILLO[i % AREAS_ANILLO.length] + ')'
  }));
}

/* Al llegar al 100 % de hoy, una vez por día: confeti y «¡Día completo!» (sin confeti si se piden menos animaciones). */
function celebrar(ctx, cuenta) {
  if (!(cuenta.total > 0 && cuenta.hechos === cuenta.total)) return;
  if (ctx.almacen.leerAjuste('celebrado') === ctx.hoy) return;
  try { ctx.almacen.guardarAjuste('celebrado', ctx.hoy); } catch (e) { console.error(e); return; }
  const quieto = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const vieja of document.querySelectorAll('.celebracion')) vieja.remove();
  const mensaje = el('p', { class: 'celebracion-texto' });
  const capa = el('div', { class: 'celebracion', role: 'status' }, quieto ? null : confeti(), mensaje);
  document.body.append(capa);
  mensaje.textContent = '¡Día completo!';
  setTimeout(() => capa.remove(), DURACION_CELEBRACION);
}

/* En Hoy, el entreno aún sin hacer va en «Tu objetivo», donde se elige: en la agenda solo sale el hecho. */
function sinEntrenoPrevisto(agenda) {
  const vale = i => i.area !== 'entreno' || i.hecho;
  return { ...agenda, items: agenda.items.filter(vale), sinHora: agenda.sinHora.filter(vale) };
}

/* ---------- Pantalla ---------- */

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy, ahora } = ctx;
  const datos = almacen.instantanea();
  const delPlan = plan ? diaDelPlan(plan, hoy) : null;
  const agenda = sinEntrenoPrevisto(construirAgenda(plan, datos, hoy, eventosDelDia(ctx.calendario, hoy)));
  const cuenta = elementosDia(plan, datos, hoy);

  // Resolver el aviso agrupado de entregas resuelve cada cuenta atrás que agrupa.
  function resolver(a, estado) {
    almacen.actualizar(d => { for (const id of a.ids || [a.id]) resolverAviso(d, id, estado, hoy); });
    aviso(estado === 'manana' ? 'Te lo recuerdo mañana' : 'Hecho');
    ctx.refrescar();
  }

  function aplicarPeso(a) {
    const { ejercicio, peso } = a.accion;
    almacen.actualizar(d => {
      d.ajustesEntreno[ejercicio] = ajusteAceptado(plan, peso, hoy);
      resolverAviso(d, a.id, 'hecho', hoy);
    });
    const nombre = plan.ejercicios?.[ejercicio]?.nombre ?? ejercicio;
    aviso(nombre + ': nuevo objetivo ' + numero(peso) + ' kg');
    ctx.refrescar();
  }

  /* ---------- Rótulos y avisos ---------- */

  const rotulos = [];
  if (ctx.error) rotulos.push(ctx.error);
  if (plan && ctx.origen === 'ejemplo') rotulos.push('Estás viendo un plan de ejemplo');
  // Si hace falta la contraseña, la copia no es por falta de conexión: se ofrece abrir el plan.
  if (plan && ctx.origen === 'copia' && !ctx.pideContraseña) rotulos.push('Sin conexión: usando la última copia del plan');
  if (delPlan && delPlan.repetida) rotulos.push('Esta semana repite la anterior: aún no ha llegado el plan nuevo');

  function tarjetaAviso(a) {
    const botones = [];
    if (a.accion?.tipo === 'ajustar-peso') {
      botones.push(el('button', { type: 'button', class: 'boton', onclick: () => aplicarPeso(a) },
        'Aplicar ' + numero(a.accion.peso) + ' kg'));
    } else if (a.accion?.tipo === 'ir') {
      botones.push(el('button', { type: 'button', class: 'boton', onclick: () => ctx.ir(a.accion.pantalla) },
        BOTON_IR[a.accion.pantalla] || 'Abrir'));
    }
    botones.push(
      el('button', { type: 'button', class: 'boton secundario', onclick: () => resolver(a, 'hecho') }, 'Hecho'),
      el('button', { type: 'button', class: 'boton secundario', onclick: () => resolver(a, 'manana') }, 'Mañana'));
    return el('li', { class: 'aviso aviso-' + a.nivel },
      el('h2', null, a.titulo),
      el('p', null, a.texto),
      el('div', { class: 'botones' }, botones));
  }

  /* Una fila con el aviso principal y «y N más»; al tocarla se despliegan todos, con sus botones. */
  function avisosCompactos() {
    const { principal, resto, entregas } = compactarAvisos(plan ? ejecutarRobots(plan, datos, hoy, ahora) : [], plan);
    const lista = [principal, entregas, ...resto].filter(Boolean);
    if (!lista.length) { abiertas.delete('avisos'); return null; }
    const abierta = abiertas.has('avisos');
    const desplegada = el('ul', { class: 'avisos', id: 'lista-avisos', 'aria-label': 'Avisos', hidden: !abierta }, lista.map(tarjetaAviso));
    const alternar = e => {
      const abrir = desplegada.hidden;
      desplegada.hidden = !abrir;
      e.currentTarget.setAttribute('aria-expanded', String(abrir));
      if (abrir) abiertas.add('avisos'); else abiertas.delete('avisos');
    };
    const primero = lista[0];
    return el('div', { class: 'avisos-compactos' },
      el('button', {
        type: 'button', class: 'avisos-fila aviso-' + primero.nivel,
        'aria-expanded': String(abierta), 'aria-controls': 'lista-avisos', onclick: alternar
      },
        el('span', { class: 'avisos-titulo' }, primero.titulo),
        lista.length > 1 ? el('span', { class: 'avisos-mas' }, 'y ' + (lista.length - 1) + ' más') : null),
      desplegada);
  }

  /* ---------- Montaje ---------- */

  const nota = notaEntrenador(ctx);
  const zona = el('div', { class: 'dia' });
  contenedor.replaceChildren(...[
    cabecera(ctx, datos, agenda, cuenta),
    tarjetaObjetivo(ctx, datos),
    tarjetaAhora(ctx, agenda, cuenta),
    nota,
    rotulos.length || ctx.pideContraseña ? el('div', { class: 'rotulos' },
      rotulos.map(t => el('p', { class: 'rotulo' }, t)),
      ctx.pideContraseña ? el('a', { class: 'rotulo rotulo-enlace', href: '#contraseña' },
        'Hay un plan publicado que aún no se ha abierto. Escribe la contraseña para verlo') : null) : null,
    avisosCompactos(),
    DIAS_RESUMEN.includes(nombreDia(hoy)) ? el('a', { class: 'tarjeta-claude', href: '#ajustes' },
      el('strong', null, 'Copiar para Claude'),
      el('span', null, 'Prepara el resumen de la semana para pegarlo en el chat y recibir el plan siguiente.')) : null,
    zona
  ].filter(Boolean));
  pintarDia(zona, ctx, hoy, { sinPrevisto: true });
  nota?.medir();
  celebrar(ctx, cuenta);
}

/* Un día (hoy o cualquier otro) como agenda: etiquetas de todo el día, una línea de tiempo por horas
   con un círculo para marcar de un toque, «Sin hora» al final y, hasta hoy, el registro rápido
   (peso, hábitos, energía y nota del día). Todo lo que se toca se guarda en esa fecha. */
export function pintarDia(contenedor, ctx, fecha, { sinPrevisto = false } = {}) {
  const { plan, almacen } = ctx;
  const esHoy = fecha === ctx.hoy;
  const futuro = fecha > ctx.hoy;
  const datos = almacen.instantanea();
  const reg = { comidas: {}, series: {}, estudio: {}, habitos: {}, ...(datos.dias[fecha] || {}) };
  const delPlan = plan ? diaDelPlan(plan, fecha) : null;
  const dia = delPlan ? delPlan.dia : null;
  const completa = construirAgenda(plan, datos, fecha, eventosDelDia(ctx.calendario, fecha));
  const agenda = sinPrevisto ? sinEntrenoPrevisto(completa) : completa;

  /* Guarda en el registro de esa fecha. Con repintar: false solo escribe (campos de texto). */
  function guardar(cambio, { repintar = true } = {}) {
    if (!escribirDia(almacen, fecha, cambio)) return false;
    if (repintar) ctx.refrescar();
    return true;
  }

  const pista = () => el('p', { class: 'pista', role: 'alert', hidden: true });
  const mostrarPista = (p, texto) => { p.textContent = texto; p.hidden = false; };

  /* ---------- Agenda: lo que hace el círculo ---------- */

  function marcarCardio() {
    const hecho = reg.entrenoHecho === true;
    if (guardar(rr => { if (hecho) delete rr.entrenoHecho; else rr.entrenoHecho = true; }, { repintar: false })) {
      if (!hecho) aviso('Entreno apuntado');
      ctx.refrescar();
    }
  }

  const soloCardio = e => !(e.ejercicios || []).length;

  function circulo(item) {
    const dibujo = el('span', { class: 'marcar-circulo', 'aria-hidden': 'true' });
    if (item.area === 'entreno' && (!soloCardio(item.ref) || cardioDe(reg).length)) {
      // Las series y las actividades se apuntan en Físico, y solo el día de hoy.
      if (!esHoy) return el('span', { class: 'marcar', role: 'img', 'aria-label': item.hecho ? 'Hecho' : 'Sin hacer' }, dibujo);
      return el('button', {
        type: 'button', class: 'marcar', 'aria-label': 'Abrir Físico: ' + item.titulo,
        onclick: () => ctx.ir('fisico')
      }, dibujo);
    }
    const accion = item.area === 'comida' ? () => alternarComida(ctx, fecha, item.ref)
      : item.area === 'estudio' ? () => alternarBloque(ctx, fecha, item.ref) : marcarCardio;
    return el('button', {
      type: 'button', class: 'marcar', 'aria-pressed': String(item.hecho),
      'aria-label': (item.area === 'comida' ? 'Hecha: ' : 'Hecho: ') + item.titulo, onclick: accion
    }, dibujo);
  }

  /* ---------- Agenda: el detalle que se despliega al tocar la fila ---------- */

  function detalleComida(c) {
    const r = reg.comidas[c.id];
    const elegir = estado => guardar(rr => {
      if (rr.comidas[c.id]?.estado === estado) delete rr.comidas[c.id];
      else rr.comidas[c.id] = estado === 'hecha' ? { estado } : { estado, ...(rr.comidas[c.id]?.nota ? { nota: rr.comidas[c.id].nota } : {}) };
    });
    let nota = null;
    if (r && r.estado !== 'hecha') {
      const campo = el('input', {
        class: 'campo', type: 'text', enterkeyhint: 'done', value: r.nota || '',
        placeholder: r.estado === 'saltada' ? 'Nota opcional: por qué te la saltaste' : 'Nota opcional: qué comiste en su lugar',
        'aria-label': 'Nota de ' + c.nombre
      });
      campo.addEventListener('change', () => {
        const texto = campo.value.trim();
        if (guardar(rr => {
          if (!rr.comidas[c.id]) return;
          if (texto) rr.comidas[c.id].nota = texto; else delete rr.comidas[c.id].nota;
        }, { repintar: false }) && texto) aviso('Nota guardada');
      });
      nota = el('form', { onsubmit: e => { e.preventDefault(); campo.blur(); } }, campo);
    }
    const hayReceta = c.ingredientes?.length || c.receta;
    return [
      c.kcal ? el('p', { class: 'suave' }, c.kcal + ' kcal' + (c.proteina ? ', ' + c.proteina + ' g de proteína' : '')) : null,
      hayReceta ? el('div', { class: 'detalle' },
        c.ingredientes?.length ? el('ul', { class: 'ingredientes' },
          c.ingredientes.map(i => el('li', null, el('span', null, i.nombre), el('span', { class: 'suave' }, cantidad(i))))) : null,
        c.receta ? el('p', { class: 'receta' }, c.receta) : null) : null,
      el('div', { class: 'segmentos', role: 'group', 'aria-label': 'Cómo fue ' + c.nombre },
        ESTADOS_COMIDA.map(([estado, texto]) => el('button', {
          type: 'button', class: 'segmento', 'aria-pressed': String(r?.estado === estado), onclick: () => elegir(estado)
        }, texto))),
      nota
    ];
  }

  function nombreTema(id) {
    for (const x of plan?.examenes || []) for (const t of x.temas || []) if (t.id === id) return t.nombre;
    return null;
  }

  function detalleEstudio(b) {
    const r = reg.estudio[b.id];
    const minutos = el('input', {
      class: 'campo campo-corto', type: 'text', inputmode: 'numeric', enterkeyhint: 'done', onfocus: seleccionar,
      value: numero(r?.minutos ?? b.minutos ?? 0), 'aria-label': 'Minutos de ' + b.asignatura
    });
    const p = pista();
    minutos.addEventListener('change', () => {
      p.hidden = true;
      const v = leerNumero(minutos.value);
      if (v === null || v < 0 || v > 1440) return mostrarPista(p, 'Escribe los minutos con números, por ejemplo 45. No se ha guardado.');
      guardar(rr => { rr.estudio[b.id] = { ...(rr.estudio[b.id] || { hecho: false }), minutos: v }; }, { repintar: false });
    });
    const tema = b.tema ? nombreTema(b.tema) : null;
    const sobre = [tema, TIPO_ESTUDIO[b.tipo]].filter(Boolean).join(', ');
    return [
      sobre ? el('p', null, mayuscula(sobre)) : null,
      el('form', { class: 'fila-campo', onsubmit: e => { e.preventDefault(); minutos.blur(); } },
        el('span', { class: 'etiqueta' }, r?.hecho ? 'Minutos hechos' : 'Minutos'),
        el('span', { class: 'con-unidad' }, minutos, el('span', { class: 'unidad' }, 'min'))),
      p,
      // El temporizador solo cronometra bloques de hoy que aún no están hechos.
      esHoy && !r?.hecho ? el('button', {
        type: 'button', class: 'boton ancho boton-area',
        onclick: () => ctx.ir('estudio/' + fecha + '/' + encodeURIComponent(b.id))
      }, 'Empezar') : null
    ];
  }

  function detalleEntreno(entreno) {
    const ejercicios = entreno.ejercicios || [];
    const cardio = entreno.cardio || [];
    if (!ejercicios.length) {
      return [el('ul', { class: 'lista lista-simple' }, cardio.map(c => el('li', null, textoCardio(c))))];
    }
    const hechos = ejercicios.filter(e => (reg.series[e.ejercicio]?.hechas?.length || 0) >= e.series).length;
    const empezado = ejercicios.some(e => reg.series[e.ejercicio]?.hechas?.length);
    return [
      el('ul', { class: 'lista lista-simple' }, ejercicios.map(e => {
        const series = reg.series[e.ejercicio]?.hechas || [];
        const objetivo = reg.series[e.ejercicio]?.objetivo ||
          { series: e.series, reps: e.reps, peso: pesoObjetivoEfectivo(plan, e, datos.ajustesEntreno) };
        // De un día pasado se enseña lo que se hizo; de hoy o de un día futuro, el objetivo.
        const texto = esHoy || futuro ? textoObjetivo(objetivo)
          : series.length ? 'Hecho: ' + resumenSesion(series) : textoObjetivo(objetivo) + ', sin apuntar';
        return el('li', { class: 'ejercicio-resumen' + (series.length >= e.series ? ' hecho' : '') },
          el('span', null, plan.ejercicios?.[e.ejercicio]?.nombre ?? e.ejercicio),
          el('span', { class: 'suave' }, texto));
      })),
      cardio.length ? el('p', { class: 'suave' }, 'Además: ' + cardio.map(textoCardio).join('; ')) : null,
      // El modo gimnasio apunta en la sesión de hoy; para otro día solo se consulta.
      esHoy ? el('button', { type: 'button', class: 'boton ancho boton-area', onclick: () => ctx.ir('entreno') },
        hechos === ejercicios.length ? 'Ver la sesión' : empezado ? 'Seguir entreno' : 'Empezar entreno')
        : futuro ? el('p', { class: 'suave' }, 'Las series se apuntan ese día en el modo gimnasio.') : null
    ];
  }

  /* ---------- Agenda: filas ---------- */

  // El dato breve bajo el título.
  function dato(item) {
    if (item.area === 'calendario') return item.ref.calendario || '';
    if (item.area === 'comida') {
      const c = item.ref;
      const estado = reg.comidas[c.id]?.estado;
      return [item.inicio ? MOMENTO[c.momento] : null, c.kcal ? c.kcal + ' kcal' : null,
        estado === 'saltada' ? 'Saltada' : estado === 'cambiada' ? 'Cambiada' : null].filter(Boolean).join(' · ');
    }
    if (item.area === 'estudio') {
      const b = item.ref;
      const r = reg.estudio[b.id];
      return [numero(r?.hecho ? (r.minutos ?? b.minutos ?? 0) : (b.minutos ?? 0)) + ' min', TIPO_ESTUDIO[b.tipo]].filter(Boolean).join(' · ');
    }
    const ejercicios = item.ref.ejercicios || [];
    const hechos = ejercicios.filter(e => (reg.series[e.ejercicio]?.hechas?.length || 0) >= e.series).length;
    return (ejercicios.length && hechos ? hechos + ' de ' : '') + item.detalle;
  }

  // Sin hora no hay franja: se dice qué es (el momento de la comida o el área).
  const cuandoSinHora = item => item.area === 'comida' ? MOMENTO[item.ref.momento] || 'Comida'
    : item.area === 'estudio' ? 'Estudio' : 'Entreno';

  function fila(item) {
    const calendario = item.area === 'calendario';
    const textos = [
      el('span', { class: 'agenda-hora' }, item.inicio ? item.inicio + '–' + item.fin : cuandoSinHora(item)),
      el('span', { class: 'agenda-titulo' }, item.titulo),
      dato(item) ? el('span', { class: 'agenda-dato' }, dato(item)) : null
    ];
    const clases = 'agenda-fila area-' + item.area + (item.hecho ? ' hecha' : '');
    if (calendario) {
      // Del calendario: solo informa, sin círculo ni detalle. El punto lleva el color de su calendario.
      const color = colorSeguro(item.ref.color);
      return el('li', { class: clases },
        el('span', { class: 'marcar' }, el('span', { class: 'agenda-punto', 'aria-hidden': 'true', style: color ? 'background-color: ' + color : null })),
        el('div', { class: 'agenda-texto' }, textos));
    }
    const llave = fecha + '|' + item.clave;
    const abierta = filasAbiertas.has(llave);
    const id = 'detalle-' + item.clave.replace(/[^\w-]/g, '_');
    const cuerpo = item.area === 'comida' ? detalleComida(item.ref)
      : item.area === 'estudio' ? detalleEstudio(item.ref) : detalleEntreno(item.ref);
    const panel = el('div', { class: 'agenda-detalle', id, hidden: !abierta }, cuerpo);
    // Abrir o cerrar no repinta: el foco se queda en la fila.
    const alternar = e => {
      const abrir = panel.hidden;
      panel.hidden = !abrir;
      e.currentTarget.setAttribute('aria-expanded', String(abrir));
      if (abrir) filasAbiertas.add(llave); else filasAbiertas.delete(llave);
    };
    return el('li', { class: clases },
      circulo(item),
      el('button', { type: 'button', class: 'agenda-texto', 'aria-expanded': String(abierta), 'aria-controls': id, onclick: alternar }, textos),
      panel);
  }

  function lineaAgenda() {
    const filas = agenda.items.map(fila);
    if (esHoy) {
      // La hora actual: una línea antes de lo primero que aún no ha empezado.
      const hora = ctx.ahora.slice(11, 16);
      const i = agenda.items.findIndex(x => x.inicio > hora);
      filas.splice(i === -1 ? filas.length : i, 0,
        el('li', { class: 'agenda-ahora', 'aria-label': 'Ahora, ' + hora }, el('span', { 'aria-hidden': 'true' }, hora)));
    }
    return el('ol', { class: 'agenda', 'aria-label': 'Agenda' }, filas);
  }

  // Arriba, como etiquetas: los eventos de todo el día y el descanso.
  const etiquetas = agenda.todoElDia.map(e => {
    const color = colorSeguro(e.color);
    return el('li', { class: 'etiqueta-dia' },
      el('span', { class: 'agenda-punto', 'aria-hidden': 'true', style: color ? 'background-color: ' + color : null }),
      e.titulo);
  });
  if (!esHoy && dia && !dia.entreno && !completa.items.concat(completa.sinHora).some(i => i.area === 'entreno')) {
    etiquetas.push(el('li', { class: 'etiqueta-dia' }, 'Día de descanso'));
  }

  /* ---------- Registro rápido (hasta hoy) ---------- */

  const filaRegistro = (clase, titulo, estado, ...cuerpo) => el('div', { class: 'registro-fila' + (clase ? ' ' + clase : '') },
    el('div', { class: 'registro-cabeza' },
      titulo,
      estado !== null ? el('span', { class: 'registro-estado' }, estado) : null),
    cuerpo);

  function ultimoPeso() {
    const fechas = Object.keys(datos.dias).filter(f => f < fecha && datos.dias[f].peso != null).sort();
    return fechas.length ? datos.dias[fechas.at(-1)].peso : null;
  }

  // Peso: − y + de 0,1 sobre el del día, el último apuntado o lo que se escriba; solo «Guardar» lo apunta.
  function filaPeso() {
    const ultimo = ultimoPeso();
    const inicial = borradorPeso.get(fecha) ?? (reg.peso != null ? numero(reg.peso) : ultimo != null ? numero(ultimo) : '');
    const campo = el('input', {
      id: 'campo-peso', class: 'campo campo-peso', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', onfocus: seleccionar,
      autocomplete: 'off', value: inicial, placeholder: numero(EJEMPLO_PESO)
    });
    campo.addEventListener('input', () => borradorPeso.set(fecha, campo.value));
    const p = pista();
    // Con el campo vacío se parte del último peso apuntado o, si no hay, del ejemplo del campo.
    const mover = signo => {
      p.hidden = true;
      const texto = campo.value.trim();
      const escrito = leerNumero(texto);
      // Lo escrito no es un número: no se pisa; se vuelve al campo para corregirlo.
      if (texto !== '' && escrito === null) { campo.focus(); return; }
      const v = escrito ?? ultimo ?? EJEMPLO_PESO;
      campo.value = numero(Math.max(0, Math.round((v + signo * PASO_PESO) * 100) / 100));
      borradorPeso.set(fecha, campo.value);
    };
    const apuntar = () => {
      p.hidden = true;
      const texto = campo.value.trim();
      if (texto === '') {
        if (reg.peso == null) return mostrarPista(p, 'Escribe el peso, por ejemplo 78,4.');
        borradorPeso.delete(fecha);
        if (guardar(r => { delete r.peso; })) aviso('Peso borrado');
        return;
      }
      const v = leerNumero(texto);
      if (v === null || v < 20 || v > 400) return mostrarPista(p, 'Escribe solo el número, por ejemplo 78,4. No se ha guardado.');
      borradorPeso.delete(fecha);
      if (guardar(r => { r.peso = v; })) aviso('Peso guardado: ' + numero(v) + ' kg');
    };
    const estado = reg.peso != null ? 'Apuntado: ' + numero(reg.peso) + ' kg'
      : ultimo != null ? 'Último: ' + numero(ultimo) + ' kg' : 'Sin apuntar';
    return filaRegistro(reg.peso != null ? 'cumplida' : '',
      el('label', { for: 'campo-peso', class: 'registro-titulo' }, esHoy ? 'Peso de hoy' : 'Peso del día'), estado,
      el('form', { class: 'paso-peso', onsubmit: e => { e.preventDefault(); campo.blur(); apuntar(); } },
        el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Quitar 0,1 kg', onclick: () => mover(-1) }, '−'),
        el('span', { class: 'con-unidad' }, campo, el('span', { class: 'unidad' }, 'kg')),
        el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Añadir 0,1 kg', onclick: () => mover(1) }, '+'),
        el('button', { type: 'submit', class: 'boton' }, 'Guardar')),
      p);
  }

  const valorHabito = (r, h) => (typeof r.habitos[h.id] === 'number' ? r.habitos[h.id] : 0);

  // Hábitos de cantidad: una barra hacia la meta. Litros con +0,25 y +0,5 (y deshacer); el resto, un campo.
  function habitoCantidad(h) {
    const meta = h.meta > 0 ? h.meta : 0;
    const unidad = h.unidad ? ' ' + h.unidad : '';
    const relleno = el('span', { class: 'barra-relleno' });
    const barra = el('span', { class: 'barra-habito', role: 'progressbar', 'aria-label': h.nombre, 'aria-valuemin': '0', 'aria-valuemax': String(meta) }, relleno);
    const estado = el('span', { class: 'registro-estado' });
    const fila = el('div', { class: 'registro-fila' });
    const mostrar = v => {
      relleno.style.width = (meta ? Math.min(100, (v / meta) * 100) : 0) + '%';
      barra.setAttribute('aria-valuenow', String(v));
      estado.textContent = numero(v) + (meta ? ' de ' + numero(meta) : '') + unidad;
      fila.classList.toggle('cumplida', cumpleHabito(h, reg.habitos[h.id]));
    };
    const clave = fecha + '|' + h.id;
    let controles;
    if (esLitros(h)) {
      const sumar = cuanto => {
        let antes;
        if (!guardar(r => { antes = r.habitos[h.id]; r.habitos[h.id] = Math.round((valorHabito(r, h) + cuanto) * 100) / 100; }, { repintar: false })) return;
        deshacer.set(clave, [...(deshacer.get(clave) || []), antes]);
        ctx.refrescar();
      };
      const pila = deshacer.get(clave) || [];
      const volver = () => {
        const anterior = pila.at(-1);
        if (!guardar(r => { if (anterior === undefined) delete r.habitos[h.id]; else r.habitos[h.id] = anterior; }, { repintar: false })) return;
        deshacer.set(clave, pila.slice(0, -1));
        ctx.refrescar();
      };
      controles = el('div', { class: 'registro-botones' },
        SUMAS_LITROS.map(c => el('button', { type: 'button', class: 'boton-suma', 'aria-label': 'Añadir ' + numero(c) + unidad + ' de ' + h.nombre, onclick: () => sumar(c) },
          '+' + numero(c) + unidad)),
        pila.length ? el('button', { type: 'button', class: 'enlace registro-deshacer', onclick: volver }, 'Deshacer') : null);
    } else {
      const campo = el('input', {
        class: 'campo campo-corto', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', onfocus: seleccionar,
        value: numero(valorHabito(reg, h)), 'aria-label': h.nombre + (h.unidad ? ' en ' + h.unidad : '')
      });
      const p = pista();
      campo.addEventListener('change', () => {
        p.hidden = true;
        const v = leerNumero(campo.value.trim() || '0');
        if (v === null || v < 0) return mostrarPista(p, 'Escribe solo el número, por ejemplo ' + numero(h.meta) + '. No se ha guardado.');
        // Sin repintar: se actualizan la barra y el estado aquí mismo.
        if (guardar(r => { r.habitos[h.id] = v; }, { repintar: false })) { reg.habitos[h.id] = v; mostrar(v); }
      });
      controles = [el('form', { class: 'registro-botones', onsubmit: e => { e.preventDefault(); campo.blur(); } },
        el('span', { class: 'con-unidad' }, campo, h.unidad ? el('span', { class: 'unidad' }, h.unidad) : null)), p];
    }
    fila.append(el('div', { class: 'registro-cabeza' }, el('span', { class: 'registro-titulo' }, h.nombre), estado), barra, ...[controles].flat());
    mostrar(valorHabito(reg, h));
    return fila;
  }

  // Hábitos sí/no: etiquetas que se activan con un toque.
  function habitosSiNo(habitos) {
    const hechos = habitos.filter(h => reg.habitos[h.id] === true).length;
    return filaRegistro(hechos === habitos.length ? 'cumplida' : '',
      el('span', { class: 'registro-titulo' }, 'Hábitos'), hechos + ' de ' + habitos.length,
      el('ul', { class: 'chips', 'aria-label': 'Hábitos de sí o no' }, habitos.map(h => el('li', null,
        el('button', {
          type: 'button', class: 'chip', 'aria-pressed': String(reg.habitos[h.id] === true),
          onclick: () => guardar(r => { if (r.habitos[h.id] === true) delete r.habitos[h.id]; else r.habitos[h.id] = true; })
        }, h.nombre)))));
  }

  // Energía: cinco caras del 1 al 5 (tocar la marcada la quita).
  function filaEnergia() {
    return filaRegistro(reg.energia ? 'cumplida' : '',
      el('span', { class: 'registro-titulo' }, 'Energía'), reg.energia ? reg.energia + ' de 5' : 'Sin apuntar',
      el('div', { class: 'caras', role: 'group', 'aria-label': 'Energía de 1 a 5' },
        CARAS.map(([cara, texto], i) => el('button', {
          type: 'button', class: 'cara', 'aria-pressed': String(reg.energia === i + 1), 'aria-label': (i + 1) + ' de 5, ' + texto,
          onclick: () => guardar(r => { if (r.energia === i + 1) delete r.energia; else r.energia = i + 1; })
        }, cara))));
  }

  function filaNota() {
    const nota = el('textarea', { id: 'nota-dia', class: 'campo', rows: 2, placeholder: 'Cómo ha ido el día, en una línea' });
    nota.value = reg.nota || '';
    nota.addEventListener('change', () => {
      const texto = nota.value.trim();
      if (guardar(r => { if (texto) r.nota = texto; else delete r.nota; }, { repintar: false }) && texto) aviso('Nota guardada');
    });
    return filaRegistro('', el('label', { for: 'nota-dia', class: 'registro-titulo' }, 'Nota del día'), null, nota);
  }

  function registroRapido() {
    const habitos = plan?.habitos || [];
    const siNo = habitos.filter(h => h.tipo === 'si-no');
    return el('section', { class: 'registro', 'aria-labelledby': 'titulo-registro' },
      el('h2', { class: 'agenda-seccion', id: 'titulo-registro' }, 'Registro rápido'),
      el('div', { class: 'registro-caja' },
        filaPeso(),
        habitos.filter(h => h.tipo !== 'si-no').map(habitoCantidad),
        siNo.length ? habitosSiNo(siNo) : null,
        filaEnergia(),
        filaNota()));
  }

  contenedor.replaceChildren(...[
    !dia ? el('div', { class: 'vacio' },
      el('p', null, !plan ? 'Todavía no hay ningún plan cargado.' : esHoy ? 'Hoy no hay nada planificado.' : 'Este día no tiene nada planificado.'),
      futuro ? null : el('p', { class: 'suave' }, esHoy
        ? 'Cuando llegue el plan nuevo lo verás aquí. Mientras tanto puedes apuntar el peso, los hábitos y cómo te encuentras.'
        : 'Puedes apuntar igualmente el peso, los hábitos y cómo te encontraste.')) : null,
    etiquetas.length ? el('ul', { class: 'etiquetas-dia', 'aria-label': 'Todo el día' }, etiquetas) : null,
    agenda.items.length ? lineaAgenda() : null,
    agenda.sinHora.length ? el('section', { class: 'agenda-sin-hora', 'aria-labelledby': 'titulo-sin-hora' },
      el('h2', { class: 'agenda-seccion', id: 'titulo-sin-hora' }, 'Sin hora'),
      el('ol', { class: 'agenda' }, agenda.sinHora.map(fila))) : null,
    futuro ? null : registroRapido()
  ].filter(Boolean));
}
