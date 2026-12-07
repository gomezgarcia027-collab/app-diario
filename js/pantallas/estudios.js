/* Pantalla «Estudios»: cada examen con su cuenta atrás y sus temas (estudiado, pendiente o vencido).
   Un tema se puede marcar a mano (temasEstudiados). */
import { el, aviso } from '../ui.js';
import { fechaLarga } from '../fechas.js';
import { estadoExamenes, textoCuentaAtras } from '../robots/examenes.js';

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

  const pasados = (plan?.examenes || []).filter(e => e.fecha < hoy)
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));

  function tarjeta({ examen, dias, temas }) {
    const listos = temas.filter(t => t.estudiado).length;
    const pct = temas.length ? Math.round(listos / temas.length * 100) : 0;
    return el('section', { class: 'bloque tarjeta-examen' },
      el('div', { class: 'examen-cabecera' },
        el('div', null,
          el('h2', null, examen.asignatura),
          el('p', { class: 'suave' }, fechaLarga(examen.fecha))),
        el('p', { class: 'cuenta-atras' + (dias <= 3 ? ' pronto' : '') }, textoCuentaAtras(dias))),
      temas.length ? el('div', { class: 'progreso-estudio' },
        el('div', {
          class: 'progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(temas.length),
          'aria-valuenow': String(listos), 'aria-label': 'Temas estudiados'
        }, el('span', { class: 'progreso-relleno', style: 'width:' + pct + '%' })),
        el('p', { class: 'progreso-texto' }, listos + ' de ' + temas.length + ' temas')) : null,
      temas.length ? el('ul', { class: 'lista' }, temas.map(filaTema)) : null);
  }

  contenedor.replaceChildren(...[
    el('h1', { class: 'titulo' }, 'Estudios'),
    !examenes.length ? el('div', { class: 'vacio' },
      el('p', null, plan ? 'No hay exámenes próximos en el plan.' : 'Todavía no hay ningún plan cargado.')) : null,
    ...examenes.map(tarjeta),
    examenes.length ? el('p', { class: 'suave' },
      'Marca un tema cuando lo tengas listo. También se marca solo al completar todos sus bloques de estudio.') : null,
    pasados.length ? el('details', { class: 'bloque pasados' },
      el('summary', null, 'Pasados (' + pasados.length + ')'),
      el('ul', { class: 'lista' }, pasados.map(e =>
        el('li', { class: 'fila-pasado' },
          el('span', { class: 'casilla-titulo' }, e.asignatura),
          el('span', { class: 'tema-estado' }, fechaLarga(e.fecha)))))) : null
  ].filter(Boolean));
}
