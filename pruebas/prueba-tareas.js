/* Pruebas de las tareas del usuario. Uso: node pruebas/prueba-tareas.js */
import assert from 'node:assert/strict';
import { crearTarea, listaTareas, tareasDelDia, historial, textoTarea, marcarTarea, quitarTarea } from '../js/tareas.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const HOY = '2026-12-28', MAÑANA = '2026-12-29';
const nombres = l => l.map(t => t.nombre);

{
  const d = { dias: {} }; // copia antigua, sin «tareas»
  assert.deepEqual(listaTareas(d), []);
  assert.deepEqual(tareasDelDia(d, HOY), { pendientes: [], hechas: [], proximas: [] });
  const { id } = crearTarea(d, { nombre: '  Actividad   2 ', area: 'master' }, HOY);
  assert.deepEqual(d.tareas[id], { nombre: 'Actividad 2', area: 'master', creada: HOY, dia: null, limite: null, hecha: null });
  assert.deepEqual(nombres(tareasDelDia(d, HOY).pendientes), ['Actividad 2']);
  assert.deepEqual(nombres(tareasDelDia(d, '2027-01-20').pendientes), ['Actividad 2']);
  ok('una tarea abierta sale cada día hasta marcarla, también con datos antiguos');

  marcarTarea(d, id, true, MAÑANA);
  assert.deepEqual(tareasDelDia(d, MAÑANA), { pendientes: [], hechas: listaTareas(d), proximas: [] });
  assert.deepEqual(tareasDelDia(d, '2026-12-30').hechas, []);
  assert.deepEqual(nombres(historial(d)), ['Actividad 2']);
  marcarTarea(d, id, false, MAÑANA);
  assert.equal(tareasDelDia(d, MAÑANA).pendientes.length, 1);
  ok('marcada se ve ese día, queda en el historial y se puede desmarcar');
}
{
  const d = {};
  crearTarea(d, { nombre: 'Correr', dia: MAÑANA }, HOY);
  assert.deepEqual([tareasDelDia(d, HOY).pendientes.length, tareasDelDia(d, HOY).proximas.length], [0, 1]);
  assert.equal(tareasDelDia(d, '2026-12-31').pendientes.length, 1, 'si no se hizo, sigue pendiente');
  crearTarea(d, { nombre: 'correr', dia: '2026-12-31' }, HOY);
  assert.equal(listaTareas(d).length, 2, 'otro día es otra tarea');
  ok('una tarea de un día espera a su día y no se pierde si pasa');

  const a = crearTarea(d, { nombre: 'Actividad 2 (Historia)' }, HOY);
  const b = crearTarea(d, { nombre: 'actividad 2, historia', limite: '2027-01-10' }, HOY);
  assert.deepEqual([b.id, b.repetida, d.tareas[a.id].limite], [a.id, true, '2027-01-10']);
  ok('repetir una tarea no la duplica: solo le pone el plazo');
}
{
  const d = {};
  crearTarea(d, { nombre: 'Sin plazo' }, '2026-12-01');
  crearTarea(d, { nombre: 'Tarde', limite: '2027-01-20' }, HOY);
  crearTarea(d, { nombre: 'Pronto', limite: '2026-12-30' }, HOY);
  assert.deepEqual(nombres(tareasDelDia(d, HOY).pendientes), ['Pronto', 'Tarde', 'Sin plazo']);
  ok('primero lo que antes vence');
}
{
  const t = x => ({ dia: null, limite: null, creada: HOY, ...x });
  assert.equal(textoTarea(t({}), HOY), 'Desde hoy');
  assert.equal(textoTarea(t({ creada: '2026-12-25' }), HOY), 'Llevas 3 días con ella');
  assert.equal(textoTarea(t({ limite: MAÑANA, creada: '2026-12-27' }), HOY), 'El plazo acaba mañana · Llevas 1 día con ella');
  assert.equal(textoTarea(t({ limite: '2026-12-26' }), HOY), 'El plazo acabó hace 2 días');
  assert.equal(textoTarea(t({ dia: '2026-12-27' }), HOY), 'Era para ayer');
  ok('texto: días que lleva, plazo y día');
}
{
  const d = { dias: {} };
  const { id } = crearTarea(d, { nombre: 'Rodaje', area: 'entreno', dia: HOY, actividad: { tipo: 'rodaje', minutos: 30, km: 5 } }, HOY);
  marcarTarea(d, id, true, HOY, { minutos: 34, km: 0 });
  assert.deepEqual(d.dias[HOY].cardio, [{ tipo: 'rodaje', minutos: 34, tarea: id }]);
  marcarTarea(d, id, false, HOY);
  assert.deepEqual(d.dias[HOY].cardio, []);
  marcarTarea(d, id, true, HOY);
  marcarTarea(d, id, true, HOY);
  assert.deepEqual(d.dias[HOY].cardio, [{ tipo: 'rodaje', minutos: 30, km: 5, tarea: id }], 'marcar dos veces no la apunta dos veces');
  quitarTarea(d, id);
  assert.deepEqual([d.tareas, d.dias[HOY].cardio], [{}, [{ tipo: 'rodaje', minutos: 30, km: 5 }]]);
  ok('una actividad se apunta al marcarla, se quita al desmarcarla y no se pierde al borrar la tarea');
}
{
  const d = { tareas: { t1: null, t2: { nombre: 5 }, t3: { nombre: 'Vale', area: 'rara', dia: '2026-02-30', actividad: { tipo: 'x' } }, x: { nombre: 'Otra' } } };
  assert.deepEqual(listaTareas(d).map(t => [t.nombre, t.area, t.dia, t.actividad]), [['Vale', 'otra', null, undefined], ['Otra', 'otra', null, undefined]]);
  assert.equal(crearTarea(d, { nombre: 'Nueva' }, HOY).id, 't4');
  assert.equal(marcarTarea(d, 'nada', true, HOY), false);
  assert.equal(quitarTarea(d, 'nada'), false);
  ok('datos dañados: se ignoran sin romper');
}
console.log(n + ' pruebas correctas');
