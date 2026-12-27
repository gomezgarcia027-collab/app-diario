/* Pruebas de la lista de ejercicios, la sesión propia y el objetivo semanal.
   Uso: node pruebas/prueba-objetivo.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BIBLIOTECA, GRUPOS, catalogo, planConCatalogo, claveNueva, mismoNombre } from '../js/ejercicios.js';
import { entrenoGimnasio, entrenoReal, grupoDe, ejercicioNuevo, sesionDesdePlan, sesionMinima, ultimaVezGrupo, tipoCardio, ejerciciosDe } from '../js/sesion.js';
import { clasificarDia, metaSemana, progresoSemana, propuesta, rachaSemanas, diasEnfermo, resumenPeso } from '../js/objetivo.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const ejemplo = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));

/* ---------- Ejercicios ---------- */
for (const clave of Object.keys(ejemplo.ejercicios)) assert.ok(BIBLIOTECA[clave], clave);
assert.ok(Object.values(BIBLIOTECA).every(e => GRUPOS[e.grupo] && e.series > 0 && e.reps > 0 && e.descanso > 0));
const nombres = Object.values(BIBLIOTECA).map(e => e.nombre);
assert.equal(new Set(nombres).size, nombres.length);
assert.ok(nombres.length >= 45);
ok('la lista trae los ejercicios del ejemplo, con grupo, series y nombres sin repetir');

const conPropio = { ejerciciosPropios: { 'propio-a': { nombre: 'Remo en máquina', grupo: 'superior' }, malo: 3, otro: { nombre: 'X', grupo: 'nada' } } };
const cat0 = catalogo({ ejercicios: { sentadilla: { nombre: 'Sentadilla profunda', incremento: 5 }, raro: { nombre: 'Raro', tipo: 'compuesto' } } }, conPropio);
assert.equal(cat0.sentadilla.nombre, 'Sentadilla profunda');
assert.equal(cat0.sentadilla.grupo, 'inferior');
assert.equal(cat0.raro.musculo, 'Otros');
assert.equal(cat0['propio-a'].propio, true);
assert.equal(cat0.malo, undefined);
assert.equal(cat0.otro, undefined);
assert.equal(planConCatalogo(null, {}), null);
ok('el plan manda en nombre e incremento; los propios se añaden y los dañados se ignoran');
assert.equal(claveNueva('Remo en Máquina', {}), 'propio-remo-en-maquina');
assert.equal(claveNueva('Remo en Máquina', { 'propio-remo-en-maquina': {} }), 'propio-remo-en-maquina-2');
assert.equal(claveNueva('¡!', {}), 'propio-ejercicio');
assert.equal(mismoNombre(' SENTADILLA con barra', catalogo(null, {})), true);
ok('claves libres para los propios y nombres repetidos detectados');

/* ---------- Plan de prueba: 4 de gimnasio y 2 carreras, lunes 7 a domingo 13 ---------- */
const gim = (nombre, ...claves) => ({ nombre, ejercicios: claves.map(c => ({ ejercicio: c, series: 4, reps: 8, peso: 50 })), cardio: [{ nombre: 'Calentamiento' }] });
const corre = nombre => ({ nombre, ejercicios: [], cardio: [{ nombre, minutos: 30 }] });
const semana = lunes => {
  const d = i => lunes.slice(0, 8) + String(Number(lunes.slice(8)) + i).padStart(2, '0');
  return { inicio: lunes, dias: {
    [d(0)]: { entreno: gim('Torso A', 'press-banca', 'remo-barra', 'press-militar') },
    [d(1)]: { entreno: corre('Rodaje suave') },
    [d(2)]: { entreno: gim('Pierna A', 'sentadilla', 'peso-muerto-rumano', 'curl-femoral') },
    [d(3)]: { entreno: gim('Torso B', 'press-militar', 'remo-barra', 'curl-biceps') },
    [d(4)]: { entreno: corre('Tirada larga') },
    [d(5)]: { entreno: gim('Pierna B', 'sentadilla', 'curl-femoral', 'peso-muerto-rumano') },
    [d(6)]: { entreno: null }
  } };
};
const plan = { actualizado: '2026-12-06', ejercicios: {}, semanas: [semana('2026-12-07'), semana('2026-12-14')],
  objetivos: { pesoInicial: 82, pesoObjetivo: 76, fechaObjetivo: '2027-04-01' } };
