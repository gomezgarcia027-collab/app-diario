/* Pruebas del almacén de registros y la copia de seguridad. Uso: node pruebas/prueba-datos.js */
import assert from 'node:assert/strict';
import { crearAlmacen, leerNumero } from '../js/datos.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const falso = () => {
  const m = new Map();
  return {
    m,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
  };
};
const volcado = s => JSON.stringify([...s.m.entries()].sort());

// leerNumero (Review Focus 2)
assert.equal(leerNumero('78,4'), 78.4);
assert.equal(leerNumero('78.4'), 78.4);
assert.equal(leerNumero(' 80 '), 80);
assert.equal(leerNumero(''), null);
assert.equal(leerNumero('abc'), null);
assert.equal(leerNumero('7,8,1'), null);
assert.equal(leerNumero(null), null);
ok('leerNumero: coma y punto decimales, espacios, y null si no es número');

// Forma vacía
const vacio = { dias: {}, temasEstudiados: {}, ajustesEntreno: {}, resueltos: {}, compraTachada: {}, ejerciciosPropios: {}, tareas: {}, ultimaCopia: null };
{
  const s = falso();
  const a = crearAlmacen(s);
  assert.deepEqual(a.instantanea(), vacio);
  assert.deepEqual(a.leerDia('2026-12-07'), { comidas: {}, series: {}, estudio: {}, habitos: {} });
  assert.equal(a.instantanea().dias['2026-12-07'], undefined);
  assert.equal(s.m.size, 0);
  ok('almacén nuevo: forma vacía completa; leerDia no crea el día');
}

// Ida y vuelta
{
  const s = falso();
  const a = crearAlmacen(s);
  const reg = { peso: 78.4, comidas: { d1: { estado: 'hecha' } }, series: {}, estudio: {}, habitos: { agua: 2 } };
  a.guardarDia('2026-12-07', reg);
  assert.deepEqual(a.leerDia('2026-12-07'), reg);
  assert.deepEqual(crearAlmacen(s).leerDia('2026-12-07'), reg);
  assert.ok(a.instantanea().dias['2026-12-07']);
  for (const k of s.m.keys()) assert.ok(k.startsWith('diario:'));
  ok('guardarDia + leerDia hacen la ida y vuelta y persisten bajo diario:');
}

// instantanea es una copia
{
  const a = crearAlmacen(falso());
  a.guardarDia('2026-12-07', { peso: 80, comidas: {}, series: {}, estudio: {}, habitos: {} });
  const i = a.instantanea();
  i.dias['2026-12-07'].peso = 1;
  i.resueltos.x = { estado: 'hecho' };
  assert.equal(a.instantanea().dias['2026-12-07'].peso, 80);
  assert.deepEqual(a.instantanea().resueltos, {});
  ok('instantanea devuelve una copia');
}

// actualizar + alCambiar
{
  const s = falso();
  const a = crearAlmacen(s);
  let llamadas = 0;
  a.alCambiar(() => { llamadas++; });
  a.actualizar(d => { d.temasEstudiados.t1 = true; });
  assert.equal(llamadas, 1);
  assert.deepEqual(crearAlmacen(s).instantanea().temasEstudiados, { t1: true });
  a.guardarDia('2026-12-08', { comidas: {}, series: {}, estudio: {}, habitos: {} });
  assert.equal(llamadas, 2);
  ok('actualizar guarda y alCambiar se llama');
}

// Ajustes
{
  const a = crearAlmacen(falso());
  assert.equal(a.leerAjuste('sal'), null);
  a.guardarAjuste('sal', 'abc');
  a.guardarAjuste('planesAnteriores', [1, 2]);
  assert.equal(a.leerAjuste('sal'), 'abc');
  assert.deepEqual(a.leerAjuste('planesAnteriores'), [1, 2]);
  ok('leerAjuste / guardarAjuste');
}

