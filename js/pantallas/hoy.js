/* Pantalla «Tu día»: nota del entrenador, rótulos, avisos de los robots y las tarjetas de hoy.
   pintarDia pinta las tarjetas de cualquier fecha (también la usa «Semana») y solo escribe en esa fecha.
   Cada toque se guarda al momento. Los campos de texto guardan al salir de ellos sin repintar,
   para no quitar de debajo del dedo el botón que se toca justo después. */
import { el, aviso } from '../ui.js';
import { fechaLarga, nombreDia } from '../fechas.js';
import { diaDelPlan, pesoObjetivoEfectivo, ajusteAceptado } from '../plan.js';
import { leerNumero } from '../datos.js';
import { ejecutarRobots, resolverAviso } from '../robots/index.js';
import { numero, cantidad, textoObjetivo, textoCardio, pasoHabito, resumenSesion } from '../formato.js';
import { cardioConHecho } from './entreno.js';
import { comidasHechas } from '../cumplimiento.js';

const MOMENTO = { desayuno: 'Desayuno', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', snack: 'Snack' };
const TIPO_ESTUDIO = { teoria: 'teoría', ejercicios: 'ejercicios', repaso: 'repaso', simulacro: 'simulacro' };
const ESTADOS_COMIDA = [['hecha', 'Hecha'], ['saltada', 'Saltada'], ['cambiada', 'Cambiada']];
const BOTON_IR = { ajustes: 'Ir a Ajustes', estudios: 'Ver estudios', progreso: 'Ver progreso', compra: 'Ver la compra', entreno: 'Ir al entreno', semana: 'Ver la semana' };
const DIAS_RESUMEN = ['viernes', 'sábado', 'domingo'];

// Lo desplegado se recuerda mientras la app sigue abierta, aunque se repinte.
const abiertas = new Set();
const comidasAbiertas = new Set();

const seleccionar = e => e.target.select();
const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);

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