const cat = catalogo(plan, {});
const series = (clave, cuantas, kg = 50) => ({ [clave]: { objetivo: { series: cuantas, reps: 8, peso: kg }, hechas: Array.from({ length: cuantas }, () => ({ kg, reps: 8 })) } });
const propia = (clave, cuantas, extra = {}) => ({ sesion: { empezada: true, ejercicios: [{ ejercicio: clave, series: cuantas, reps: 8 }], ...extra }, series: series(clave, cuantas) });
const corrida = (minutos, tipo = 'rodaje') => ({ cardio: [{ tipo, minutos }] });
const D = (dia, reg) => ({ ['2026-12-' + String(dia).padStart(2, '0')]: reg });
const con = (...dias) => ({ dias: Object.assign({}, ...dias) });

/* ---------- Sesión ---------- */
const borrador = con(D(7, { sesion: { empezada: false, ejercicios: [{ ejercicio: 'prensa', series: 3, reps: 10 }] } }));
assert.equal(entrenoGimnasio(plan, borrador, '2026-12-07', cat), null);
assert.equal(entrenoReal(plan, borrador, '2026-12-07').nombre, 'Torso A');
assert.equal(entrenoGimnasio(plan, con(D(7, propia('prensa', 3))), '2026-12-07', cat).nombre, 'Tren inferior');
assert.equal(entrenoGimnasio(plan, con(D(7, { series: series('press-banca', 1) })), '2026-12-07', cat).nombre, 'Torso A');
assert.equal(entrenoGimnasio(plan, { dias: {} }, '2026-12-07', cat), null);
assert.equal(entrenoGimnasio(null, con(D(7, propia('prensa', 3))), '2026-12-07', cat).nombre, 'Tren inferior');
ok('un borrador no cuenta como empezado; las series ya apuntadas hoy siguen en la sesión del plan');
assert.deepEqual(ejerciciosDe({ sesion: { ejercicios: 'roto' } }), []);
assert.deepEqual(ejerciciosDe({ sesion: { ejercicios: [null, { ejercicio: 'x', series: 0, reps: 3 }] } }), []);
assert.equal(entrenoGimnasio(plan, con(D(7, { sesion: { empezada: true, ejercicios: 'roto' } })), '2026-12-07', cat), null);
ok('una sesión dañada en una copia importada se ignora sin romper nada');
const real = entrenoReal(plan, con(D(7, corrida(35, 'padel'))), '2026-12-07');
assert.equal(real.nombre, 'Pádel');
assert.equal(real.ejercicios.length, 0);
assert.equal(real.cardio[0].minutos, 35);
assert.equal(entrenoReal(plan, con(D(13, propia('prensa', 3))), '2026-12-13').ejercicios.length, 1);
ok('el entreno real es lo elegido, también en un día de descanso del plan');

assert.equal(grupoDe([{ ejercicio: 'sentadilla', series: 3 }, { ejercicio: 'plancha', series: 2 }], cat), 'inferior');
assert.equal(grupoDe([{ ejercicio: 'desconocido', series: 3 }], cat), null);
ok('el grupo es el que más series suma');

const deUltima = con({ '2026-12-05': { series: series('press-banca', 3, 57.5) } });
assert.equal(ejercicioNuevo(plan, deUltima, 'press-banca', '2026-12-07', cat).peso, 57.5);
assert.equal(ejercicioNuevo(plan, { dias: {} }, 'press-banca', '2026-12-07', cat).peso, 50);
assert.equal(ejercicioNuevo(plan, { ...deUltima, ajustesEntreno: { 'press-banca': { peso: 60, plan: '2026-12-06' } } }, 'press-banca', '2026-12-07', cat).peso, 60);
assert.equal(ejercicioNuevo(plan, { dias: {} }, 'prensa', '2026-12-07', cat).sinPeso, true);
assert.equal(ejercicioNuevo(plan, { dias: {} }, 'flexiones', '2026-12-07', cat).sinPeso, undefined);
assert.equal(ejercicioNuevo(null, { dias: {} }, 'plancha', '2026-12-07', cat).nota, 'Las repeticiones son segundos.');
ok('peso: ajuste aceptado, última vez, plan o vacío; con el propio cuerpo no se pide');

