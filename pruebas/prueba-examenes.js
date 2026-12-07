/* Pruebas del vigilante de exámenes. Uso: node pruebas/prueba-examenes.js */
import assert from 'node:assert/strict';
import { robotExamenes, estadoExamenes, textoCuentaAtras } from '../js/robots/examenes.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const HOY = '2026-12-07'; // lunes
const bloque = (id, minutos, extra = {}) => ({ id, asignatura: 'Física', examen: 'fis1', minutos, tipo: 'teoria', ...extra });
const examen = (fecha, temas) => ({ id: 'fis1', asignatura: 'Física', fecha, temas });
const tema = (id, nombre, limite) => ({ id, nombre, limite });
// Semana anterior (30 nov – 6 dic) con los bloques indicados por día.
const plan = (ex, dias = {}, semanaHoy = {}) => ({
  examenes: Array.isArray(ex) ? ex : [ex],
  semanas: [
    { inicio: '2026-11-30', dias: Object.fromEntries(Object.entries(dias).map(([f, b]) => [f, { comidas: [], entreno: null, estudio: b }])) },
    { inicio: '2026-12-07', dias: Object.fromEntries(Object.entries(semanaHoy).map(([f, b]) => [f, { comidas: [], entreno: null, estudio: b }])) }
  ]
});
const hecho = (id, minutos) => ({ [id]: { hecho: true, minutos } });

// Tema vencido
const exTema = examen('2027-01-20', [tema('fis1-t1', 'Cinemática', '2026-12-06')]);
let a = robotExamenes(plan(exTema), { dias: {} }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'examen:tema:fis1-t1');
assert.equal(a[0].robot, 'examenes');
assert.equal(a[0].nivel, 'atencion');
assert.deepEqual(a[0].accion, { tipo: 'ir', pantalla: 'estudios' });
assert.equal(a[0].texto, '"Cinemática" (Física) debía estar listo el 6 de diciembre. Quedan 44 días para el examen: recupéralo esta semana');
ok('tema con límite ayer y sin bloques hechos: aviso');

a = robotExamenes(plan(exTema), { dias: {}, temasEstudiados: { 'fis1-t1': true } }, HOY);
assert.equal(a.length, 0);
ok('tema marcado en temasEstudiados: sin aviso');

const bloquesTema = { '2026-12-02': [bloque('e1', 60, { tema: 'fis1-t1' })], '2026-12-04': [bloque('e2', 60, { tema: 'fis1-t1' })] };
a = robotExamenes(plan(exTema, bloquesTema), { dias: { '2026-12-02': { estudio: hecho('e1', 60) }, '2026-12-04': { estudio: hecho('e2', 60) } } }, HOY);
assert.equal(a.filter(x => x.id.startsWith('examen:tema')).length, 0);
ok('tema con todos sus bloques pasados hechos: sin aviso');

a = robotExamenes(plan(exTema, bloquesTema), { dias: { '2026-12-02': { estudio: hecho('e1', 60) } } }, HOY);
assert.equal(a.filter(x => x.id.startsWith('examen:tema')).length, 1);
ok('tema con un bloque sin hacer: aviso');

a = robotExamenes(plan(exTema), { dias: {} }, HOY).concat(robotExamenes(plan(examen('2027-01-20', [tema('t', 'X', '2026-12-07')])), { dias: {} }, HOY));
assert.equal(a.length, 1);
ok('límite hoy no está vencido');

// Ritmo
const lejano = examen('2027-02-01', []);
const bl = { '2026-12-01': [bloque('a', 100)], '2026-12-03': [bloque('b', 100)], '2026-12-05': [bloque('c', 100)] };
a = robotExamenes(plan(lejano, bl), { dias: { '2026-12-01': { estudio: hecho('a', 100) }, '2026-12-03': { estudio: hecho('b', 80) } } }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'examen:ritmo:fis1:2026-12-07');
assert.equal(a[0].nivel, 'atencion');
ok('300 planificados y 180 hechos (60 %): aviso de ritmo');

a = robotExamenes(plan(lejano, bl), { dias: { '2026-12-01': { estudio: hecho('a', 100) }, '2026-12-03': { estudio: hecho('b', 100) }, '2026-12-05': { estudio: hecho('c', 10) } } }, HOY);
assert.equal(a.length, 0);
ok('210 hechos (70 %): sin aviso');

a = robotExamenes(plan(lejano, bl), { dias: { '2026-12-01': { estudio: { a: { hecho: false, minutos: 100 } } } } }, HOY);
assert.equal(a.length, 1);
ok('bloques no hechos no suman');

a = robotExamenes(plan(lejano, bl), { dias: { '2026-12-01': { estudio: { a: { hecho: true } }, }, '2026-12-03': { estudio: { b: { hecho: true } } }, '2026-12-05': { estudio: { c: { hecho: true } } } } }, HOY);
assert.equal(a.length, 0);
ok('hecho sin minutos usa los minutos del bloque');

