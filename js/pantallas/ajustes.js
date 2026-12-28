/* Pantalla «Ajustes»: «Copiar para Claude», clave de Claude para dictar, copia de seguridad (exportar e importar),
   contraseña del plan y una ayuda breve del flujo semanal. */
import { el, aviso, copiarTexto } from '../ui.js';
import { lunesDe, sumarDias, nombreDia, fechaLarga } from '../fechas.js';
import { generarResumen } from '../resumen.js';
import { esEnlaceValido, descargarCalendario, estadoCalendario, validarCalendario } from '../calendario.js';
import { MODELOS, limpiarClave, modeloValido, probarClave } from '../claude.js';

// Lo escrito se conserva mientras la app sigue abierta, aunque se repinte.
let comentarios = '';

/* El lunes se resume la semana que acaba de terminar; el resto de días, la actual hasta hoy. */
const inicioResumen = hoy => (nombreDia(hoy) === 'lunes' ? sumarDias(hoy, -7) : lunesDe(hoy));

const MENSAJE_RESUMEN = 'No se ha podido preparar el resumen de esta semana. Tus registros están bien y la copia de seguridad funciona igual; avisa a Claude de que ha fallado el resumen.';

/* El bloque sin resumen: un fallo aquí nunca debe esconder la copia de seguridad. */
const claudeSinResumen = () => el('section', { class: 'bloque' },
  el('h2', null, 'Copiar para Claude'),
  el('p', { class: 'rotulo', role: 'alert' }, MENSAJE_RESUMEN));

function descargar(texto, nombre) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const enlace = el('a', { href: url, download: nombre, hidden: true });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function bloqueClaude(ctx) {
  const { plan, almacen, hoy } = ctx;
  const inicio = inicioResumen(hoy);
  const titulo = el('h2', null, 'Copiar para Claude');
  if (!plan) {
    return el('section', { class: 'bloque' }, titulo, el('p', { class: 'suave' }, 'Hace falta un plan cargado para preparar el resumen.'));
  }
  const generar = () => generarResumen(plan, almacen.instantanea(), inicio, hoy, comentarios);

  const campo = el('textarea', {
    id: 'comentarios', class: 'campo', rows: 4,
    placeholder: 'Cómo ha ido la semana, molestias, cambios que te gustarían…'
  });
  campo.value = comentarios;
  const vista = el('textarea', { class: 'campo vista-previa', rows: 14, readonly: true, 'aria-label': 'Texto del resumen' });
  vista.value = generar();
  const desplegable = el('details', { class: 'desplegable' }, el('summary', null, 'Vista previa del texto'), vista);
  const estado = el('p', { class: 'copiado', role: 'status' });
  campo.addEventListener('input', () => {
    comentarios = campo.value;
    estado.textContent = '';
    try {
      vista.value = generar();
    } catch (e) {
      console.error(e);
      estado.textContent = MENSAJE_RESUMEN;
    }
  });

  async function copiar() {
    let texto;
    try {
      texto = generar();
    } catch (e) {
      console.error(e);
      estado.textContent = MENSAJE_RESUMEN;
      return;
    }
    vista.value = texto;
    if (await copiarTexto(texto)) {
      estado.textContent = 'Copiado. Pégalo en el chat con Claude.';
      aviso('Copiado');
      return;
    }
    // Sin portapapeles: se abre la vista previa con el texto seleccionado para copiarlo a mano.
    desplegable.open = true;
    estado.textContent = 'No se ha podido copiar solo: mantén pulsado el texto y elige «Copiar».';
    vista.focus();
    vista.select();
  }

  return el('section', { class: 'bloque' }, titulo,
    el('p', { class: 'suave' }, 'Resumen de la semana del ' + fechaLarga(inicio) +
      (inicio < lunesDe(hoy) ? ' (la que acaba de terminar).' : ' (hasta hoy).')),
    el('label', { for: 'comentarios', class: 'campo-titulo' }, 'Comentarios para el entrenador'),
    campo,
    el('button', { type: 'button', class: 'boton ancho', onclick: copiar }, 'Copiar para Claude'),
    estado,
    desplegable);
}

