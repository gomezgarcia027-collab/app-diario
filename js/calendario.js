/* Puente con Google Calendar: valida la copia que devuelve el script, filtra por día y
   decide cuándo descargar. Funciones puras salvo descargarCalendario, que recibe su fetch. */
import { cubreFecha } from './agenda.js';
import { sumarDias } from './fechas.js';

const FORMATO = 'app-diario-calendario';
const ERROR_CLAVE = 'La clave del enlace no es válida';
const MINUTOS_REFRESCO = 15;
const HORAS_VIEJO = 24;

const esObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const esFecha = t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t);
const esFechaHora = t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t);

function eventoValido(e) {
  if (!esObjeto(e)) return false;
  if (typeof e.id !== 'string' || !e.id) return false;
  if (typeof e.titulo !== 'string' || !e.titulo) return false;
  return e.todoElDia ? esFecha(e.inicio) : esFechaHora(e.inicio);
}

/* «fin» con la misma forma que «inicio» según todoElDia; si no, el propio inicio (con hora)
   o el día siguiente (todo el día, fin exclusivo). */
function finValido(e) {
  if (e.todoElDia) return esFecha(e.fin) ? e.fin : sumarDias(e.inicio, 1);
  return esFechaHora(e.fin) ? e.fin : e.inicio;
}

/* Comprueba la respuesta del script y se queda solo con los eventos utilizables. */
export function validarCalendario(json) {
  if (!esObjeto(json)) return { ok: false, error: 'La respuesta del calendario no es válida' };
  if (json.error === 'clave') return { ok: false, error: ERROR_CLAVE };
  if (json.formato !== FORMATO || json.version !== 1 || !Array.isArray(json.eventos)) {
    return { ok: false, error: 'La respuesta del calendario no es válida' };
  }
  const eventos = json.eventos.filter(eventoValido).map(e => ({
    id: e.id,
    calendario: typeof e.calendario === 'string' ? e.calendario : '',
    color: typeof e.color === 'string' ? e.color : '',
    titulo: e.titulo,
    inicio: e.inicio,
    fin: finValido(e),
    todoElDia: !!e.todoElDia
  }));
  return { ok: true, copia: { formato: FORMATO, version: 1, generado: json.generado || '', eventos } };
}

/* Los eventos de la copia que tocan ese día local. */
export function eventosDelDia(copia, fecha) {
  if (!copia || !Array.isArray(copia.eventos)) return [];
  return copia.eventos.filter(e => cubreFecha(e, fecha));
}

/* Texto del estado en Ajustes; «viejo» pasadas 24 h desde la descarga. */
export function estadoCalendario(copia, ahoraMs) {
  if (!copia || typeof copia.descargado !== 'number') return { texto: 'Sin datos del calendario', viejo: true };
  const minutos = Math.max(0, Math.floor((ahoraMs - copia.descargado) / 60000));
  if (minutos < 60) {
    return { texto: minutos < 1 ? 'Actualizado ahora' : `Actualizado hace ${minutos} min`, viejo: false };
  }
  const horas = Math.floor(minutos / 60);
  return { texto: `Sin conexión: usando lo de hace ${horas} h`, viejo: horas >= HORAS_VIEJO };
}

/* ¿Toca descargar? Sí si no hay copia o tiene más de 15 minutos. */
export function hayQueDescargar(copia, ahoraMs) {
  if (!copia || typeof copia.descargado !== 'number') return true;
  return ahoraMs - copia.descargado > MINUTOS_REFRESCO * 60000;
}

/* Descarga y valida. Nunca lanza: devuelve { copia } o { error }. */
export async function descargarCalendario({ fetch, enlace, ahoraMs, tiempoMs = 10000 }) {
  if (!esEnlaceValido(enlace)) return { error: 'El enlace del calendario no es válido' };
  const control = new AbortController();
  let reloj;
  const limite = new Promise((_, rechazar) => {
    reloj = setTimeout(() => {
      control.abort();
      rechazar(new Error('tiempo'));
    }, tiempoMs);
  });
  const pedir = (async () => {
    const respuesta = await fetch(enlace.trim(), { signal: control.signal });
    if (!respuesta.ok) return { error: `El calendario respondió con error (${respuesta.status})` };
    const v = validarCalendario(await respuesta.json());
    if (!v.ok) return { error: v.error };
    return { copia: { ...v.copia, descargado: ahoraMs } };
  })();
  try {
    return await Promise.race([pedir, limite]);
  } catch (e) {
    pedir.catch(() => {});
    return { error: e.message === 'tiempo' ? 'El calendario tardó demasiado en responder' : 'No se pudo descargar el calendario' };
  } finally {
    clearTimeout(reloj);
  }
}

/* https://script.google.com/macros/s/…/exec?…clave=… */
export function esEnlaceValido(texto) {
  if (typeof texto !== 'string') return false;
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\?(?:[^#\s]*&)?clave=[^&#\s]+/.test(texto.trim());
}
