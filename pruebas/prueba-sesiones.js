/* Pruebas del historial corto de un ejercicio. Uso: node pruebas/prueba-sesiones.js */
import assert from 'node:assert/strict';
import { ultimasSesiones } from '../js/sesiones.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const serie = (peso, ...reps) => ({ objetivo: { series: reps.length, reps: 8, peso }, hechas: reps.map(r => ({ kg: peso, reps: r })) });
const datos = { dias: {
  '2026-11-16': { series: { sentadilla: serie(55, 8, 8) } },
  '2026-11-23': { series: { sentadilla: serie(57.5, 8, 8) } },
  '2026-11-27': { series: { sentadilla: { objetivo: { series: 4, reps: 8, peso: 60 }, hechas: [] } } },
  '2026-11-30': { series: { sentadilla: serie(60, 8, 7), 'press-banca': serie(50, 8) } },
  '2026-12-04': { comidas: {} },
  '2026-12-07': { series: { sentadilla: serie(62.5, 8) } },
} };

const s = ultimasSesiones(datos, 'sentadilla', '2026-12-07');
assert.deepEqual(s.map(x => x.fecha), ['2026-11-30', '2026-11-23', '2026-11-16']);
ok('las 3 últimas sesiones anteriores a hoy, la más reciente primero');
assert.deepEqual(s[0].hechas, [{ kg: 60, reps: 8 }, { kg: 60, reps: 7 }]);
ok('cada sesión trae sus series hechas');
assert.ok(!s.some(x => x.fecha === '2026-11-27'));
ok('una sesión sin series apuntadas no cuenta');
assert.deepEqual(ultimasSesiones(datos, 'sentadilla', '2026-12-08', 1).map(x => x.fecha), ['2026-12-07']);
ok('se puede pedir otro número de sesiones');
assert.deepEqual(ultimasSesiones({ dias: {} }, 'sentadilla', '2026-12-07'), []);
assert.deepEqual(ultimasSesiones(datos, 'remo-barra', '2026-12-07'), []);
ok('sin historial, lista vacía');

console.log(n + ' pruebas de sesiones correctas');
