/* Pruebas del coordinador de robots. Uso: node pruebas/prueba-robots.js */
import assert from 'node:assert/strict';
import { todosLosAvisos, ejecutarRobots, resolverAviso } from '../js/robots/index.js';
import { sumarDias } from '../js/fechas.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const HOY = '2026-12-07';
const AHORA = HOY + 'T09:00';
const planVacio = { objetivos: { pesoObjetivo: 76 }, habitos: [], examenes: [], semanas: [] };
const planExamen = {
  ...planVacio,
  examenes: [{ id: 'fis1', asignatura: 'Física', fecha: '2026-12-15',
    temas: [] }]
};
const reciente = { dias: {}, ultimaCopia: HOY, resueltos: {} };
const sinCopia = { dias: {}, ultimaCopia: null, resueltos: {} };
const ids = avisos => avisos.map(a => a.id);

// Aviso de copia
let a = todosLosAvisos(planVacio, { ...reciente, ultimaCopia: sumarDias(HOY, -15) }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'copia:2026-12-07');
assert.equal(a[0].robot, 'copia');
assert.equal(a[0].nivel, 'info');
assert.deepEqual(a[0].accion, { tipo: 'ir', pantalla: 'ajustes' });
ok('ultimaCopia a 15 días: aviso de copia');

assert.equal(todosLosAvisos(planVacio, { ...reciente, ultimaCopia: sumarDias(HOY, -14) }, HOY).length, 0);
ok('ultimaCopia a 14 días: sin aviso');

assert.equal(todosLosAvisos(planVacio, sinCopia, HOY).length, 1);
ok('ultimaCopia null: aviso de copia');

// todosLosAvisos incluye resueltos y no ordena
let datos = { ...sinCopia, resueltos: {} };
resolverAviso(datos, 'copia:2026-12-07', 'hecho', HOY);
a = todosLosAvisos(planExamen, datos, HOY);
assert.deepEqual(ids(a), ['examen:pronto:fis1', 'copia:2026-12-07']);
ok('todosLosAvisos incluye los resueltos');

// Ordenación y filtro
datos = { ...sinCopia, resueltos: {} };
const conPeso = { ...datos, dias: {} };
for (let i = 1; i <= 14; i++) conPeso.dias[sumarDias(HOY, -i)] = { peso: i <= 7 ? 82 : 80 };
a = ejecutarRobots(planExamen, conPeso, HOY, AHORA);
assert.deepEqual(a.map(x => x.nivel), ['atencion', 'info', 'info']);
ok('orden: atencion primero y después info');

// Resuelto "hecho"
resolverAviso(datos, 'copia:2026-12-07', 'hecho', HOY);
assert.deepEqual(datos.resueltos['copia:2026-12-07'], { estado: 'hecho' });
for (const ahora of [AHORA, '2027-03-01T10:00']) {
  assert.ok(!ids(ejecutarRobots(planExamen, datos, HOY, ahora)).includes('copia:2026-12-07'));
}
assert.ok(ids(ejecutarRobots(planExamen, datos, HOY, AHORA)).includes('examen:pronto:fis1'));
ok('un aviso resuelto con "hecho" no reaparece');

// Resuelto "mañana"
datos = { ...sinCopia, resueltos: {} };
resolverAviso(datos, 'copia:2026-12-07', 'manana', HOY);
assert.deepEqual(datos.resueltos['copia:2026-12-07'], { estado: 'manana', hasta: '2026-12-08T07:00' });
assert.ok(!ids(ejecutarRobots(planVacio, datos, HOY, AHORA)).includes('copia:2026-12-07'));
assert.ok(!ids(ejecutarRobots(planVacio, datos, HOY, '2026-12-08T06:59')).includes('copia:2026-12-07'));
assert.ok(ids(ejecutarRobots(planVacio, datos, HOY, '2026-12-08T07:00')).includes('copia:2026-12-07'));
ok('"manana" esconde el aviso hasta las 07:00 del día siguiente');

// Los robots se unen
datos = { dias: {}, ultimaCopia: null, resueltos: {} };
for (let i = 1; i <= 3; i++) datos.dias[sumarDias(HOY, -i)] = { habitos: { agua: 1 } };
const plan = { ...planExamen, habitos: [{ id: 'agua', nombre: 'Agua', tipo: 'cantidad', meta: 2, unidad: 'L' }] };
a = ejecutarRobots(plan, datos, HOY, AHORA);
assert.deepEqual(a.map(x => x.robot), ['examenes', 'peso-habitos', 'copia']);
ok('se unen los robots de exámenes, peso-hábitos y copia (orden estable)');

// Un robot que falla no deja sin avisos a los demás (ni rompe «Tu día»)
{
  const roto = { ...planExamen, habitos: [{ id: 'agua', tipo: 'cantidad', meta: 2 }] }; // sin nombre: el robot lanza
  const d = { dias: {}, ultimaCopia: null, resueltos: {} };
  for (let i = 1; i <= 3; i++) d.dias[sumarDias(HOY, -i)] = { habitos: { agua: 1 } };
  const errores = [];
  const original = console.error;
  console.error = (...x) => errores.push(x);
  try {
    assert.deepEqual(ids(todosLosAvisos(roto, d, HOY)), ['examen:pronto:fis1', 'copia:2026-12-07']);
    assert.deepEqual(ids(ejecutarRobots(roto, d, HOY, AHORA)), ['examen:pronto:fis1', 'copia:2026-12-07']);
  } finally {
    console.error = original;
  }
  assert.ok(errores.length >= 1);
  ok('si un robot lanza una excepción se anota en la consola y los demás avisos siguen');
}

console.log(n + ' pruebas correctas');
