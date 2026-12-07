/* Pantalla «Semana»: provisional hasta que se construya. */
import { el } from '../ui.js';

export function pintar(contenedor) {
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Semana'),
    el('div', { class: 'vacio' },
      el('p', null, 'Los siete días de un vistazo, con lo hecho y lo pendiente.'),
      el('p', { class: 'suave' }, 'Próximamente.')));
}
