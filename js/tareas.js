/* Tareas que pone el usuario (dictadas o escritas): se recuerdan cada día hasta que las marca.
   datos.tareas = { [id]: { nombre, area, creada, dia, limite, hecha, actividad? } }
   - dia: fecha en que toca, o null si está abierta hasta marcarla;
   - limite: fecha de entrega, o null; hecha: fecha en que se marcó, o null;
   - actividad: { tipo, minutos, km } si es una carrera u otra actividad por hacer.
   Funciones puras: sin DOM. Las que cambian algo mutan los datos que reciben. */
import { sumarDias, diasEntre, fechaLarga } from './fechas.js';
import { ACTIVIDADES } from './ejercicios.js';

export const AREAS_TAREA = { entreno: 'Entreno', master: 'Máster', estudio: 'Estudio', otra: 'Otra' };
export const NOMBRE_MAXIMO = 120;

const esObjeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && sumarDias(f, 0) === f;
export const llano = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fechaONull = f => (esFecha(f) ? f : null);

/* [{ id, ...tarea }] con solo las válidas (una copia importada puede traer algo dañado). */
export function listaTareas(datos) {
  return Object.entries(esObjeto(datos.tareas) ? datos.tareas : {})
    .filter(([, t]) => esObjeto(t) && typeof t.nombre === 'string' && t.nombre.trim() !== '')
    .map(([id, t]) => ({
      id, nombre: t.nombre, area: AREAS_TAREA[t.area] ? t.area : 'otra', creada: fechaONull(t.creada),
      dia: fechaONull(t.dia), limite: fechaONull(t.limite), hecha: fechaONull(t.hecha),
      ...(esObjeto(t.actividad) && ACTIVIDADES[t.actividad.tipo] ? { actividad: t.actividad } : {})
    }));
}

// Primero lo que antes vence o toca; después, lo que lleva más tiempo abierto.
const porUrgencia = (a, b) => {
  const x = a.limite || a.dia || '9', y = b.limite || b.dia || '9';
  return x < y ? -1 : x > y ? 1 : (a.creada || '') < (b.creada || '') ? -1 : (a.creada || '') > (b.creada || '') ? 1 : 0;
};

/* Lo que se enseña ese día: { pendientes, hechas (ese día), proximas (tocan más adelante) }. */
export function tareasDelDia(datos, fecha) {
  const todas = listaTareas(datos);
  const sinHacer = todas.filter(t => !t.hecha).sort(porUrgencia);
  return {
    pendientes: sinHacer.filter(t => !t.dia || t.dia <= fecha),
    hechas: todas.filter(t => t.hecha === fecha),
    proximas: sinHacer.filter(t => t.dia && t.dia > fecha)
  };
}

/* Las ya marcadas, de la más reciente a la más antigua. */
export const historial = datos => listaTareas(datos).filter(t => t.hecha).sort((a, b) => (a.hecha < b.hecha ? 1 : a.hecha > b.hecha ? -1 : 0));

const dias = n => n + (n === 1 ? ' día' : ' días');

/* «Entrega mañana · llevas 3 días con ella». */
export function textoTarea(t, hoy) {
  const partes = [];
  if (t.limite) {
    const n = diasEntre(hoy, t.limite);
    partes.push(n < 0 ? 'El plazo acabó hace ' + dias(-n) : n === 0 ? 'El plazo acaba hoy' : n === 1 ? 'El plazo acaba mañana' : 'Quedan ' + dias(n) + ' de plazo');
  }
  if (t.dia) {
    const n = diasEntre(t.dia, hoy);
    partes.push(n === 0 ? 'Para hoy' : n === 1 ? 'Era para ayer' : n > 1 ? 'Era para hace ' + dias(n) : 'Para el ' + fechaLarga(t.dia));
  } else {
    const n = t.creada ? diasEntre(t.creada, hoy) : 0;
    if (n > 0) partes.push('Llevas ' + dias(n) + ' con ella');
    else if (!partes.length) partes.push('Desde hoy');
  }
  return partes.join(' · ');
}

/* La tarea sin hacer que se llama igual (sin distinguir mayúsculas, acentos ni signos), o null.
   Con días distintos son dos tareas: «correr» el lunes y el miércoles. */
export const tareaIgual = (datos, nombre, dia = null) => listaTareas(datos)
  .find(t => !t.hecha && llano(t.nombre) === llano(nombre) && (!dia || !t.dia || t.dia === dia)) || null;

function idNuevo(tareas) {
  const numeros = Object.keys(tareas).map(id => Number(/^t(\d+)$/.exec(id)?.[1] || 0));
  return 't' + (Math.max(0, ...numeros) + 1);
}

/* Crea la tarea y devuelve su id. Si ya hay una igual sin hacer, no la repite:
   le pone el día y el plazo nuevos, si vienen, y devuelve { id, repetida: true }. */
export function crearTarea(datos, { nombre, area = 'otra', dia = null, limite = null, actividad = null }, hoy) {
  if (!esObjeto(datos.tareas)) datos.tareas = {};
  const limpio = nombre.trim().replace(/\s+/g, ' ').slice(0, NOMBRE_MAXIMO);
  const igual = tareaIgual(datos, limpio, dia);
  if (igual) {
    const t = datos.tareas[igual.id];
    if (dia) t.dia = dia;
    if (limite) t.limite = limite;
    if (actividad) t.actividad = actividad;
    return { id: igual.id, repetida: true };
  }
  const id = idNuevo(datos.tareas);
  datos.tareas[id] = { nombre: limpio, area: AREAS_TAREA[area] ? area : 'otra', creada: hoy, dia, limite, hecha: null, ...(actividad ? { actividad } : {}) };
  return { id, repetida: false };
}

/* Marca o desmarca. Si es una actividad, también apunta o quita su registro de ese día:
   hecho = { minutos, km } son los datos reales; sin ellos valen los previstos. */
export function marcarTarea(datos, id, hecha, hoy, hecho = null) {
  const t = datos.tareas?.[id];
  if (!t) return false;
  quitarRegistro(datos, id);
  t.hecha = hecha ? hoy : null;
  if (hecha && t.actividad) {
    const minutos = hecho?.minutos ?? t.actividad.minutos;
    const km = hecho?.km ?? t.actividad.km;
    if (minutos > 0) {
      datos.dias ??= {};
      const r = datos.dias[hoy] ??= { comidas: {}, series: {}, estudio: {}, habitos: {} };
      r.cardio = [...(Array.isArray(r.cardio) ? r.cardio : []), { tipo: t.actividad.tipo, minutos, ...(km > 0 ? { km } : {}), tarea: id }];
    }
  }
  return true;
}

function quitarRegistro(datos, id) {
  for (const r of Object.values(datos.dias || {})) {
    if (Array.isArray(r?.cardio) && r.cardio.some(c => c?.tarea === id)) r.cardio = r.cardio.filter(c => c?.tarea !== id);
  }
}

/* Quita la tarea de la lista. Lo que ya se entrenó sigue apuntado. */
export function quitarTarea(datos, id) {
  if (!datos.tareas?.[id]) return false;
  for (const r of Object.values(datos.dias || {})) {
    if (Array.isArray(r?.cardio)) for (const c of r.cardio) if (c?.tarea === id) delete c.tarea;
  }
  delete datos.tareas[id];
  return true;
}