function bloqueCopia(ctx) {
  const { almacen, hoy } = ctx;
  const ultima = almacen.instantanea().ultimaCopia;
  const error = el('p', { class: 'rotulo', role: 'alert', hidden: true });

  async function exportar() {
    const previa = almacen.instantanea().ultimaCopia;
    const texto = almacen.exportar(hoy);
    const nombre = 'app-diario-' + hoy + '.json';
    const archivo = typeof File === 'function' ? new File([texto], nombre, { type: 'application/json' }) : null;
    if (archivo && navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: nombre });
        aviso('Copia guardada');
        ctx.refrescar();
        return;
      } catch (e) {
        if (e.name === 'AbortError') {
          // No se guardó en ningún sitio: la fecha de la última copia vuelve a la de antes.
          almacen.actualizar(d => { d.ultimaCopia = previa; });
          aviso('No se ha guardado la copia');
          return;
        }
      }
    }
    descargar(texto, nombre);
    aviso('Copia descargada: ' + nombre);
    ctx.refrescar();
  }

  const entrada = el('input', { type: 'file', id: 'importar', class: 'oculto', accept: '.json,application/json' });
  entrada.addEventListener('change', async () => {
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) return;
    error.hidden = true;
    let texto;
    try {
      texto = await archivo.text();
    } catch {
      error.textContent = 'No se ha podido leer el archivo. Tus datos siguen como estaban.';
      error.hidden = false;
      return;
    }
    const seguir = confirm('Importar «' + archivo.name + '» sustituye TODOS los datos de este móvil ' +
      '(registros de cada día, compra tachada y ajustes) por los de la copia. Lo que no esté en la copia se perderá.\n\n¿Seguir?');
    if (!seguir) return;
    const r = almacen.importar(texto);
    if (!r.ok) {
      error.textContent = 'No se ha importado: ' + r.error + ' Tus datos siguen como estaban.';
      error.hidden = false;
      return;
    }
    aviso('Copia importada');
    await ctx.recargarPlan();
  });

  return el('section', { class: 'bloque' },
    el('h2', null, 'Copia de seguridad'),
    el('p', { class: 'suave' }, ultima ? 'Última copia: ' + fechaLarga(ultima) + '.' : 'Aún no has hecho ninguna copia.'),
    el('p', { class: 'suave' }, 'Tus registros solo están en este móvil. La copia va sin cifrar y no incluye la contraseña del plan ni la clave de Claude.'),
    el('button', { type: 'button', class: 'boton ancho', onclick: exportar }, 'Exportar copia de seguridad'),
    entrada,
    el('label', { for: 'importar', class: 'boton secundario ancho' }, 'Importar copia'),
    error);
}

// El último fallo de descarga se recuerda mientras la app sigue abierta; solo se muestra aquí.
let errorCalendario = '';

