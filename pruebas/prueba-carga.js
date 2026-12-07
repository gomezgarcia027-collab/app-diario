/* Pruebas de la carga del plan (red, copia, ejemplo, contraseña). Uso: node pruebas/prueba-carga.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cifrarPlan } from '../js/cifrado.js';
import { crearAlmacen } from '../js/datos.js';
import { cargarPlan, introducirContraseña } from '../js/carga-plan.js';
import { sumarDias } from '../js/fechas.js';
import { estadoExamenes } from '../js/robots/examenes.js';
import { todosLosAvisos } from '../js/robots/index.js';
import { generarResumen } from '../js/resumen.js';
import { cumplimientoSemanas } from '../js/cumplimiento.js';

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

const ejemplo = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));
const ITER = 1000;
const planRed = { ...ejemplo, actualizado: '2026-12-06', notaEntrenador: 'plan de la red' };
const planNuevo = { ...ejemplo, actualizado: '2026-12-13', notaEntrenador: 'plan nuevo' };

// fetch falso: tabla de URL -> { status, cuerpo } o función que lanza
function crearFetch(tabla) {
  const llamadas = [];
  const f = async (url, opciones) => {
    llamadas.push({ url, opciones });
    const r = typeof tabla[url] === 'function' ? tabla[url]() : tabla[url];
    if (!r) return { ok: false, status: 404, json: async () => { throw new Error('sin cuerpo'); } };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: { get: k => (r.desdeCache && k.toLowerCase() === 'x-desde-cache' ? '1' : null) }, json: async () => r.cuerpo };
  };
  f.llamadas = llamadas;
  return f;
}
const SOBRE = 'plan/plan.cifrado.json';
const EJ = 'plan/ejemplo.json';
const conSobre = (sobre, extra = {}) => crearFetch({ [SOBRE]: { status: 200, cuerpo: sobre }, [EJ]: { status: 200, cuerpo: ejemplo }, ...extra });

const sobreA = await cifrarPlan(planRed, 'secreta', undefined, ITER);
const registro = { peso: 78.4, comidas: {}, series: {}, estudio: {}, habitos: {} };
const nuevoAlmacen = () => {
  const s = falso();
  const a = crearAlmacen(s);
  a.guardarDia('2026-12-07', registro);
  return a;
};
const registrosIntactos = a => assert.deepEqual(a.leerDia('2026-12-07'), registro);

// 1. Primera vez sin clave
{
  const a = nuevoAlmacen();
  const r = await cargarPlan({ fetch: conSobre(sobreA), almacen: a });
  assert.equal(r.pideContraseña, true);
  assert.equal(r.origen, 'ejemplo');
  assert.deepEqual(r.plan, ejemplo);
  assert.equal(a.leerAjuste('planCache'), null);
  registrosIntactos(a);
  ok('primera vez sin clave: pide contraseña y usa el plan de ejemplo');
}

// 2. Contraseña correcta, y luego carga desde la red
{
  const a = nuevoAlmacen();
  const f = conSobre(sobreA);
  a.guardarAjuste('usarEjemplo', true);
  const r = await introducirContraseña({ fetch: f, almacen: a }, 'secreta');
  assert.deepEqual(r, { ok: true });
  assert.equal(f.llamadas[0].url, SOBRE);
  assert.deepEqual(f.llamadas[0].opciones, { cache: 'no-store' });
  assert.equal(a.leerAjuste('clavePlan').sal, sobreA.sal);
  assert.ok(a.leerAjuste('clavePlan').claveB64);
  assert.equal(a.leerAjuste('usarEjemplo'), false);
  assert.equal(a.leerAjuste('planCache').notaEntrenador, 'plan de la red');
  const c = await cargarPlan({ fetch: f, almacen: a });
  assert.equal(c.origen, 'red');
  assert.equal(c.pideContraseña, false);
  assert.equal(c.plan.notaEntrenador, 'plan de la red');
  registrosIntactos(a);
  ok('introducirContraseña correcta guarda clave y caché; después origen «red»');
}

// 3. Se guardan las semanas en planesAnteriores y se mezclan
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const ant = a.leerAjuste('planesAnteriores');
  assert.deepEqual(Object.keys(ant).sort(), ejemplo.semanas.map(s => s.inicio).sort());
  const viejo = { ...ant, '2026-01-05': { inicio: '2026-01-05', dias: {} } };
  a.guardarAjuste('planesAnteriores', viejo);
  const modif = { ...planRed, semanas: planRed.semanas.map(s => ({ ...s, marca: 'nueva' })) };
  const sobreM = await cifrarPlan(modif, 'secreta', sobreA.sal, ITER);
  await cargarPlan({ fetch: conSobre(sobreM), almacen: a });
  const ant2 = a.leerAjuste('planesAnteriores');
  assert.ok(ant2['2026-01-05']);
  assert.equal(ant2[ejemplo.semanas[0].inicio].marca, 'nueva');
  ok('planesAnteriores se mezcla por inicio: conserva antiguas y las nuevas sobrescriben');
}

// 4. Contraseña incorrecta
{
  const a = nuevoAlmacen();
  const antes = JSON.stringify(a.exportar('2026-12-07'));
  const r = await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'mala');
  assert.deepEqual(r, { ok: false, error: 'Contraseña incorrecta' });
  assert.equal(a.leerAjuste('clavePlan'), null);
  assert.equal(a.leerAjuste('planCache'), null);
  assert.equal(JSON.stringify(a.exportar('2026-12-07')), antes);
  registrosIntactos(a);
  ok('contraseña incorrecta: ok false, mensaje exacto, nada guardado y registros intactos');
}

// 5. Sal nueva: pide contraseña y usa la caché anterior
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const clave = a.leerAjuste('clavePlan');
  const sobreB = await cifrarPlan(planNuevo, 'otra', undefined, ITER);
  assert.notEqual(sobreB.sal, sobreA.sal);
  const r = await cargarPlan({ fetch: conSobre(sobreB), almacen: a });
  assert.equal(r.pideContraseña, true);
  assert.equal(r.origen, 'copia');
  assert.equal(r.plan.notaEntrenador, 'plan de la red');
  assert.deepEqual(a.leerAjuste('clavePlan'), clave);
  assert.equal(a.leerAjuste('planCache').notaEntrenador, 'plan de la red');
  registrosIntactos(a);
  ok('sobre con sal nueva: pide contraseña, usa planCache anterior y conserva registros');
}

// 5b. Misma sal pero clave guardada que ya no descifra
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const sobreC = await cifrarPlan(planNuevo, 'cambiada', sobreA.sal, ITER);
  const r = await cargarPlan({ fetch: conSobre(sobreC), almacen: a });
  assert.equal(r.pideContraseña, true);
  assert.equal(r.origen, 'copia');
  assert.equal(r.plan.notaEntrenador, 'plan de la red');
  registrosIntactos(a);
  ok('misma sal pero clave que falla: pide contraseña y usa la copia');
}

// 6. Fallo de red
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const caido = async () => { throw new TypeError('Failed to fetch'); };
  const r = await cargarPlan({ fetch: caido, almacen: a });
  assert.equal(r.origen, 'copia');
  assert.equal(r.pideContraseña, false);
  assert.equal(r.plan.notaEntrenador, 'plan de la red');
  registrosIntactos(a);
  const b = nuevoAlmacen();
  const r2 = await cargarPlan({ fetch: async url => { if (url === SOBRE) throw new TypeError('x'); return { ok: true, status: 200, json: async () => ejemplo }; }, almacen: b });
  assert.equal(r2.origen, 'ejemplo');
  assert.equal(r2.pideContraseña, false);
  ok('fetch que lanza error: origen «copia» (o «ejemplo» sin caché)');
}

// 6b. Sin conexión con el service worker: el sobre viene de su caché (cabecera)
{
  const a = nuevoAlmacen();
  const f = crearFetch({ [SOBRE]: { status: 200, cuerpo: sobreA, desdeCache: true }, [EJ]: { status: 200, cuerpo: ejemplo } });
  const r0 = await introducirContraseña({ fetch: f, almacen: a }, 'secreta');
  assert.deepEqual(r0, { ok: true });
  const r = await cargarPlan({ fetch: f, almacen: a });
  assert.equal(r.origen, 'copia');
  assert.equal(r.pideContraseña, false);
  assert.equal(r.plan.notaEntrenador, 'plan de la red');
  const r2 = await cargarPlan({ fetch: conSobre(sobreA), almacen: a });
  assert.equal(r2.origen, 'red');
  registrosIntactos(a);
  ok('sobre servido desde la caché del service worker: plan descifrado con origen «copia»');
}

// 7. 404: aún no hay plan publicado
{
  const a = nuevoAlmacen();
  const f = crearFetch({ [EJ]: { status: 200, cuerpo: ejemplo } });
  const r = await cargarPlan({ fetch: f, almacen: a });
  assert.equal(r.origen, 'ejemplo');
  assert.equal(r.pideContraseña, false);
  assert.equal(r.error, undefined);
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const r2 = await cargarPlan({ fetch: f, almacen: a });
  assert.equal(r2.origen, 'copia');
  assert.equal(r2.pideContraseña, false);
  const r3 = await introducirContraseña({ fetch: f, almacen: a }, 'secreta');
  assert.equal(r3.ok, false);
  assert.ok(r3.error);
  registrosIntactos(a);
  ok('404 del plan cifrado no es error: copia o ejemplo sin pedir contraseña');
}

// 8. Plan descifrado inválido
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const sobreI = await cifrarPlan({ ...planNuevo, version: 99 }, 'secreta', sobreA.sal, ITER);
  const r = await cargarPlan({ fetch: conSobre(sobreI), almacen: a });
  assert.match(r.error, /^El plan recibido no es válido: /);
  assert.equal(r.origen, 'copia');
  assert.equal(r.plan.notaEntrenador, 'plan de la red');
  assert.equal(a.leerAjuste('planCache').notaEntrenador, 'plan de la red');
  const b = nuevoAlmacen();
  const r2 = await introducirContraseña({ fetch: conSobre(await cifrarPlan({ ...planNuevo, version: 99 }, 'secreta', undefined, ITER)), almacen: b }, 'secreta');
  assert.equal(r2.ok, false);
  assert.match(r2.error, /^El plan recibido no es válido: /);
  assert.equal(b.leerAjuste('clavePlan'), null);
  registrosIntactos(a); registrosIntactos(b);
  ok('plan descifrado inválido: error claro, la caché no se sobrescribe');
}

// 9. Los registros sobreviven a todos los caminos de fallo
{
  const a = nuevoAlmacen();
  const antes = JSON.stringify(a.instantanea().dias);
  const caido = async () => { throw new TypeError('x'); };
  const basura = crearFetch({ [SOBRE]: { status: 200, cuerpo: { cosa: 1 } }, [EJ]: { status: 200, cuerpo: ejemplo } });
  const error500 = crearFetch({ [SOBRE]: { status: 500, cuerpo: {} }, [EJ]: { status: 200, cuerpo: ejemplo } });
  const sobreB = await cifrarPlan(planNuevo, 'otra', undefined, ITER);
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  for (const f of [caido, basura, error500, conSobre(sobreB), conSobre(sobreA, { [EJ]: undefined })]) {
    await cargarPlan({ fetch: f, almacen: a });
    await introducirContraseña({ fetch: f, almacen: a }, 'mala');
    assert.equal(JSON.stringify(a.instantanea().dias), antes);
  }
  ok('los registros (datos.dias) sobreviven a todos los caminos de fallo');
}

// 10. Las semanas que el plan nuevo ya no trae siguen a la vista (historial); manda el plan actual
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta'); // semanas 30 nov y 7 dic
  const sinT1 = s => ({ ...s, dias: Object.fromEntries(Object.entries(s.dias).map(([f, d]) =>
    [f, { ...d, estudio: (d.estudio || []).filter(b => b.tema !== 'fis1-t1') }])) });
  const mover = (s, k) => ({ inicio: sumarDias(s.inicio, k),
    dias: Object.fromEntries(Object.entries(s.dias).map(([f, d]) => [sumarDias(f, k), d])) });
  const semana7 = { ...sinT1(ejemplo.semanas[1]), marca: 'actual' };
  const planSiguiente = { ...ejemplo, actualizado: '2026-12-12', semanas: [semana7, mover(sinT1(ejemplo.semanas[1]), 7)] };
  const sobreS = await cifrarPlan(planSiguiente, 'secreta', sobreA.sal, ITER);
  const r = await cargarPlan({ fetch: conSobre(sobreS), almacen: a });
  assert.equal(r.origen, 'red');
  assert.deepEqual(r.plan.semanas.map(s => s.inicio), ['2026-11-30', '2026-12-07', '2026-12-14']);
  assert.equal(r.plan.semanas[1].marca, 'actual');
  assert.equal(r.plan.actualizado, '2026-12-12');
  assert.deepEqual(a.leerAjuste('planCache').semanas.map(s => s.inicio), ['2026-12-07', '2026-12-14']);

  // Cinemática se completó en la semana del 30 nov, que el plan nuevo ya no trae.
  const datos = { dias: { '2026-11-30': { estudio: { e1: { hecho: true, minutos: 90 } } },
    '2026-12-01': { estudio: { e1: { hecho: true, minutos: 90 } } } }, resueltos: {}, ultimaCopia: '2026-12-15' };
  const t1 = plan => estadoExamenes(plan, datos, '2026-12-15')[0].temas[0];
  assert.deepEqual([t1(r.plan).estudiado, t1(r.plan).vencido], [true, false]);
  assert.ok(!todosLosAvisos(r.plan, datos, '2026-12-15').some(x => x.id === 'examen:tema:fis1-t1'));
  ok('un tema completado en una semana que el plan nuevo ya no trae sigue estudiado');

  // El lunes 14 se resume la semana del 7; el lunes 7 (con el plan nuevo ya publicado), la del 30 nov.
  const resumen = generarResumen(r.plan, datos, '2026-11-30', '2026-12-07', '');
  assert.match(resumen, /Comidas 0\/35 \(0 %\)/);
  assert.equal(cumplimientoSemanas(r.plan, datos, '2026-12-15', 3)[0].conPlan, true);

  // También la copia guardada (sin conexión) lleva el historial.
  const sinRed = await cargarPlan({ fetch: async () => { throw new TypeError('x'); }, almacen: a });
  assert.equal(sinRed.origen, 'copia');
  assert.deepEqual(sinRed.plan.semanas.map(s => s.inicio), ['2026-11-30', '2026-12-07', '2026-12-14']);
  ok('el resumen y el progreso de una semana pasada siguen teniendo su plan');

  // Una semana guardada posterior a la primera del plan actual no se cuela (el plan manda).
  a.guardarAjuste('planesAnteriores', { ...a.leerAjuste('planesAnteriores'), '2026-12-21': { inicio: '2026-12-21', dias: {} } });
  const r2 = await cargarPlan({ fetch: conSobre(sobreS), almacen: a });
  assert.deepEqual(r2.plan.semanas.map(s => s.inicio), ['2026-11-30', '2026-12-07', '2026-12-14']);
  // El plan de ejemplo nunca se mezcla.
  const b = nuevoAlmacen();
  b.guardarAjuste('planesAnteriores', a.leerAjuste('planesAnteriores'));
  const r3 = await cargarPlan({ fetch: crearFetch({ [EJ]: { status: 200, cuerpo: ejemplo } }), almacen: b });
  assert.equal(r3.origen, 'ejemplo');
  assert.deepEqual(r3.plan, ejemplo);
  ok('solo se añaden semanas anteriores al plan actual, y nunca al plan de ejemplo');
}

// 11. Sobre que no es un objeto (null, texto, lista) con la clave ya guardada
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  for (const cuerpo of [null, 'hola', [1, 2]]) {
    const r = await cargarPlan({ fetch: conSobre(cuerpo), almacen: a });
    assert.equal(r.origen, 'copia');
    assert.equal(r.plan.notaEntrenador, 'plan de la red');
    assert.equal(r.error, 'El plan descargado está dañado.');
    const r2 = await introducirContraseña({ fetch: conSobre(cuerpo), almacen: a }, 'secreta');
    assert.deepEqual(r2, { ok: false, error: 'El plan descargado está dañado.' });
  }
  registrosIntactos(a);
  ok('sobre null o que no es un objeto: copia guardada y error, sin excepción');
}

// 12. cargarPlan nunca lanza: móvil lleno al guardar la copia, o un fallo inesperado
{
  const a = nuevoAlmacen();
  await introducirContraseña({ fetch: conSobre(sobreA), almacen: a }, 'secreta');
  const sobreN = await cifrarPlan(planNuevo, 'secreta', sobreA.sal, ITER);
  const lleno = { ...a, guardarAjuste: () => { throw new Error('No se pudo guardar en el móvil (¿falta espacio?).'); } };
  const r = await cargarPlan({ fetch: conSobre(sobreN), almacen: lleno });
  assert.equal(r.origen, 'red');
  assert.equal(r.plan.notaEntrenador, 'plan nuevo');
  assert.match(r.error, /no se ha podido guardar.*falta espacio/);

  const roto = { ...a, leerAjuste: k => { if (k === 'clavePlan') throw new Error('almacén roto'); return a.leerAjuste(k); } };
  const r2 = await cargarPlan({ fetch: conSobre(sobreN), almacen: roto });
  assert.equal(r2.origen, 'copia');
  assert.equal(r2.plan.notaEntrenador, 'plan de la red');
  assert.match(r2.error, /almacén roto/);

  const vacio = { ...nuevoAlmacen(), leerAjuste: () => { throw new Error('nada'); } };
  const r3 = await cargarPlan({ fetch: conSobre(sobreN), almacen: vacio });
  assert.equal(r3.plan, null);
  assert.match(r3.error, /nada/);
  registrosIntactos(a);
  ok('cargarPlan nunca lanza: con el móvil lleno usa el plan nuevo y avisa; si algo falla, copia o null con error');
}

console.log(n + ' pruebas correctas');