// Exportar + importar
{
  const s1 = falso();
  const a = crearAlmacen(s1);
  a.guardarDia('2026-12-07', { peso: 78.4, comidas: {}, series: {}, estudio: {}, habitos: {} });
  a.actualizar(d => { d.temasEstudiados.t1 = true; d.resueltos.av = { estado: 'hecho' }; });
  a.guardarAjuste('sal', 'SAL1');
  a.guardarAjuste('planCache', { version: 1 });
  a.guardarAjuste('clavePlan', 'SECRETA');
  a.guardarAjuste('claveClaude', 'sk-ant-SECRETA2');
  a.guardarAjuste('dictadoPendiente', 'TEXTO SIN ORGANIZAR');
  a.guardarAjuste('calendarioEnlace', 'https://ENLACE_SECRETO');
  a.guardarAjuste('calendarioCopia', { eventos: ['COPIA_SECRETA'] });
  a.guardarAjuste('temporizador', { fecha: 'TEMP_LOCAL', bloque: 'e1', minutos: 30 });
  const texto = a.exportar('2026-12-10');
  const c = JSON.parse(texto);
  assert.equal(c.formato, 'app-diario-copia');
  assert.equal(c.version, 1);
  assert.equal(c.exportado, '2026-12-10');
  assert.equal(a.instantanea().ultimaCopia, '2026-12-10');
  assert.equal(crearAlmacen(s1).instantanea().ultimaCopia, '2026-12-10');
  ok('exportar da el formato esperado y fija ultimaCopia');

  assert.ok(!texto.includes('SECRETA'));
  assert.equal(c.ajustes.clavePlan, undefined);
  assert.equal(c.ajustes.sal, 'SAL1');
  assert.ok(!texto.includes('SECRETA') && !texto.includes('SIN ORGANIZAR'));
  ok('exportar NO incluye clavePlan, la clave de Claude ni el dictado a medias');

  assert.ok(!texto.includes('ENLACE_SECRETO') && !texto.includes('COPIA_SECRETA'));
  assert.equal(c.ajustes.calendarioEnlace, undefined);
  assert.equal(c.ajustes.calendarioCopia, undefined);
  ok('exportar NO incluye calendarioEnlace ni calendarioCopia');

  assert.ok(!texto.includes('TEMP_LOCAL'));
  assert.equal(c.ajustes.temporizador, undefined);
  ok('exportar NO incluye el temporizador');

  const b = crearAlmacen(falso());
  b.guardarAjuste('temporizador', { fecha: 'MIO', bloque: 'e2', minutos: 10 });
  b.guardarAjuste('clavePlan', 'LOCAL');
  b.guardarAjuste('calendarioEnlace', 'ENLACE_LOCAL');
  b.guardarAjuste('calendarioCopia', { local: 1 });
  b.guardarAjuste('viejo', 'x');
  assert.deepEqual(b.importar(texto), { ok: true });
  assert.deepEqual(b.instantanea(), a.instantanea());
  assert.equal(b.leerAjuste('sal'), 'SAL1');
  assert.deepEqual(b.leerAjuste('planCache'), { version: 1 });
  assert.equal(b.leerAjuste('viejo'), null);
  ok('importar en otro almacén reproduce instantanea y ajustes (sustituye)');

  assert.equal(b.leerAjuste('clavePlan'), 'LOCAL');
  const mala = JSON.parse(texto);
  mala.ajustes.clavePlan = 'DEL_ARCHIVO';
  assert.equal(b.importar(JSON.stringify(mala)).ok, true);
  assert.equal(b.leerAjuste('clavePlan'), 'LOCAL');
  ok('importar ignora clavePlan del archivo y conserva la actual');

  assert.equal(b.leerAjuste('calendarioEnlace'), 'ENLACE_LOCAL');
  assert.deepEqual(b.leerAjuste('calendarioCopia'), { local: 1 });
  const mala2 = JSON.parse(texto);
  mala2.ajustes.calendarioEnlace = 'DEL_ARCHIVO';
  mala2.ajustes.calendarioCopia = { archivo: 1 };
  assert.equal(b.importar(JSON.stringify(mala2)).ok, true);
  assert.equal(b.leerAjuste('calendarioEnlace'), 'ENLACE_LOCAL');
  assert.deepEqual(b.leerAjuste('calendarioCopia'), { local: 1 });
  ok('importar ignora calendarioEnlace y calendarioCopia del archivo y conserva los actuales');

  assert.deepEqual(b.leerAjuste('temporizador'), { fecha: 'MIO', bloque: 'e2', minutos: 10 });
  mala2.ajustes.temporizador = { fecha: 'DEL_ARCHIVO', bloque: 'x', minutos: 1 };
  assert.equal(b.importar(JSON.stringify(mala2)).ok, true);
  assert.deepEqual(b.leerAjuste('temporizador'), { fecha: 'MIO', bloque: 'e2', minutos: 10 });
  ok('importar ignora el temporizador del archivo y conserva el local');

  let avisos = 0;
  b.alCambiar(() => { avisos++; });
  b.importar(texto);
  assert.equal(avisos, 1);
  ok('importar dispara alCambiar');
}

