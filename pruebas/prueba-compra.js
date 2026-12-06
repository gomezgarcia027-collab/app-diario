/* Pruebas del robot de la lista de la compra. Uso: node pruebas/prueba-compra.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listaCompra, textoCompra } from '../js/robots/compra.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

const ing = (nombre, cantidad, unidad) => ({ nombre, cantidad, unidad });
const comida = (id, ingredientes) => ({ id, momento: 'comida', nombre: id, ingredientes, kcal: 0, proteina: 0 });
const plan = {
  ingredientes: {
    'pollo': { seccion: 'Carne y pescado' },
    'leche': { seccion: 'Lácteos y huevos' },
    'avena': { seccion: 'Despensa' },
    'manzana': { seccion: 'Fruta y verdura' },
    'pan': { seccion: 'Panadería' },
    'helado': { seccion: 'Congelados' },
    'agua': { seccion: 'Bebidas' },
    'incienso': { seccion: 'Zeta rara' },
    'canela': { seccion: 'Alfa rara' }
  },
  semanas: [{
    inicio: '2026-12-07',
    dias: {
      '2026-12-07': { comidas: [
        comida('a', [ing('Pollo', 200, 'g'), ing('Leche', 600, 'ml'), ing('Avena', 300, 'g'), ing('Manzana', 1, 'ud'), ing('Sal', 5, 'g')]),
        comida('b', [ing('Pan', 2, 'ud'), ing('Helado', 100, 'g'), ing('Agua', 1, 'l'), ing('Incienso', 1, 'ud'), ing('Canela', 1, 'ud')])
      ], entreno: null, estudio: [] },
      '2026-12-08': { comidas: [
        comida('c', [ing('pollo', 0.3, 'kg'), ing('leche', 0.6, 'l'), ing('avena', 200, 'g'), ing('Manzana', 0.5, 'ud')])
      ], entreno: null, estudio: [] }
    }
  }]
};

const ORDEN = ['Fruta y verdura', 'Carne y pescado', 'Lácteos y huevos', 'Panadería', 'Despensa', 'Congelados', 'Bebidas'];
const lista = listaCompra(plan, '2026-12-07');
const item = (seccion, nombre) => lista.find(s => s.seccion === seccion).items.find(i => i.nombre.toLowerCase() === nombre);

assert.equal(item('Carne y pescado', 'pollo').texto, '500 g');
assert.equal(item('Carne y pescado', 'pollo').clave, 'pollo|g');
ok('200 g + 0,3 kg de pollo dan 500 g (sin error de coma flotante)');
assert.equal(item('Lácteos y huevos', 'leche').texto, '1,2 L');
assert.equal(item('Lácteos y huevos', 'leche').unidad, 'ml');
ok('600 ml + 0,6 l de leche dan 1,2 L');
const avenas = lista.find(s => s.seccion === 'Despensa').items.filter(i => i.nombre.toLowerCase() === 'avena');
assert.equal(avenas.length, 1);
assert.equal(avenas[0].texto, '500 g');
assert.equal(avenas[0].nombre, 'Avena');
ok('«Avena» y «avena» se suman juntas y se muestra la primera grafía');
assert.equal(item('Fruta y verdura', 'manzana').texto, '1,5 ud');
assert.equal(item('Panadería', 'pan').texto, '2 ud');
ok('ud: entero si es entero, coma si no');
assert.equal(item('Otros', 'sal').texto, '5 g');
ok('un ingrediente fuera de plan.ingredientes sale en «Otros»');
assert.deepEqual(lista.map(s => s.seccion),
  [...ORDEN, 'Alfa rara', 'Zeta rara', 'Otros']);
ok('orden de secciones: definidas, desconocidas alfabéticas, Otros al final');
assert.equal(listaCompra(plan, '2026-12-14'), null);
ok('una semana inexistente da null');

const tachados = { 'pollo|g': true, 'sal|g': true };
const txt = textoCompra(lista, tachados);
assert.ok(!txt.includes('Pollo') && !txt.includes('Sal:'));
assert.ok(txt.includes('- Avena: 500 g'));
assert.ok(txt.includes('- Leche: 1,2 L'));
assert.ok(!txt.includes('Otros'));
assert.ok(!txt.includes('Carne y pescado'));
ok('textoCompra omite lo tachado (y las secciones que quedan vacías)');
assert.ok(textoCompra(lista, {}).includes('Otros\n- Sal: 5 g'));
ok('textoCompra: una sección por bloque y una línea por item');

const kg = listaCompra({ ingredientes: {}, semanas: [{ inicio: 'x', dias: { d: { comidas: [comida('k', [ing('Arroz', 1250, 'g'), ing('Pera', 249.6, 'g')])] } } }] }, 'x');
assert.equal(kg[0].items.find(i => i.nombre === 'Arroz').texto, '1,25 kg');
assert.equal(kg[0].items.find(i => i.nombre === 'Pera').texto, '250 g');
ok('kg con 2 decimales y g redondeado a entero');

const ejemplo = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));
const le = listaCompra(ejemplo, '2026-12-07');
assert.ok(le.length > 0 && le.every(s => s.items.length > 0));
const posiciones = le.map(s => s.seccion).filter(s => ORDEN.includes(s)).map(s => ORDEN.indexOf(s));
assert.deepEqual(posiciones, [...posiciones].sort((a, b) => a - b));
ok('el plan de ejemplo da secciones no vacías en el orden definido');

console.log(`${n} pruebas OK`);
