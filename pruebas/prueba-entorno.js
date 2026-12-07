/* Pruebas del reloj de la app y del registro del service worker. Uso: node pruebas/prueba-entorno.js */
import assert from 'node:assert/strict';
import { relojDe, usarServiceWorker } from '../js/entorno.js';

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

console.log(n + ' pruebas de entorno correctas');
