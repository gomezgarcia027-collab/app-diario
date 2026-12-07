/* Pruebas de la geometría de las gráficas (sin DOM). Uso: node pruebas/prueba-grafica.js */
import assert from 'node:assert/strict';
import { escalaY, geometria } from '../js/grafica.js';
import { seriePeso } from '../js/evolucion.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

assert.deepEqual(escalaY(76, 78.4), { min: 76, max: 79, paso: 1, marcas: [76, 77, 78, 79] });
assert.deepEqual(escalaY(0, 62.5).marcas, [0, 25, 50, 75]);
assert.deepEqual(escalaY(77.1, 77.9).marcas, [77, 77.5, 78]);
ok('escalaY: marcas redondas que cubren el rango');
assert.deepEqual(escalaY(78, 78).marcas, [77, 78, 79]);
ok('escalaY: con un único valor abre un margen alrededor');

const opciones = {
  ancho: 300, alto: 200, margen: { arriba: 10, derecha: 10, abajo: 30, izquierda: 40 },
  referencias: [{ nombre: 'Objetivo', y: 76 }]
};
const series = [
  { nombre: 'Peso', estilo: 'puntos', puntos: [{ x: '2026-12-01', y: 78 }, { x: '2026-12-03', y: 77 }, { x: '2026-12-05', y: 76.5 }] },
  { nombre: 'Media', estilo: 'linea', puntos: [
    { x: '2026-12-01', y: null }, { x: '2026-12-02', y: 77.5 }, { x: '2026-12-03', y: 77.2 },
    { x: '2026-12-04', y: null }, { x: '2026-12-05', y: 77 }] }
];
const g = geometria(series, opciones);

assert.deepEqual(g.area, { x0: 40, x1: 290, y0: 10, y1: 170 });
assert.deepEqual(g.marcasY, [{ valor: 76, y: 170 }, { valor: 77, y: 90 }, { valor: 78, y: 10 }]);
ok('geometria: área de dibujo y marcas del eje Y (incluye la línea de referencia en el rango)');

assert.deepEqual(g.series[0].puntos.map(p => [p.x, p.y]), [[40, 10], [165, 90], [290, 130]]);
assert.equal(g.series[0].ruta, 'M40 10L165 90L290 130');
assert.equal(g.series[0].estilo, 'puntos');
ok('geometria: las fechas se reparten por días y los valores por la escala');

assert.deepEqual(g.series[1].puntos.map(p => [p.x, p.y]), [[102.5, 50], [165, 74], [290, 90]]);
assert.equal(g.series[1].ruta, 'M102.5 50L165 74M290 90');
ok('geometria: un valor null corta la línea');

assert.deepEqual(g.referencias, [{ nombre: 'Objetivo', valor: 76, y: 170 }]);
ok('geometria: línea de referencia horizontal');

assert.deepEqual(g.marcasX, [
  { fecha: '2026-12-01', x: 40, texto: '1 dic' },
  { fecha: '2026-12-03', x: 165, texto: '3 dic' },
  { fecha: '2026-12-05', x: 290, texto: '5 dic' }
]);
ok('geometria: fechas del eje X al principio, en medio y al final');

const uno = geometria([{ nombre: 'Peso', estilo: 'puntos', puntos: [{ x: '2026-12-01', y: 78 }] }], { ...opciones, referencias: [] });
assert.deepEqual(uno.series[0].puntos.map(p => [p.x, p.y]), [[165, 90]]);
assert.deepEqual(uno.marcasX.map(m => m.texto), ['1 dic']);
ok('geometria: un único día va centrado y un único valor queda a media altura');

assert.equal(geometria([{ nombre: 'Peso', puntos: [] }], opciones), null);
assert.equal(geometria([{ nombre: 'Media', puntos: [{ x: '2026-12-01', y: null }] }], {}), null);
ok('geometria: null si no hay ningún valor');

// Peso constante: la media de 7 días sale 78.39999999999999 junto a 78.4 (rango casi cero).
for (const peso of [78.4, 77.9, 80.1, 79.6]) {
  const dias = {};
  for (let i = 0; i < 10; i++) dias['2026-12-' + String(i + 2).padStart(2, '0')] = { peso };
  const { diarios, medias } = seriePeso({ dias }, '2026-12-11');
  const gc = geometria([
    { nombre: 'Peso diario', estilo: 'puntos', puntos: diarios },
    { nombre: 'Media de 7 días', estilo: 'linea', puntos: medias }
  ], { ancho: 300, alto: 200, margen: opciones.margen });
  const marcas = gc.marcasY.map(m => m.valor);
  assert.ok(marcas.length >= 3 && marcas.every(Number.isFinite), 'marcas con ' + peso + ': ' + marcas);
  assert.ok(marcas[0] < peso && peso < marcas.at(-1), 'las marcas rodean ' + peso);
  for (const s of gc.series) {
    assert.ok(!s.ruta.includes('NaN'), 'ruta sin NaN con ' + peso);
    assert.ok(s.puntos.every(p => Number.isFinite(p.y)), 'puntos finitos con ' + peso);
  }
}
assert.deepEqual(escalaY(78.39999999999999, 78.4).marcas, [77, 78, 79, 80]);
ok('escalaY y geometria: un rango casi cero (restos de coma flotante) se trata como un único valor');

console.log(n + ' pruebas de gráficas correctas');
