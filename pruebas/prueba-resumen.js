/* Pruebas del resumen semanal «Copiar para Claude». Uso: node pruebas/prueba-resumen.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generarResumen } from '../js/resumen.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const plan = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));

const comidasHechas = (excepto = {}) => {
  const c = {};
  for (const id of ['d1', 'c1', 'm1', 'n1', 's1']) c[id] = excepto[id] || { estado: 'hecha' };
  return c;
};

// Semana del 7 al 13 de diciembre; hoy = viernes 11.
const datos = {
  dias: {
    '2026-12-07': {
      peso: 78.4, energia: 4, comidas: comidasHechas(),
      series: { sentadilla: { objetivo: { series: 4, reps: 8, peso: 62.5 }, hechas: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }] } },
      estudio: { e1: { hecho: true, minutos: 90 }, e2: { hecho: true, minutos: 60 } },
      habitos: { agua: 2, pasos: 9000, sueno: true, lectura: false }
    },
    '2026-12-08': {
      peso: 78.1, energia: 3, comidas: comidasHechas({ n1: { estado: 'cambiada', nota: 'cené fuera, pizza' }, s1: { estado: 'saltada' } }),
      estudio: { e1: { hecho: true, minutos: 45 } },
      habitos: { agua: 1.5, sueno: true }
    },
    '2026-12-09': {
      energia: 4, nota: 'dormí mal', comidas: comidasHechas(),
      series: { 'press-banca': { objetivo: { series: 4, reps: 8, peso: 52.5 }, hechas: [{ kg: 52.5, reps: 8 }] } },
      habitos: {}
    },
    '2026-12-10': { peso: 77.9, comidas: {}, habitos: { agua: 2 } },
    '2026-12-11': { comidas: {}, habitos: {} },
    '2026-12-04': { peso: 78.9 }, '2026-12-03': { peso: 79 }, '2026-12-02': { peso: 78.8 }
  },
  temasEstudiados: { 'fis1-t1': true },
  resueltos: { 'copia:2026-12-11': { estado: 'hecho' } },
  ultimaCopia: null
};

const r = generarResumen(plan, datos, '2026-12-07', '2026-12-11', '  Me duele la rodilla  ');
const lineas = r.split('\n');

assert.ok(r.startsWith('RESUMEN APP DIARIO'));
ok('empieza por RESUMEN APP DIARIO');
assert.equal(lineas[0], 'RESUMEN APP DIARIO · semana del 7 al 13 de diciembre (hasta el viernes 11)');
ok('cabecera con rango y "hasta el viernes 11"');

const cabeceras = ['Peso', 'Cumplimiento', 'Comidas saltadas o cambiadas', 'Entreno', 'Estudio', 'Hábitos',
  'Energía y notas', 'Avisos de los robots', 'Comentarios para el entrenador'].map(c => `== ${c} ==`);
let pos = -1;
for (const c of cabeceras) {
  const i = lineas.indexOf(c);
  assert.ok(i > pos, 'falta o desordenada: ' + c);
  pos = i;
}
ok('las 9 cabeceras están en orden');

const seccion = nombre => {
  const i = lineas.indexOf(`== ${nombre} ==`);
  const j = lineas.findIndex((l, k) => k > i && l.startsWith('== '));
  return lineas.slice(i + 1, j === -1 ? undefined : j);
};

assert.deepEqual(seccion('Peso'), ['lun 78,4 · mar 78,1 · mié — · jue 77,9 · vie — | media 7 días: 78,1 (semana anterior: 78,9)']);
ok('peso con coma decimal, "—" sin peso y medias (la de hace 7 días con 3 registros)');

assert.deepEqual(seccion('Cumplimiento'), [
  'Comidas 13/25 (52 %) · Entreno 2/3 sesiones · Estudio 3 h 15 de 12 h 30 (26 %) · Hábitos 5/20 (25 %)']);
ok('cumplimiento con datos crudos y porcentajes enteros');

assert.deepEqual(seccion('Comidas saltadas o cambiadas'), [
  'mar cena: cambiada — «cené fuera, pizza»', 'mar snack: saltada']);
ok('comida cambiada con nota y saltada sin nota');

const entreno = seccion('Entreno');
assert.ok(entreno.includes('Sentadilla — plan 4×8 @ 62,5 kg — lun: 60×8, 60×8'));
ok('las series hechas salen como 60×8 con el plan registrado');
assert.ok(entreno.includes('Press de banca — plan 4×8 @ 52,5 kg — mié: 52,5×8'));
assert.ok(entreno.includes('Peso muerto rumano — plan 3×10 @ 52,5 kg — lun: sin apuntar'));
ok('ejercicio sin apuntar y peso del plan cuando no hay objetivo registrado');
assert.ok(entreno.includes('Cardio Carrera continua 35 min · 5 km — sáb: sin apuntar') === false,
  'el sábado aún no ha llegado');
ok('no se cuentan días posteriores a hoy');

const estudio = seccion('Estudio');
assert.equal(estudio[1], 'Álgebra: 1 h de 5 h · temas: Matrices (límite 17 dic) pendiente, Determinantes (límite 29 dic) pendiente, ' +
  'Sistemas lineales (límite 8 ene) pendiente, Espacios vectoriales (límite 18 ene) pendiente');
assert.equal(estudio[0], 'Física: 2 h 15 de 7 h 30 · temas: Cinemática ✓, Dinámica (límite 22 dic) pendiente, ' +
  'Trabajo y energía (límite 5 ene) pendiente, Oscilaciones (límite 12 ene) pendiente');
ok('estudio por asignatura con temas (✓ y pendiente)');

const habitos = seccion('Hábitos');
assert.equal(habitos[0], 'Agua (meta 2 L): lun 2, mar 1,5, mié —, jue 2, vie —');
assert.equal(habitos[1], 'Pasos (meta 8000 pasos): lun 9000, mar —, mié —, jue —, vie —');
assert.equal(habitos[2], 'Dormir 7 horas: lun sí, mar sí, mié —, jue —, vie —');
assert.equal(habitos[3], 'Lectura 20 minutos: lun no, mar —, mié —, jue —, vie —');
ok('hábitos por día, coma decimal, sí/no/—');

assert.deepEqual(seccion('Energía y notas'), ['media 3,7/5 · mié: «dormí mal»']);
ok('energía media y notas');

const avisos = seccion('Avisos de los robots');
assert.ok(avisos.some(l => l.startsWith('[pendiente] ')));
assert.ok(avisos.includes('[hecho] Toca hacer una copia de seguridad'));
ok('avisos marcados [pendiente] / [hecho]');

assert.deepEqual(seccion('Comentarios para el entrenador'), ['Me duele la rodilla']);
ok('comentarios recortados');

const sinComentarios = generarResumen(plan, datos, '2026-12-07', '2026-12-11', '   ');
assert.ok(sinComentarios.endsWith('== Comentarios para el entrenador ==\n(ninguno)'));
ok('comentarios vacíos dan (ninguno)');

const miercoles = generarResumen(plan, datos, '2026-12-07', '2026-12-09', '');
assert.ok(miercoles.split('\n')[0].endsWith('(hasta el miércoles 9)'));
assert.ok(!miercoles.includes('jue 77,9'));
ok('con hoy = miércoles solo cuenta de lunes a miércoles');

const domingo = generarResumen(plan, datos, '2026-12-07', '2026-12-13', '');
assert.equal(domingo.split('\n')[0], 'RESUMEN APP DIARIO · semana del 7 al 13 de diciembre');
ok('con hoy = domingo no hay "(hasta …)"');

const finDeAnio = generarResumen(plan, { dias: {} }, '2026-12-28', '2027-01-03', '');
assert.equal(finDeAnio.split('\n')[0], 'RESUMEN APP DIARIO · semana del 28 de diciembre al 3 de enero');
ok('cabecera de semana a caballo entre dos meses');

{
  const t = (nombre, extra) => ({ nombre, area: 'master', creada: '2026-12-01', dia: null, limite: null, hecha: null, ...extra });
  const conTareas = { dias: {}, tareas: {
    t1: t('Actividad 2', { limite: '2027-01-10' }), t2: t('Leer', { area: 'estudio', hecha: '2026-12-09' }),
    t3: t('Vieja', { hecha: '2026-12-03' }), t4: t('Posterior', { creada: '2026-12-20' })
  } };
  assert.ok(generarResumen(plan, conTareas, '2026-12-07', '2026-12-13', '').includes(
    '== Tareas ==\n· Actividad 2 [Máster] — pendiente desde el 1 dic · plazo 10 ene\n✓ Leer [Estudio] — hecha mié\n== '));
  ok('tareas: las hechas esa semana y las que siguen abiertas');
}

const vacio = generarResumen(plan, { dias: {} }, '2026-12-07', '2026-12-07', '');
assert.ok(vacio.includes('== Comidas saltadas o cambiadas ==\n(ninguna)'));
assert.ok(vacio.includes('media 7 días: — (semana anterior: —)'));
assert.ok(vacio.includes('media —'));
ok('sin datos: (ninguna), medias "—"');

// Cardio con entrenoHecho (sábado 12).
const cardio = (hecho) => generarResumen(plan,
  { dias: { '2026-12-12': hecho ? { entrenoHecho: true } : {} } }, '2026-12-07', '2026-12-12', '');
assert.ok(cardio(true).includes('Cardio Carrera continua 35 min · 5 km — sáb: hecho'));
assert.ok(cardio(false).includes('Cardio Carrera continua 35 min · 5 km — sáb: sin apuntar'));
assert.ok(cardio(true).includes('Entreno 1/4 sesiones'));
ok('cardio hecho con entrenoHecho cuenta como sesión hecha');

const sinEntreno = generarResumen(plan, { dias: {} }, '2026-12-08', '2026-12-08', '');
assert.ok(sinEntreno.includes('== Entreno ==\nObjetivo semanal: gimnasio 0/3 · carrera 0/1\n'));
assert.ok(generarResumen({ ...plan, semanas: [{ inicio: '2026-12-07', dias: { '2026-12-08': { comidas: [], entreno: null } } }] },
  { dias: {} }, '2026-12-07', '2026-12-08', '').includes('== Entreno ==\n(sin entreno esta semana)'));
ok('semana sin entreno todavía, y semana sin entreno en el plan');

const elegido = generarResumen(plan, { dias: { '2026-12-07': {
  sesion: { empezada: true, ejercicios: [{ ejercicio: 'press-banca', series: 3, reps: 8 }] },
  series: { 'press-banca': { objetivo: { series: 3, reps: 8, peso: 50 }, hechas: Array(3).fill({ kg: 50, reps: 8 }) } },
  cardio: [{ tipo: 'padel', minutos: 60 }] } } }, '2026-12-07', '2026-12-07', '');
assert.ok(elegido.includes('Press de banca — plan 3×8 @ 50 kg — lun: 50×8, 50×8, 50×8'));
assert.ok(elegido.includes('Cardio Pádel 60 min — lun: hecho'));
assert.ok(elegido.includes('gimnasio 1/3 · carrera 1/1 · mínimas 1'));
assert.ok(!elegido.includes('Sentadilla'));
ok('el resumen cuenta lo que se eligió y se hizo, no lo previsto');

// Ejercicio con el propio cuerpo (sin peso) y días de solo cardio sin «ejercicios».
{
  const p = structuredClone(plan);
  p.ejercicios.dominadas = { nombre: 'Dominadas', tipo: 'compuesto' };
  p.semanas[1].dias['2026-12-07'].entreno.ejercicios.push({ ejercicio: 'dominadas', series: 3, reps: 8 });
  p.semanas[1].dias['2026-12-08'].entreno = { nombre: 'Correr', cardio: [{ nombre: 'Carrera', minutos: 30 }] };
  p.semanas[1].dias['2026-12-12'].entreno.cardio = [{ nombre: 'Bici', km: '20' }]; // de una copia antigua sin validar
  const conSeries = { dias: { '2026-12-07': { series: { dominadas: { objetivo: { series: 3, reps: 8 }, hechas: [{ kg: 0, reps: 8 }, { kg: 0, reps: 7 }] } } } } };
  const ent = d => {
    const ls = generarResumen(p, d, '2026-12-07', '2026-12-13', '').split('\n');
    const i = ls.indexOf('== Entreno ==');
    return ls.slice(i + 1, ls.findIndex((l, k) => k > i && l.startsWith('== ')));
  };
  assert.ok(ent(conSeries).includes('Dominadas — plan 3×8 — lun: 0×8, 0×7'));
  assert.ok(ent({ dias: {} }).includes('Dominadas — plan 3×8 — lun: sin apuntar'));
  assert.ok(ent({ dias: {} }).includes('Cardio Carrera 30 min — mar: sin apuntar'));
  assert.ok(ent({ dias: {} }).includes('Cardio Bici — sáb: sin apuntar'));
  ok('ejercicio sin peso sale sin «@ kg»; cardio solo con minutos; km no numérico no rompe el resumen');
}

if (process.argv.includes('--mostrar')) console.log('\n' + r + '\n');
console.log(n + ' pruebas de resumen correctas');