function bloqueCalendario(ctx) {
  const { almacen } = ctx;
  const enlaceGuardado = almacen.leerAjuste('calendarioEnlace') || '';
  const campo = el('input', {
    type: 'url', id: 'enlace-calendario', class: 'campo', autocomplete: 'off', autocapitalize: 'off',
    spellcheck: 'false', placeholder: 'https://script.google.com/macros/s/…/exec?clave=…'
  });
  campo.value = enlaceGuardado;
  const estado = el('p', { class: 'suave', role: 'status' });
  const error = el('p', { class: 'rotulo', role: 'alert', hidden: true });
  const mostrarError = texto => { error.textContent = texto; error.hidden = !texto; };

  const copia = almacen.leerAjuste('calendarioCopia');
  if (enlaceGuardado) {
    estado.textContent = copia && validarCalendario(copia).ok ? estadoCalendario(copia, Date.now()).texto : 'Aún sin datos del calendario.';
    mostrarError(errorCalendario);
  } else {
    estado.textContent = 'Sin calendario conectado.';
  }

  const guardar = el('button', { type: 'button', class: 'boton ancho' }, 'Guardar y probar');
  guardar.addEventListener('click', async () => {
    const enlace = campo.value.trim();
    mostrarError('');
    if (!esEnlaceValido(enlace)) {
      mostrarError('El enlace debe ser como https://script.google.com/macros/s/…/exec?clave=…');
      return;
    }
    guardar.disabled = true;
    estado.textContent = 'Descargando…';
    const r = await descargarCalendario({ fetch: ctx.fetch, enlace, ahoraMs: Date.now() });
    guardar.disabled = false;
    almacen.guardarAjuste('calendarioEnlace', enlace);
    if (r.copia) {
      errorCalendario = '';
      almacen.guardarAjuste('calendarioCopia', r.copia);
      const n = r.copia.eventos.length;
      aviso(n === 1 ? '1 evento descargado' : n + ' eventos descargados');
    } else {
      errorCalendario = r.error;
      aviso('No se ha podido descargar el calendario');
    }
    ctx.refrescar();
  });

  const quitar = el('button', { type: 'button', class: 'boton secundario ancho' }, 'Quitar');
  quitar.addEventListener('click', () => {
    almacen.guardarAjuste('calendarioEnlace', null);
    almacen.guardarAjuste('calendarioCopia', null);
    errorCalendario = '';
    aviso('Calendario quitado');
    ctx.refrescar();
  });

  return el('section', { class: 'bloque' },
    el('h2', null, 'Calendario'),
    el('p', { class: 'suave' }, 'Muestra tus eventos de Google Calendar en Hoy y en la Semana. El enlace solo se guarda en este móvil.'),
    el('label', { for: 'enlace-calendario', class: 'campo-titulo' }, 'Enlace del calendario'),
    campo,
    guardar,
    enlaceGuardado ? quitar : null,
    estado,
    error,
    el('p', { class: 'suave' }, 'Cómo conseguir el enlace: sigue «Conectar Google Calendar» en el LEEME.md del proyecto.'));
}

