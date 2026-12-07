/* Ayudantes de interfaz: crear elementos y mostrar un mensaje flotante breve. */

/* el('button', { class: 'boton', onclick: fn }, 'Texto', otroNodo)
   - atributos que empiezan por «on» se enlazan como eventos;
   - true pone el atributo vacío; false, null o undefined lo omiten;
   - los hijos pueden ser texto, nodos, arrays o null (se ignoran). */
export function el(etiqueta, atributos, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos || {})) {
    if (valor === false || valor === null || valor === undefined) continue;
    if (nombre.startsWith('on') && typeof valor === 'function') nodo.addEventListener(nombre.slice(2), valor);
    else if (nombre === 'value') nodo.value = valor;
    else if (nombre === 'checked' || nombre === 'open') nodo[nombre] = !!valor;
    else nodo.setAttribute(nombre, valor === true ? '' : valor);
  }
  const añadir = h => {
    if (h === null || h === undefined || h === false) return;
    if (Array.isArray(h)) return h.forEach(añadir);
    nodo.append(h instanceof Node ? h : String(h));
  };
  hijos.forEach(añadir);
  return nodo;
}

let temporizador = null;

/* Mensaje breve abajo de la pantalla («Peso guardado»). */
export function aviso(texto) {
  const caja = document.getElementById('avisos-flotantes');
  if (!caja) return;
  caja.replaceChildren(el('p', { class: 'aviso-flotante' }, texto));
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.replaceChildren(), 2600);
}

/* Copia texto al portapapeles; false si el navegador no deja (entonces se ofrece el texto para copiarlo a mano). */
export async function copiarTexto(texto) {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
