/* Pruebas del reloj de la app y del registro del service worker. Uso: node pruebas/prueba-entorno.js */
import assert from 'node:assert/strict';
import { relojDe, usarServiceWorker, hayQueRepintar, hayQueRecargarPlan, cambioLaCarga } from '../js/entorno.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const ahora = new Date(2026, 11, 7, 0, 30);

assert.deepEqual(relojDe('https://ejemplo.github.io/diario/', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('sin simulación: fecha y hora locales (a las 0:30 sigue siendo el día 7)');
assert.deepEqual(relojDe('http://localhost:8080/?hoy=2026-12-08', ahora), { hoy: '2026-12-08', ahora: '2026-12-08T00:30' });
assert.deepEqual(relojDe('http://127.0.0.1:8080/?hoy=2026-12-08#entreno', ahora), { hoy: '2026-12-08', ahora: '2026-12-08T00:30' });
ok('?hoy= simula el día en localhost, con la hora actual');
assert.deepEqual(relojDe('https://ejemplo.github.io/diario/?hoy=2026-12-08', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('?hoy= no hace nada fuera de localhost');
assert.deepEqual(relojDe('http://localhost:8080/?hoy=2026-02-30', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
assert.deepEqual(relojDe('http://localhost:8080/?hoy=mañana', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('?hoy= con una fecha imposible se ignora');

assert.equal(usarServiceWorker('https://ejemplo.github.io/diario/'), true);
assert.equal(usarServiceWorker('http://localhost:8080/'), false);
assert.equal(usarServiceWorker('http://127.0.0.1:8080/'), false);
assert.equal(usarServiceWorker('http://localhost:8080/?sw=1'), true);
ok('el service worker no se registra en localhost salvo con ?sw=1');

const lunes = { hoy: '2026-12-07', ahora: '2026-12-07T22:00' };
assert.equal(hayQueRepintar(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:40' }, {}), false);
ok('volver a la app el mismo día no repinta (no se pierde lo que se estaba escribiendo)');
assert.equal(hayQueRepintar(lunes, { hoy: '2026-12-08', ahora: '2026-12-08T00:05' }, {}), true);
ok('volver otro día repinta');
const resueltos = { a: { estado: 'manana', hasta: '2026-12-08T07:00' }, b: { estado: 'hecho' } };
const martes = { hoy: '2026-12-08', ahora: '2026-12-08T06:30' };
assert.equal(hayQueRepintar(martes, { hoy: '2026-12-08', ahora: '2026-12-08T07:00' }, resueltos), true);
assert.equal(hayQueRepintar(martes, { hoy: '2026-12-08', ahora: '2026-12-08T06:59' }, resueltos), false);
assert.equal(hayQueRepintar({ hoy: '2026-12-08', ahora: '2026-12-08T07:30' }, { hoy: '2026-12-08', ahora: '2026-12-08T09:00' }, resueltos), false);
ok('repinta si entretanto ha vencido un «Mañana» (las 7:00)');

// Al volver a la app: se busca plan nuevo si cambió el día o pasó más de media hora
const MIN = 60 * 1000;
const t0 = Date.UTC(2026, 11, 12, 10, 0);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:20' }, t0, t0 + 20 * MIN), false);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:31' }, t0, t0 + 30 * MIN), false);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:31' }, t0, t0 + 31 * MIN), true);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-08', ahora: '2026-12-08T00:05' }, t0, t0 + 5 * MIN), true);
ok('al volver se busca el plan si cambió el día o pasó más de media hora desde la última carga');

const carga = (actualizado, origen, pideContraseña = false) => ({ plan: actualizado ? { actualizado } : null, origen, pideContraseña });
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-05', 'red')), false);
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-12', 'red')), true);
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-05', 'copia')), true);
assert.equal(cambioLaCarga(carga('2026-12-05', 'copia'), carga('2026-12-05', 'copia', true)), true);
assert.equal(cambioLaCarga(carga(null, 'ejemplo'), carga('2026-12-05', 'red')), true);
assert.equal(cambioLaCarga(null, carga('2026-12-05', 'red')), true);
ok('tras recargar solo se repinta si llegó otro plan, cambió el origen o ahora pide la contraseña');

console.log(n + ' pruebas de entorno correctas');
