/* Pantalla «Compra»: la lista de la semana que viene (o de esta), por secciones del súper,
   con casillas para tachar y «Compartir». */
import { el, aviso, copiarTexto } from '../ui.js';
import { lunesDe, sumarDias, fechaLarga } from '../fechas.js';
import { listaCompra, textoCompra, totalCompra } from '../robots/compra.js';
import { euros } from '../formato.js';

// Lo elegido se recuerda mientras la app sigue abierta.
let elegida = 'proxima';
// Última línea tachada: solo ella anima el tachado al repintar.
let recien = null;

/* Lista de una semana del calendario. Si esa semana no está en el plan pero es posterior a todas,
   se repite la última (como hace «Tu día»). */
function listaDeSemana(plan, inicio) {
  const exacta = listaCompra(plan, inicio);
  if (exacta) return { lista: exacta, repetida: false };
  const semanas = plan.semanas || [];
  if (!semanas.length || semanas.some(s => s.inicio > inicio)) return { lista: null, repetida: false };
  const ultima = semanas.reduce((a, b) => (b.inicio > a.inicio ? b : a));
  return { lista: listaCompra(plan, ultima.inicio), repetida: true };
}

export function pintar(contenedor, ctx) {
  const { plan, almacen, hoy } = ctx;
  const titulo = el('h1', { class: 'titulo' }, 'Compra');
  if (!plan) {
    contenedor.replaceChildren(titulo, el('div', { class: 'vacio' }, el('p', null, 'Todavía no hay ningún plan cargado.')));
    return;
  }

  const esta = lunesDe(hoy), proxima = sumarDias(esta, 7);
  const deProxima = listaCompra(plan, proxima);
  let cual = elegida, nota = null;
  if (cual === 'proxima' && !deProxima) {
    cual = 'esta';
    nota = 'Aún no ha llegado el plan de la semana que viene; te enseño la de esta semana';
  }
  const inicio = cual === 'proxima' ? proxima : esta;
  const { lista, repetida } = cual === 'proxima' ? { lista: deProxima, repetida: false } : listaDeSemana(plan, esta);
  const tachados = almacen.instantanea().compraTachada?.[inicio] || {};

  const elegir = valor => { elegida = valor; ctx.refrescar(); };
  const selector = el('div', { class: 'segmentos dos', role: 'group', 'aria-label': 'Qué semana' },
    [['esta', 'Esta semana'], ['proxima', 'Próxima semana']].map(([valor, texto]) => el('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(cual === valor), onclick: () => elegir(valor)
    }, texto)));

  if (!lista || !lista.length) {
    contenedor.replaceChildren(...[titulo, selector,
      nota ? el('p', { class: 'rotulo' }, nota) : null,
      el('div', { class: 'vacio' }, el('p', null, lista ? 'Esta semana no lleva ingredientes.' : 'Esta semana no tiene plan, así que no hay lista.'))
    ].filter(Boolean));
    return;
  }

  function tachar(clave, marcado) {
    try {
      almacen.actualizar(d => {
        const t = (d.compraTachada ??= {})[inicio] ??= {};
        if (marcado) t[clave] = true; else delete t[clave];
        recien = marcado ? clave : null;
      });
    } catch (e) {
      aviso(e.message);
    }
    ctx.refrescar();
  }

  const total = lista.reduce((n, s) => n + s.items.length, 0);
  const hechos = lista.reduce((n, s) => n + s.items.filter(i => tachados[i.clave]).length, 0);
  const { total: estimado, tachado: llevas, sinPrecio } = totalCompra(lista, tachados);
  // Sin ningún precio en el plan no hay nada que estimar: no se enseña «Llevas 0,00 € de ~0 €».
  const resumenPrecio = estimado > 0 ? el('p', { class: 'compra-total' },
    'Llevas ', el('strong', null, euros(llevas)), ' de ~' + Math.round(estimado) + ' €',
    sinPrecio ? ' (' + sinPrecio + ' sin precio)' : '') : null;
  const paraCopiar = el('div', { class: 'pila', hidden: true });

  async function compartir() {
    const resto = textoCompra(lista, tachados);
    if (!resto) { aviso('Está todo tachado: no queda nada por comprar'); return; }
    const texto = 'Compra · semana del ' + fechaLarga(inicio) + '\n\n' + resto;
    if (navigator.share) {
      try {
        await navigator.share({ text: texto });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;   // cerró la hoja de compartir: nada más que hacer
      }
    }
    if (await copiarTexto(texto)) { aviso('Lista copiada'); return; }
    const caja = el('textarea', { class: 'campo', rows: 10, readonly: true, 'aria-label': 'Lista para copiar' });
    caja.value = texto;
    paraCopiar.replaceChildren(el('p', { class: 'suave' }, 'Mantén pulsado el texto y elige «Copiar».'), caja);
    paraCopiar.hidden = false;
    caja.focus();
    caja.select();
  }

  contenedor.replaceChildren(...[
    titulo, selector,
    nota ? el('p', { class: 'rotulo' }, nota) : null,
    repetida ? el('p', { class: 'rotulo' }, 'Esta semana repite la anterior, así que la compra es la misma') : null,
    resumenPrecio,
    el('p', { class: 'suave' }, 'Semana del ' + fechaLarga(inicio) + ' · ' + hechos + ' de ' + total + ' tachados'),
    ...lista.map(({ seccion, items }) => el('section', { class: 'bloque' },
      el('h2', null, seccion),
      el('ul', { class: 'lista' }, items.map(i => {
        const casilla = el('input', { type: 'checkbox', checked: !!tachados[i.clave] });
        casilla.addEventListener('change', () => tachar(i.clave, casilla.checked));
        const detalle = i.envases == null ? null
          : i.envases + (i.envases === 1 ? ' envase' : ' envases') + ' · ' + euros(i.euros);
        return el('li', { class: 'fila-casilla fila-compra' + (tachados[i.clave] ? ' tachada' : '') + (recien === i.clave ? ' recien' : '') },
          el('label', { class: 'casilla' }, casilla,
            el('span', null,
              el('span', { class: 'casilla-titulo' }, i.nombre),
              detalle ? el('span', { class: 'compra-detalle' }, detalle) : null)),
          el('span', { class: 'cantidad' }, i.texto));
      })))),
    el('button', { type: 'button', class: 'boton ancho', onclick: compartir }, 'Compartir la lista'),
    paraCopiar
  ].filter(Boolean));
  recien = null;
}
