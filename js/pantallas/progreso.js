/* Pantalla «Progreso»: peso con su media de 7 días y el objetivo, máximo kg por sesión de un ejercicio
   y cumplimiento de las últimas 8 semanas por área. Cada gráfica lleva su resumen en texto. */
import { el } from '../ui.js';
import { numero } from '../formato.js';
import { graficaLinea } from '../grafica.js';
import { seriePeso, serieEjercicio, ejerciciosConSeries, textoEvolucion } from '../evolucion.js';
import { cumplimientoSemanas, porcentaje } from '../cumplimiento.js';

const AREAS = [['comidas', 'Comidas'], ['entreno', 'Entreno'], ['estudio', 'Estudio'], ['habitos', 'Hábitos']];

// El ejercicio elegido se recuerda mientras la app sigue abierta.
let ejercicioElegido = null;

const leyenda = elementos => el('ul', { class: 'leyenda', 'aria-hidden': 'true' },
  elementos.map(([clase, texto]) => el('li', null, el('span', { class: 'muestra ' + clase }), texto)));

function bloquePeso(plan, datos, hoy) {
  const { diarios, medias } = seriePeso(datos, hoy);
  const titulo = el('h2', null, 'Peso');
  if (diarios.length < 2) {
    return el('section', { class: 'bloque' }, titulo,
      el('p', null, 'Aún hay pocos datos para la gráfica.'),
      el('p', { class: 'suave' }, 'Apunta el peso en «Hoy» unos días y aquí verás cómo evoluciona, con su media de 7 días.' +
        (diarios.length === 1 ? ' De momento llevas 1 día.' : '')));
  }
  const objetivo = plan?.objetivos?.pesoObjetivo;
  const ultimaMedia = medias.filter(p => typeof p.y === 'number').at(-1);
  const resumen = textoEvolucion('Peso', diarios, 'kg') +
    (ultimaMedia ? ' · media de 7 días: ' + numero(Math.round(ultimaMedia.y * 10) / 10) + ' kg' : '') +
    (typeof objetivo === 'number' ? ' · objetivo: ' + numero(objetivo) + ' kg' : '');
  const grafica = graficaLinea([
    { nombre: 'Peso diario', estilo: 'puntos', puntos: diarios },
    { nombre: 'Media de 7 días', estilo: 'linea', puntos: medias }
  ], { referencias: typeof objetivo === 'number' ? [{ nombre: 'Objetivo', y: objetivo }] : [], descripcion: resumen });
  return el('section', { class: 'bloque' }, titulo,
    el('figure', { class: 'figura' }, grafica,
      leyenda([['serie-0 punto', 'Peso diario'], ['serie-1', 'Media de 7 días'],
        typeof objetivo === 'number' ? ['referencia', 'Objetivo'] : null].filter(Boolean)),
      el('figcaption', null, resumen)));
}

function bloqueEjercicio(ctx, plan, datos, hoy) {
  const titulo = el('h2', null, 'Ejercicios');
  const ejercicios = ejerciciosConSeries(plan, datos, hoy);
  if (!ejercicios.length) {
    return el('section', { class: 'bloque' }, titulo,
      el('p', { class: 'suave' }, 'Cuando apuntes series en el modo gimnasio verás aquí el máximo de cada sesión.'));
  }
  const elegido = ejercicios.find(e => e.clave === ejercicioElegido) || ejercicios[0];
  const selector = el('select', { id: 'ejercicio', class: 'campo' },
    ejercicios.map(e => el('option', { value: e.clave, selected: e.clave === elegido.clave }, e.nombre)));
  selector.addEventListener('change', () => { ejercicioElegido = selector.value; ctx.refrescar(); });
  const puntos = serieEjercicio(datos, elegido.clave, hoy);
  const resumen = textoEvolucion(elegido.nombre, puntos, 'kg', 'sesiones');
  return el('section', { class: 'bloque' }, titulo,
    el('label', { for: 'ejercicio', class: 'suave' }, 'Máximo kg por sesión de'),
    selector,
    puntos.length < 2
      ? el('p', { class: 'suave' }, resumen + '. Con dos sesiones ya se ve la gráfica.')
      : el('figure', { class: 'figura' },
        graficaLinea([{ nombre: elegido.nombre, estilo: 'ambos', puntos }], { descripcion: resumen }),
        el('figcaption', null, resumen)));
}

function bloqueCumplimiento(plan, datos, hoy) {
  const semanas = cumplimientoSemanas(plan, datos, hoy, 8);
  const titulo = el('h2', null, 'Cumplimiento semanal');
  if (!semanas.some(s => s.conPlan)) {
    return el('section', { class: 'bloque' }, titulo,
      el('p', { class: 'suave' }, 'Cuando haya semanas con plan verás aquí cuánto has cumplido de cada área.'));
  }
  const etiqueta = inicio => Number(inicio.slice(8)) + '/' + Number(inicio.slice(5, 7));
  return el('section', { class: 'bloque' }, titulo,
    el('p', { class: 'suave' }, 'Últimas 8 semanas, de lunes a domingo; la actual, hasta hoy.'),
    AREAS.map(([area, nombre]) => {
      const valores = semanas.map(s => (s.conPlan ? porcentaje(s[area]) : null));
      const conDato = valores.filter(v => v !== null);
      const actual = valores.at(-1);
      const resumen = nombre + ': esta semana ' + (actual === null ? 'sin plan' : actual + ' %') +
        (conDato.length ? ' · media de ' + conDato.length + (conDato.length === 1 ? ' semana' : ' semanas') + ': ' +
          Math.round(conDato.reduce((a, b) => a + b, 0) / conDato.length) + ' %' : '');
      return el('figure', { class: 'cumple-area' },
        el('figcaption', null, el('strong', null, nombre), el('span', { class: 'suave' }, actual === null ? '—' : actual + ' %')),
        el('div', { class: 'cumple-barras', role: 'img', 'aria-label': resumen },
          semanas.map((s, i) => el('div', { class: 'cumple-col' + (valores[i] === null ? ' sin-dato' : '') },
            el('div', { class: 'cumple-hueco' },
              el('div', { class: 'cumple-relleno', style: 'height: ' + Math.min(valores[i] ?? 0, 100) + '%' })),
            el('span', { class: 'cumple-etiqueta' }, etiqueta(s.inicio))))),
        el('p', { class: 'suave cumple-resumen' }, resumen));
    }));
}

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const datos = almacen.instantanea();
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Progreso'),
    bloquePeso(plan, datos, hoy),
    bloqueEjercicio(ctx, plan, datos, hoy),
    bloqueCumplimiento(plan, datos, hoy));
}
