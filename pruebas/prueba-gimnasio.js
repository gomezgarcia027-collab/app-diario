/* Pruebas del modo gimnasio: día de la sesión, apuntar series y valores de la serie siguiente.
   Uso: node pruebas/prueba-gimnasio.js */
import assert from 'node:assert/strict';
import { fechaDeSesion, sesionCompleta, apuntarSerie, edicionVigente, valoresSerie, MARGEN_SESION_MS } from '../js/gimnasio.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const plan = {
  actualizado: '2026-12-01',
  ejercicios: { sentadilla: { nombre: 'Sentadilla', tipo: 'compuesto' }, curl: { nombre: 'Curl', tipo: 'aislamiento' } },
  semanas: [{ inicio: '2026-12-07', dias: {
    '2026-12-07': { entreno: { nombre: 'Pierna', ejercicios: [
      { ejercicio: 'sentadilla', series: 2, reps: 8, peso: 60 },
      { ejercicio: 'curl', series: 1, reps: 12, peso: 10 }] } },
    '2026-12-08': { entreno: null }
  } }]
};
const hecha = (kg, reps) => ({ kg, reps });
const conSeries = series => ({ dias: { '2026-12-07': { comidas: {}, series, estudio: {}, habitos: {} } } });
const a_las = (h, m = 0) => new Date(2026, 11, 8, h, m).getTime();
const parcial = conSeries({ sentadilla: { objetivo: { series: 2, reps: 8, peso: 60 }, hechas: [hecha(60, 8)] } });
const sesion = { fecha: '2026-12-07', ultimaSerie: new Date(2026, 11, 7, 23, 50).getTime(), terminada: false };

assert.equal(fechaDeSesion(plan, parcial, null, '2026-12-08', a_las(0, 10)), '2026-12-08');
assert.equal(fechaDeSesion(plan, parcial, { ...sesion, fecha: '2026-12-08' }, '2026-12-08', a_las(0, 10)), '2026-12-08');
ok('sin sesión empezada, o si la sesión es de hoy, el día es hoy');
assert.equal(fechaDeSesion(plan, parcial, sesion, '2026-12-08', a_las(0, 10)), '2026-12-07');
ok('una sesión a medias que cruza la medianoche sigue en su día');
assert.equal(fechaDeSesion(plan, parcial, { ...sesion, terminada: true }, '2026-12-08', a_las(0, 10)), '2026-12-08');
ok('tras «Terminar» se pasa al día nuevo');
assert.equal(fechaDeSesion(plan, parcial, sesion, '2026-12-08', sesion.ultimaSerie + MARGEN_SESION_MS + 1), '2026-12-08');
assert.equal(fechaDeSesion(plan, parcial, sesion, '2026-12-08', sesion.ultimaSerie + MARGEN_SESION_MS), '2026-12-07');
assert.equal(fechaDeSesion(plan, parcial, { ...sesion, ultimaSerie: 0 }, '2026-12-08', a_las(0, 10)), '2026-12-08');
ok('pasadas 3 horas desde la última serie (o sin series) se pasa al día nuevo');
const completa = conSeries({
  sentadilla: { objetivo: { series: 2, reps: 8, peso: 60 }, hechas: [hecha(60, 8), hecha(60, 7)] },
  curl: { objetivo: { series: 1, reps: 12, peso: 10 }, hechas: [hecha(10, 12)] } });
assert.equal(sesionCompleta(plan, completa, '2026-12-07'), true);
assert.equal(sesionCompleta(plan, parcial, '2026-12-07'), false);
assert.equal(sesionCompleta(plan, parcial, '2026-12-08'), true);
assert.equal(fechaDeSesion(plan, completa, sesion, '2026-12-08', a_las(0, 10)), '2026-12-08');
ok('una sesión completa (todas las series apuntadas) pasa al día nuevo');

const datos = { dias: {} };
apuntarSerie(datos, '2026-12-07', 'sentadilla', { series: 2, reps: 8, peso: 62.5 }, hecha(62.5, 8));
assert.deepEqual(datos.dias['2026-12-07'], { comidas: {}, series: { sentadilla: { objetivo: { series: 2, reps: 8, peso: 62.5 }, hechas: [hecha(62.5, 8)] } }, estudio: {}, habitos: {} });
ok('la primera serie crea el registro del día y escribe el objetivo');
apuntarSerie(datos, '2026-12-07', 'sentadilla', { series: 2, reps: 8, peso: 65 }, hecha(60, 6));
assert.deepEqual(datos.dias['2026-12-07'].series.sentadilla.objetivo, { series: 2, reps: 8, peso: 62.5 });
assert.deepEqual(datos.dias['2026-12-07'].series.sentadilla.hechas, [hecha(62.5, 8), hecha(60, 6)]);
ok('las series siguientes se añaden sin tocar el objetivo de la primera');
const conPeso = { dias: { '2026-12-07': { peso: 78.4 } } };
apuntarSerie(conPeso, '2026-12-07', 'curl', { series: 1, reps: 12, peso: 10 }, hecha(10, 12));
assert.equal(conPeso.dias['2026-12-07'].peso, 78.4);
assert.deepEqual(conPeso.dias['2026-12-07'].series.curl.hechas, [hecha(10, 12)]);
ok('apuntar en un día que ya tenía otros registros los respeta');

const obj = { series: 4, reps: 8, peso: 62.5 };
assert.deepEqual(valoresSerie(edicionVigente(null, obj, 0)), { kg: '62,5', reps: '8' });
ok('sin tocar nada, la serie viene rellenada con el objetivo');
const tocada = { ...edicionVigente(null, obj, 1), reps: '9' };
assert.deepEqual(valoresSerie(edicionVigente(tocada, obj, 1)), { kg: '62,5', reps: '9' });
ok('lo tocado a mano en esa serie se conserva al repintar');
assert.deepEqual(valoresSerie(edicionVigente(tocada, obj, 2)), { kg: '62,5', reps: '8' });
ok('la serie siguiente vuelve a venir rellenada con el objetivo');
const antesDelAjuste = { ...edicionVigente(null, obj, 0), kg: '62,5' };
assert.deepEqual(valoresSerie(edicionVigente(antesDelAjuste, { ...obj, peso: 65 }, 0)), { kg: '65', reps: '8' });
ok('si cambia el objetivo (peso aplicado de un aviso), lo tocado antes se descarta');
assert.deepEqual(valoresSerie(edicionVigente(null, { series: 3, reps: 12 }, 0)), { kg: '0', reps: '12' });
ok('sin peso en el objetivo, los kilos vienen a 0');

assert.deepEqual(valoresSerie(edicionVigente(null, { series: 3, reps: 12, sinPeso: true }, 0)), { kg: '', reps: '12' });
assert.deepEqual(valoresSerie({ ...edicionVigente(null, { series: 3, reps: 12, sinPeso: true }, 0), kg: '40' }), { kg: '40', reps: '12' });
ok('si aún no se sabe el peso, el campo sale vacío');
const propia = { dias: { '2026-12-07': { sesion: { empezada: true, ejercicios: [{ ejercicio: 'prensa', series: 2, reps: 10 }] }, series: { prensa: { hechas: [hecha(80, 10)] } } } } };
assert.equal(fechaDeSesion(plan, propia, sesion, '2026-12-08', a_las(0, 10)), '2026-12-07');
propia.dias['2026-12-07'].series.prensa.hechas.push(hecha(80, 10));
assert.equal(sesionCompleta(plan, propia, '2026-12-07'), true);
ok('la sesión montada por el usuario también cruza la medianoche y se da por completa');

console.log(n + ' pruebas del modo gimnasio correctas');
