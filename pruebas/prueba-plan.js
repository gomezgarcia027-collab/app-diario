/* Pruebas del plan (validación, semanas, peso objetivo). Uso: node pruebas/prueba-plan.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarPlan, diaDelPlan, semanaSiguiente, pesoObjetivoEfectivo } from '../js/plan.js';
import { sumarDias, lunesDe, nombreDia } from '../js/fechas.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const ejemplo = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));
const copia = () => structuredClone(ejemplo);
const primerDia = p => Object.values(p.semanas[0].dias)[0];
const errores = p => validarPlan(p).errores;

// --- validarPlan
const r = validarPlan(ejemplo);
assert.deepEqual(r.errores, []);
assert.equal(r.ok, true);
ok('el plan de ejemplo es válido');

let p = copia(); p.version = 2;
assert.ok(errores(p).some(e => e.includes('versión')));
ok('versión distinta de 1 da error');

p = copia(); p.semanas[0].inicio = '2026-12-01';
assert.ok(errores(p).some(e => e.includes('lunes')));
ok('semana que no empieza en lunes da error');

p = copia(); primerDia(p).comidas[0].ingredientes[0].unidad = 'taza';
const nombreComida = primerDia(p).comidas[0].nombre;
assert.ok(errores(p).some(e => e.includes('taza') && e.includes(nombreComida)));
ok('unidad no válida nombra la comida');

p = copia(); Object.values(p.semanas[0].dias).find(d => d.entreno).entreno.ejercicios[0].ejercicio = 'inexistente-x';
assert.ok(errores(p).some(e => e.includes('inexistente-x')));
ok('ejercicio fuera de plan.ejercicios da error con su clave');

p = copia(); Object.values(p.semanas[0].dias).find(d => d.estudio.length).estudio[0].tema = 'no-existe-t9';
assert.ok(errores(p).some(e => e.includes('no-existe-t9')));
ok('tema de estudio inexistente da error');

p = copia(); { const c = primerDia(p).comidas; c[1].id = c[0].id; }
assert.ok(errores(p).some(e => e.includes('repetid')));
ok('ids de comida repetidos en un día dan error');

p = copia(); p.version = 2; p.semanas[0].inicio = '2026-12-01'; primerDia(p).comidas[0].ingredientes[0].unidad = 'taza';
assert.ok(errores(p).length >= 3);
ok('se acumulan todos los errores');

p = copia(); primerDia(p).comidas[0].ingredientes[0].nombre = 'ingrediente fuera de catálogo';
assert.equal(validarPlan(p).ok, true);
ok('un ingrediente fuera del catálogo no invalida el plan');

assert.equal(validarPlan(null).ok, false);
assert.equal(validarPlan({}).ok, false);
ok('entradas vacías no lanzan excepción');

// --- diaDelPlan
const primera = ejemplo.semanas[0].inicio;
const ultima = ejemplo.semanas[ejemplo.semanas.length - 1].inicio;
let d = diaDelPlan(ejemplo, primera);
assert.equal(d.repetida, false);
assert.equal(d.semanaInicio, primera);
assert.equal(d.dia, ejemplo.semanas[0].dias[primera]);
ok('día de la primera semana, sin repetir');

const lejos = sumarDias(ultima, 21 + 2); // miércoles, 3 semanas después
d = diaDelPlan(ejemplo, lejos);
assert.equal(d.repetida, true);
assert.equal(d.semanaInicio, ultima);
assert.equal(d.dia, ejemplo.semanas[ejemplo.semanas.length - 1].dias[sumarDias(ultima, 2)]);
assert.equal(nombreDia(sumarDias(ultima, 2)), nombreDia(lejos));
ok('pasadas las semanas se repite el mismo día de la última');

assert.equal(diaDelPlan(ejemplo, sumarDias(primera, -1)), null);
ok('fecha anterior al plan da null');

// --- semanaSiguiente
const s = semanaSiguiente(ejemplo, primera);
assert.equal(s.inicio, sumarDias(lunesDe(primera), 7));
assert.equal(semanaSiguiente(ejemplo, sumarDias(primera, 3)).inicio, ejemplo.semanas[1].inicio);
assert.equal(semanaSiguiente(ejemplo, ultima), null);
ok('semanaSiguiente devuelve la siguiente o null');

// --- pesoObjetivoEfectivo
const ej = { ejercicio: 'sentadilla', series: 4, reps: 8, peso: 60 };
const base = { actualizado: '2026-12-05' };
assert.equal(pesoObjetivoEfectivo(base, ej, { sentadilla: { peso: 62.5, fecha: '2026-12-05' } }), 62.5);
assert.equal(pesoObjetivoEfectivo(base, ej, { sentadilla: { peso: 65, fecha: '2026-12-09' } }), 65);
ok('ajuste de fecha igual o posterior al plan gana');
assert.equal(pesoObjetivoEfectivo(base, ej, { sentadilla: { peso: 57.5, fecha: '2026-12-04' } }), 60);
ok('ajuste anterior al plan se ignora');
assert.equal(pesoObjetivoEfectivo(base, ej, {}), 60);
assert.equal(pesoObjetivoEfectivo(base, ej, undefined), 60);
ok('sin ajuste usa el peso del plan');

console.log(n + ' pruebas del plan correctas');
