/* Pruebas del reloj de la app y del registro del service worker. Uso: node pruebas/prueba-entorno.js */
import assert from 'node:assert/strict';
import {
  relojDe, usarServiceWorker, hayQueRepintar, hayQueRecargarPlan, cambioLaCarga, escribiendoEn, trasDescargarCalendario
} from '../js/entorno.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const ahora = new Date(2026, 11, 7, 0, 30);

assert.deepEqual(relojDe('https://ejemplo.github.io/diario/', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('sin simulación: fecha y hora locales (a las 0:30 sigue siendo el día 7)');
assert.deepEqual(relojDe('http://localhost:8080/?hoy=2026-12-08', ahora), { hoy: '2026-12-08', ahora: '2026-12-08T00:30' });
assert.deepEqual(relojDe('http://127.0.0.1:8080/?hoy=2026-12-08#entreno', ahora), { hoy: '2026-12-08', ahora: '2026-12-08T00:30' });
ok('?hoy= simula el día en localhost, con la hora actual');
assert.deepEqual(relojDe('https://ejemplo.github.io/diario/?hoy=2026-12-08', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('?hoy= no hace nada fuera de localhost');
assert.deepEqual(relojDe('http://localhost:8080/?hoy=2026-02-30', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
assert.deepEqual(relojDe('http://localhost:8080/?hoy=mañana', ahora), { hoy: '2026-12-07', ahora: '2026-12-07T00:30' });
ok('?hoy= con una fecha imposible se ignora');

assert.equal(usarServiceWorker('https://ejemplo.github.io/diario/'), true);
assert.equal(usarServiceWorker('http://localhost:8080/'), false);
assert.equal(usarServiceWorker('http://127.0.0.1:8080/'), false);
assert.equal(usarServiceWorker('http://localhost:8080/?sw=1'), true);
ok('el service worker no se registra en localhost salvo con ?sw=1');

const lunes = { hoy: '2026-12-07', ahora: '2026-12-07T22:00' };
assert.equal(hayQueRepintar(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:40' }, {}), false);
ok('volver a la app el mismo día no repinta (no se pierde lo que se estaba escribiendo)');
assert.equal(hayQueRepintar(lunes, { hoy: '2026-12-08', ahora: '2026-12-08T00:05' }, {}), true);
ok('volver otro día repinta');
const resueltos = { a: { estado: 'manana', hasta: '2026-12-08T07:00' }, b: { estado: 'hecho' } };
const martes = { hoy: '2026-12-08', ahora: '2026-12-08T06:30' };
assert.equal(hayQueRepintar(martes, { hoy: '2026-12-08', ahora: '2026-12-08T07:00' }, resueltos), true);
assert.equal(hayQueRepintar(martes, { hoy: '2026-12-08', ahora: '2026-12-08T06:59' }, resueltos), false);
assert.equal(hayQueRepintar({ hoy: '2026-12-08', ahora: '2026-12-08T07:30' }, { hoy: '2026-12-08', ahora: '2026-12-08T09:00' }, resueltos), false);
ok('repinta si entretanto ha vencido un «Mañana» (las 7:00)');

// Al volver a la app, en «Hoy»: repinta si pasaron 5 minutos desde el último pintado
const MINUTO = 60 * 1000;
const mismoDia = { hoy: '2026-12-07', ahora: '2026-12-07T22:40' };
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta: 'hoy', msDesdePintado: 4 * MINUTO + 59000 }), false);
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta: 'hoy', msDesdePintado: 5 * MINUTO }), true);
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta: 'hoy', msDesdePintado: 3 * 60 * MINUTO }), true);
ok('en Hoy se repinta al volver si pasaron 5 minutos desde el último pintado (ahora / siguiente al día)');
for (const ruta of ['semana', 'compra', 'entreno', 'estudios', 'ajustes', 'temporizador', 'contraseña', null]) {
  assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta, msDesdePintado: 60 * MINUTO }), false, String(ruta));
}
ok('en el resto de pantallas el tiempo solo no repinta');
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta: 'temporizador', vencido: true }), true);
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ruta: 'hoy', msDesdePintado: 0, vencido: true }), true);
ok('si se completó un temporizador entretanto, se repinta');
const escribiendo = { escribiendo: true };
assert.equal(hayQueRepintar(lunes, { hoy: '2026-12-08', ahora: '2026-12-08T00:05' }, {}, { ...escribiendo, ruta: 'hoy' }), false);
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ...escribiendo, ruta: 'hoy', msDesdePintado: 60 * MINUTO }), false);
assert.equal(hayQueRepintar(lunes, mismoDia, {}, { ...escribiendo, vencido: true }), false);
assert.equal(hayQueRepintar(martes, { hoy: '2026-12-08', ahora: '2026-12-08T07:00' }, resueltos, escribiendo), false);
ok('con un campo enfocado nunca se repinta (ni por día, ni por tiempo, ni por temporizador o «Mañana»)');

