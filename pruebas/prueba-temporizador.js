/* Pruebas del temporizador de estudio y de la ruta con parámetros. Uso: node pruebas/prueba-temporizador.js */
import assert from 'node:assert/strict';
import { crearTemporizador, restanteMs, pausar, seguir, minutosHechos, terminado, rutaDe } from '../js/temporizador.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const MIN = 60000;
const t0 = Date.UTC(2026, 11, 7, 9, 30);

const t = crearTemporizador('2026-12-07', 'e1', 55, t0);
assert.deepEqual(t, { fecha: '2026-12-07', bloque: 'e1', minutos: 55, inicioMs: t0, pausadoMs: 0, pausaDesdeMs: null });
ok('crearTemporizador guarda el estado inicial');

assert.equal(restanteMs(t, t0), 55 * MIN);
assert.equal(restanteMs(t, t0 + 5 * MIN), 50 * MIN);
ok('55 minutos desde t0 quedan 50 a los 5 minutos');

const p = pausar(t, t0 + 5 * MIN);
assert.equal(p.pausaDesdeMs, t0 + 5 * MIN);
assert.equal(t.pausaDesdeMs, null);
assert.equal(restanteMs(p, t0 + 10 * MIN), 50 * MIN);
const s = seguir(p, t0 + 15 * MIN);
assert.equal(restanteMs(s, t0 + 15 * MIN), 50 * MIN);
assert.equal(s.pausaDesdeMs, null);
assert.equal(s.pausadoMs, 10 * MIN);
assert.equal(restanteMs(s, t0 + 20 * MIN), 45 * MIN);
ok('en pausa el tiempo no corre y al seguir se descuenta la pausa');

assert.deepEqual(pausar(p, t0 + 9 * MIN), p);
assert.deepEqual(seguir(t, t0 + 9 * MIN), t);
ok('pausar estando en pausa o seguir sin pausa no cambian nada');

assert.equal(terminado(t, t0 + 54 * MIN), false);
assert.equal(terminado(t, t0 + 55 * MIN), true);
assert.equal(restanteMs(t, t0 + 99 * MIN), 0);
assert.equal(terminado(p, t0 + 99 * MIN), false);
ok('terminado a los 55 minutos; nunca queda tiempo negativo; en pausa no termina');

assert.equal(minutosHechos(t, t0 + 20 * MIN), 20);
assert.equal(minutosHechos(t, t0 + 10000), 1);
assert.equal(minutosHechos(t, t0 + 20 * MIN + 29000), 20);
assert.equal(minutosHechos(t, t0 + 20 * MIN + 31000), 21);
assert.equal(minutosHechos(t, t0 + 99 * MIN), 55);
assert.equal(minutosHechos(s, t0 + 20 * MIN), 10);
ok('minutosHechos redondea, mínimo 1, máximo los del bloque, sin contar pausas');

const copia = JSON.parse(JSON.stringify(s));
assert.equal(restanteMs(copia, t0 + 20 * MIN), restanteMs(s, t0 + 20 * MIN));
assert.equal(terminado(copia, t0 + 70 * MIN), terminado(s, t0 + 70 * MIN));
ok('un temporizador reconstruido desde JSON da los mismos resultados');

assert.deepEqual(rutaDe('#estudio/2026-12-07/e1'), { nombre: 'temporizador', parametros: ['2026-12-07', 'e1'] });
assert.deepEqual(rutaDe('#hoy'), { nombre: 'hoy', parametros: [] });
assert.deepEqual(rutaDe('#semana'), { nombre: 'semana', parametros: [] });
assert.deepEqual(rutaDe('#estudios'), { nombre: 'estudios', parametros: [] });
assert.deepEqual(rutaDe('#temporizador'), { nombre: 'temporizador', parametros: [] });
assert.deepEqual(rutaDe('#estudio/2026-12-07/e%201'), { nombre: 'temporizador', parametros: ['2026-12-07', 'e 1'] });
ok('rutaDe reconoce las rutas con y sin parámetros');

for (const h of ['', '#', '#nada', '#estudio', '#estudio/2026-12-07', '#estudio/2026-12-07/e1/mas', '#estudio//e1', '#%E0%A4%A']) {
  assert.deepEqual(rutaDe(h), { nombre: 'hoy', parametros: [] }, h);
}
ok('rutaDe manda a «hoy» lo desconocido o incompleto');

console.log(n + ' pruebas del temporizador correctas');
