/* Pruebas de la lógica de la agenda. Uso: node pruebas/prueba-agenda.js */
import assert from 'node:assert/strict';
import {
  construirAgenda, ahoraYSiguiente, elementosDia, rachaDias, compactarAvisos, cubreFecha,
  DURACION_COMIDA, DURACION_GIMNASIO
} from '../js/agenda.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const HOY = '2026-12-09'; // miércoles
const SEMANA = '2026-12-07';
const planCon = (dia, extra = {}) => ({ semanas: [{ inicio: SEMANA, dias: { [HOY]: dia } }], ...extra });
const comida = (id, momento, hora, extra = {}) => ({ id, momento, nombre: 'Plato ' + id, kcal: 600, ...(hora ? { hora } : {}), ...extra });
const bloque = (id, hora, minutos = 55, extra = {}) => ({ id, asignatura: 'Física', minutos, tipo: 'teoria', ...(hora ? { hora } : {}), ...extra });
const gym = (extra = {}) => ({ nombre: 'Pierna', ejercicios: [{ ejercicio: 'sentadilla', series: 4, reps: 8 }], ...extra });
const evento = (id, inicio, fin, todoElDia = false) => ({ id, calendario: 'uni', color: '#08f', titulo: 'Ev ' + id, inicio, fin, todoElDia });

assert.equal(DURACION_COMIDA, 30);
assert.equal(DURACION_GIMNASIO, 75);

// cubreFecha
const e1 = evento('a', '2026-12-09T10:00', '2026-12-09T11:00');
assert.equal(cubreFecha(e1, HOY), true);
assert.equal(cubreFecha(e1, '2026-12-10'), false);
assert.equal(cubreFecha(e1, '2026-12-08'), false);
const cruza = evento('b', '2026-12-09T22:00', '2026-12-10T02:00');
assert.equal(cubreFecha(cruza, HOY), true);
assert.equal(cubreFecha(cruza, '2026-12-10'), true);
assert.equal(cubreFecha(cruza, '2026-12-11'), false);
const hastaMedianoche = evento('c', '2026-12-09T22:00', '2026-12-10T00:00');
assert.equal(cubreFecha(hastaMedianoche, '2026-12-10'), false);
const unDia = evento('d', '2026-12-09', '2026-12-10', true);
assert.equal(cubreFecha(unDia, HOY), true);
assert.equal(cubreFecha(unDia, '2026-12-10'), false);
const varios = evento('e', '2026-12-08', '2026-12-11', true);
assert.deepEqual(['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11'].map(f => cubreFecha(varios, f)), [false, true, true, false]);
ok('cubreFecha: un día, cruce de medianoche, varios días y fin exclusivo');

// Orden, fines y empates
const plan1 = planCon({
  comidas: [comida('d1', 'desayuno', '08:45'), comida('c1', 'comida', '14:15')],
  estudio: [bloque('e1', '09:30', 55)],
  entreno: gym({ hora: '12:30' })
});
let ag = construirAgenda(plan1, { dias: {} }, HOY, [evento('x', '2026-12-09T16:00', '2026-12-09T21:00')]);
assert.deepEqual(ag.items.map(i => i.clave), ['comida:d1', 'estudio:e1', 'entreno', 'comida:c1', 'cal:x']);
assert.deepEqual(ag.items.map(i => i.inicio), ['08:45', '09:30', '12:30', '14:15', '16:00']);
assert.equal(ag.items[0].fin, '09:15');
assert.equal(ag.items[1].fin, '10:25');
assert.equal(ag.items[2].fin, '13:45');
assert.equal(ag.items[4].fin, '21:00');
assert.deepEqual(ag.items.map(i => i.area), ['comida', 'estudio', 'entreno', 'comida', 'calendario']);
assert.equal(ag.items[2].ref, plan1.semanas[0].dias[HOY].entreno);
assert.equal(ag.items[4].ref.id, 'x');
assert.deepEqual(ag.sinHora, []);
assert.deepEqual(ag.todoElDia, []);
ok('orden por hora y fines (comida 30 min, estudio, gimnasio 75 min)');

