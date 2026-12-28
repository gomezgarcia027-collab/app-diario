/* Pruebas de la llamada a Claude con una red simulada. Uso: node pruebas/prueba-claude.js */
import assert from 'node:assert/strict';
import { preguntar, probarClave, limpiarClave, modeloValido, explicarError, MODELO_POR_DEFECTO } from '../js/claude.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };
const CLAVE = 'sk-ant-' + 'x'.repeat(30);
const red = (...respuestas) => {
  const f = async (url, opciones) => {
    f.llamadas.push({ url, opciones, cuerpo: opciones.body ? JSON.parse(opciones.body) : null });
    const r = respuestas.length > 1 ? respuestas.shift() : respuestas[0];
    if (r instanceof Error) throw r;
    return { ok: (r.estado ?? 200) < 400, status: r.estado ?? 200, json: async () => { if (r.cuerpo === undefined) throw new Error('sin JSON'); return r.cuerpo; } };
  };
  f.llamadas = [];
  return f;
};
const bien = (texto, extra = {}) => ({ cuerpo: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: texto }], ...extra } });
const pedir = (f, extra = {}) => preguntar({ fetch: f, clave: CLAVE, sistema: 'S', mensaje: 'M', esquema: { type: 'object' }, ...extra });

{
  const f = red(bien('{"a":1}'));
  assert.deepEqual(await pedir(f), { ok: true, texto: '{"a":1}' });
  const { url, opciones, cuerpo } = f.llamadas[0];
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(opciones.headers['x-api-key'], CLAVE);
  assert.equal(opciones.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(cuerpo.model, MODELO_POR_DEFECTO);
  assert.deepEqual(cuerpo.output_config, { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } });
  assert.ok(!opciones.body.includes(CLAVE) && !url.includes(CLAVE), 'la clave solo va en su cabecera');
  assert.equal(cuerpo.fallbacks, 'default');
  ok('petición con su forma y texto leído tras el razonamiento');

  const h = red(bien('{}'));
  await pedir(h, { modelo: 'claude-haiku-5-5' });
  assert.equal(h.llamadas[0].cuerpo.model, 'claude-haiku-5-5');
  assert.ok(!('fallbacks' in h.llamadas[0].cuerpo) && !('anthropic-beta' in h.llamadas[0].opciones.headers));
  ok('Haiku va sin relevo, que no lo admite');
}
{
  const fallo = async (respuesta, motivo, patron) => {
    const r = await pedir(red(respuesta));
    assert.deepEqual([r.ok, r.motivo], [false, motivo]);
    assert.match(r.error, patron);
  };
  const error = (estado, type, message = '') => ({ estado, cuerpo: { type: 'error', error: { type, message } } });
  await fallo(new TypeError('Failed to fetch'), 'conexion', /internet/);
  await fallo(error(401, 'authentication_error'), 'clave', /caducado/);
  await fallo(error(401, 'authentication_error', 'CORS requests are not allowed for this Organization'), 'clave', /app web/);
  await fallo(error(402, 'billing_error'), 'saldo', /saldo/);
  await fallo(error(400, 'invalid_request_error', 'Your credit balance is too low'), 'saldo', /saldo/);
  await fallo(error(400, 'invalid_request_error', 'must include the anthropic-workspace-id header'), 'clave', /workspace/);
  await fallo(error(404, 'not_found_error'), 'clave', /modelo/);
  await fallo(error(429, 'rate_limit_error'), 'espera', /límite/);
  await fallo(error(529, 'overloaded_error'), 'espera', /saturado/);
  await fallo({ estado: 502 }, 'espera', /saturado/);
  await fallo({ cuerpo: undefined }, 'otro', /contestado bien/);
  await fallo({ cuerpo: { stop_reason: 'refusal', content: [] } }, 'otro', /otra forma/);
  await fallo({ cuerpo: { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"a' }] } }, 'otro', /dos partes/);
  assert.match(explicarError(400, { error: { message: 'raro' } }).error, /raro/);
  ok('cada fallo se explica: sin conexión, clave, saldo, límite, saturación y respuestas cortadas');
}
{
  const mala = { cuerpo: { stop_reason: 'schema_enforcement_failed', content: [{ type: 'text', text: 'no' }] } };
  const f = red(mala, bien('{}'));
  assert.equal((await pedir(f)).ok, true);
  assert.equal(f.llamadas.length, 2);
  const g = red(mala);
  assert.equal((await pedir(g)).ok, false);
  assert.equal(g.llamadas.length, 2, 'solo se repite una vez');
  ok('si la respuesta no cumple la forma, se repite una sola vez');
}
{
  const lenta = (_, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('cortada'))));
  assert.match((await pedir(lenta, { esperaMs: 10 })).error, /tardado/);
  ok('corta si tarda demasiado');
}
{
  const f = red({ cuerpo: { id: 'claude-opus-5-6' } });
  assert.deepEqual(await probarClave({ fetch: f, clave: CLAVE }), { ok: true });
  assert.deepEqual([f.llamadas[0].url, f.llamadas[0].opciones.method], ['https://api.anthropic.com/v1/models/claude-opus-5-6', 'GET']);
  assert.equal(limpiarClave('  ' + CLAVE + '\n'), CLAVE);
  for (const x of ['', null, 'hola', 'sk-ant-corta', CLAVE + ' y más']) assert.equal(limpiarClave(x), null);
  assert.deepEqual([modeloValido(null), modeloValido('constructor'), modeloValido('claude-haiku-5-5')], [MODELO_POR_DEFECTO, MODELO_POR_DEFECTO, 'claude-haiku-5-5']);
  ok('probar la clave no gasta; claves y modelos raros no pasan');
}
console.log(n + ' pruebas correctas');
