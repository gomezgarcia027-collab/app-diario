/* Pruebas de las órdenes del dictado. Uso: node pruebas/prueba-dictado.js */
import assert from 'node:assert/strict';
import { ESQUEMA, instrucciones, mensaje, leerRespuesta, aplicar, cambiosEntre, deshacer } from '../js/dictado.js';
import { catalogo } from '../js/ejercicios.js';
import { entrenoGimnasio, marcarEjercicio, desmarcarEjercicio, totalSeries } from '../js/sesion.js';
import { listaTareas } from '../js/tareas.js';
import { progresoSemana } from '../js/objetivo.js';
import { pesoObjetivoEfectivo } from '../js/plan.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const HOY = '2026-12-28', MAÑANA = '2026-12-29', AYER = '2026-12-27';
const plan = {
  actualizado: '2026-12-26', habitos: [], examenes: [], ejercicios: { 'press-banca': { nombre: 'Press de banca', tipo: 'compuesto' } },
  semanas: [{ inicio: HOY, objetivo: { gimnasio: 4, carrera: 2 }, dias: { [HOY]: { comidas: [], estudio: [], entreno: { nombre: 'Pecho y espalda', ejercicios: [
    { ejercicio: 'press-banca', series: 4, reps: 8, peso: 60 }, { ejercicio: 'dominadas', series: 4, reps: 6 }] } } } }]
};
const vacios = () => ({ dias: {}, tareas: {}, ejerciciosPropios: {}, ajustesEntreno: {} });
const copia = x => JSON.parse(JSON.stringify(x));
const ej = (clave, x = {}) => ({ clave, nombre: '', grupo: 'superior', series: 0, reps: 0, peso: 0, ...x });
const entreno = (ejercicios, x = {}) => ({ tipo: 'entreno', dia: '', modo: 'poner', hecho: false, nombre: '', ejercicios, ...x });
const nueva = (nombre, x = {}) => ({ tipo: 'tarea_nueva', nombre, area: 'master', dia: '', limite: '', ...x });
const estado = (id, e, x = {}) => ({ tipo: 'tarea_estado', id, estado: e, minutos: 0, km: 0, ...x });
const activ = (actividad, x = {}) => ({ tipo: 'actividad', actividad, dia: '', hecha: false, minutos: 0, km: 0, ...x });
const hacer = (d, ...acciones) => aplicar(d, acciones, { plan, hoy: HOY });

// Lo que se envía
{
  const recorrer = x => {
    if (Array.isArray(x)) return x.forEach(recorrer);
    if (!x || typeof x !== 'object') return;
    if (x.type === 'object') {
      assert.equal(x.additionalProperties, false);
      assert.deepEqual(x.required, Object.keys(x.properties));
    }
    for (const k of ['minimum', 'maximum', 'maxItems', 'nullable', 'oneOf']) assert.ok(!(k in x), k);
    Object.values(x).forEach(recorrer);
  };
  recorrer(ESQUEMA);
  ok('el esquema solo usa lo que admite la API');

  const d = vacios();
  d.dias[HOY] = { peso: 84.7, nota: 'NOTA PRIVADA', comidas: { c1: { estado: 'saltada', nota: 'COMIDA' } }, series: {}, estudio: {}, habitos: {} };
  hacer(d, entreno([ej('press-banca')]), nueva('Actividad 2', { limite: '2027-01-10' }));
  const m = mensaje(plan, d, HOY, 'ya he hecho la actividad 2', [{ pregunta: '¿Cuál?', respuesta: 'La de historia' }]);
  assert.match(m, /lunes 28 de diciembre \(2026-12-28\)/);
  assert.match(m, /martes 2026-12-29/);
  assert.match(m, /press-banca: 4 × 8 @ 60 kg/);
  assert.match(m, /t1: Actividad 2 \[master\], plazo 2027-01-10/);
  assert.match(m, /<dictado>\nya he hecho la actividad 2\n<\/dictado>/);
  assert.match(m, /La de historia/);
  for (const x of ['84', 'NOTA', 'COMIDA']) assert.ok(!m.includes(x), 'no se envía ' + x);
  assert.match(instrucciones(catalogo(plan, d)), /- press-banca: Press de banca \[Pecho\]/);
  ok('se envían fecha, entreno, tareas y dictado; ni peso, ni comidas, ni notas');
}

