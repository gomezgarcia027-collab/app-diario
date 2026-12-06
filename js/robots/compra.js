/* Robot de la lista de la compra: suma los ingredientes de una semana del plan. */

const SECCIONES = ['Fruta y verdura', 'Carne y pescado', 'Lácteos y huevos', 'Panadería', 'Despensa', 'Congelados', 'Bebidas'];
const OTROS = 'Otros';

const comparar = (a, b) => a.localeCompare(b, 'es');

// Unidades base: g, ml, ud. kg y l se pasan a g y ml.
function normalizar(cantidad, unidad) {
  if (unidad === 'kg') return { cantidad: cantidad * 1000, unidad: 'g' };
  if (unidad === 'l') return { cantidad: cantidad * 1000, unidad: 'ml' };
  return { cantidad, unidad };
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