/* La clave se guarda solo en este dispositivo; nunca se vuelve a enseñar ni sale en la copia. */
function bloqueClave(ctx) {
  const { almacen } = ctx;
  const hay = !!almacen.leerAjuste('claveClaude');
  const campo = el('input', {
    type: 'password', id: 'clave-claude', class: 'campo', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'sk-ant-…'
  });
  const estado = el('p', { class: 'suave', role: 'status' }, hay ? 'Clave guardada en este dispositivo.' : 'Aún no hay ninguna clave.');
  const error = el('p', { class: 'rotulo rotulo-error', role: 'alert', hidden: true });
  const mostrarError = texto => { error.textContent = texto; error.hidden = !texto; };
  const modelo = el('select', { id: 'modelo-claude', class: 'campo', onchange: e => {
    try { almacen.guardarAjuste('modeloClaude', e.target.value); aviso('Modelo guardado'); } catch (x) { mostrarError(x.message); }
  } }, Object.entries(MODELOS).map(([id, m]) => el('option', { value: id, selected: modeloValido(almacen.leerAjuste('modeloClaude')) === id }, m.nombre + ' (' + m.nota + ')')));

  const probar = el('button', { type: 'submit', class: 'boton ancho' }, 'Guardar y probar');
  async function guardar(e) {
    e.preventDefault();
    mostrarError('');
    const clave = limpiarClave(campo.value);
    if (!clave) return mostrarError('Pega la clave entera: empieza por sk-ant-. No se ha cambiado nada.');
    probar.disabled = true;
    estado.textContent = 'Comprobando…';
    const r = await probarClave({ fetch: ctx.fetch, clave, modelo: modelo.value });
    probar.disabled = false;
    // Sin conexión no se puede comprobar: se guarda igual y se dice.
    if (!r.ok && r.motivo !== 'conexion' && r.motivo !== 'espera') {
      estado.textContent = hay ? 'Sigue guardada la clave anterior.' : 'Aún no hay ninguna clave.';
      return mostrarError(r.error);
    }
    try { almacen.guardarAjuste('claveClaude', clave); } catch (x) { return mostrarError(x.message); }
    campo.value = '';
    aviso(r.ok ? 'Clave guardada: ya puedes dictar' : 'Clave guardada sin comprobar');
    ctx.refrescar();
  }

  return el('section', { class: 'bloque' },
    el('h2', null, 'Clave de Claude para dictar'),
    el('p', { class: 'suave' }, 'Claude ordena lo que dictas. Es un servicio de pago aparte de claude.ai. La clave solo se guarda en este dispositivo: ponla también en el otro si dictas desde los dos.'),
    estado,
    el('form', { class: 'pila', onsubmit: guardar },
      el('label', { for: 'clave-claude', class: 'campo-titulo' }, hay ? 'Cambiar la clave' : 'Tu clave'),
      campo,
      probar),
    error,
    el('label', { for: 'modelo-claude', class: 'campo-titulo' }, 'Modelo'),
    modelo,
    hay ? el('button', { type: 'button', class: 'boton secundario ancho', onclick: () => { almacen.guardarAjuste('claveClaude', null); aviso('Clave quitada'); ctx.refrescar(); } }, 'Quitar la clave') : null,
    el('details', { class: 'desplegable' }, el('summary', null, 'Cómo conseguir la clave'),
      el('ol', { class: 'pasos' },
        el('li', null, 'Entra en ', el('a', { href: 'https://platform.claude.com/keys/api-keys', target: '_blank', rel: 'noopener noreferrer' }, 'platform.claude.com'), ' y crea una cuenta si no la tienes.'),
        el('li', null, 'En Billing, añade saldo y pon un límite de gasto bajo.'),
        el('li', null, 'En API keys, pulsa «Create key» y elige un solo espacio de trabajo (workspace).'),
        el('li', null, 'Cópiala y pégala aquí. No se la mandes a nadie.'))),
    el('p', { class: 'suave' }, 'Al dictar se envían a Claude el texto, tus tareas y tus entrenos de esos días. Claude Opus 5.6 guarda lo enviado 30 días.'));
}

export function pintar(contenedor, ctx) {
  let claude;
  try {
    claude = bloqueClaude(ctx);
  } catch (e) {
    console.error(e);
    claude = claudeSinResumen();
  }
  contenedor.replaceChildren(
    el('h1', { class: 'titulo' }, 'Ajustes'),
    claude,
    bloqueClave(ctx),
    bloqueCopia(ctx),
    bloqueCalendario(ctx),
    el('section', { class: 'bloque' },
      el('h2', null, 'Contraseña del plan'),
      el('p', { class: 'suave' }, 'Escríbela si el plan se publicó con una contraseña nueva o si al principio seguiste con el plan de ejemplo.'),
      el('a', { class: 'boton secundario ancho', href: '#contraseña' }, 'Cambiar contraseña del plan')),
    el('section', { class: 'bloque' },
      el('h2', null, 'Cómo funciona cada semana'),
      el('ol', { class: 'pasos' },
        el('li', null, 'El viernes o el sábado, pulsa «Copiar para Claude» (arriba).'),
        el('li', null, 'Pega el texto en el chat con Claude y añade lo que quieras contarle.'),
        el('li', null, 'Claude publica el plan de la semana siguiente: lo verás al abrir la app.')),
      el('p', { class: 'suave' }, 'Haz una copia de seguridad de vez en cuando; la app te avisa si pasan más de 14 días.')));
}
