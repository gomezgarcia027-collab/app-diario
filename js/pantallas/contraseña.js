/* Pantalla de la contraseña del plan cifrado. Se muestra cuando el plan publicado no se puede abrir
   con la clave guardada (primera vez, o contraseña cambiada). */
import { el, aviso } from '../ui.js';
import { introducirContraseña } from '../carga-plan.js';

export function pintar(contenedor, ctx) {
  const campo = el('input', {
    id: 'contraseña', type: 'password', autocomplete: 'current-password',
    autocapitalize: 'off', spellcheck: 'false', required: true, class: 'campo'
  });
  const error = el('p', { class: 'pista', role: 'alert', hidden: true });
  const boton = el('button', { type: 'submit', class: 'boton ancho' }, 'Abrir el plan');

  async function enviar(evento) {
    evento.preventDefault();
    if (!campo.value) { campo.focus(); return; }
    boton.disabled = true;
    boton.textContent = 'Abriendo…';
    error.hidden = true;
    const r = await introducirContraseña({ fetch: ctx.fetch, almacen: ctx.almacen }, campo.value);
    if (r.ok) {
      aviso('Plan abierto');
      await ctx.recargarPlan();
      ctx.ir('hoy');   // si se llegó desde Ajustes, la ruta seguiría en #contraseña
      return;
    }
    error.textContent = r.error === 'Contraseña incorrecta'
      ? 'Esa contraseña no abre el plan. Revísala y prueba otra vez.'
      : r.error;
    error.hidden = false;
    boton.disabled = false;
    boton.textContent = 'Abrir el plan';
    campo.select();
  }

  function seguirConEjemplo() {
    ctx.almacen.guardarAjuste('usarEjemplo', true);
    ctx.ir('hoy');
  }

  contenedor.replaceChildren(el('div', { class: 'contraseña' },
    el('img', { src: 'iconos/icono-180.png', alt: '', width: 72, height: 72, class: 'contraseña-icono' }),
    el('h1', { class: 'titulo' }, 'Tu plan está cifrado'),
    el('p', null, 'Escribe la contraseña del plan. Solo se pide la primera vez en este móvil.'),
    el('form', { onsubmit: enviar, class: 'pila' },
      el('label', { for: 'contraseña', class: 'etiqueta' }, 'Contraseña del plan'),
      campo, error, boton),
    ctx.plan && ctx.origen === 'copia'
      ? el('p', { class: 'suave' }, 'Mientras tanto puedes seguir con la última copia del plan guardada en el móvil.')
      : null,
    // Con el plan ya abierto (se llegó desde Ajustes) no hay nada que «seguir»: se vuelve.
    ctx.origen === 'red'
      ? el('button', { type: 'button', class: 'enlace', onclick: () => ctx.ir('ajustes') }, 'Volver a Ajustes')
      : el('button', { type: 'button', class: 'enlace', onclick: seguirConEjemplo },
        ctx.plan && ctx.origen === 'copia' ? 'Seguir con la copia guardada' : 'Seguir con el plan de ejemplo')));
}