// Lo que contesta
{
  assert.equal(leerRespuesta('no es json'), null);
  assert.equal(leerRespuesta('null'), null);
  assert.equal(leerRespuesta('{"acciones":"x"}'), null);
  assert.deepEqual(leerRespuesta('{"acciones":[],"pregunta":" ¿Cuál? ","opciones":["A","A","",3,"B"]}'), { acciones: [], pregunta: '¿Cuál?', opciones: ['A', 'B'], aviso: '' });
  const d = vacios();
  const r = hacer(d, null, 7, {}, { tipo: 'borrar_todo' }, { tipo: 'constructor' }, { tipo: 'entreno' }, { tipo: 'tarea_nueva' }, { tipo: 'tarea_estado' }, { tipo: 'actividad' }, entreno([null, ej('')]));
  assert.equal(r.hechos.length, 0);
  assert.ok(r.avisos.length > 0);
  assert.deepEqual([listaTareas(d), totalSeries(d.dias[HOY] || {})], [[], 0]);
  ok('respuestas mal formadas: no se aplica nada y se avisa');
}

// Entreno
{
  const d = vacios();
  const r = hacer(d, entreno([ej('press-banca', { series: 5, peso: 62.5 }), ej('aperturas-polea'), ej('', { nombre: 'FLEXIONES' })], { nombre: 'Pecho' }));
  const s = entrenoGimnasio(plan, d, HOY);
  assert.equal(s.nombre, 'Pecho');
  assert.deepEqual(s.ejercicios.map(e => [e.ejercicio, e.series, e.reps, e.peso, e.sinPeso]), [
    ['press-banca', 5, 8, 62.5, undefined], ['aperturas-polea', 3, 12, undefined, true], ['flexiones', 3, 15, undefined, undefined]]);
  assert.deepEqual(r.peligros, []);
  assert.deepEqual(r.hechos[0].detalle[0], 'Press de banca · 5 × 8 @ 62,5 kg');
  assert.deepEqual(d.ejerciciosPropios, {});
  ok('monta el entreno de hoy con lo dicho y el resto de la lista');

  const p = hacer(d, entreno([ej('no-existe', { nombre: 'Press en máquina' })], { modo: 'sumar' }));
  assert.deepEqual(d.ejerciciosPropios, { 'propio-press-en-maquina': { nombre: 'Press en máquina', grupo: 'superior', tipo: 'compuesto' } });
  assert.match(p.avisos[0], /Press en máquina/);
  assert.equal(entrenoGimnasio(plan, d, HOY).ejercicios.length, 4);
  ok('un ejercicio desconocido se crea como propio y se dice');

  hacer(d, entreno([ej('aperturas-polea')], { modo: 'quitar' }));
  assert.ok(!entrenoGimnasio(plan, d, HOY).ejercicios.some(e => e.ejercicio === 'aperturas-polea'));
  ok('quita un ejercicio');
}
{
  const d = vacios();
  d.dias[HOY] = { series: { 'press-banca': { objetivo: { series: 4, reps: 8, peso: 60 }, hechas: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }] } } };
  const r = hacer(d, entreno([ej('sentadilla')]));
  assert.equal(r.peligros.length, 1);
  assert.match(r.peligros[0].texto, /2 series apuntadas/);
  assert.deepEqual(entrenoGimnasio(plan, d, HOY).ejercicios.map(e => e.ejercicio), ['press-banca', 'sentadilla']);
  assert.equal(totalSeries(d.dias[HOY]), 2);
  const q = hacer(d, entreno([ej('press-banca')], { modo: 'quitar' }));
  assert.match(q.avisos[0], /ya tiene series/);
  assert.equal(hacer(d, entreno([ej('press-banca', { series: 1 })], { modo: 'sumar' })).peligros.length, 0);
  assert.equal(entrenoGimnasio(plan, d, HOY).ejercicios[0].series, 2, 'nunca menos series que las hechas');
  ok('entreno ya empezado (también del plan): pide confirmación y no pierde series');

  const e = vacios();
  e.dias[HOY] = copia(d.dias[HOY]);
  const antes = copia(e);
  const s = aplicar(e, [entreno([ej('prensa')]), nueva('Otra')], { plan, hoy: HOY, saltar: new Set([0]) });
  assert.deepEqual(e.dias, antes.dias);
  assert.equal(s.hechos.length, 1);
  ok('se puede aplicar todo menos lo peligroso');
}
{
  const d = vacios();
  hacer(d, entreno([ej('sentadilla')], { dia: MAÑANA }));
  assert.equal(entrenoGimnasio(plan, d, HOY), null);
  assert.equal(entrenoGimnasio(plan, d, MAÑANA).nombre, 'Tren inferior');
  for (const x of [{ dia: AYER }, { dia: 'mañana' }, { dia: '2027-06-01' }, { dia: MAÑANA, hecho: true }]) {
    assert.equal(hacer(vacios(), entreno([ej('sentadilla')], x)).hechos.length, 0);
  }
  ok('entreno de otro día; fechas imposibles, fuera');

  const h = vacios();
  hacer(h, entreno([ej('press-banca', { series: 4, reps: 8, peso: 65 }), ej('fondos'), ej('press-militar', { series: 3, reps: 6, peso: 40 })], { modo: 'sumar', hecho: true }));
  assert.deepEqual(h.dias[HOY].series['press-banca'], { objetivo: { series: 4, reps: 8, peso: 65 }, hechas: Array(4).fill({ kg: 65, reps: 8, tic: true }) });
  assert.equal(progresoSemana(plan, h, HOY).gimnasio.hechas, 1);
  ok('un entreno ya hecho queda apuntado y suma en la semana');
}