const copia = sesionDesdePlan(plan.semanas[0].dias['2026-12-07'].entreno, '2026-12-07');
copia.ejercicios[0].series = 9;
assert.equal(plan.semanas[0].dias['2026-12-07'].entreno.ejercicios[0].series, 4);
assert.equal(copia.calentamiento, 'Calentamiento');
const minima = sesionMinima(plan, { dias: {} }, { origen: '2026-12-07', entreno: plan.semanas[0].dias['2026-12-07'].entreno }, '2026-12-07', cat);
assert.deepEqual([minima.ejercicios.length, minima.ejercicios[0].series, minima.ejercicios[0].ejercicio], [1, 3, 'press-banca']);
assert.equal(sesionMinima(plan, { dias: {} }, null, '2026-12-07', cat).ejercicios[0].ejercicio, 'flexiones');
ok('la sesión del plan se copia sin tocar el plan; la mínima es un ejercicio y 3 series');

assert.equal(ultimaVezGrupo(con(D(7, propia('prensa', 3)), D(8, propia('prensa', 2))), 'inferior', '2026-12-10', cat), '2026-12-07');
assert.equal(ultimaVezGrupo(con(D(8, corrida(30))), 'cardio', '2026-12-10', cat), '2026-12-08');
assert.equal(ultimaVezGrupo({ dias: {} }, 'core', '2026-12-10', cat), null);
assert.deepEqual(['Tirada larga muy suave', 'Rodaje (o tenis o pádel)', 'Series 6x400', 'Pádel'].map(tipoCardio), ['tirada', 'rodaje', 'series', 'padel']);
ok('última vez por grupo y tipo de carrera por su nombre');

/* ---------- Qué cuenta ---------- */
const clase = reg => clasificarDia(plan, con(D(9, reg)), '2026-12-09');
assert.deepEqual([2, 3, 9, 10].map(k => clase(propia('prensa', k)).gimnasio), [null, 'minima', 'minima', 'completa']);
assert.deepEqual([9, 10, 19, 20].map(m => clase(corrida(m)).carrera), [null, 'minima', 'minima', 'completa']);
assert.equal(clase(corrida(60, 'andar')).carrera, 'minima');
assert.equal(clase({ series: series('sentadilla', 1) }).gimnasio, 'completa');
assert.equal(clasificarDia(plan, con(D(8, { entrenoHecho: true })), '2026-12-08').carrera, 'completa');
assert.deepEqual(clase({ entrenoHecho: true }), { gimnasio: null, carrera: null });
ok('umbrales de 3 y 10 series, 10 y 20 minutos; andar es mínimo; los días antiguos cuentan como entonces');

assert.deepEqual(metaSemana(plan, '2026-12-09'), { gimnasio: 4, carrera: 2, minimos: 1 });
const conMeta = { ...plan, semanas: [{ ...plan.semanas[0], objetivo: { gimnasio: 3, minimos: 2 } }] };
assert.deepEqual(metaSemana(conMeta, '2026-12-09'), { gimnasio: 3, carrera: 2, minimos: 2 });
assert.deepEqual(metaSemana(conMeta, '2026-12-23'), { gimnasio: 3, carrera: 2, minimos: 2 });
assert.deepEqual(metaSemana(null, '2026-12-09'), { gimnasio: 0, carrera: 0, minimos: 1 });
ok('el objetivo sale del plan, también en una semana repetida; sin plan es cero');

const dosTipos = progresoSemana(plan, con(D(7, { ...propia('prensa', 10), ...corrida(30) })), '2026-12-07');
assert.deepEqual([dosTipos.gimnasio.hechas, dosTipos.carrera.hechas], [1, 1]);
const tresMinimas = progresoSemana(plan, con(D(7, propia('prensa', 3)), D(8, propia('sentadilla', 3)), D(9, corrida(10))), '2026-12-09');
assert.deepEqual([tresMinimas.gimnasio.hechas, tresMinimas.carrera.hechas, tresMinimas.minimas.usadas], [1, 0, 1]);
ok('un día puede sumar gimnasio y carrera; solo cuenta una sesión mínima por semana');

const futuro = progresoSemana(plan, con(D(10, propia('prensa', 10))), '2026-12-09');
assert.equal(futuro.gimnasio.hechas, 0);
const malo = progresoSemana(plan, con(D(7, { enfermo: true }), D(8, { enfermo: true })), '2026-12-08');
assert.deepEqual([malo.gimnasio.meta, malo.carrera.meta, malo.enfermos, malo.dias], [2, 2, 2, 5]);
assert.equal(diasEnfermo(con(D(7, { enfermo: true }), D(8, { enfermo: true })), '2026-12-08'), 2);
ok('cada día enfermo quita una sesión del objetivo y ese día no se cuenta como libre');

assert.equal(progresoSemana(plan, { dias: {} }, '2026-12-07').aviso, null);
assert.equal(progresoSemana(plan, { dias: {} }, '2026-12-08').aviso, 'justo');
assert.equal(progresoSemana(plan, { dias: {} }, '2026-12-11').aviso, 'imposible');
ok('avisa cuando quedan tantas sesiones como días y cuando ya no caben');

