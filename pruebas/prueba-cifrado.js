/* Pruebas del cifrado del plan. Uso: node pruebas/prueba-cifrado.js */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITERACIONES, cifrarPlan, derivarClave, descifrarConClave, descifrarConContraseña } from '../js/cifrado.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const plan = JSON.parse(readFileSync(new URL('../plan/ejemplo.json', import.meta.url), 'utf8'));
const IT = 1000; // iteraciones reducidas solo para que la prueba sea rápida

assert.equal(ITERACIONES, 600000);
ok('ITERACIONES es 600000');

const sobre = await cifrarPlan(plan, 'secreta-123', undefined, IT);
assert.equal(sobre.formato, 'app-diario-plan');
assert.equal(sobre.version, 1);
assert.equal(sobre.iteraciones, IT);
assert.equal(atob(sobre.sal).length, 16);
assert.equal(atob(sobre.iv).length, 12);
const r = await descifrarConContraseña(sobre, 'secreta-123');
assert.deepEqual(r.plan, plan);
ok('ida y vuelta con contraseña');

assert.deepEqual(await descifrarConClave(sobre, r.claveB64), plan);
ok('descifrarConClave con la clave devuelta');

await assert.rejects(descifrarConContraseña(sobre, 'otra'), e => e.message === 'clave');
ok('contraseña incorrecta lanza "clave"');

await assert.rejects(descifrarConClave(sobre, await derivarClave('otra', sobre.sal, IT)), e => e.message === 'clave');
ok('clave incorrecta lanza "clave"');

const bytes = Uint8Array.from(atob(sobre.datos), c => c.charCodeAt(0));
bytes[5] ^= 1;
const alterado = { ...sobre, datos: btoa(String.fromCharCode(...bytes)) };
await assert.rejects(descifrarConContraseña(alterado, 'secreta-123'), e => e.message === 'clave');
ok('datos alterados lanzan "clave"');

const s2 = await cifrarPlan(plan, 'secreta-123', sobre.sal, IT);
assert.equal(s2.sal, sobre.sal);
assert.notEqual(s2.iv, sobre.iv);
assert.equal(await derivarClave('secreta-123', s2.sal, IT), r.claveB64);
ok('misma sal: misma clave, iv distinto');

await assert.rejects(descifrarConContraseña({ ...sobre, version: 9 }, 'secreta-123'), e => e.message.includes('versión'));
await assert.rejects(descifrarConClave({ ...sobre, version: 9 }, r.claveB64), e => e.message.includes('versión'));
ok('versión desconocida se rechaza');

const grande = { texto: 'ñ'.repeat(300000) };
const sg = await cifrarPlan(grande, 'x', undefined, 10);
assert.deepEqual((await descifrarConContraseña(sg, 'x')).plan, grande);
ok('plan grande (base64 por trozos)');

console.log(n + " pruebas del cifrado correctas");
