/* Pruebas del plan (validación, semanas, peso objetivo). Uso: node pruebas/prueba-plan.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarPlan, esHora, diaDelPlan, semanaSiguiente, pesoObjetivoEfectivo, ajusteAceptado } from '../js/plan.js';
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

// Ejercicios, cardio, hábitos y exámenes: lo que la app necesita para no romperse.
const diaEntreno = p => Object.values(p.semanas[0].dias).find(d => d.entreno && d.entreno.ejercicios.length);
const conEjercicio = cambio => { const q = copia(); cambio(diaEntreno(q).entreno.ejercicios[0]); return q; };
for (const [cambio, texto] of [
  [e => { delete e.series; }, 'series'],
  [e => { e.series = 0; }, 'series'],
  [e => { e.series = '4'; }, 'series'],
  [e => { delete e.reps; }, 'repeticiones'],
  [e => { e.reps = 2.5; }, 'repeticiones'],
  [e => { e.peso = -5; }, 'peso'],
  [e => { e.peso = '60'; }, 'peso'],
  [e => { e.descanso = 'dos minutos'; }, 'descanso']
]) {
  const q = conEjercicio(cambio);
  assert.equal(validarPlan(q).ok, false, texto);
  assert.ok(errores(q).some(e => e.includes(texto) && e.includes('sentadilla')), texto);
}
ok('series y repeticiones enteras mayores que cero; peso y descanso numéricos si están');

p = conEjercicio(e => { delete e.peso; delete e.descanso; delete e.nota; });
assert.deepEqual(errores(p), []);
p = conEjercicio(e => { e.peso = 0; });
assert.deepEqual(errores(p), []);
ok('un ejercicio sin peso (con el propio cuerpo) o con peso 0 es válido');

const diaCardio = p => Object.values(p.semanas[0].dias).find(d => d.entreno && d.entreno.cardio.length);
for (const [cambio, texto] of [
  [c => { c.km = '5'; }, 'km'],
  [c => { c.minutos = 'media hora'; }, 'minutos'],
  [c => { delete c.nombre; }, 'nombre']
]) {
  const q = copia(); cambio(diaCardio(q).entreno.cardio[0]);
  assert.ok(errores(q).some(e => e.includes('cardio') && e.includes(texto)), texto);
}
p = copia(); diaCardio(p).entreno.cardio = { nombre: 'Correr' };
assert.ok(errores(p).some(e => e.includes('cardio') && e.includes('lista')));
p = copia(); diaEntreno(p).entreno.ejercicios = 'sentadilla';
assert.ok(errores(p).some(e => e.includes('ejercicios') && e.includes('lista')));
p = copia(); delete diaCardio(p).entreno.cardio[0].km;
assert.deepEqual(errores(p), []);
ok('cardio con nombre, minutos y km numéricos; ejercicios y cardio son listas');

p = copia(); delete p.habitos[0].nombre;
assert.ok(errores(p).some(e => e.includes('agua') && e.includes('nombre')));
p = copia(); delete p.examenes[0].asignatura;
assert.ok(errores(p).some(e => e.includes('fis1') && e.includes('asignatura')));
ok('hábito sin nombre y examen sin asignatura dan error');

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

// --- pesoObjetivoEfectivo y ajusteAceptado
const ej = { ejercicio: 'sentadilla', series: 4, reps: 8, peso: 60 };
const base = { actualizado: '2026-12-05' };
const aceptado = ajusteAceptado(base, 62.5, '2026-12-08');
assert.deepEqual(aceptado, { peso: 62.5, fecha: '2026-12-08', plan: '2026-12-05' });
assert.equal(pesoObjetivoEfectivo(base, ej, { sentadilla: aceptado }), 62.5);
ok('el peso aceptado vale mientras siga el plan con el que se aceptó');
const nuevo = { actualizado: '2026-12-12' };
assert.equal(pesoObjetivoEfectivo({ ...nuevo }, { ...ej, peso: 65 }, { sentadilla: aceptado }), 65);
// Aceptado y publicado el mismo día: manda el plan nuevo.
const mismoDia = ajusteAceptado(base, 62.5, '2026-12-12');
assert.equal(pesoObjetivoEfectivo(nuevo, { ...ej, peso: 57.5 }, { sentadilla: mismoDia }), 57.5);
ok('con un plan publicado después (aunque sea el mismo día) manda el peso del plan nuevo');
assert.equal(pesoObjetivoEfectivo(base, ej, { sentadilla: { peso: 65, fecha: '2026-12-09' } }), 60);
assert.equal(pesoObjetivoEfectivo(base, ej, {}), 60);
assert.equal(pesoObjetivoEfectivo(base, ej, undefined), 60);
ok('sin ajuste, o con uno sin plan, usa el peso del plan');

// --- hora, duración y precio (opcionales)
const conEntreno = p => Object.values(p.semanas[0].dias).find(d => d.entreno);
assert.ok(primerDia(ejemplo).comidas.every(c => esHora(c.hora)));
assert.ok(esHora(conEntreno(ejemplo).entreno.hora) && conEntreno(ejemplo).entreno.duracion > 0);
assert.ok(Object.values(ejemplo.ingredientes).every(i => i.precio && i.precio.euros > 0));
assert.deepEqual(errores(ejemplo), []);
ok('el plan de ejemplo trae horas, duración y precios, y es válido');

for (const mala of ['7:30', '24:00', '12:60', 1230, '']) {
  p = copia(); primerDia(p).comidas[0].hora = mala;
  assert.ok(errores(p).some(e => e.includes('hora')), 'comida ' + mala);
}
p = copia(); primerDia(p).estudio[0].hora = '25:00';
assert.ok(errores(p).some(e => e.includes('hora')));
p = copia(); conEntreno(p).entreno.hora = '12:60';
assert.ok(errores(p).some(e => e.includes('hora')));
ok('una hora que no es HH:MM (comida, estudio o entreno) da error que menciona la hora');

p = copia(); conEntreno(p).entreno.duracion = 0;
assert.ok(errores(p).some(e => e.includes('duración')));
p = copia(); conEntreno(p).entreno.duracion = 'mucho';
assert.ok(errores(p).some(e => e.includes('duración')));
ok('una duración de entreno no mayor que cero da error');

p = copia(); p.ingredientes.avena.precio.euros = 0;
assert.ok(errores(p).some(e => e.includes('avena') && e.includes('precio')));
p = copia(); p.ingredientes.avena.precio.cantidad = -5;
assert.ok(errores(p).some(e => e.includes('avena') && e.includes('precio')));
p = copia(); p.ingredientes.avena.precio.unidad = 'paquete';
assert.ok(errores(p).some(e => e.includes('avena') && e.includes('paquete')));
p = copia(); p.ingredientes.avena.precio.unidad = 'ud';
assert.ok(errores(p).some(e => e.includes('avena') && e.includes('«ud»') && e.includes('«g»')));
p = copia(); p.ingredientes.avena.precio.unidad = 'kg';
assert.deepEqual(errores(p), []);
p = copia(); p.ingredientes.avena.precio = 3;
assert.ok(errores(p).some(e => e.includes('avena') && e.includes('precio')));
ok('un precio con euros o cantidad no positivos, unidad desconocida o sin forma de objeto da error');

p = copia();
for (const s of p.semanas) for (const d of Object.values(s.dias)) {
  d.comidas.forEach(c => delete c.hora);
  (d.estudio || []).forEach(b => delete b.hora);
  if (d.entreno) { delete d.entreno.hora; delete d.entreno.duracion; }
}
for (const i of Object.values(p.ingredientes)) delete i.precio;
assert.deepEqual(errores(p), []);
ok('sin horas, duraciones ni precios el plan sigue siendo válido');

assert.equal(esHora('09:30'), true);
assert.equal(esHora('00:00'), true);
assert.equal(esHora('23:59'), true);
assert.equal(esHora('9:30'), false);
assert.equal(esHora(undefined), false);
ok('esHora acepta HH:MM y rechaza lo demás');

{
  const p = copia();
  p.semanas[0].objetivo = { gimnasio: 4, carrera: 2, minimos: 1 };
  assert.equal(validarPlan(p).ok, true);
  p.semanas[0].objetivo = { gimnasio: 9 };
  assert.ok(validarPlan(p).errores.some(e => e.includes('«gimnasio» no válido')));
  p.semanas[0].objetivo = 'cuatro';
  assert.equal(validarPlan(p).ok, false);
  ok('el objetivo semanal es opcional y se valida');
}

console.log(n + ' pruebas del plan correctas');