/* Tarjetas de un día (hoy o cualquier otro): todo lo que se toca se guarda en esa fecha. */
export function pintarDia(contenedor, ctx, fecha) {
  const { plan, almacen } = ctx;
  const esHoy = fecha === ctx.hoy;
  const futuro = fecha > ctx.hoy;
  const datos = almacen.instantanea();
  const reg = { comidas: {}, series: {}, estudio: {}, habitos: {}, ...(datos.dias[fecha] || {}) };
  const delPlan = plan ? diaDelPlan(plan, fecha) : null;
  const dia = delPlan ? delPlan.dia : null;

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

  /* ---------- Tarjetas plegables ---------- */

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

  // Peso
  function tarjetaPeso() {
    const campo = el('input', {
      id: 'campo-peso', class: 'campo campo-numero', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', onfocus: seleccionar,
      autocomplete: 'off', value: reg.peso != null ? numero(reg.peso) : '', placeholder: ultimoPeso() ?? '78,4'
    });
    const p = pista();
    const t = tarjeta('peso', 'Peso', reg.peso != null ? numero(reg.peso) + ' kg' : 'Sin apuntar', reg.peso != null,
      el('form', { class: 'fila-campo', onsubmit: e => { e.preventDefault(); campo.blur(); } },
        el('label', { for: 'campo-peso', class: 'etiqueta' }, esHoy ? 'Peso de hoy' : 'Peso del día'),
        el('span', { class: 'con-unidad' }, campo, el('span', { class: 'unidad' }, 'kg'))),
      p);
    campo.addEventListener('change', () => {
      const texto = campo.value.trim();
      p.hidden = true;
      if (texto === '') {
        if (guardar(r => { delete r.peso; }, { repintar: false })) {
          t.marca.textContent = 'Sin apuntar';
          t.classList.remove('completa');
        }
        return;
      }
      const v = leerNumero(texto);
      if (v === null || v < 20 || v > 400) {
        mostrarPista(p, 'Escribe solo el número, por ejemplo 78,4. No se ha guardado.');
        return;
      }
      if (guardar(r => { r.peso = v; }, { repintar: false })) {
        campo.value = numero(v);
        t.marca.textContent = numero(v) + ' kg';
        t.classList.add('completa');
        aviso('Peso guardado: ' + numero(v) + ' kg');
      }
    });
    return t;
  }

  function ultimoPeso() {
    const fechas = Object.keys(datos.dias).filter(f => f < fecha && datos.dias[f].peso != null).sort();
    return fechas.length ? numero(datos.dias[fechas.at(-1)].peso) : null;
  }

  // Comidas
  function tarjetaComidas(comidas) {
    const hechas = comidasHechas(reg, comidas);
    return tarjeta('comidas', 'Comidas', hechas + ' de ' + comidas.length, hechas === comidas.length && comidas.length > 0,
      el('ul', { class: 'lista' }, comidas.map(filaComida)));
  }

  function filaComida(c) {
    const r = reg.comidas[c.id];
    const abierta = comidasAbiertas.has(c.id);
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
    return el('li', { class: 'comida' + (r ? ' marcada' : '') },
      el('button', {
        type: 'button', class: 'comida-cabecera', 'aria-expanded': String(abierta),
        onclick: () => { abierta ? comidasAbiertas.delete(c.id) : comidasAbiertas.add(c.id); ctx.refrescar(); }
      },
        el('span', { class: 'momento' }, MOMENTO[c.momento] || c.momento),
        el('span', { class: 'comida-nombre' }, c.nombre),
        c.kcal ? el('span', { class: 'suave' }, c.kcal + ' kcal' + (c.proteina ? ', ' + c.proteina + ' g de proteína' : '')) : null),
      abierta ? el('div', { class: 'detalle' },
        c.ingredientes?.length ? el('ul', { class: 'ingredientes' },
          c.ingredientes.map(i => el('li', null, el('span', null, i.nombre), el('span', { class: 'suave' }, cantidad(i))))) : null,
        c.receta ? el('p', { class: 'receta' }, c.receta) : null) : null,
      el('div', { class: 'segmentos', role: 'group', 'aria-label': 'Cómo fue ' + c.nombre },
        ESTADOS_COMIDA.map(([estado, texto]) => el('button', {
          type: 'button', class: 'segmento', 'aria-pressed': String(r?.estado === estado), onclick: () => elegir(estado)
        }, texto))),
      nota);
  }

  // Entreno
  function tarjetaEntreno(entreno) {
    if (!entreno) {
      return tarjeta('entreno', 'Entreno', 'Descanso', true,
        el('p', null, esHoy ? 'Hoy toca descanso. El cuerpo también progresa mientras recupera.' : 'Día de descanso.'));
    }
    const ejercicios = entreno.ejercicios || [];
    if (!ejercicios.length) {
      return tarjeta('entreno', 'Entreno', reg.entrenoHecho ? 'Hecho' : 'Pendiente', reg.entrenoHecho === true,
        entreno.nombre ? el('h3', { class: 'subtitulo' }, entreno.nombre) : null,
        cardioConHecho(ctx, entreno, reg, fecha));
    }
    const hechos = ejercicios.filter(e => (reg.series[e.ejercicio]?.hechas?.length || 0) >= e.series).length;
    const empezado = ejercicios.some(e => reg.series[e.ejercicio]?.hechas?.length);
    return tarjeta('entreno', 'Entreno', hechos + ' de ' + ejercicios.length, hechos === ejercicios.length,
      entreno.nombre ? el('h3', { class: 'subtitulo' }, entreno.nombre) : null,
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
      (entreno.cardio || []).length ? el('p', { class: 'suave' }, 'Además: ' + entreno.cardio.map(textoCardio).join('; ')) : null,
      // El modo gimnasio apunta en la sesión de hoy; para otro día solo se consulta.
      esHoy ? el('button', { type: 'button', class: 'boton ancho', onclick: () => ctx.ir('entreno') },
        hechos === ejercicios.length ? 'Ver la sesión' : empezado ? 'Seguir' : 'Empezar')
        : futuro ? el('p', { class: 'suave' }, 'Las series se apuntan ese día en el modo gimnasio.') : null);
  }

  // Estudio
  function tarjetaEstudio(bloques) {
    const hechos = bloques.filter(b => reg.estudio[b.id]?.hecho).length;
    return tarjeta('estudio', 'Estudio', hechos + ' de ' + bloques.length, hechos === bloques.length && bloques.length > 0,
      el('ul', { class: 'lista' }, bloques.map(filaEstudio)));
  }

  function nombreTema(id) {
    for (const x of plan.examenes || []) for (const t of x.temas || []) if (t.id === id) return t.nombre;
    return null;
  }

  function filaEstudio(b) {
    const r = reg.estudio[b.id];
    const minutos = el('input', {
      class: 'campo campo-corto', type: 'text', inputmode: 'numeric', enterkeyhint: 'done', onfocus: seleccionar,
      value: numero(r?.minutos ?? b.minutos ?? 0), 'aria-label': 'Minutos de ' + b.asignatura
    });
    const p = pista();
    const leerMinutos = () => {
      const v = leerNumero(minutos.value);
      return v !== null && v >= 0 && v <= 1440 ? v : null;
    };
    minutos.addEventListener('change', () => {
      p.hidden = true;
      const v = leerMinutos();
      if (v === null) return mostrarPista(p, 'Escribe los minutos con números, por ejemplo 45. No se ha guardado.');
      guardar(rr => { rr.estudio[b.id] = { ...(rr.estudio[b.id] || { hecho: false }), minutos: v }; }, { repintar: false });
    });
    const casilla = el('input', { type: 'checkbox', id: 'estudio-' + b.id, checked: !!r?.hecho });
    casilla.addEventListener('change', () => {
      const v = leerMinutos() ?? r?.minutos ?? b.minutos;
      guardar(rr => { rr.estudio[b.id] = { ...(rr.estudio[b.id] || {}), hecho: casilla.checked, minutos: v }; });
    });
    const tema = b.tema ? nombreTema(b.tema) : null;
    return el('li', { class: 'fila-casilla' + (r?.hecho ? ' marcada' : '') },
      el('label', { for: 'estudio-' + b.id, class: 'casilla' },
        casilla,
        el('span', null,
          el('span', { class: 'casilla-titulo' }, b.asignatura),
          el('span', { class: 'suave' }, [tema, TIPO_ESTUDIO[b.tipo]].filter(Boolean).join(', ')))),
      el('form', { class: 'con-unidad', onsubmit: e => { e.preventDefault(); minutos.blur(); } },
        minutos, el('span', { class: 'unidad' }, 'min')),
      p);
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

  const tarjetas = [tarjetaPeso()];
  if (dia) {
    if (dia.comidas?.length) tarjetas.push(tarjetaComidas(dia.comidas));
    tarjetas.push(tarjetaEntreno(dia.entreno));
    if (dia.estudio?.length) tarjetas.push(tarjetaEstudio(dia.estudio));
  }
  if (plan?.habitos?.length) tarjetas.push(tarjetaHabitos(plan.habitos));
  tarjetas.push(tarjetaEnergia());

  contenedor.replaceChildren(...[
    !dia ? el('div', { class: 'vacio' },
      el('p', null, !plan ? 'Todavía no hay ningún plan cargado.' : esHoy ? 'Hoy no hay nada planificado.' : 'Este día no tiene nada planificado.'),
      el('p', { class: 'suave' }, esHoy
        ? 'Cuando llegue el plan nuevo lo verás aquí. Mientras tanto puedes apuntar el peso, los hábitos y cómo te encuentras.'
        : 'Puedes apuntar igualmente el peso, los hábitos y cómo te encontraste.')) : null,
    el('div', { class: 'tarjetas' }, tarjetas)
  ].filter(Boolean));
}
