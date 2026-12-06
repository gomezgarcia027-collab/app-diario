/* Cifrado del plan: AES-256-GCM con clave derivada por PBKDF2-SHA-256.
   Funciona igual en el navegador y en Node (globalThis.crypto.subtle). */

export const ITERACIONES = 600000;
const FORMATO = 'app-diario-plan';
const VERSION = 1;
const subtle = globalThis.crypto.subtle;

function aB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

function deB64(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

function aleatorio(n) {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

async function importarClave(claveB64) {
  return subtle.importKey('raw', deB64(claveB64), 'AES-GCM', true, ['encrypt', 'decrypt']);
}

export async function derivarClave(contraseña, salB64, iteraciones = ITERACIONES) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(contraseña), 'PBKDF2', false, ['deriveKey']);
  const clave = await subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: deB64(salB64), iterations: iteraciones },
    base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return aB64(new Uint8Array(await subtle.exportKey('raw', clave)));
}

export async function cifrarPlan(objeto, contraseña, salB64, iteraciones = ITERACIONES) {
  const sal = salB64 || aB64(aleatorio(16));
  const clave = await importarClave(await derivarClave(contraseña, sal, iteraciones));
  const iv = aleatorio(12);
  const datos = await subtle.encrypt({ name: 'AES-GCM', iv }, clave, new TextEncoder().encode(JSON.stringify(objeto)));
  return { formato: FORMATO, version: VERSION, iteraciones, sal, iv: aB64(iv), datos: aB64(new Uint8Array(datos)) };
}

export async function descifrarConClave(sobre, claveB64) {
  if (!sobre || sobre.formato !== FORMATO) throw new Error('formato no reconocido');
  if (sobre.version !== VERSION) throw new Error('versión del plan no compatible: ' + sobre.version);
  let texto;
  try {
    const clave = await importarClave(claveB64);
    texto = await subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv) }, clave, deB64(sobre.datos));
  } catch {
    throw new Error('clave');
  }
  return JSON.parse(new TextDecoder().decode(texto));
}

export async function descifrarConContraseña(sobre, contraseña) {
  if (!sobre || sobre.formato !== FORMATO) throw new Error('formato no reconocido');
  if (sobre.version !== VERSION) throw new Error('versión del plan no compatible: ' + sobre.version);
  const claveB64 = await derivarClave(contraseña, sobre.sal, sobre.iteraciones);
  return { plan: await descifrarConClave(sobre, claveB64), claveB64 };
}