/* ---------- Propuesta ---------- */
const toca = (datos, hoy) => { const p = propuesta(plan, datos, hoy); return p.entreno?.nombre || p.motivo || p.grupo; };
assert.equal(toca({ dias: {} }, '2026-12-07'), 'Torso A');
assert.equal(toca(con(D(7, propia('prensa', 10))), '2026-12-08'), 'Torso A');
assert.equal(toca(con(D(7, propia('prensa', 10)), D(8, propia('press-banca', 10))), '2026-12-09'), 'Rodaje suave');
assert.equal(toca(con(D(7, propia('press-banca', 10)), D(8, corrida(30)), D(9, propia('prensa', 10))), '2026-12-10'), 'Torso B');
ok('propone la primera que falta, aunque se haya hecho en otro orden');
const sinCarreras = { ...plan, semanas: [{ inicio: '2026-12-07', dias: {
  '2026-12-07': { entreno: gim('Torso A', 'press-banca') }, '2026-12-08': { entreno: gim('Torso B', 'press-militar') },
  '2026-12-09': { entreno: gim('Pierna', 'sentadilla') } } }] };
assert.equal(propuesta(sinCarreras, con(D(7, propia('press-banca', 10))), '2026-12-08').entreno.nombre, 'Pierna');
assert.equal(propuesta(sinCarreras, con(D(7, propia('press-banca', 10)), D(8, propia('sentadilla', 10))), '2026-12-09').entreno.nombre, 'Torso B');
ok('no repite el grupo de ayer si queda otro');
assert.equal(toca(con(D(7, corrida(30))), '2026-12-07'), 'hecho');
assert.equal(toca(con(D(7, { enfermo: true })), '2026-12-07'), 'enfermo');
assert.equal(propuesta(null, { dias: {} }, '2026-12-07').motivo, 'sin-plan');
const entera = con(D(7, propia('press-banca', 10)), D(8, { ...propia('prensa', 10), ...corrida(30) }), D(9, propia('press-banca', 10)), D(10, { ...propia('prensa', 10), ...corrida(30) }));
assert.equal(toca(entera, '2026-12-11'), 'cumplida');
assert.equal(progresoSemana(plan, entera, '2026-12-11').cumplida, true);
const libre = propuesta({ ...plan, semanas: [{ inicio: '2026-12-07', objetivo: { gimnasio: 2, carrera: 0 }, dias: { '2026-12-07': { entreno: gim('Torso A', 'press-banca') } } }] }, con(D(7, propia('press-banca', 10))), '2026-12-08');
assert.deepEqual([libre.grupo, libre.entreno], ['inferior', null]);
ok('descansa si está hecho, enfermo o cumplida; si el objetivo pide más que el plan, propone el otro grupo');

/* ---------- Rachas y peso ---------- */
assert.equal(rachaSemanas(plan, entera, '2026-12-13'), 1);
assert.equal(rachaSemanas(plan, entera, '2026-12-16'), 1);
assert.equal(rachaSemanas(plan, entera, '2026-12-22'), 0);
assert.equal(rachaSemanas(null, entera, '2026-12-13'), 0);
const baja = Object.assign({}, ...[14, 15, 16, 17, 18, 19, 20].map(d => D(d, { enfermo: true })));
assert.equal(rachaSemanas(plan, { dias: { ...entera.dias, ...baja } }, '2026-12-22'), 1);
ok('racha de semanas: la actual no corta y una semana enfermo no la rompe');

assert.equal(resumenPeso({ ...plan, objetivos: null }, { dias: {} }, '2026-12-10'), null);
assert.equal(resumenPeso(plan, { dias: {} }, '2026-12-10').actual, null);
const peso = resumenPeso(plan, con(D(9, { peso: 80.5 })), '2026-12-10');
assert.deepEqual([peso.avance, peso.falta, peso.fraccion, peso.semanas], [1.5, 4.5, 0.25, 16]);
const mas = resumenPeso(plan, con(D(9, { peso: 83 })), '2026-12-10');
assert.deepEqual([mas.avance, mas.falta, mas.fraccion], [-1, 7, 0]);
assert.equal(resumenPeso(plan, con(D(9, { peso: 75 })), '2027-05-10').falta, 0);
ok('camino hasta el peso objetivo, también si sube o si ya se ha llegado');

console.log(n + ' comprobaciones');
