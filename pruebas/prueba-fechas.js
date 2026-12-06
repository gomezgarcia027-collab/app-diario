/* Pruebas de las fechas locales (AAAA-MM-DD). Uso: node pruebas/prueba-fechas.js */
import assert from 'node:assert/strict';
import { hoyISO, ahoraLocal, sumarDias, lunesDe, diasEntre, nombreDia, fechaLarga } from '../js/fechas.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

assert.equal(hoyISO(new Date(2026, 11, 7, 0, 30)), '2026-12-07');
ok('hoyISO a las 0:30 locales sigue siendo el 7');
assert.equal(ahoraLocal(new Date(2026, 11, 7, 0, 30)), '2026-12-07T00:30');
ok('ahoraLocal da fecha y hora locales');
assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
ok('sumarDias cruza el año');
assert.equal(sumarDias('2027-03-28', 1), '2027-03-29');
ok('sumarDias con cambio de hora');
assert.equal(sumarDias('2026-12-07', -7), '2026-11-30');
ok('sumarDias con negativos');
assert.equal(lunesDe('2026-12-13'), '2026-12-07');
assert.equal(lunesDe('2026-12-07'), '2026-12-07');
ok('lunesDe (domingo y lunes)');
assert.equal(diasEntre('2026-12-07', '2027-01-20'), 44);
assert.equal(diasEntre('2027-03-27', '2027-03-29'), 2);
ok('diasEntre (también a través del cambio de hora)');
assert.equal(nombreDia('2026-12-07'), 'lunes');
assert.equal(nombreDia('2026-12-13'), 'domingo');
ok('nombreDia');
assert.equal(fechaLarga('2026-12-07'), 'lunes 7 de diciembre');
ok('fechaLarga');

console.log(n + ' pruebas de fechas correctas');
