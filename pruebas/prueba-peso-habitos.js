/* Pruebas del vigilante de peso y hábitos. Uso: node pruebas/prueba-peso-habitos.js */
import assert from 'node:assert/strict';
import { media7, robotPesoHabitos } from '../js/robots/peso-habitos.js';
import { sumarDias } from '../js/fechas.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const HOY = '2026-12-07'; // lunes
const planBase = (extra = {}) => ({
  objetivos: { pesoObjetivo: 76 },
  habitos: [],
  semanas: [],
  ...extra
});
// Pesos: { desplazamiento respecto a HOY (negativo = pasado): kg }
const conPesos = (pesos, dias = {}) => {
  const d = { ...dias };
  for (const [off, kg] of Object.entries(pesos)) {
    const f = sumarDias(HOY, Number(off));
    d[f] = { ...(d[f] || {}), peso: kg };
  }
  return { dias: d };
};
// Un mismo peso en todos los días de [desde, hasta] (desplazamientos)
const rango = (desde, hasta, kg) => {
  const o = {};
  for (let i = desde; i <= hasta; i++) o[i] = kg;
  return o;
};

// media7
assert.equal(media7(conPesos({ 0: 80, '-1': 79 }), HOY), null);
ok('media7 con 2 pesos: null');
assert.equal(media7(conPesos({ 0: 80, '-1': 79, '-2': 78 }), HOY), 79);
ok('media7 con 80, 79 y 78: 79');
assert.equal(media7(conPesos({ 0: 80, '-6': 78, '-7': 50 }), HOY), null);
assert.equal(media7(conPesos({ 0: 80, '-6': 78, '-5': 76, '-7': 10 }), HOY), 78);
ok('media7 usa solo la ventana [fecha−6, fecha]');

// Ritmo
let datos = conPesos({ ...rango(-13, -7, 80), ...rango(-6, 0, 78.9) });
let a = robotPesoHabitos(planBase(), datos, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'peso:ritmo:2026-12-07');
assert.equal(a[0].robot, 'peso-habitos');
assert.equal(a[0].nivel, 'atencion');
assert.equal(a[0].texto, 'Vas más rápido de lo sano (−1,4 % esta semana). Subamos un poco la comida');
ok('de 80 a 78,9 en una semana: aviso de ritmo (bajando)');

datos = conPesos({ ...rango(-13, -7, 80), ...rango(-6, 0, 79.5) });
assert.equal(robotPesoHabitos(planBase(), datos, HOY).filter(x => x.id.startsWith('peso:ritmo')).length, 0);
ok('de 80 a 79,5: sin aviso de ritmo');

datos = conPesos({ ...rango(-13, -7, 80), ...rango(-6, 0, 81.2) });
a = robotPesoHabitos(planBase(), datos, HOY).filter(x => x.id.startsWith('peso:ritmo'));
assert.equal(a.length, 1);
assert.equal(a[0].nivel, 'atencion');
assert.ok(a[0].texto.includes('+1,5 %'));
ok('de 80 a 81,2: aviso de ritmo (subiendo) con signo +');

datos = conPesos({ ...rango(-6, 0, 78) });
assert.equal(robotPesoHabitos(planBase(), datos, HOY).length, 0);
ok('sin media de la semana anterior no hay aviso de ritmo');

// Estancado
datos = conPesos(rango(-27, 0, 80));
a = robotPesoHabitos(planBase(), datos, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'peso:estancado:2026-12-07');
assert.equal(a[0].nivel, 'info');
assert.ok(a[0].texto.includes('coméntalo con el entrenador en el resumen'));
ok('21 días planos a 80 con objetivo 76: aviso de estancado');

assert.equal(robotPesoHabitos(planBase({ objetivos: { pesoObjetivo: 80 } }), datos, HOY).length, 0);
ok('21 días planos a 80 con objetivo 80: sin aviso');

// Hábitos
const diasAgua = (fechas, valor) => Object.fromEntries(fechas.map(f => [f, { habitos: { agua: valor } }]));
const planAgua = planBase({ habitos: [{ id: 'agua', nombre: 'Agua', tipo: 'cantidad', meta: 2, unidad: 'L' }] });
datos = { dias: diasAgua(['2026-12-04', '2026-12-05', '2026-12-06'], 1.5) };
a = robotPesoHabitos(planAgua, datos, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'habito:agua:2026-12-07');
assert.equal(a[0].nivel, 'info');
assert.equal(a[0].texto, 'Llevas 3 días sin llegar a 2 L de agua. Un recordatorio a la vista puede ayudar');
ok('3 días con registro y agua 1,5 < 2: aviso');

