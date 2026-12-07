/* Pantalla «Tu día»: nota del entrenador, rótulos, avisos de los robots y la agenda de hoy.
   pintarDia pinta la agenda de cualquier fecha (también la usa «Semana») y solo escribe en esa fecha.
   Cada toque se guarda al momento. Los campos de texto guardan al salir de ellos sin repintar,
   para no quitar de debajo del dedo el botón que se toca justo después. */
import { el, aviso } from '../ui.js';
import { fechaLarga, nombreDia } from '../fechas.js';
import { diaDelPlan, pesoObjetivoEfectivo, ajusteAceptado } from '../plan.js';
import { leerNumero } from '../datos.js';
import { ejecutarRobots, resolverAviso } from '../robots/index.js';
import { numero, cantidad, textoObjetivo, textoCardio, pasoHabito, resumenSesion } from '../formato.js';
import { construirAgenda } from '../agenda.js';
import { eventosDelDia } from '../calendario.js';

const MOMENTO = { desayuno: 'Desayuno', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', snack: 'Snack' };
const TIPO_ESTUDIO = { teoria: 'teoría', ejercicios: 'ejercicios', repaso: 'repaso', simulacro: 'simulacro' };
const ESTADOS_COMIDA = [['hecha', 'Hecha'], ['saltada', 'Saltada'], ['cambiada', 'Cambiada']];
const BOTON_IR = { ajustes: 'Ir a Ajustes', estudios: 'Ver estudios', progreso: 'Ver progreso', compra: 'Ver la compra', entreno: 'Ir al entreno', semana: 'Ver la semana' };
const DIAS_RESUMEN = ['viernes', 'sábado', 'domingo'];

// Lo desplegado se recuerda mientras la app sigue abierta, aunque se repinte.
const abiertas = new Set();
const filasAbiertas = new Set(); // "fecha|clave" de las filas de la agenda desplegadas

const seleccionar = e => e.target.select();
const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
// El color de un calendario solo se usa si es un color hexadecimal.
const colorSeguro = c => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : null);

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy, ahora } = ctx;
  const datos = almacen.instantanea();
  const delPlan = plan ? diaDelPlan(plan, hoy) : null;

  function resolver(a, estado) {
    almacen.actualizar(d => resolverAviso(d, a.id, estado, hoy));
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

  /* ---------- Cabecera, rótulos y avisos ---------- */

  const rotulos = [];
  if (ctx.error) rotulos.push(ctx.error);
  if (plan && ctx.origen === 'ejemplo') rotulos.push('Estás viendo un plan de ejemplo');
  // Si hace falta la contraseña, la copia no es por falta de conexión: se ofrece abrir el plan.
  if (plan && ctx.origen === 'copia' && !ctx.pideContraseña) rotulos.push('Sin conexión: usando la última copia del plan');
  if (delPlan && delPlan.repetida) rotulos.push('Esta semana repite la anterior: aún no ha llegado el plan nuevo');

  const avisos = plan ? ejecutarRobots(plan, datos, hoy, ahora) : [];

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

  /* ---------- Montaje ---------- */

  const zona = el('div', { class: 'dia' });
  contenedor.replaceChildren(...[
    el('header', { class: 'cabecera-dia' },
      el('h1', { class: 'titulo' }, mayuscula(fechaLarga(hoy)))),
    plan?.notaEntrenador ? el('figure', { class: 'nota-entrenador' },
      el('blockquote', null, el('p', null, plan.notaEntrenador)),
      el('figcaption', null, 'Nota del entrenador')) : null,
    rotulos.length || ctx.pideContraseña ? el('div', { class: 'rotulos' },
      rotulos.map(t => el('p', { class: 'rotulo' }, t)),
      ctx.pideContraseña ? el('a', { class: 'rotulo rotulo-enlace', href: '#contraseña' },
        'Hay un plan publicado que aún no se ha abierto. Escribe la contraseña para verlo') : null) : null,
    avisos.length ? el('ul', { class: 'avisos', 'aria-label': 'Avisos' }, avisos.map(tarjetaAviso)) : null,
    DIAS_RESUMEN.includes(nombreDia(hoy)) ? el('a', { class: 'tarjeta-claude', href: '#ajustes' },
      el('strong', null, 'Copiar para Claude'),
      el('span', null, 'Prepara el resumen de la semana para pegarlo en el chat y recibir el plan siguiente.')) : null,
    zona
  ].filter(Boolean));
  pintarDia(zona, ctx, hoy);
}

/* Un día (hoy o cualquier otro) como agenda: etiquetas de todo el día, una línea de tiempo por horas
   con un círculo para marcar de un toque, «Sin hora» al final y, debajo, peso, hábitos y energía.
   Todo lo que se toca se guarda en esa fecha. */
