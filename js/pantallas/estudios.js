/* Pantalla «Estudios»: cada examen con su cuenta atrás y sus temas (estudiado, pendiente o vencido).
   Un tema se puede marcar a mano (temasEstudiados). */
import { el, aviso } from '../ui.js';
import { fechaLarga } from '../fechas.js';
import { estadoExamenes } from '../robots/examenes.js';

function cuentaAtras(dias) {
  if (dias === 0) return 'Es hoy';
  if (dias === 1) return 'Es mañana';
  return 'Faltan ' + dias + ' días';
}

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const datos = almacen.instantanea();
  const examenes = plan ? estadoExamenes(plan, datos, hoy) : [];

  function marcar(tema, marcado) {
    try {
      almacen.actualizar(d => {
        d.temasEstudiados ??= {};
        if (marcado) d.temasEstudiados[tema.id] = true; else delete d.temasEstudiados[tema.id];
      });
    } catch (e) {
      aviso(e.message);
    }
    aviso(marcado ? tema.nombre + ': estudiado' : tema.nombre + ': pendiente otra vez');
    ctx.refrescar();
  }

  function filaTema({ tema, estudiado, vencido }) {
    const manual = datos.temasEstudiados?.[tema.id] === true;
    const id = 'tema-' + tema.id;
    // Si se dio por estudiado al completar sus bloques, no hay marca a mano que quitar.
    const casilla = el('input', { type: 'checkbox', id, checked: estudiado, disabled: estudiado && !manual });
    casilla.addEventListener('change', () => marcar(tema, casilla.checked));
    const estadoTexto = estudiado
      ? (manual ? '✓ Estudiado' : '✓ Estudiado en sus bloques de estudio')
      : vencido ? 'Vencido: era para el ' + fechaLarga(tema.limite)
        : 'Pendiente · hasta el ' + fechaLarga(tema.limite);
    return el('li', { class: 'fila-casilla' + (estudiado ? ' marcada' : '') + (vencido ? ' vencido' : '') },
      el('label', { for: id, class: 'casilla' }, casilla,
        el('span', null,
          el('span', { class: 'casilla-titulo' }, tema.nombre),
          el('span', { class: 'tema-estado' }, estadoTexto))));
  }

  contenedor.replaceChildren(...[
    el('h1', { class: 'titulo' }, 'Estudios'),
    !examenes.length ? el('div', { class: 'vacio' },
      el('p', null, plan ? 'No hay exámenes próximos en el plan.' : 'Todavía no hay ningún plan cargado.')) : null,
    ...examenes.map(({ examen, dias, temas }) => {
      const listos = temas.filter(t => t.estudiado).length;
      return el('section', { class: 'bloque' },
        el('div', { class: 'examen-cabecera' },
          el('div', null,
            el('h2', null, examen.asignatura),
            el('p', { class: 'suave' }, fechaLarga(examen.fecha) + ' · ' + listos + ' de ' + temas.length + ' temas')),
          el('p', { class: 'cuenta-atras' + (dias <= 14 ? ' pronto' : '') }, cuentaAtras(dias))),
        temas.length ? el('ul', { class: 'lista' }, temas.map(filaTema)) : null);
    }),
    examenes.length ? el('p', { class: 'suave' },
      'Marca un tema cuando lo tengas listo. También se marca solo al completar todos sus bloques de estudio.') : null
  ].filter(Boolean));
}