ag = construirAgenda(planCon({ comidas: [], estudio: [], entreno: gym({ hora: '12:30', duracion: 60 }) }), { dias: {} }, HOY);
assert.equal(ag.items[0].fin, '13:30');
ag = construirAgenda(planCon({ comidas: [], estudio: [], entreno: { nombre: 'Cardio', cardio: [{ nombre: 'Carrera', minutos: 35 }, { nombre: 'Elíptica', minutos: 10 }], hora: '07:00' } }), { dias: {} }, HOY);
assert.equal(ag.items[0].fin, '07:45');
ok('fin del entreno: duracion o suma del cardio');

ag = construirAgenda(planCon({ comidas: [comida('c1', 'comida', '23:50')], estudio: [], entreno: null }), { dias: {} }, HOY);
assert.equal(ag.items[0].fin, '23:59');
ok('un fin que pasa de medianoche se recorta a 23:59');

// Empates: entreno, estudio, comida, calendario
ag = construirAgenda(planCon({
  comidas: [comida('c1', 'comida', '10:00')], estudio: [bloque('e1', '10:00')], entreno: gym({ hora: '10:00' })
}), { dias: {} }, HOY, [evento('x', '2026-12-09T10:00', '2026-12-09T11:00')]);
assert.deepEqual(ag.items.map(i => i.area), ['entreno', 'estudio', 'comida', 'calendario']);
ok('empates: entreno, estudio, comida, calendario');

// Sin hora
ag = construirAgenda(planCon({
  comidas: [comida('c1', 'cena'), comida('c2', 'desayuno'), comida('c3', 'comida')],
  estudio: [bloque('e2'), bloque('e1')],
  entreno: gym()
}), { dias: {} }, HOY);
assert.deepEqual(ag.items, []);
assert.deepEqual(ag.sinHora.map(i => i.clave), ['comida:c2', 'comida:c3', 'comida:c1', 'estudio:e2', 'estudio:e1', 'entreno']);
ok('sin hora: desayuno…cena, estudio en orden del plan, entreno');

// Eventos de calendario
const pl = planCon({ comidas: [], estudio: [], entreno: null });
ag = construirAgenda(pl, { dias: {} }, HOY, [
  evento('todo', '2026-12-09', '2026-12-10', true),
  evento('varios', '2026-12-08', '2026-12-10', true),
  evento('ayer', '2026-12-08', '2026-12-09', true),
  evento('otro', '2026-12-10T10:00', '2026-12-10T11:00'),
  evento('cruza', '2026-12-09T22:00', '2026-12-10T02:00')
]);
assert.deepEqual(ag.todoElDia.map(e => e.id), ['todo', 'varios']);
assert.deepEqual(ag.items.map(i => [i.clave, i.inicio, i.fin]), [['cal:cruza', '22:00', '23:59']]);
ag = construirAgenda(pl, { dias: {} }, '2026-12-10', [evento('cruza', '2026-12-09T22:00', '2026-12-10T02:00'), evento('varios', '2026-12-08', '2026-12-10', true)]);
assert.deepEqual(ag.items.map(i => [i.clave, i.inicio, i.fin]), [['cal:cruza', '00:00', '02:00']]);
assert.deepEqual(ag.todoElDia, []);
ok('eventos: todo el día, varios días, cruce de medianoche y otros días');

// Sin plan: solo calendario
ag = construirAgenda(null, { dias: {} }, HOY, [evento('x', '2026-12-09T10:00', '2026-12-09T11:00')]);
assert.deepEqual(ag.items.map(i => i.clave), ['cal:x']);
ag = construirAgenda(null, { dias: {} }, HOY);
assert.deepEqual(ag, { items: [], sinHora: [], todoElDia: [] });
ok('sin plan solo salen los eventos');

// Hecho
const planH = planCon({
  comidas: [comida('c1', 'comida', '14:00'), comida('c2', 'cena', '21:00'), comida('c3', 'merienda', '17:00')],
  estudio: [bloque('e1', '09:00'), bloque('e2', '10:00')],
  entreno: gym({ hora: '12:00' })
});
const datosH = { dias: { [HOY]: {
  comidas: { c1: { estado: 'hecha' }, c2: { estado: 'saltada' }, c3: { estado: 'cambiada' } },
  estudio: { e1: { hecho: true, minutos: 50 }, e2: { hecho: false } },
  series: { sentadilla: { hechas: [{ reps: 8, peso: 60 }] } }
} } };
ag = construirAgenda(planH, datosH, HOY);
const hecho = Object.fromEntries(ag.items.map(i => [i.clave, i.hecho]));
assert.deepEqual(hecho, { 'estudio:e1': true, 'estudio:e2': false, entreno: true, 'comida:c1': true, 'comida:c3': false, 'comida:c2': false });
assert.equal(construirAgenda(planH, { dias: {} }, HOY).items.find(i => i.clave === 'entreno').hecho, false);
assert.equal(construirAgenda(planCon({ comidas: [], estudio: [], entreno: gym({ hora: '12:00' }) }), { dias: { [HOY]: { entrenoHecho: true } } }, HOY).items[0].hecho, true);
ok('hecho: comida solo «hecha», bloque con hecho true, entreno según hayEntrenoHecho');