datos = { dias: diasAgua(['2026-12-01', '2026-12-02', '2026-12-06'], 1.5) };
assert.equal(robotPesoHabitos(planAgua, datos, HOY).length, 1);
ok('días sin registro en medio: siguen contando 3 días con registro');

datos = { dias: diasAgua(['2026-12-05', '2026-12-06'], 1.5) };
assert.equal(robotPesoHabitos(planAgua, datos, HOY).length, 0);
ok('solo 2 días con registro en la última semana: sin aviso');

datos = { dias: diasAgua(['2026-11-29', '2026-12-05', '2026-12-06'], 1.5) };
assert.equal(robotPesoHabitos(planAgua, datos, HOY).length, 0);
ok('un tercer día fuera de los 7 días anteriores no cuenta');

datos = { dias: diasAgua(['2026-12-04', '2026-12-05', '2026-12-06'], 1.5) };
datos.dias['2026-12-05'].habitos.agua = 2;
assert.equal(robotPesoHabitos(planAgua, datos, HOY).length, 0);
ok('un día que llega a la meta rompe la racha');

datos = { dias: diasAgua(['2026-12-04', '2026-12-05', '2026-12-06'], 1.5) };
datos.dias['2026-12-06'] = {}; // sin valor registrado ese día: cuenta como no cumplido
assert.equal(robotPesoHabitos(planAgua, datos, HOY).length, 1);
ok('hábito sin valor en un día con registro: no cumplido');

const planSiNo = planBase({ habitos: [{ id: 'estira', nombre: 'Estiramientos', tipo: 'si-no' }] });
datos = { dias: diasAgua(['2026-12-04', '2026-12-05', '2026-12-06'], false) };
datos.dias['2026-12-04'].habitos = { estira: false };
datos.dias['2026-12-05'].habitos = {};
datos.dias['2026-12-06'].habitos = { estira: false };
a = robotPesoHabitos(planSiNo, datos, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'habito:estira:2026-12-07');
datos.dias['2026-12-05'].habitos = { estira: true };
assert.equal(robotPesoHabitos(planSiNo, datos, HOY).length, 0);
ok('hábito si-no: distinto de true incumple');

// Comidas
const cena = f => ({ id: 'cena-' + f, momento: 'cena', nombre: 'Cena', ingredientes: [] });
const desayuno = f => ({ id: 'des-' + f, momento: 'desayuno', nombre: 'Desayuno', ingredientes: [] });
const diasPlan = Object.fromEntries(['2026-12-04', '2026-12-05', '2026-12-06'].map(f =>
  [f, { comidas: [desayuno(f), cena(f)], entreno: null, estudio: [] }]));
const planComidas = planBase({ semanas: [{ inicio: '2026-11-30', dias: diasPlan }] });
const regCenas = estado => Object.fromEntries(Object.keys(diasPlan).map(f =>
  [f, { comidas: { ['cena-' + f]: { estado }, ['des-' + f]: { estado: 'hecha' } } }]));
a = robotPesoHabitos(planComidas, { dias: regCenas('saltada') }, HOY);
assert.equal(a.length, 1);
assert.equal(a[0].id, 'comida:cena:2026-12-07');
assert.equal(a[0].nivel, 'info');
assert.ok(a[0].texto.startsWith('Llevas 3 días sin seguir el plan en la cena'));
ok('3 cenas saltadas: aviso de comida');

assert.equal(robotPesoHabitos(planComidas, { dias: regCenas('cambiada') }, HOY).length, 1);
ok('3 cenas cambiadas también cuentan');

assert.equal(robotPesoHabitos(planComidas, { dias: regCenas('hecha') }, HOY).length, 0);
const mezcla = regCenas('saltada');
mezcla['2026-12-05'].comidas['cena-2026-12-05'] = { estado: 'hecha' };
assert.equal(robotPesoHabitos(planComidas, { dias: mezcla }, HOY).length, 0);
ok('una cena hecha rompe la racha');

const sinRegistro = regCenas('saltada');
sinRegistro['2026-12-05'].comidas = {};
assert.equal(robotPesoHabitos(planComidas, { dias: sinRegistro }, HOY).length, 0);
ok('comida sin apuntar no cuenta como fallo');

console.log(n + ' pruebas correctas');