a = robotExamenes(plan(lejano, {}), { dias: {} }, HOY);
assert.equal(a.length, 0);
ok('sin minutos planificados: sin aviso de ritmo');

a = robotExamenes(plan(lejano, { '2026-12-01': [bloque('a', 100, { examen: undefined, asignatura: 'Álgebra' })] }), { dias: {} }, HOY);
assert.equal(a.length, 0);
ok('bloques de otra asignatura no cuentan');

a = robotExamenes(plan(lejano, { '2026-12-01': [bloque('a', 100, { examen: undefined })] }), { dias: {} }, HOY);
assert.equal(a.length, 1);
ok('bloque sin examen se asigna por asignatura');

// Cuenta atrás
a = robotExamenes(plan(examen('2026-12-21', [])), { dias: {} }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'examen:pronto:fis1');
assert.equal(a[0].nivel, 'info');
assert.match(a[0].texto, /14 días/);
ok('examen en 14 días: aviso pronto');

a = robotExamenes(plan(examen('2026-12-22', [])), { dias: {} }, HOY);
assert.equal(a.length, 0);
ok('examen en 15 días: nada');

a = robotExamenes(plan(examen('2026-12-07', [])), { dias: {} }, HOY);
assert.equal(a.length, 1);
assert.match(a[0].texto, /hoy/);
ok('examen hoy: aviso pronto');

// Pasado
const pasado = examen('2026-12-06', [tema('p', 'Pasado', '2026-12-01')]);
a = robotExamenes(plan(pasado, { '2026-12-01': [bloque('a', 100)] }), { dias: {} }, HOY);
assert.equal(a.length, 0);
ok('examen pasado: nada');

// estadoExamenes
const exA = { id: 'b', asignatura: 'Álgebra', fecha: '2027-01-25', temas: [tema('b1', 'Matrices', '2027-01-10')] };
const exB = { id: 'fis1', asignatura: 'Física', fecha: '2027-01-20', temas: [tema('f1', 'Cinemática', '2026-12-06'), tema('f2', 'Dinámica', '2026-12-30')] };
const exC = { id: 'c', asignatura: 'Vieja', fecha: '2026-12-01', temas: [] };
const est = estadoExamenes({ examenes: [exA, exC, exB], semanas: [] }, { dias: {}, temasEstudiados: { f2: true } }, HOY);
assert.deepEqual(est.map(e => e.examen.id), ['fis1', 'b']);
assert.deepEqual(est.map(e => e.dias), [44, 49]);
assert.deepEqual(est[0].temas, [
  { tema: exB.temas[0], estudiado: false, vencido: true },
  { tema: exB.temas[1], estudiado: true, vencido: false }]);
assert.equal(est[1].temas[0].vencido, false);
ok('estadoExamenes: ordenado, sin pasados, con días y temas');

// Estudiado solo con todos sus bloques hechos, también los que aún no han llegado
{
  const ex = examen('2027-01-20', [tema('fis1-t2', 'Dinámica', '2026-12-20')]);
  const p = plan(ex, { '2026-12-02': [bloque('e1', 60, { tema: 'fis1-t2' })] }, { '2026-12-09': [bloque('e1', 60, { tema: 'fis1-t2' })] });
  const soloPrimero = { dias: { '2026-12-02': { estudio: hecho('e1', 60) } } };
  assert.equal(estadoExamenes(p, soloPrimero, HOY)[0].temas[0].estudiado, false);
  const ambos = { dias: { '2026-12-02': { estudio: hecho('e1', 60) }, '2026-12-09': { estudio: hecho('e1', 60) } } };
  assert.equal(estadoExamenes(p, ambos, HOY)[0].temas[0].estudiado, true);
  ok('un tema con bloques futuros sin hacer no está estudiado; hechos por adelantado, sí');

  // Límite ya pasado, pero el plan aún le reserva un bloque: al día si lo pasado está hecho.
  const exV = examen('2027-01-20', [tema('fis1-t2', 'Dinámica', '2026-12-06')]);
  const pV = plan(exV, { '2026-12-02': [bloque('e1', 60, { tema: 'fis1-t2' })] }, { '2026-12-09': [bloque('e1', 60, { tema: 'fis1-t2' })] });
  assert.deepEqual(estadoExamenes(pV, soloPrimero, HOY)[0].temas.map(t => [t.estudiado, t.vencido]), [[false, false]]);
  assert.equal(robotExamenes(pV, soloPrimero, HOY).filter(x => x.id.startsWith('examen:tema')).length, 0);
  assert.deepEqual(estadoExamenes(pV, { dias: {} }, HOY)[0].temas.map(t => [t.estudiado, t.vencido]), [[false, true]]);
  ok('vencido solo mira los bloques hasta hoy');
}

{
  assert.equal(textoCuentaAtras(0), 'hoy');
  assert.equal(textoCuentaAtras(1), 'mañana');
  assert.equal(textoCuentaAtras(7), 'en 7 días');
  ok('textoCuentaAtras: hoy, mañana y en N días');
}

console.log(n + ' pruebas correctas');