// El peso dictado manda sobre el aviso de progresión aceptado
{
  const d = vacios();
  d.ajustesEntreno['press-banca'] = { peso: 65, fecha: HOY, plan: plan.actualizado };
  hacer(d, entreno([ej('press-banca', { peso: 60 })]), entreno([ej('fondos')], { modo: 'sumar' }));
  const [banca] = entrenoGimnasio(plan, d, HOY).ejercicios;
  assert.equal(pesoObjetivoEfectivo(plan, banca, d.ajustesEntreno), 60);
  hacer(d, entreno([ej('press-banca')]));
  assert.equal(pesoObjetivoEfectivo(plan, entrenoGimnasio(plan, d, HOY).ejercicios[0], d.ajustesEntreno), 65);
  ok('el peso que dices manda; si no lo dices, vale el del aviso aceptado');
}

// Marcar de un toque
{
  const d = vacios();
  d.dias[HOY] = { series: { 'press-banca': { objetivo: { series: 4, reps: 8, peso: 60 }, hechas: [{ kg: 55, reps: 8 }] } } };
  const e = { ejercicio: 'press-banca', series: 4, reps: 8, peso: 60 };
  marcarEjercicio(d, HOY, e);
  marcarEjercicio(d, HOY, e);
  assert.equal(totalSeries(d.dias[HOY]), 4);
  assert.equal(desmarcarEjercicio(d, HOY, 'press-banca'), true);
  assert.deepEqual(d.dias[HOY].series['press-banca'].hechas, [{ kg: 55, reps: 8 }]);
  assert.equal(desmarcarEjercicio(d, HOY, 'press-banca'), false);
  marcarEjercicio(d, HOY, { ejercicio: 'fondos', series: 3, reps: 8, sinPeso: true });
  assert.deepEqual(d.dias[HOY].series.fondos.hechas[0], { kg: 0, reps: 8, tic: true });
  desmarcarEjercicio(d, HOY, 'fondos');
  assert.ok(!d.dias[HOY].series.fondos);
  ok('marcar completa lo que falta; desmarcar respeta lo escrito a mano');
}

