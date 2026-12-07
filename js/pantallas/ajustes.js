/* Pantalla «Ajustes»: provisional hasta que se construya. */
import { el } from '../ui.js';

export function pintar(contenedor) {
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Ajustes'),
    el('div', { class: 'vacio' },
      el('p', null, 'Contraseña del plan, copia de seguridad y «Copiar para Claude».'),
      el('p', { class: 'suave' }, 'Próximamente.')));
}
