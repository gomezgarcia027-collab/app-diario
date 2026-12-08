/* Pruebas de los ayudantes de formato de la interfaz. Uso: node pruebas/prueba-formato.js */
import assert from 'node:assert/strict';
import { numero, cantidad, textoObjetivo, textoCardio, resumenSesion, pasoHabito, euros } from '../js/formato.js';
import { leerNumero } from '../js/datos.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

assert.equal(numero(62.5), '62,5');
assert.equal(numero(78.4), '78,4');
assert.equal(numero(8000), '8000');
assert.equal(numero(0.1 + 0.2), '0,3');
ok('numero escribe con coma decimal, sin separador de miles y sin restos de coma flotante');
assert.equal(leerNumero(numero(78.4)), 78.4);
assert.equal(leerNumero(numero(8000)), 8000);
ok('lo que escribe numero lo vuelve a leer leerNumero igual');

assert.equal(cantidad({ nombre: 'avena', cantidad: 60, unidad: 'g' }), '60 g');
assert.equal(cantidad({ nombre: 'leche', cantidad: 0.25, unidad: 'l' }), '0,25 l');
ok('cantidad de un ingrediente');

assert.equal(textoObjetivo({ series: 4, reps: 8, peso: 62.5 }), '4 × 8 @ 62,5 kg');
assert.equal(textoObjetivo({ series: 3, reps: 12 }), '3 × 12');
assert.equal(textoObjetivo({ series: 3, reps: 12, peso: 0 }), '3 × 12');
ok('textoObjetivo con y sin peso');

assert.equal(textoCardio({ nombre: 'Carrera continua', minutos: 35, km: 5 }), 'Carrera continua, 35 min, 5 km');
assert.equal(textoCardio({ nombre: 'Bici', km: 12.5 }), 'Bici, 12,5 km');
assert.equal(textoCardio({ nombre: 'Pádel' }), 'Pádel');
ok('textoCardio con duración, distancia o ninguna');

assert.equal(resumenSesion([{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }]), '3 × 8 @ 60 kg');
assert.equal(resumenSesion([{ kg: 62.5, reps: 8 }, { kg: 62.5, reps: 9 }, { kg: 62.5, reps: 7 }]), '62,5 kg × 8, 9, 7');
assert.equal(resumenSesion([{ kg: 60, reps: 8 }, { kg: 57.5, reps: 6 }]), '60 kg × 8, 57,5 kg × 6');
assert.equal(resumenSesion([{ kg: 0, reps: 12 }, { kg: 0, reps: 10 }]), '12, 10 reps');
ok('resumenSesion agrupa las series iguales, junta las del mismo peso y lista las distintas');

assert.equal(pasoHabito({ meta: 2 }), 0.25);
assert.equal(pasoHabito({ meta: 8000 }), 1000);
assert.equal(pasoHabito({ meta: 10 }), 1);
assert.equal(pasoHabito({}), 1);
ok('pasoHabito da un paso redondo de 1/8 de la meta');

assert.equal(euros(23.4), '23,40 €');
assert.equal(euros(0), '0,00 €');
ok('euros: coma decimal y dos decimales');

console.log(n + ' pruebas de formato correctas');
