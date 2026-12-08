/* Robot de la lista de la compra: suma los ingredientes de una semana del plan. */

import { FAMILIA_UNIDAD } from '../plan.js';

// Orden de un recorrido típico por los pasillos de Mercadona.
export const SECCIONES = ['Frutería', 'Panadería', 'Carnicería', 'Pescadería', 'Huevos', 'Lácteos', 'Despensa', 'Conservas', 'Aceites', 'Congelados'];
const OTROS = 'Otros';

const comparar = (a, b) => a.localeCompare(b, 'es');

// Unidades base: g, ml, ud. kg y l se pasan a g y ml.
function normalizar(cantidad, unidad) {
  if (unidad === 'kg') return { cantidad: cantidad * 1000, unidad: 'g' };
  if (unidad === 'l') return { cantidad: cantidad * 1000, unidad: 'ml' };
  return { cantidad, unidad };
}

/* Envases enteros y euros para una cantidad ya normalizada (g, ml, ud); null si no hay precio
   o su unidad no se puede convertir a la de la comida. */
function precioDe(precio, cantidad, unidad) {
  if (!precio || !(precio.unidad in FAMILIA_UNIDAD) || FAMILIA_UNIDAD[precio.unidad] !== FAMILIA_UNIDAD[unidad]) return { envases: null, euros: null };
  const envase = normalizar(precio.cantidad, precio.unidad).cantidad;
  if (!(envase > 0) || typeof precio.euros !== 'number') return { envases: null, euros: null };
  const envases = Math.ceil(Math.round(cantidad / envase * 1e6) / 1e6);
  return { envases, euros: Math.round(envases * precio.euros * 100) / 100 };
}

function numero(x, decimales) {
  const f = 10 ** decimales;
  return String(Math.round(x * f) / f).replace('.', ',');
}

function formatear(cantidad, unidad) {
  if (unidad === 'g' && cantidad >= 1000) return `${numero(cantidad / 1000, 2)} kg`;
  if (unidad === 'ml' && cantidad >= 1000) return `${numero(cantidad / 1000, 2)} L`;
  return `${numero(cantidad, unidad === 'ud' ? 2 : 0)} ${unidad}`;
}

export function listaCompra(plan, inicioSemana) {
  const semana = (plan.semanas || []).find(s => s.inicio === inicioSemana);
  if (!semana) return null;

  const suma = new Map(); // clave -> item
  for (const dia of Object.values(semana.dias || {})) {
    for (const comida of dia.comidas || []) {
      for (const ing of comida.ingredientes || []) {
        const { cantidad, unidad } = normalizar(ing.cantidad, ing.unidad);
        const clave = `${ing.nombre.toLowerCase()}|${unidad}`;
        const previo = suma.get(clave);
        if (previo) previo.cantidad += cantidad;
        else suma.set(clave, { clave, nombre: ing.nombre, cantidad, unidad });
      }
    }
  }

  const porSeccion = new Map();
  for (const item of suma.values()) {
    item.texto = formatear(item.cantidad, item.unidad);
    const entrada = (plan.ingredientes || {})[item.nombre.toLowerCase()];
    Object.assign(item, precioDe(entrada?.precio, item.cantidad, item.unidad));
    const seccion = entrada?.seccion || OTROS;
    if (!porSeccion.has(seccion)) porSeccion.set(seccion, []);
    porSeccion.get(seccion).push(item);
  }

  const desconocidas = [...porSeccion.keys()].filter(s => !SECCIONES.includes(s) && s !== OTROS).sort(comparar);
  return [...SECCIONES, ...desconocidas, OTROS]
    .filter(s => porSeccion.has(s))
    .map(seccion => ({ seccion, items: porSeccion.get(seccion).sort((a, b) => comparar(a.nombre, b.nombre)) }));
}

export function textoCompra(lista, tachados = {}) {
  return lista
    .map(({ seccion, items }) => ({ seccion, items: items.filter(i => !tachados[i.clave]) }))
    .filter(s => s.items.length)
    .map(s => [s.seccion, ...s.items.map(i => `- ${i.nombre}: ${i.texto}`)].join('\n'))
    .join('\n\n');
}

/* Total estimado (envases enteros), lo ya tachado y cuántos productos no tienen precio. */
export function totalCompra(lista, tachados = {}) {
  let total = 0, tachado = 0, sinPrecio = 0;
  for (const { items } of lista) {
    for (const i of items) {
      if (i.euros == null) { sinPrecio++; continue; }
      total += i.euros;
      if (tachados[i.clave]) tachado += i.euros;
    }
  }
  const centimos = x => Math.round(x * 100) / 100;
  return { total: centimos(total), tachado: centimos(tachado), sinPrecio };
}
