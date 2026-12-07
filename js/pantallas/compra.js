/* Pantalla «Compra»: provisional hasta que se construya. */
import { el } from '../ui.js';

export function pintar(contenedor) {
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Compra'),
    el('div', { class: 'vacio' },
      el('p', null, 'La lista de la compra por secciones del súper.'),
      el('p', { class: 'suave' }, 'Próximamente.')));
}