// Tareas
{
  const d = vacios();
  const r = hacer(d, nueva('Actividad 2 de Historia', { limite: '2027-01-10' }), nueva('actividad 2 de historia'), nueva('Estudiar', { area: 'inventada', dia: AYER }), nueva('Rara', { limite: '2027-13-40' }), nueva('  '));
  assert.deepEqual(listaTareas(d).map(t => [t.nombre, t.area, t.dia, t.limite]), [
    ['Actividad 2 de Historia', 'master', null, '2027-01-10'], ['Estudiar', 'otra', HOY, null], ['Rara', 'master', null, null]]);
  assert.match(r.hechos[1].texto, /Ya la tenías/);
  assert.equal(r.avisos.length, 2);
  ok('tareas nuevas, repetidas, sin nombre y con fechas raras');

  hacer(d, { tipo: 'tarea_cambiar', id: 't1', nombre: 'Actividad 3 de Historia', area: 'master', dia: '', limite: '' }, estado('t2', 'hecha'));
  assert.deepEqual([d.tareas.t1.nombre, d.tareas.t1.limite, d.tareas.t2.hecha], ['Actividad 3 de Historia', null, HOY]);
  hacer(d, estado('t2', 'pendiente'));
  assert.equal(d.tareas.t2.hecha, null);
  const q = hacer(d, estado('t1', 'quitar'));
  assert.deepEqual([q.peligros.length, !!d.tareas.t1], [1, false]);
  for (const id of ['t99', 'constructor', '__proto__', null]) assert.equal(hacer(d, estado(id, 'hecha')).hechos.length, 0);
  ok('cambiar, marcar, desmarcar y borrar (con confirmación); un id inventado no toca nada');
}

// Actividades
{
  const d = vacios();
  hacer(d, activ('rodaje', { km: 5 }), activ('rodaje', { km: 5, dia: '2026-12-30' }), activ('tenis', { hecha: true, minutos: 60, dia: AYER }));
  assert.deepEqual(listaTareas(d).map(t => [t.nombre, t.dia]), [['Rodaje · 5 km', HOY], ['Rodaje · 5 km', '2026-12-30']]);
  assert.deepEqual(d.dias[AYER].cardio, [{ tipo: 'tenis', minutos: 60 }]);
  assert.match(hacer(d, estado('t1', 'hecha')).avisos[0], /minutos/);
  hacer(d, estado('t1', 'hecha', { minutos: 31 }));
  assert.deepEqual(d.dias[HOY].cardio, [{ tipo: 'rodaje', minutos: 31, km: 5, tarea: 't1' }]);
  assert.match(hacer(d, activ('padel', { hecha: true })).avisos[0], /minutos/);
  assert.equal(hacer(d, activ('natacion', { hecha: true, minutos: 20 })).hechos.length, 0);
  ok('actividades por hacer y hechas; sin minutos no se inventan');
}

// Deshacer
{
  const d = vacios();
  crear(d);
  const antes = copia(d);
  hacer(d, entreno([ej('sentadilla'), ej('', { nombre: 'Zancada rara', grupo: 'inferior' })]), estado('t1', 'hecha'), nueva('Nueva'), activ('andar', { hecha: true, minutos: 20 }));
  const cambios = cambiosEntre(antes, copia(d));
  d.dias[HOY].peso = 84; // algo ajeno, apuntado después
  const guardado = copia(d);
  assert.equal(deshacer(d, copia(cambios)), true);
  assert.deepEqual([d.tareas, d.ejerciciosPropios], [antes.tareas, antes.ejerciciosPropios]);
  assert.deepEqual([d.dias[HOY].sesion, d.dias[HOY].cardio, d.dias[HOY].peso], [undefined, undefined, 84]);
  ok('deshacer devuelve lo dictado y respeta lo demás');

  marcarEjercicio(guardado, HOY, { ejercicio: 'sentadilla', series: 4, reps: 6 });
  const igual = copia(guardado);
  assert.equal(deshacer(guardado, cambios), false);
  assert.deepEqual(guardado, igual);
  ok('si ya se ha tocado algo de lo dictado, no se deshace a medias');
}
function crear(d) { hacer(d, nueva('Actividad 2')); }

console.log(n + ' pruebas correctas');
