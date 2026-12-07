/* Gráficas de líneas en SVG hecho a mano. La geometría es pura (se prueba en Node);
   graficaLinea solo la convierte en elementos SVG. */
import { diasEntre, sumarDias } from './fechas.js';
import { numero } from './formato.js';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MARGEN = { arriba: 12, derecha: 12, abajo: 26, izquierda: 38 };
const redondo = v => Math.round(v * 10) / 10;
const limpio = v => Number(v.toFixed(10)); // quita restos de coma flotante (0.30000000000000004)
const fechaCorta = f => Number(f.slice(8)) + ' ' + MESES_CORTOS[Number(f.slice(5, 7)) - 1];

/* Paso «redondo» (1, 2, 2,5 o 5 por una potencia de 10) no menor que x. */
function pasoRedondo(x) {
  const escala = 10 ** Math.floor(Math.log10(x));
  const m = [1, 2, 2.5, 5, 10].find(v => v * escala >= x - 1e-12);
  return limpio(m * escala);
}

/* Escala del eje Y con unas `marcas` marcas redondas que cubren [min, max]. */
export function escalaY(min, max, marcas = 4) {
  // Un rango casi cero (78.39999999999999 frente a 78.4) es un único valor: daría paso 0 y NaN.
  if (max - min < 1e-6) { const v = limpio(max); min = v - 1; max = v + 1; }
  const paso = pasoRedondo((max - min) / (marcas - 1));
  const desde = limpio(Math.floor(min / paso + 1e-9) * paso);
  const hasta = limpio(Math.ceil(max / paso - 1e-9) * paso);
  const lista = [];
  for (let v = desde; v <= hasta + paso / 2; v = limpio(v + paso)) lista.push(v);
  return { min: desde, max: hasta, paso, marcas: lista };
}

/* Posiciones en píxeles de todo lo que se dibuja, o null si no hay ningún valor.
   series: [{ nombre, estilo: 'puntos'|'linea'|'ambos', puntos: [{ x: fecha, y: número|null }] }]
   opciones: { ancho, alto, margen, referencias: [{ nombre, y }] } */
export function geometria(series, opciones = {}) {
  const ancho = opciones.ancho ?? 340, alto = opciones.alto ?? 200;
  const margen = { ...MARGEN, ...opciones.margen };
  const referencias = (opciones.referencias || []).filter(r => typeof r.y === 'number');
  const conValor = series.flatMap(s => s.puntos.filter(p => typeof p.y === 'number'));
  if (!conValor.length) return null;

  const fechas = conValor.map(p => p.x).sort();
  const desde = fechas[0], hasta = fechas.at(-1);
  const dias = diasEntre(desde, hasta);
  const valores = [...conValor.map(p => p.y), ...referencias.map(r => r.y)];
  const escala = escalaY(Math.min(...valores), Math.max(...valores));

  const area = { x0: margen.izquierda, x1: ancho - margen.derecha, y0: margen.arriba, y1: alto - margen.abajo };
  const aX = f => redondo(dias === 0 ? (area.x0 + area.x1) / 2 : area.x0 + diasEntre(desde, f) / dias * (area.x1 - area.x0));
  const aY = v => redondo(area.y1 - (v - escala.min) / (escala.max - escala.min) * (area.y1 - area.y0));

  const enX = [desde];
  if (dias >= 2) enX.push(sumarDias(desde, Math.round(dias / 2)));
  if (dias >= 1) enX.push(hasta);

  return {
    ancho, alto, area,
    marcasY: escala.marcas.map(valor => ({ valor, y: aY(valor) })),
    marcasX: enX.map(fecha => ({ fecha, x: aX(fecha), texto: fechaCorta(fecha) })),
    referencias: referencias.map(r => ({ nombre: r.nombre, valor: r.y, y: aY(r.y) })),
    series: series.map(s => {
      const puntos = [];
      let ruta = '', seguido = false;
      for (const p of s.puntos) {
        if (typeof p.y !== 'number') { seguido = false; continue; }
        const q = { x: aX(p.x), y: aY(p.y), fecha: p.x, valor: p.y };
        puntos.push(q);
        ruta += (seguido ? 'L' : 'M') + q.x + ' ' + q.y;
        seguido = true;
      }
      return { nombre: s.nombre, estilo: s.estilo || 'linea', puntos, ruta };
    })
  };
}

const SVG = 'http://www.w3.org/2000/svg';

function nodo(etiqueta, atributos, texto) {
  const n = document.createElementNS(SVG, etiqueta);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
  if (texto !== undefined) n.textContent = texto;
  return n;
}

/* SVG accesible (role="img" con opciones.descripcion como nombre), o null si no hay datos.
   Colores con las clases .grafica-serie-0, -1… de estilos.css. */
export function graficaLinea(series, opciones = {}) {
  const g = geometria(series, opciones);
  if (!g) return null;
  const { area } = g;
  const svg = nodo('svg', {
    viewBox: `0 0 ${g.ancho} ${g.alto}`, class: 'grafica', role: 'img',
    'aria-label': opciones.descripcion || series.map(s => s.nombre).join(', ')
  });

  for (const m of g.marcasY) {
    svg.append(
      nodo('line', { x1: area.x0, x2: area.x1, y1: m.y, y2: m.y, class: 'grafica-rejilla' }),
      nodo('text', { x: area.x0 - 6, y: m.y + 4, 'text-anchor': 'end', class: 'grafica-eje' }, numero(m.valor)));
  }
  g.marcasX.forEach((m, i) => {
    const ancla = g.marcasX.length === 1 ? 'middle' : i === 0 ? 'start' : i === g.marcasX.length - 1 ? 'end' : 'middle';
    svg.append(nodo('text', { x: m.x, y: area.y1 + 18, 'text-anchor': ancla, class: 'grafica-eje' }, m.texto));
  });
  for (const r of g.referencias) {
    svg.append(
      nodo('line', { x1: area.x0, x2: area.x1, y1: r.y, y2: r.y, class: 'grafica-referencia' }),
      nodo('text', { x: area.x1, y: r.y - 5, 'text-anchor': 'end', class: 'grafica-referencia-texto' }, r.nombre + ' ' + numero(r.valor)));
  }
  g.series.forEach((s, i) => {
    if (s.estilo !== 'puntos' && s.ruta) svg.append(nodo('path', { d: s.ruta, class: 'grafica-linea grafica-serie-' + i }));
    if (s.estilo !== 'linea') {
      for (const p of s.puntos) svg.append(nodo('circle', { cx: p.x, cy: p.y, r: 3, class: 'grafica-punto grafica-serie-' + i }));
    }
  });
  return svg;
}
