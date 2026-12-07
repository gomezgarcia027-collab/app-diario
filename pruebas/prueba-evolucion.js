/* Pruebas de las series de «Progreso» (peso, ejercicios). Uso: node pruebas/prueba-evolucion.js */
import assert from 'node:assert/strict';
import { seriePeso, serieEjercicio, ejerciciosConSeries, textoEvolucion } from '../js/evolucion.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const datos = {
  dias: {
    '2026-08-01': { peso: 85 },                       // fuera de los 90 días
    '2026-12-01': { peso: 78.4 },
    '2026-12-02': { peso: 78.2, series: { sentadilla: { hechas: [{ kg: 60, reps: 8 }, { kg: 62.5, reps: 6 }] } } },
    '2026-12-03': { peso: 78 },
    '2026-12-04': { nota: 'sin peso', series: { sentadilla: { hechas: [] }, 'press-banca': { hechas: [{ kg: 50, reps: 8 }] } } },
    '2026-12-05': { peso: 77.9, series: { sentadilla: { hechas: [{ kg: 65, reps: 5 }] } } },
    '2026-12-09': { peso: 70, series: { sentadilla: { hechas: [{ kg: 80, reps: 1 }] } } }   // futuro respecto a hoy
  }
};
const hoy = '2026-12-06';

const { diarios, medias } = seriePeso(datos, hoy);
assert.deepEqual(diarios, [
  { x: '2026-12-01', y: 78.4 }, { x: '2026-12-02', y: 78.2 }, { x: '2026-12-03', y: 78 }, { x: '2026-12-05', y: 77.9 }
]);
ok('seriePeso: pesos de los últimos 90 días hasta hoy, en orden');
assert.deepEqual(medias.map(p => p.x), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
assert.deepEqual(medias.slice(0, 2).map(p => p.y), [null, null]);
assert.equal(medias[2].y.toFixed(2), '78.20');
assert.equal(medias[4].y.toFixed(3), '78.125');
ok('seriePeso: media de 7 días cada día entre el primer y el último peso (null con menos de 3)');

assert.deepEqual(seriePeso({ dias: {} }, hoy), { diarios: [], medias: [] });
ok('seriePeso sin datos');

assert.deepEqual(serieEjercicio(datos, 'sentadilla', hoy), [{ x: '2026-12-02', y: 62.5 }, { x: '2026-12-05', y: 65 }]);
ok('serieEjercicio: máximo kg por sesión con series, sin sesiones vacías ni futuras');

const plan = { ejercicios: { sentadilla: { nombre: 'Sentadilla' }, 'press-banca': { nombre: 'Press de banca' } } };
assert.deepEqual(ejerciciosConSeries(plan, datos, hoy), [
  { clave: 'press-banca', nombre: 'Press de banca' }, { clave: 'sentadilla', nombre: 'Sentadilla' }
]);
assert.deepEqual(ejerciciosConSeries(null, { dias: { '2026-12-01': { series: { dominadas: { hechas: [{ kg: 0, reps: 5 }] } } } } }, hoy),
  [{ clave: 'dominadas', nombre: 'dominadas' }]);
ok('ejerciciosConSeries: los que tienen series apuntadas, por nombre');

const diez = Array.from({ length: 10 }, (_, i) => ({ x: '2026-12-' + String(i + 1).padStart(2, '0'), y: 78.4 - i * 0.05 }));
diez[9].y = 77.9;
assert.equal(textoEvolucion('Peso', diez, 'kg'), 'Peso: 78,4 → 77,9 kg en 10 días');
assert.equal(textoEvolucion('Sentadilla', serieEjercicio(datos, 'sentadilla', hoy), 'kg', 'sesiones'), 'Sentadilla: 62,5 → 65 kg en 2 sesiones');
assert.equal(textoEvolucion('Peso', [{ x: '2026-12-01', y: 78.4 }], 'kg'), 'Peso: 78,4 kg (un solo registro)');
assert.equal(textoEvolucion('Peso', [], 'kg'), 'Peso: sin datos');
ok('textoEvolucion: primero → último, en días o en sesiones');

console.log(n + ' pruebas de evolución correctas');
