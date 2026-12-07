/* Pruebas de las etiquetas de «Semana». Uso: node pruebas/prueba-semana.js */
import assert from 'node:assert/strict';
import { etiquetaEvento } from '../js/agenda.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const ev = (titulo, extra = {}) => ({ titulo, calendario: 'Uni', todoElDia: false, ...extra });

for (const t of ['Examen de Física', 'entrega práctica 3', 'VENCIMIENTO matrícula', '  Examen final'])
  assert.equal(etiquetaEvento(ev(t)), 'aviso', t);
ok('Examen, Entrega y Vencimiento dan aviso, sin importar mayúsculas');

assert.equal(etiquetaEvento(ev('Examen', { todoElDia: true })), 'aviso');
assert.equal(etiquetaEvento(ev('Entrega TFG', { calendario: 'Festivos en España', todoElDia: true })), 'aviso');
ok('el ámbar gana al gris, aunque dure todo el día');

assert.equal(etiquetaEvento(ev('Viaje', { todoElDia: true })), 'dia');
assert.equal(etiquetaEvento(ev('Día de la Constitución', { calendario: 'Festivos en España' })), 'dia');
ok('todo el día y calendarios de Festivos dan gris');

assert.equal(etiquetaEvento(ev('Clase de Física')), null);
assert.equal(etiquetaEvento(ev('Repaso del examen')), null);
assert.equal(etiquetaEvento(null), null);
assert.equal(etiquetaEvento({}), null);
ok('el resto no lleva etiqueta');

console.log(n + ' pruebas de semana correctas');