// Copias rechazadas (Review Focus 5)
{
  const s = falso();
  const a = crearAlmacen(s);
  a.guardarDia('2026-12-07', { peso: 70, comidas: {}, series: {}, estudio: {}, habitos: {} });
  a.guardarAjuste('sal', 'S');
  const antes = volcado(s);
  const buena = JSON.parse(crearAlmacen(falso()).exportar('2026-12-10'));
  let disparos = 0;
  a.alCambiar(() => { disparos++; });
  const rechaza = (texto, trozo) => {
    const r = a.importar(texto);
    assert.equal(r.ok, false);
    if (trozo) assert.ok(r.error.includes(trozo), r.error);
    assert.equal(volcado(s), antes);
  };
  rechaza('esto no es json', 'no es una copia');
  rechaza('null', 'no es una copia');
  rechaza('[1]', 'no es una copia');
  rechaza(JSON.stringify({ ...buena, formato: 'otra-cosa' }));
  rechaza(JSON.stringify({ ...buena, version: 2 }), 'versión');
  rechaza(JSON.stringify({ ...buena, datos: null }));
  rechaza(JSON.stringify({ ...buena, datos: { ...buena.datos, dias: [] } }));
  rechaza(JSON.stringify({ ...buena, datos: { ...buena.datos, dias: { '2026-12-07': 5 } } }));
  rechaza(JSON.stringify({ ...buena, datos: { ...buena.datos, ultimaCopia: 7 } }));
  rechaza(JSON.stringify({ ...buena, ajustes: [] }));
  assert.equal(disparos, 0);
  ok('copias corruptas, de otro formato o de otra versión se rechazan sin tocar nada');
}

// Fallo de escritura: error en español, sin tragárselo
{
  const s = falso();
  const a = crearAlmacen(s);
  s.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => a.guardarDia('2026-12-07', { comidas: {}, series: {}, estudio: {}, habitos: {} }), /No se pudo guardar/);
  assert.throws(() => a.guardarAjuste('sal', 'x'), /No se pudo guardar/);
  ok('fallos de escritura lanzan Error en español');
}

// Importación atómica ante fallo de escritura a medias
{
  const s = falso();
  const a = crearAlmacen(s);
  a.guardarDia('2026-12-07', { peso: 70, comidas: {}, series: {}, estudio: {}, habitos: {} });
  a.guardarAjuste('sal', 'S');
  const texto = crearAlmacen(falso()).exportar('2026-12-10');
  const antes = volcado(s);
  const orig = s.setItem;
  let k = 0;
  s.setItem = (c, v) => { if (++k === 2) throw new Error('cuota'); orig(c, v); };
  const r = a.importar(JSON.stringify({ ...JSON.parse(texto), ajustes: { sal: 'N', otro: 'y' } }));
  s.setItem = orig;
  assert.equal(r.ok, false);
  assert.equal(volcado(s), antes);
  ok('importar es todo o nada también si falla la escritura');
}

{
  const a = crearAlmacen(falso()), b = crearAlmacen(falso());
  a.actualizar(d => {
    d.tareas.t1 = { nombre: 'Actividad 2', area: 'master', creada: '2026-12-26', dia: null, limite: null, hecha: null };
    d.ejerciciosPropios['propio-x'] = { nombre: 'X', grupo: 'core' };
    d.dias['2026-12-26'] = { sesion: { empezada: true, ejercicios: [{ ejercicio: 'propio-x', series: 3, reps: 8 }] }, cardio: [{ tipo: 'rodaje', minutos: 30 }], enfermo: true };
  });
  const texto = a.exportar('2026-12-26');
  assert.deepEqual(b.importar(texto), { ok: true });
  assert.deepEqual(b.instantanea().dias['2026-12-26'].cardio, [{ tipo: 'rodaje', minutos: 30 }]);
  assert.equal(b.instantanea().ejerciciosPropios['propio-x'].nombre, 'X');
  assert.equal(b.instantanea().tareas.t1.nombre, 'Actividad 2');
  const vieja = JSON.parse(texto);
  delete vieja.datos.tareas;
  delete vieja.datos.ejerciciosPropios;
  assert.deepEqual(b.importar(JSON.stringify(vieja)), { ok: true });
  assert.deepEqual([b.instantanea().ejerciciosPropios, b.instantanea().tareas], [{}, {}]);
  vieja.datos.ejerciciosPropios = [];
  assert.equal(b.importar(JSON.stringify(vieja)).ok, false);
  ok('sesión, actividades, tareas y ejercicios propios van en la copia; una copia antigua sin ellos también vale');
}

console.log(`${n} comprobaciones correctas`);
