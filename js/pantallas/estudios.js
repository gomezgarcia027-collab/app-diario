/* Pantalla «Estudios»: provisional hasta que se construya. */
import { el } from '../ui.js';

export function pintar(contenedor) {
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Estudios'),
    el('div', { class: 'vacio' },
      el('p', null, 'Exámenes con cuenta atrás y avance de temas.'),
      el('p', { class: 'suave' }, 'Próximamente.')));
}
