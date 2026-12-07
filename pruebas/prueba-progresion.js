/* Pruebas del robot de progresión. Uso: node pruebas/prueba-progresion.js */
import assert from 'node:assert/strict';
import { robotProgresion } from '../js/robots/progresion.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const plan = (extra = {}) => ({ ejercicios: {
  sentadilla: { nombre: 'Sentadilla', tipo: 'compuesto', ...extra },
  curl: { nombre: 'Curl de bíceps', tipo: 'aislamiento' },
  dominadas: { nombre: 'Dominadas', tipo: 'compuesto' } } });
const sesion = (ej, series, reps, peso, hechas) => ({ series: { [ej]: { objetivo: { series, reps, peso }, hechas } } });
const completa = (s, r, kg) => Array.from({ length: s }, () => ({ kg, reps: r }));
const fallida = (s, r, kg) => [...completa(s - 1, r, kg), { kg, reps: r - 2 }];
const HOY = '2026-12-07';

// Subir
let a = robotProgresion(plan(), { dias: { '2026-12-05': sesion('sentadilla', 4, 8, 60, completa(4, 8, 60)) } }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].nivel, 'info');
assert.equal(a[0].robot, 'progresion');
assert.equal(a[0].id, 'progresion:sentadilla:2026-12-05');
assert.deepEqual(a[0].accion, { tipo: 'ajustar-peso', ejercicio: 'sentadilla', peso: 62.5 });
assert.equal(a[0].texto, 'Completaste las 4×8 de Sentadilla con 60 kg. La próxima vez prueba con 62,5 kg');
ok('compuesto completo: sube 2,5 kg');

a = robotProgresion(plan(), { dias: { '2026-12-05': sesion('curl', 3, 12, 10, completa(3, 12, 10)) } }, HOY);
assert.equal(a[0].accion.peso, 11);
assert.match(a[0].texto, /prueba con 11 kg/);
ok('aislamiento completo: sube 1 kg');

a = robotProgresion(plan({ incremento: 5 }), { dias: { '2026-12-05': sesion('sentadilla', 4, 8, 60, completa(4, 8, 60)) } }, HOY);
assert.equal(a[0].accion.peso, 65);
ok('incremento del plan manda');

// Bajar
a = robotProgresion(plan(), { dias: {
  '2026-12-03': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)),
  '2026-12-05': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)) } }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].nivel, 'atencion');
assert.equal(a[0].accion.peso, 54);
assert.equal(a[0].texto, 'Sentadilla se te ha resistido dos sesiones con 60 kg. Baja a 54 kg, afianza la técnica y vuelve a subir');
ok('dos sesiones fallidas seguidas: baja un 10 %');

a = robotProgresion(plan(), { dias: {
  '2026-12-03': sesion('sentadilla', 4, 8, 62.5, fallida(4, 8, 62.5)),
  '2026-12-05': sesion('sentadilla', 4, 8, 62.5, fallida(4, 8, 62.5)) } }, HOY);
assert.equal(a[0].accion.peso, 56);
ok('redondeo hacia abajo al 0,5');

a = robotProgresion(plan(), { dias: {
  '2026-12-03': sesion('sentadilla', 4, 8, 57.5, fallida(4, 8, 57.5)),
  '2026-12-05': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)) } }, HOY);
assert.equal(a.length, 0);
ok('fallos con pesos distintos: sin aviso');

a = robotProgresion(plan(), { dias: {
  '2026-12-03': sesion('sentadilla', 4, 8, 60, completa(4, 8, 60)),
  '2026-12-05': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)) } }, HOY);
assert.equal(a.length, 0);
ok('una sola sesión fallida: sin aviso');

a = robotProgresion(plan(), { dias: {
  '2026-12-03': sesion('sentadilla', 4, 8, 60, completa(3, 8, 60)) } }, HOY);
assert.equal(a.length, 0);
ok('menos series de las previstas cuenta como incompleta');

// Review Focus 4
a = robotProgresion(plan(), { dias: {
  '2026-12-01': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)),
  '2026-12-04': sesion('sentadilla', 4, 8, 60, []),
  '2026-12-05': { series: {} },
  '2026-12-06': {},
  [HOY]: sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)) } }, HOY);
assert.equal(a.length, 0);
ok('días sin apuntar no cuentan como fallos');

a = robotProgresion(plan(), { dias: { [HOY]: sesion('sentadilla', 4, 8, 60, completa(4, 8, 60)) } }, HOY);
assert.equal(a.length, 0);
ok('la sesión de hoy no cuenta todavía');

a = robotProgresion(plan(), { dias: { '2026-12-05': sesion('dominadas', 3, 8, 0, completa(3, 8, 0)) } }, HOY);
assert.equal(a.length, 0);
ok('peso corporal (0): sin avisos');

a = robotProgresion(plan(), { dias: { '2026-12-05': sesion('prensa', 3, 10, 100, completa(3, 10, 100)) } }, HOY);
assert.equal(a[0].accion.peso, 101);
assert.match(a[0].texto, /de prensa con 100 kg/);
ok('ejercicio fuera del catálogo: clave e incremento 1');

// Sesiones que el entrenador ya vio: la última es anterior a la publicación del plan
{
  const datos = { dias: { '2026-12-05': sesion('sentadilla', 4, 8, 60, completa(4, 8, 60)) } };
  assert.equal(robotProgresion({ ...plan(), actualizado: '2026-12-06' }, datos, HOY).length, 0);
  assert.equal(robotProgresion({ ...plan(), actualizado: '2026-12-05' }, datos, HOY).length, 1);
  const bajar = { dias: {
    '2026-12-03': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)),
    '2026-12-05': sesion('sentadilla', 4, 8, 60, fallida(4, 8, 60)) } };
  assert.equal(robotProgresion({ ...plan(), actualizado: '2026-12-06' }, bajar, HOY).length, 0);
  ok('sin propuesta si la última sesión es anterior al plan publicado (el entrenador ya la vio)');
}

console.log(n + ' pruebas de progresión correctas');