// ¿Se está escribiendo en la pantalla?
const nodo = (etiqueta, dentro = true) => ({
  etiqueta, dentro, matches: sel => sel.split(',').map(x => x.trim()).includes(etiqueta)
});
const pantalla = { contains: n => n === pantalla || !!n?.dentro };
assert.equal(escribiendoEn(pantalla, nodo('input')), true);
assert.equal(escribiendoEn(pantalla, nodo('textarea')), true);
assert.equal(escribiendoEn(pantalla, nodo('select')), true);
assert.equal(escribiendoEn(pantalla, nodo('button')), false);
assert.equal(escribiendoEn(pantalla, nodo('input', false)), false);
assert.equal(escribiendoEn(pantalla, null), false);
assert.equal(escribiendoEn(pantalla, pantalla), false);
ok('escribiendoEn: solo cuenta un input, textarea o select con el foco dentro de la pantalla');

// Tras descargar el calendario en segundo plano
const enlace = 'https://script.google.com/macros/s/x/exec?clave=a';
const ev = (id, inicio) => ({ id, calendario: 'Calendario A', color: '#00f', titulo: 'Clase', inicio, fin: inicio, todoElDia: false });
const copiaVieja = { descargado: 1, eventos: [ev('1', '2026-12-07T10:00')] };
const copiaIgual = { descargado: 2, eventos: [ev('1', '2026-12-07T10:00')] };
const copiaNueva = { descargado: 2, eventos: [ev('1', '2026-12-07T10:00'), ev('2', '2026-12-07T16:00')] };
const tras = o => trasDescargarCalendario({ enlace, enlaceActual: enlace, antes: copiaVieja, copia: copiaNueva, ruta: 'hoy', ...o });
assert.deepEqual(tras({}), { guardar: true, repintar: true });
assert.deepEqual(tras({ ruta: 'semana' }), { guardar: true, repintar: true });
ok('con eventos nuevos, en Hoy o Semana, se guarda y se repinta');
assert.deepEqual(tras({ copia: copiaIgual }), { guardar: true, repintar: false });
ok('si los eventos no cambiaron se guarda (renueva la hora) pero no se repinta');
assert.deepEqual(tras({ antes: null }), { guardar: true, repintar: true });
assert.deepEqual(tras({ antes: null, copia: { descargado: 2, eventos: [] } }), { guardar: true, repintar: true });
ok('la primera copia repinta');
for (const ruta of ['compra', 'entreno', 'ajustes', 'temporizador', 'contraseña', null]) {
  assert.deepEqual(tras({ ruta }), { guardar: true, repintar: false }, String(ruta));
}
ok('fuera de Hoy y Semana se guarda sin repintar');
assert.deepEqual(tras({ escribiendo: true }), { guardar: true, repintar: false });
ok('con un campo enfocado se guarda sin repintar (no se borra lo escrito)');
assert.deepEqual(tras({ enlaceActual: null }), { guardar: false, repintar: false });
assert.deepEqual(tras({ enlaceActual: enlace + 'b' }), { guardar: false, repintar: false });
ok('si entretanto se pulsó «Quitar» o se cambió el enlace, la descarga se descarta');
assert.deepEqual(tras({ copia: undefined }), { guardar: false, repintar: false });
ok('una descarga fallida no guarda ni repinta');

// Al volver a la app: se busca plan nuevo si cambió el día o pasó más de media hora
const MIN = 60 * 1000;
const t0 = Date.UTC(2026, 11, 12, 10, 0);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:20' }, t0, t0 + 20 * MIN), false);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:31' }, t0, t0 + 30 * MIN), false);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-07', ahora: '2026-12-07T22:31' }, t0, t0 + 31 * MIN), true);
assert.equal(hayQueRecargarPlan(lunes, { hoy: '2026-12-08', ahora: '2026-12-08T00:05' }, t0, t0 + 5 * MIN), true);
ok('al volver se busca el plan si cambió el día o pasó más de media hora desde la última carga');

const carga = (actualizado, origen, pideContraseña = false) => ({ plan: actualizado ? { actualizado } : null, origen, pideContraseña });
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-05', 'red')), false);
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-12', 'red')), true);
assert.equal(cambioLaCarga(carga('2026-12-05', 'red'), carga('2026-12-05', 'copia')), true);
assert.equal(cambioLaCarga(carga('2026-12-05', 'copia'), carga('2026-12-05', 'copia', true)), true);
assert.equal(cambioLaCarga(carga(null, 'ejemplo'), carga('2026-12-05', 'red')), true);
assert.equal(cambioLaCarga(null, carga('2026-12-05', 'red')), true);
ok('tras recargar solo se repinta si llegó otro plan, cambió el origen o ahora pide la contraseña');

console.log(n + ' pruebas de entorno correctas');
