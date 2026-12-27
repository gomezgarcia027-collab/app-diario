/* Pruebas del cumplimiento (lo hecho frente a lo planificado). Uso: node pruebas/prueba-cumplimiento.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cumplimientoDia, cumplimientoFechas, cumplimientoSemanas, porcentaje, textoDia, comidasHechas } from '../js/cumplimiento.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const plan = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));

const datos = {
  dias: {
    // Lunes 7: pierna con series, 4 comidas hechas y 1 saltada, estudio 90 de 150, 2 hábitos.
    '2026-12-07': {
      comidas: { d1: { estado: 'hecha' }, c1: { estado: 'hecha' }, m1: { estado: 'hecha' }, n1: { estado: 'hecha' }, s1: { estado: 'saltada' } },
      series: { sentadilla: { hechas: [{ kg: 60, reps: 8 }] } },
      estudio: { e1: { hecho: true, minutos: 75 }, e2: { hecho: false, minutos: 60 } },
      habitos: { agua: 2, pasos: 7000, sueno: true, lectura: false }
    },
    // Martes 8: descanso; estudio hecho sin minutos apuntados cuenta los del plan.
    '2026-12-08': { comidas: { d1: { estado: 'cambiada' } }, estudio: { e1: { hecho: true } }, habitos: { agua: 2.5 } },
    // Sábado 12: solo cardio, marcado con «Hecho».
    '2026-12-12': { entrenoHecho: true }
  }
};

const lunes = cumplimientoDia(plan, datos, '2026-12-07');
assert.deepEqual(lunes, {
  conPlan: true,
  comidas: { hecho: 4, plan: 5 },
  entreno: { hecho: 1, plan: 1 },
  estudio: { hecho: 75, plan: 150 },
  habitos: { hecho: 2, plan: 4 }
});
ok('cumplimientoDia: comidas «hecha», sesión con series, minutos apuntados y hábitos cumplidos');

const martes = cumplimientoDia(plan, datos, '2026-12-08');
assert.deepEqual(martes.comidas, { hecho: 0, plan: 5 });
assert.deepEqual(martes.entreno, { hecho: 0, plan: 0 });
assert.deepEqual(martes.estudio, { hecho: 90, plan: 150 });
assert.deepEqual(martes.habitos, { hecho: 1, plan: 4 });
ok('cumplimientoDia: «cambiada» no cuenta, descanso sin sesión, bloque hecho sin minutos usa los del plan');

assert.deepEqual(cumplimientoDia(plan, datos, '2026-12-12').entreno, { hecho: 1, plan: 1 });
assert.deepEqual(cumplimientoDia(plan, datos, '2026-12-09').entreno, { hecho: 0, plan: 1 });
ok('cumplimientoDia: el cardio cuenta con entrenoHecho; sin series ni marca, no');

// Se entrena un día de descanso y no el que tocaba: en la semana queda compensado.
const cambiado = { dias: { '2026-12-08': { sesion: { empezada: true, ejercicios: [] }, series: { prensa: { hechas: [{ kg: 80, reps: 10 }] } } } } };
assert.deepEqual(cumplimientoDia(plan, cambiado, '2026-12-08').entreno, { hecho: 1, plan: 0 });
assert.deepEqual(cumplimientoFechas(plan, cambiado, ['2026-12-07', '2026-12-08']).entreno, { hecho: 1, plan: 1 });
assert.ok(textoDia(cumplimientoDia(plan, cambiado, '2026-12-08'), false).includes('entreno ✓'));
assert.equal(porcentaje({ hecho: 5, plan: 4 }), 100);
ok('entrenar otro día u otra cosa cuenta, y el porcentaje no pasa de 100');

const sinPlan = cumplimientoDia(plan, datos, '2026-11-20');
assert.equal(sinPlan.conPlan, false);
assert.deepEqual(sinPlan.comidas, { hecho: 0, plan: 0 });
ok('cumplimientoDia: un día anterior al plan no tiene nada planificado');

const semana = cumplimientoFechas(plan, datos, ['2026-12-07', '2026-12-08']);
assert.deepEqual(semana, {
  comidas: { hecho: 4, plan: 10 },
  entreno: { hecho: 1, plan: 1 },
  estudio: { hecho: 165, plan: 300 },
  habitos: { hecho: 3, plan: 8 }
});
ok('cumplimientoFechas suma los días');

assert.equal(porcentaje({ hecho: 4, plan: 10 }), 40);
assert.equal(porcentaje({ hecho: 2, plan: 3 }), 67);
assert.equal(porcentaje({ hecho: 0, plan: 0 }), null);
ok('porcentaje redondeado, null sin nada planificado');

const semanas = cumplimientoSemanas(plan, datos, '2026-12-08', 3);
assert.deepEqual(semanas.map(s => s.inicio), ['2026-11-23', '2026-11-30', '2026-12-07']);
assert.equal(semanas[0].conPlan, false);
assert.equal(semanas[0].comidas.plan, 0);
assert.equal(semanas[1].comidas.plan, 35);
assert.equal(semanas[1].conPlan, true);
assert.deepEqual(semanas[2], { inicio: '2026-12-07', conPlan: true, ...semana });
ok('cumplimientoSemanas: de la más antigua a la actual, la actual solo hasta hoy, y marca las semanas sin plan');

assert.equal(textoDia(lunes, false), '4/5 comidas · entreno ✓ · 75/150 min · 2/4 hábitos');
assert.equal(textoDia(martes, false), '0/5 comidas · descanso · 90/150 min · 1/4 hábitos');
assert.equal(textoDia(cumplimientoDia(plan, datos, '2026-12-09'), false), '0/5 comidas · entreno pendiente · 0/150 min · 0/4 hábitos');
ok('textoDia de un día pasado o de hoy');
assert.equal(textoDia(cumplimientoDia(plan, datos, '2026-12-13'), true), '5 comidas · descanso · 60 min');
assert.equal(textoDia(cumplimientoDia(plan, datos, '2026-12-11'), true), '5 comidas · entreno · 150 min');
ok('textoDia de un día futuro: solo lo planificado');
assert.equal(textoDia(sinPlan, false), 'sin plan · 0/4 hábitos');
ok('textoDia sin plan');

// La tarjeta «Comidas» de «Tu día» cuenta con la misma regla: solo las «hecha».
const comidas7 = plan.semanas[1].dias['2026-12-07'].comidas;
assert.equal(comidasHechas(datos.dias['2026-12-07'], comidas7), 4);
assert.equal(comidasHechas(datos.dias['2026-12-08'], comidas7), 0);
assert.equal(comidasHechas({}, comidas7), 0);
ok('comidasHechas cuenta solo las marcadas «hecha» (no las saltadas ni las cambiadas)');

console.log(n + ' pruebas de cumplimiento correctas');
