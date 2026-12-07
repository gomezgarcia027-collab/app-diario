/* Pantalla «Progreso»: provisional hasta que se construya. */
import { el } from '../ui.js';

export function pintar(contenedor) {
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Progreso'),
    el('div', { class: 'vacio' },
      el('p', null, 'Gráfica de peso, marcas por ejercicio y cumplimiento.'),
      el('p', { class: 'suave' }, 'Próximamente.')));
}