// Ahora y siguiente
const planA = planCon({
  comidas: [comida('c1', 'comida', '16:00')],
  estudio: [bloque('e1', '09:30', 55)],
  entreno: gym({ hora: '12:30' })
});
const evA = [evento('clase', '2026-12-09T16:00', '2026-12-09T21:00')];
let a = construirAgenda(planA, { dias: {} }, HOY, evA);
let r = ahoraYSiguiente(a, '10:00');
assert.equal(r.ahora.clave, 'estudio:e1');
assert.equal(r.siguiente.clave, 'entreno');
r = ahoraYSiguiente(a, '16:15');
assert.equal(r.ahora.clave, 'comida:c1');
assert.equal(r.siguiente, null);
r = ahoraYSiguiente(a, '11:00');
assert.equal(r.ahora, null);
assert.equal(r.siguiente.clave, 'entreno');
r = ahoraYSiguiente(a, '07:00');
assert.equal(r.ahora, null);
assert.equal(r.siguiente.clave, 'estudio:e1');
r = ahoraYSiguiente(a, '10:25'); // el fin es exclusivo
assert.equal(r.ahora, null);
ok('ahora y siguiente: estudio, hueco y antes de empezar');

const datosC = { dias: { [HOY]: { comidas: { c1: { estado: 'hecha' } } } } };
a = construirAgenda(planA, datosC, HOY, evA);
r = ahoraYSiguiente(a, '16:15');
assert.equal(r.ahora.clave, 'cal:clase');
ok('hecha la comida, ahora es la clase');

// El fin de la comida (16:00 + 30 min) es exclusivo: a las 16:30 ya manda la clase.
a = construirAgenda(planA, { dias: {} }, HOY, evA);
assert.equal(ahoraYSiguiente(a, '16:30').ahora.clave, 'cal:clase');
assert.equal(ahoraYSiguiente(a, '16:29').ahora.clave, 'comida:c1');
ok('fin exclusivo: a las 16:30 la comida ya no cubre y ahora es la clase');

const datosT = { dias: { [HOY]: {
  comidas: { c1: { estado: 'hecha' } }, estudio: { e1: { hecho: true } }, entrenoHecho: true
} } };
a = construirAgenda(planA, datosT, HOY, [evento('clase', '2026-12-09T16:00', '2026-12-09T21:00')]);
r = ahoraYSiguiente(a, '23:00');
assert.deepEqual(r, { ahora: null, siguiente: null });
r = ahoraYSiguiente(a, '09:45');
assert.equal(r.ahora, null); // el estudio ya está hecho
assert.equal(r.siguiente.clave, 'cal:clase');
ok('a las 23:00 todo terminado: ambos null; lo hecho nunca es ahora');

// Entre varios del mismo tipo gana el que empezó más tarde
a = construirAgenda(pl, { dias: {} }, HOY, [
  evento('largo', '2026-12-09T09:00', '2026-12-09T18:00'), evento('corto', '2026-12-09T10:00', '2026-12-09T11:00')
]);
assert.equal(ahoraYSiguiente(a, '10:30').ahora.clave, 'cal:corto');
ok('entre varios del mismo tipo gana el que empezó más tarde');

// Sin horas: siguiente es el primer pendiente sin hora
a = construirAgenda(planCon({ comidas: [comida('c1', 'desayuno'), comida('c2', 'comida')], estudio: [], entreno: null }),
  { dias: { [HOY]: { comidas: { c1: { estado: 'hecha' } } } } }, HOY);