export function pintarDia(contenedor, ctx, fecha) {
  const { plan, almacen } = ctx;
  const esHoy = fecha === ctx.hoy;
  const futuro = fecha > ctx.hoy;
  const datos = almacen.instantanea();
  const reg = { comidas: {}, series: {}, estudio: {}, habitos: {}, ...(datos.dias[fecha] || {}) };
  const delPlan = plan ? diaDelPlan(plan, fecha) : null;
  const dia = delPlan ? delPlan.dia : null;
  const agenda = construirAgenda(plan, datos, fecha, eventosDelDia(ctx.calendario, fecha));

  /* Guarda en el registro de esa fecha. Con repintar: false solo escribe (campos de texto). */
  function guardar(cambio, { repintar = true } = {}) {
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
    if (repintar) ctx.refrescar();
    return true;
  }

  /* ---------- Tarjetas plegables (hábitos y energía) ---------- */

  function tarjeta(id, titulo, estado, completa, ...cuerpo) {
    const marca = el('span', { class: 'tarjeta-estado' }, estado);
    const d = el('details', { class: 'tarjeta' + (completa ? ' completa' : ''), open: abiertas.has(id) },
      el('summary', null,
        el('span', { class: 'tarjeta-marca', 'aria-hidden': 'true' }),
        el('span', { class: 'tarjeta-titulo' }, titulo),
        marca),
      el('div', { class: 'tarjeta-cuerpo' }, cuerpo));
    d.addEventListener('toggle', () => (d.open ? abiertas.add(id) : abiertas.delete(id)));
    d.marca = marca;
    return d;
  }

  const pista = () => el('p', { class: 'pista', role: 'alert', hidden: true });
  const mostrarPista = (p, texto) => { p.textContent = texto; p.hidden = false; };

  /* ---------- Agenda: lo que hace el círculo ---------- */

  function marcarComida(c) {
    guardar(rr => {
      if (rr.comidas[c.id]?.estado === 'hecha') delete rr.comidas[c.id];
      else rr.comidas[c.id] = { estado: 'hecha' };
    });
  }

  // Se apuntan los minutos del plan; si ya había unos escritos a mano en el detalle, esos.
  function marcarEstudio(b) {
    guardar(rr => {
      const antes = rr.estudio[b.id];
      rr.estudio[b.id] = antes?.hecho
        ? { ...antes, hecho: false }
        : { ...(antes || {}), hecho: true, minutos: antes?.minutos ?? b.minutos ?? 0 };
    });
  }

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
    if (item.area === 'entreno' && !soloCardio(item.ref)) {
      // Las series se apuntan en el modo gimnasio, y solo el día de hoy.
      if (!esHoy) return el('span', { class: 'marcar', role: 'img', 'aria-label': item.hecho ? 'Hecho' : 'Sin hacer' }, dibujo);
      return el('button', {
        type: 'button', class: 'marcar', 'aria-label': 'Abrir el modo gimnasio: ' + item.titulo,
        onclick: () => ctx.ir('entreno')
      }, dibujo);
    }
    const accion = item.area === 'comida' ? () => marcarComida(item.ref)
      : item.area === 'estudio' ? () => marcarEstudio(item.ref) : marcarCardio;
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
  if (dia && !dia.entreno) etiquetas.push(el('li', { class: 'etiqueta-dia' }, esHoy ? 'Hoy toca descanso' : 'Día de descanso'));

  /* ---------- Peso, hábitos y energía ---------- */

  // Peso: un campo pequeño, siempre a la vista (el registro rápido lo sustituirá).
  function filaPeso() {
    const campo = el('input', {
      id: 'campo-peso', class: 'campo campo-numero', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', onfocus: seleccionar,
      autocomplete: 'off', value: reg.peso != null ? numero(reg.peso) : '', placeholder: ultimoPeso() ?? '78,4'
    });
    const p = pista();
    campo.addEventListener('change', () => {
      const texto = campo.value.trim();
      p.hidden = true;
      if (texto === '') {
        guardar(r => { delete r.peso; }, { repintar: false });
        return;
      }
      const v = leerNumero(texto);
      if (v === null || v < 20 || v > 400) {
        mostrarPista(p, 'Escribe solo el número, por ejemplo 78,4. No se ha guardado.');
        return;
      }
      if (guardar(r => { r.peso = v; }, { repintar: false })) {
        campo.value = numero(v);
        aviso('Peso guardado: ' + numero(v) + ' kg');
      }
    });
    return el('div', { class: 'tarjeta fila-peso' },
      el('form', { class: 'fila-campo', onsubmit: e => { e.preventDefault(); campo.blur(); } },
        el('label', { for: 'campo-peso', class: 'tarjeta-titulo' }, esHoy ? 'Peso de hoy' : 'Peso del día'),
        el('span', { class: 'con-unidad' }, campo, el('span', { class: 'unidad' }, 'kg'))),
      p);
  }

  function ultimoPeso() {
    const fechas = Object.keys(datos.dias).filter(f => f < fecha && datos.dias[f].peso != null).sort();
    return fechas.length ? numero(datos.dias[fechas.at(-1)].peso) : null;
  }

  // Hábitos
  const cumplido = h => (h.tipo === 'si-no' ? reg.habitos[h.id] === true : (reg.habitos[h.id] || 0) >= h.meta);

  function tarjetaHabitos(habitos) {
    const hechos = habitos.filter(cumplido).length;
    return tarjeta('habitos', 'Hábitos', hechos + ' de ' + habitos.length, hechos === habitos.length,
      el('ul', { class: 'lista' }, habitos.map(h => (h.tipo === 'si-no' ? habitoSiNo(h) : habitoCantidad(h)))));
  }

  function habitoSiNo(h) {
    const casilla = el('input', { type: 'checkbox', id: 'habito-' + h.id, checked: reg.habitos[h.id] === true });
    casilla.addEventListener('change', () => guardar(r => {
      if (casilla.checked) r.habitos[h.id] = true; else delete r.habitos[h.id];
    }));
    return el('li', { class: 'fila-casilla' + (cumplido(h) ? ' marcada' : '') },
      el('label', { for: 'habito-' + h.id, class: 'casilla' }, casilla,
        el('span', { class: 'casilla-titulo' }, h.nombre)));
  }

  function habitoCantidad(h) {
    const actual = typeof reg.habitos[h.id] === 'number' ? reg.habitos[h.id] : 0;
    const paso = pasoHabito(h);
    const cambiar = signo => guardar(r => {
      const v = Math.max(0, Math.round(((typeof r.habitos[h.id] === 'number' ? r.habitos[h.id] : 0) + signo * paso) * 100) / 100);
      r.habitos[h.id] = v;
    });
    const campo = el('input', {
      class: 'campo campo-corto', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', onfocus: seleccionar,
      value: numero(actual), 'aria-label': h.nombre + (h.unidad ? ' en ' + h.unidad : '')
    });
    const p = pista();
    campo.addEventListener('change', () => {
      p.hidden = true;
      const v = leerNumero(campo.value.trim() || '0');
      if (v === null || v < 0) return mostrarPista(p, 'Escribe solo el número, por ejemplo ' + numero(h.meta) + '. No se ha guardado.');
      guardar(r => { r.habitos[h.id] = v; }, { repintar: false });
    });
    return el('li', { class: 'habito-cantidad' + (cumplido(h) ? ' marcada' : '') },
      el('span', null,
        el('span', { class: 'casilla-titulo' }, h.nombre),
        el('span', { class: 'suave' }, 'Meta: ' + numero(h.meta) + (h.unidad ? ' ' + h.unidad : ''))),
      el('div', { class: 'contador' },
        el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Quitar ' + numero(paso), onclick: () => cambiar(-1) }, '−'),
        el('form', { onsubmit: e => { e.preventDefault(); campo.blur(); } }, campo),
        el('button', { type: 'button', class: 'boton-redondo', 'aria-label': 'Añadir ' + numero(paso), onclick: () => cambiar(1) }, '+')),
      p);
  }

  // Energía y nota del día
  function tarjetaEnergia() {
    const nota = el('textarea', { class: 'campo', rows: 3, placeholder: 'Cómo ha ido el día, en una línea', 'aria-label': 'Nota del día' });
    nota.value = reg.nota || '';
    nota.addEventListener('change', () => {
      const texto = nota.value.trim();
      if (guardar(r => { if (texto) r.nota = texto; else delete r.nota; }, { repintar: false }) && texto) aviso('Nota guardada');
    });
    return tarjeta('energia', 'Energía', reg.energia ? reg.energia + ' de 5' : 'Sin apuntar', !!reg.energia,
      el('div', { class: 'escala', role: 'group', 'aria-label': 'Energía de 1 a 5' },
        [1, 2, 3, 4, 5].map(n => el('button', {
          type: 'button', class: 'segmento', 'aria-pressed': String(reg.energia === n),
          onclick: () => guardar(r => { if (r.energia === n) delete r.energia; else r.energia = n; })
        }, String(n)))),
      el('p', { class: 'escala-pie suave' }, el('span', null, 'Sin fuerzas'), el('span', null, 'A tope')),
      nota);
  }

  const tarjetas = [filaPeso()];
  if (plan?.habitos?.length) tarjetas.push(tarjetaHabitos(plan.habitos));
  tarjetas.push(tarjetaEnergia());

  contenedor.replaceChildren(...[
    !dia ? el('div', { class: 'vacio' },
      el('p', null, !plan ? 'Todavía no hay ningún plan cargado.' : esHoy ? 'Hoy no hay nada planificado.' : 'Este día no tiene nada planificado.'),
      el('p', { class: 'suave' }, esHoy
        ? 'Cuando llegue el plan nuevo lo verás aquí. Mientras tanto puedes apuntar el peso, los hábitos y cómo te encuentras.'
        : 'Puedes apuntar igualmente el peso, los hábitos y cómo te encontraste.')) : null,
    etiquetas.length ? el('ul', { class: 'etiquetas-dia', 'aria-label': 'Todo el día' }, etiquetas) : null,
    agenda.items.length ? lineaAgenda() : null,
    agenda.sinHora.length ? el('section', { class: 'agenda-sin-hora', 'aria-labelledby': 'titulo-sin-hora' },
      el('h2', { class: 'agenda-seccion', id: 'titulo-sin-hora' }, 'Sin hora'),
      el('ol', { class: 'agenda' }, agenda.sinHora.map(fila))) : null,
    el('div', { class: 'tarjetas' }, tarjetas)
  ].filter(Boolean));
}
