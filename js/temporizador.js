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

const RUTAS = ['hoy', 'dictar', 'semana', 'compra', 'fisico', 'entreno', 'estudios', 'progreso', 'ajustes', 'contraseña', 'temporizador'];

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

/* Apunta el bloque como hecho (misma forma que la casilla manual de Hoy). */
export function apuntarBloque(almacen, fecha, bloque, minutos) {
  almacen.actualizar(d => {
    const r = d.dias[fecha] ??= { comidas: {}, series: {}, estudio: {}, habitos: {} };
    for (const k of ['comidas', 'series', 'estudio', 'habitos']) r[k] ??= {};
    r.estudio[bloque] = { hecho: true, minutos };
  });
}

// Último bloque terminado, para enseñar «¡Bloque hecho!» una vez aunque ya esté apuntado.
let recienHecho = null;
export const anotarRecienHecho = h => { recienHecho = h; };
export const olvidarRecienHecho = () => { recienHecho = null; };
export const recienHechoDe = (fecha, bloque) =>
  recienHecho && recienHecho.fecha === fecha && recienHecho.bloque === bloque ? recienHecho : null;
// Para «#temporizador» sin parámetros: el último terminado, sea cual sea.
export const ultimoRecienHecho = () => recienHecho;

/* Si el temporizador guardado ya se agotó (la app estaba cerrada o en segundo plano), apunta el bloque
   con sus minutos y lo borra. Devuelve el temporizador completado o null (también si no se pudo guardar:
   entonces el temporizador se conserva). Lo llama app.js antes de pintar. */
export function completarVencido(almacen, ahoraMs) {
  const t = almacen.leerAjuste('temporizador');
  if (!t || !terminado(t, ahoraMs)) return null;
  try {
    apuntarBloque(almacen, t.fecha, t.bloque, t.minutos);
  } catch (e) {
    console.error(e);
    return null;
  }
  almacen.guardarAjuste('temporizador', null);
  anotarRecienHecho({ fecha: t.fecha, bloque: t.bloque, minutos: t.minutos });
  return t;
}