r = ahoraYSiguiente(a, '10:00');
assert.equal(r.ahora, null);
assert.equal(r.siguiente.clave, 'comida:c2');
assert.deepEqual(ahoraYSiguiente({ items: [], sinHora: [], todoElDia: [] }, '10:00'), { ahora: null, siguiente: null });
ok('agenda vacía con elementos sin hora: siguiente es el primer pendiente sin hora');

// elementosDia
const planE = planCon({
  comidas: [comida('c1', 'desayuno'), comida('c2', 'comida'), comida('c3', 'cena')],
  estudio: [bloque('e1'), bloque('e2')],
  entreno: gym()
}, { habitos: [
  { id: 'agua', tipo: 'cantidad', meta: 8 }, { id: 'leer', tipo: 'check' }, { id: 'a', tipo: 'check' }, { id: 'b', tipo: 'check' }
] });
assert.deepEqual(elementosDia(planE, { dias: {} }, HOY), { hechos: 0, total: 10 });
const datosE = { dias: { [HOY]: {
  comidas: { c1: { estado: 'hecha' }, c2: { estado: 'hecha' }, c3: { estado: 'saltada' } },
  estudio: { e1: { hecho: true } },
  habitos: { agua: 5, leer: true }
} } };
assert.deepEqual(elementosDia(planE, datosE, HOY), { hechos: 4, total: 10 });
assert.deepEqual(elementosDia(planCon({ comidas: [comida('c1', 'comida')], estudio: [], entreno: null }), { dias: {} }, HOY), { hechos: 0, total: 1 });
assert.deepEqual(elementosDia(planE, { dias: {} }, '2026-12-16'), { hechos: 0, total: 10 }, 'repite la última semana');
assert.deepEqual(elementosDia(planE, { dias: {} }, '2026-11-01'), { hechos: 0, total: 0 });
assert.deepEqual(elementosDia(null, { dias: {} }, HOY), { hechos: 0, total: 0 });
ok('elementosDia: comidas, bloques, entreno y hábitos; el descanso no cuenta entreno');

// rachaDias: un plan simple con una comida y 10 hábitos... se usa un hábito por elemento
const planR = { habitos: [], semanas: [] };
const diasR = {};
const semanasR = [];
for (let i = 0; i < 12; i++) { // 12 semanas, de 2026-10-05 a 2026-12-27
  const inicio = new Date(2026, 9, 5 + 7 * i);
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dias = {};
  for (let k = 0; k < 7; k++) dias[iso(new Date(2026, 9, 5 + 7 * i + k))] = { comidas: [1, 2, 3, 4, 5].map(j => comida('c' + j, 'comida')), estudio: [], entreno: null };
  semanasR.push({ inicio: iso(inicio), dias });
}
planR.semanas = semanasR;
const dia = (f, hechas) => ({ [f]: { comidas: Object.fromEntries(['c1', 'c2', 'c3', 'c4', 'c5'].slice(0, hechas).map(id => [id, { estado: 'hecha' }])) } });
const datosR = (...pares) => ({ dias: Object.assign({}, ...pares.map(([f, h]) => dia(f, h))) });
assert.equal(rachaDias(planR, datosR(['2026-12-08', 5], ['2026-12-07', 4], ['2026-12-06', 5]), HOY), 3);
assert.equal(rachaDias(planR, datosR(['2026-12-08', 5], ['2026-12-07', 3], ['2026-12-06', 5]), HOY), 1, '3 de 5 = 60 % corta');
assert.equal(rachaDias(planR, datosR(['2026-12-08', 5], ['2026-12-07', 5], ['2026-12-05', 5]), HOY), 2, 'un día sin hecho corta');
ok('rachaDias: tres días seguidos y un día flojo la corta');
// Umbral exacto: 100 comidas, 79 hechas no llega y 80 sí.
const cien = Array.from({ length: 100 }, (_, i) => comida('k' + i, 'comida'));
const planCien = { semanas: [{ inicio: '2026-12-07', dias: { '2026-12-08': { comidas: cien, estudio: [], entreno: null } } }] };
const hechasCien = k => ({ dias: { '2026-12-08': { comidas: Object.fromEntries(cien.slice(0, k).map(c => [c.id, { estado: 'hecha' }])) } } });
assert.equal(rachaDias(planCien, hechasCien(79), '2026-12-09'), 0, '79 % corta');
assert.equal(rachaDias(planCien, hechasCien(80), '2026-12-09'), 1, '80 % cuenta');
assert.equal(rachaDias(planR, datosR(['2026-12-08', 4]), HOY), 1);
assert.equal(rachaDias(planR, datosR(['2026-12-08', 3]), HOY), 0);
ok('rachaDias: 80 % cuenta y 60 % no');
assert.equal(rachaDias(planR, datosR([HOY, 5], ['2026-12-08', 5]), HOY), 2);
assert.equal(rachaDias(planR, datosR([HOY, 2], ['2026-12-08', 5]), HOY), 1, 'hoy a medias no corta');
assert.equal(rachaDias(planR, datosR([HOY, 4], ['2026-12-08', 5]), HOY), 2, 'hoy cuenta al llegar al 80 %');
ok('rachaDias: hoy cuenta solo al llegar al 80 % y no corta');

