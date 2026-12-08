/* Pruebas del temporizador de estudio y de la ruta con parámetros. Uso: node pruebas/prueba-temporizador.js */
import assert from 'node:assert/strict';
import { crearAlmacen } from '../js/datos.js';
import {
  apuntarBloque, completarVencido, recienHechoDe, ultimoRecienHecho, olvidarRecienHecho,
  crearTemporizador, restanteMs, pausar, seguir, minutosHechos, terminado, rutaDe
} from '../js/temporizador.js';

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
for (const id of ['e1', 'e 1', 'mañana/tarde', 'a#b?c%d']) {
  assert.deepEqual(rutaDe('#estudio/2026-12-07/' + encodeURIComponent(id)), { nombre: 'temporizador', parametros: ['2026-12-07', id] }, id);
}
ok('un id codificado con encodeURIComponent vuelve intacto (también con «/», «#» o «%»)');

for (const h of ['', '#', '#nada', '#estudio', '#estudio/2026-12-07', '#estudio/2026-12-07/e1/mas', '#estudio//e1', '#%E0%A4%A']) {
  assert.deepEqual(rutaDe(h), { nombre: 'hoy', parametros: [] }, h);
}
ok('rutaDe manda a «hoy» lo desconocido o incompleto');

const memoria = () => {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); },
    key: i => [...m.keys()][i], get length() { return m.size; }
  };
};

{
  const a = crearAlmacen(memoria());
  apuntarBloque(a, '2026-12-07', 'e1', 30);
  assert.deepEqual(a.instantanea().dias['2026-12-07'], { comidas: {}, series: {}, estudio: { e1: { hecho: true, minutos: 30 } }, habitos: {} });
  a.actualizar(d => { d.dias['2026-12-07'].comidas.c1 = { hecho: true }; });
  apuntarBloque(a, '2026-12-07', 'e2', 20);
  assert.deepEqual(Object.keys(a.instantanea().dias['2026-12-07'].estudio), ['e1', 'e2']);
  assert.ok(a.instantanea().dias['2026-12-07'].comidas.c1);
  ok('apuntarBloque guarda {hecho, minutos} y respeta el resto del día');
}

{
  const a = crearAlmacen(memoria());
  const tt = crearTemporizador('2026-12-07', 'e1', 30, t0);
  a.guardarAjuste('temporizador', tt);
  const antes = JSON.stringify(a.instantanea());
  olvidarRecienHecho();
  assert.equal(completarVencido(a, t0 + 10 * MIN), null);
  assert.equal(JSON.stringify(a.instantanea()), antes);
  assert.deepEqual(a.leerAjuste('temporizador'), tt);
  assert.equal(completarVencido(crearAlmacen(memoria()), t0), null);
  assert.equal(recienHechoDe('2026-12-07', 'e1'), null);
  ok('completarVencido sin vencer (o sin temporizador) devuelve null y no toca nada');

  assert.deepEqual(completarVencido(a, t0 + 31 * MIN), tt);
  assert.deepEqual(a.instantanea().dias['2026-12-07'].estudio.e1, { hecho: true, minutos: 30 });
  assert.equal(a.leerAjuste('temporizador'), null);
  assert.equal(completarVencido(a, t0 + 32 * MIN), null);
  ok('completarVencido vencido apunta el bloque con sus minutos y borra el temporizador');

  assert.deepEqual(recienHechoDe('2026-12-07', 'e1'), { fecha: '2026-12-07', bloque: 'e1', minutos: 30 });
  assert.equal(recienHechoDe('2026-12-07', 'e2'), null);
  assert.equal(recienHechoDe('2026-12-08', 'e1'), null);
  assert.deepEqual(ultimoRecienHecho(), { fecha: '2026-12-07', bloque: 'e1', minutos: 30 });
  olvidarRecienHecho();
  assert.equal(recienHechoDe('2026-12-07', 'e1'), null);
  assert.equal(ultimoRecienHecho(), null);
  ok('al vencer queda anotado para «¡Bloque hecho!» solo de ese bloque (y como el último, para «#temporizador»), y se puede olvidar');
}

{
  const s = memoria();
  const a = crearAlmacen(s);
  const tt = crearTemporizador('2026-12-07', 'e1', 30, t0);
  a.guardarAjuste('temporizador', tt);
  olvidarRecienHecho();
  const escribir = s.setItem;
  s.setItem = () => { throw new Error('QuotaExceededError'); };
  const consola = console.error;
  console.error = () => {};
  try { assert.equal(completarVencido(a, t0 + 31 * MIN), null); } finally { console.error = consola; }
  s.setItem = escribir;
  assert.deepEqual(a.leerAjuste('temporizador'), tt);
  assert.equal(a.instantanea().dias['2026-12-07']?.estudio?.e1, undefined);
  assert.equal(recienHechoDe('2026-12-07', 'e1'), null);
  ok('si falla el guardado, el temporizador se conserva y no se anota nada');
}

console.log(n + ' pruebas del temporizador correctas');
