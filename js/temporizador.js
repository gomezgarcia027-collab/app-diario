/* Temporizador de estudio: lógica pura. Todo se calcula con la hora guardada (ms), nunca contando
   ticks, así que sobrevive a cerrar la app. T = { fecha, bloque, minutos, inicioMs, pausadoMs, pausaDesdeMs|null }. */

const MIN = 60000;

export function crearTemporizador(fecha, bloque, minutos, ahoraMs) {
  return { fecha, bloque, minutos, inicioMs: ahoraMs, pausadoMs: 0, pausaDesdeMs: null };
}

// Tiempo realmente contado: sin las pausas (la pausa en curso tampoco cuenta).
const transcurridoMs = (t, ahoraMs) => Math.max(0, (t.pausaDesdeMs ?? ahoraMs) - t.inicioMs - t.pausadoMs);

export const restanteMs = (t, ahoraMs) => Math.max(0, t.minutos * MIN - transcurridoMs(t, ahoraMs));

export const terminado = (t, ahoraMs) => restanteMs(t, ahoraMs) === 0;

export const pausar = (t, ahoraMs) => (t.pausaDesdeMs === null ? { ...t, pausaDesdeMs: ahoraMs } : t);

export const seguir = (t, ahoraMs) =>
  t.pausaDesdeMs === null ? t : { ...t, pausadoMs: t.pausadoMs + (ahoraMs - t.pausaDesdeMs), pausaDesdeMs: null };

/* Minutos a apuntar al terminar: redondeados, mínimo 1 y como mucho los del bloque. */
export const minutosHechos = (t, ahoraMs) =>
  Math.min(t.minutos, Math.max(1, Math.round(transcurridoMs(t, ahoraMs) / MIN)));

const RUTAS = ['hoy', 'semana', 'compra', 'entreno', 'estudios', 'progreso', 'ajustes', 'contraseña', 'temporizador'];

/* '#estudio/<fecha>/<id>' abre el temporizador; '#nombre' abre esa pantalla; lo demás, «hoy». */
export function rutaDe(hash, conocidas = RUTAS) {
  const hoy = { nombre: 'hoy', parametros: [] };
  let partes;
  try { partes = String(hash || '').replace(/^#/, '').split('/').map(decodeURIComponent); } catch { return hoy; }
  if (partes[0] === 'estudio') {
    return partes.length === 3 && partes[1] && partes[2] ? { nombre: 'temporizador', parametros: [partes[1], partes[2]] } : hoy;
  }
  return partes.length === 1 && conocidas.includes(partes[0]) ? { nombre: partes[0], parametros: [] } : hoy;
}