// Días sin plan: ni cuentan ni cortan
const planHueco = { semanas: [
  { inicio: '2026-12-07', dias: {
    '2026-12-07': { comidas: [comida('c1', 'comida')], estudio: [], entreno: null },
    '2026-12-09': { comidas: [comida('c1', 'comida')], estudio: [], entreno: null }
  } }
] };
const h = f => ({ [f]: { comidas: { c1: { estado: 'hecha' } } } });
assert.equal(rachaDias(planHueco, { dias: { ...h('2026-12-07'), ...h('2026-12-09') } }, '2026-12-10'), 2);
ok('rachaDias: un día sin plan entre dos buenos da 2');

// Límite de 60 días
const semLarga = [];
{
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  for (let i = 0; i < 16; i++) {
    const dias = {};
    for (let k = 0; k < 7; k++) dias[iso(new Date(2026, 8, 28 + 7 * i + k))] = { comidas: [comida('c1', 'comida')], estudio: [], entreno: null };
    semLarga.push({ inicio: iso(new Date(2026, 8, 28 + 7 * i)), dias });
  }
}
const datosL = { dias: {} };
for (const s of semLarga) for (const f of Object.keys(s.dias)) datosL.dias[f] = { comidas: { c1: { estado: 'hecha' } } };
delete datosL.dias[HOY]; // hoy sin hacer no corta ni suma
assert.equal(rachaDias({ semanas: semLarga }, datosL, HOY), 60);
ok('rachaDias mira como mucho 60 días atrás');

// compactarAvisos
const av = (id, nivel, titulo = id) => ({ id, robot: 'x', nivel, titulo, texto: 't ' + id });
const planX = { examenes: [
  { id: 'alg1', asignatura: 'Álgebra', fecha: '2026-12-16' },
  { id: 'fis1', asignatura: 'Física', fecha: '2026-12-14' }
] };
let c = compactarAvisos([
  av('a:1', 'info'), av('examen:pronto:alg1', 'info', 'Álgebra: cuenta atrás'), av('b:2', 'atencion'),
  av('examen:pronto:fis1', 'info', 'Física: cuenta atrás'), av('c:3', 'atencion')
], planX);
assert.equal(c.entregas.titulo, 'Próximas entregas');
assert.equal(c.entregas.texto, 'Física (lun 14), Álgebra (mié 16)');
assert.equal(c.entregas.nivel, 'info');
assert.deepEqual(c.entregas.ids, ['examen:pronto:fis1', 'examen:pronto:alg1']);
assert.deepEqual(c.entregas.accion, { tipo: 'ir', pantalla: 'estudios' });
assert.equal(c.principal.id, 'b:2');
assert.deepEqual(c.resto.map(x => x.id), ['a:1', 'c:3']);
c = compactarAvisos([av('a:1', 'info'), av('a:2', 'info')], planX);
assert.equal(c.principal.id, 'a:1');
assert.deepEqual(c.resto.map(x => x.id), ['a:2']);
assert.equal(c.entregas, null);
c = compactarAvisos([av('examen:pronto:fis1', 'info', 'Física: cuenta atrás')], planX);
assert.equal(c.principal, null);
assert.deepEqual(c.resto, []);
assert.equal(c.entregas.texto, 'Física (lun 14)');
assert.deepEqual(compactarAvisos([]), { principal: null, resto: [], entregas: null });
ok('compactarAvisos: entregas por fecha, principal con atención, resto');

console.log(n + ' pruebas de agenda correctas');
