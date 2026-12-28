/* Llamada a Claude desde el navegador, con la clave que el usuario guarda en Ajustes.
   Sin dependencias: una petición a la API de mensajes. La clave solo viaja a api.anthropic.com. */

const API = 'https://api.anthropic.com/v1/';
const VERSION_API = '2026-10-21';
const ESPERA_MS = 90000;
const MAX_TOKENS = 8000;

export const MODELOS = {
  'claude-opus-5-6': { nombre: 'Claude Opus 5.6', nota: 'el mejor', relevo: true },
  'claude-haiku-5-5': { nombre: 'Claude Haiku 5.5', nota: 'más barato' }
};
export const MODELO_POR_DEFECTO = 'claude-opus-5-6';
export const modeloValido = m => (Object.hasOwn(MODELOS, m ?? '') ? m : MODELO_POR_DEFECTO);

/* Limpia lo pegado; null si no parece una clave de la API. */
export function limpiarClave(texto) {
  const t = String(texto || '').trim();
  return /^sk-ant-[\w-]{20,}$/.test(t) ? t : null;
}

const cabeceras = clave => ({
  'content-type': 'application/json',
  'x-api-key': clave,
  'anthropic-version': VERSION_API,
  // Sin esta cabecera la API rechaza las peticiones hechas desde un navegador.
  'anthropic-dangerous-direct-browser-access': 'true'
});

/* Un fallo de la API en palabras: { motivo, error }. motivo: 'clave', 'saldo', 'espera' u 'otro'. */
export function explicarError(estado, cuerpo) {
  const tipo = cuerpo?.error?.type || '';
  const detalle = String(cuerpo?.error?.message || '');
  if (estado === 402 || tipo === 'billing_error' || /credit balance/i.test(detalle)) {
    return { motivo: 'saldo', error: 'Tu cuenta de Claude no tiene saldo para esto. Añádelo en platform.claude.com, en Billing.' };
  }
  if (/CORS requests are not allowed/i.test(detalle)) {
    return { motivo: 'clave', error: 'Tu organización de Claude no permite usar la clave desde una app web.' };
  }
  if (/anthropic-workspace-id/i.test(detalle)) {
    return { motivo: 'clave', error: 'Esta clave vale para toda la organización. Crea otra limitada a un solo espacio de trabajo (workspace).' };
  }
  if (estado === 401) return { motivo: 'clave', error: 'La clave de Claude no vale o ha caducado. Revísala en Ajustes.' };
  if (estado === 403) return { motivo: 'clave', error: 'Esta clave no tiene permiso para usar Claude. Revísala en platform.claude.com.' };
  if (estado === 404) return { motivo: 'clave', error: 'Tu cuenta no puede usar este modelo. Elige otro en Ajustes.' };
  if (estado === 429) return { motivo: 'espera', error: 'Has llegado al límite de uso de tu cuenta de Claude. Espera un minuto o revisa tu límite de gasto.' };
  if (estado >= 500) return { motivo: 'espera', error: 'Claude está saturado ahora mismo. Prueba otra vez en un minuto.' };
  if (/data retention/i.test(detalle)) return { motivo: 'clave', error: 'Tu cuenta no permite este modelo por su ajuste de retención de datos. Elige otro en Ajustes.' };
  return { motivo: 'otro', error: 'Claude no ha aceptado la petición' + (detalle ? ': ' + detalle.slice(0, 200) : ' (código ' + estado + ').') };
}

async function pedir(fetchApp, ruta, opciones, esperaMs) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), esperaMs);
  try {
    const r = await fetchApp(API + ruta, { ...opciones, signal: corte.signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
    let cuerpo = null;
    try { cuerpo = await r.json(); } catch (e) { if (corte.signal.aborted) throw e; }
    if (!r.ok) return { ok: false, ...explicarError(r.status, cuerpo) };
    return { ok: true, cuerpo };
  } catch {
    return corte.signal.aborted
      ? { ok: false, motivo: 'espera', error: 'Claude ha tardado demasiado en contestar. Prueba otra vez.' }
      : { ok: false, motivo: 'conexion', error: 'No hay conexión con Claude. Prueba otra vez cuando tengas internet.' };
  } finally {
    clearTimeout(reloj);
  }
}

/* Pide una respuesta con la forma de esquema: { ok: true, texto } (JSON sin leer) o { ok: false, motivo, error }. */
export async function preguntar({ fetch: fetchApp, clave, modelo, sistema, mensaje, esquema, esperaMs = ESPERA_MS }) {
  const id = modeloValido(modelo);
  const relevo = MODELOS[id].relevo === true;
  const opciones = {
    method: 'POST',
    // Si los filtros del modelo rechazan por error la petición, la propia API la pasa a otro.
    headers: { ...cabeceras(clave), ...(relevo ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
    body: JSON.stringify({
      model: id, max_tokens: MAX_TOKENS, ...(relevo ? { fallbacks: 'default' } : {}),
      system: sistema, messages: [{ role: 'user', content: mensaje }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: esquema } }
    })
  };
  for (let intento = 1; ; intento++) {
    const r = await pedir(fetchApp, 'messages', opciones, esperaMs);
    if (!r.ok) return r;
    const parada = r.cuerpo?.stop_reason;
    if (parada === 'schema_enforcement_failed' && intento === 1) continue;
    if (parada === 'refusal') return { ok: false, motivo: 'otro', error: 'Claude no ha querido responder a ese texto. Prueba a decirlo de otra forma.' };
    if (parada === 'max_tokens') return { ok: false, motivo: 'otro', error: 'Es demasiado de una vez. Díctalo en dos partes.' };
    // Antes del texto puede venir algún bloque de razonamiento: se busca por tipo.
    const texto = (r.cuerpo?.content || []).filter(b => b?.type === 'text').map(b => b.text).join('');
    if (parada !== 'end_turn' || !texto) return { ok: false, motivo: 'otro', error: 'Claude no ha contestado bien. Prueba otra vez.' };
    return { ok: true, texto };
  }
}

/* Comprueba la clave y el modelo sin gastar: consulta la ficha del modelo. No comprueba el saldo. */
export async function probarClave({ fetch: fetchApp, clave, modelo, esperaMs = 20000 }) {
  const r = await pedir(fetchApp, 'models/' + modeloValido(modelo), { method: 'GET', headers: cabeceras(clave) }, esperaMs);
  return r.ok ? { ok: true } : r;
}
