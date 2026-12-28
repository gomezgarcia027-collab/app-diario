/* Almacén de registros, lectura de números y copia de seguridad.
   Todo se guarda bajo claves que empiezan por «diario:». */

const CLAVE_DATOS = 'diario:datos';
const PREFIJO_AJUSTE = 'diario:ajuste:';
const CLAVE_INDICE = 'diario:ajustes-indice';
const FORMATO = 'app-diario-copia';
const VERSION = 1;
// Ajustes privados de este móvil (clave que descifra el plan, enlace y copia del calendario, clave de
// Claude y dictado sin organizar): nunca salen en la copia ni se importan.
const AJUSTES_PRIVADOS = ['clavePlan', 'calendarioEnlace', 'calendarioCopia', 'temporizador', 'claveClaude', 'dictadoPendiente'];

const datosVacios = () => ({
  dias: {}, temasEstudiados: {}, ajustesEntreno: {}, resueltos: {}, compraTachada: {}, ejerciciosPropios: {}, tareas: {}, ultimaCopia: null,
});
const registroVacio = () => ({ comidas: {}, series: {}, estudio: {}, habitos: {} });
const esObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const copiar = v => JSON.parse(JSON.stringify(v));

/** "78,4" o "78.4" -> 78.4; cualquier otra cosa -> null. */
export function leerNumero(texto) {
  if (typeof texto !== 'string') return null;
  const t = texto.trim();
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return null;
  return Number(t.replace(',', '.'));
}

/** Valida y completa unos datos importados; devuelve { datos } o { error }. */
function validarDatos(d) {
  if (!esObjeto(d)) return { error: 'La copia no trae datos válidos.' };
  const limpio = datosVacios();
  for (const campo of ['dias', 'temasEstudiados', 'ajustesEntreno', 'resueltos', 'compraTachada', 'ejerciciosPropios', 'tareas']) {
    if (d[campo] === undefined) continue;
    if (!esObjeto(d[campo])) return { error: `La copia tiene «${campo}» dañado.` };
    limpio[campo] = d[campo];
  }
  for (const [fecha, reg] of Object.entries(limpio.dias)) {
    if (!esObjeto(reg)) return { error: `La copia tiene dañado el día ${fecha}.` };
    limpio.dias[fecha] = { ...registroVacio(), ...reg };
  }
  if (d.ultimaCopia !== undefined && d.ultimaCopia !== null) {
    if (typeof d.ultimaCopia !== 'string') return { error: 'La copia tiene «ultimaCopia» dañado.' };
    limpio.ultimaCopia = d.ultimaCopia;
  }
  return { datos: copiar(limpio) };
}

export function crearAlmacen(storage) {
  const oyentes = [];

  const escribir = (clave, texto) => {
    try {
      storage.setItem(clave, texto);
    } catch (e) {
      throw new Error('No se pudo guardar en el móvil (¿falta espacio?). Haz una copia de seguridad y libera espacio.');
    }
  };
  const leerJSON = (clave, defecto) => {
    const t = storage.getItem(clave);
    if (t === null || t === undefined) return defecto;
    try { return JSON.parse(t); } catch { return defecto; }
  };
  const avisar = () => { for (const fn of oyentes) fn(); };

  const leerDatos = () => {
    const d = leerJSON(CLAVE_DATOS, null);
    return esObjeto(d) ? { ...datosVacios(), ...d } : datosVacios();
  };
  const escribirDatos = d => escribir(CLAVE_DATOS, JSON.stringify(d));
  const nombresAjustes = () => {
    const l = leerJSON(CLAVE_INDICE, []);
    return Array.isArray(l) ? l : [];
  };

  function instantanea() { return copiar(leerDatos()); }

  function leerDia(fecha) {
    const reg = leerDatos().dias[fecha];
    return copiar(reg ? { ...registroVacio(), ...reg } : registroVacio());
  }

  function actualizar(fn) {
    const d = instantanea();
    fn(d);
    escribirDatos(d);
    avisar();
  }

  function guardarDia(fecha, registro) {
    actualizar(d => { d.dias[fecha] = copiar(registro); });
  }

  function alCambiar(fn) { oyentes.push(fn); }

  function leerAjuste(clave) { return leerJSON(PREFIJO_AJUSTE + clave, null); }

  function guardarAjuste(clave, valor) {
    escribir(PREFIJO_AJUSTE + clave, JSON.stringify(valor));
    const nombres = nombresAjustes();
    if (!nombres.includes(clave)) escribir(CLAVE_INDICE, JSON.stringify([...nombres, clave]));
  }

  function exportar(hoy) {
    const datos = instantanea();
    datos.ultimaCopia = hoy;
    const ajustes = {};
    for (const nombre of nombresAjustes()) {
      if (AJUSTES_PRIVADOS.includes(nombre)) continue;
      const v = leerAjuste(nombre);
      if (v !== null) ajustes[nombre] = v;
    }
    escribirDatos(datos);
    avisar();
    return JSON.stringify({ formato: FORMATO, version: VERSION, exportado: hoy, datos, ajustes }, null, 2);
  }

  function importar(texto) {
    let copia;
    try { copia = JSON.parse(texto); } catch { return { ok: false, error: 'El archivo no es una copia de App Diario.' }; }
    if (!esObjeto(copia) || copia.formato !== FORMATO) return { ok: false, error: 'El archivo no es una copia de App Diario.' };
    if (copia.version !== VERSION) return { ok: false, error: `La copia es de otra versión (${copia.version}); esta app lee la versión ${VERSION}.` };
    const v = validarDatos(copia.datos);
    if (v.error) return { ok: false, error: v.error };
    if (copia.ajustes !== undefined && !esObjeto(copia.ajustes)) return { ok: false, error: 'La copia tiene «ajustes» dañado.' };

    const nuevos = {};
    for (const [k, val] of Object.entries(copia.ajustes || {})) if (!AJUSTES_PRIVADOS.includes(k)) nuevos[k] = val;
    const nombresNuevos = Object.keys(nuevos);
    for (const privado of AJUSTES_PRIVADOS) {
      if (nombresAjustes().includes(privado) || leerAjuste(privado) !== null) nombresNuevos.push(privado);
    }

    // Todo validado: se escribe, y si algo falla se restaura lo anterior.
    const viejos = nombresAjustes().filter(k => !AJUSTES_PRIVADOS.includes(k));
    const claves = new Set([CLAVE_DATOS, CLAVE_INDICE]);
    for (const k of [...viejos, ...Object.keys(nuevos)]) claves.add(PREFIJO_AJUSTE + k);
    const previo = new Map([...claves].map(c => [c, storage.getItem(c)]));
    try {
      escribirDatos(v.datos);
      for (const k of viejos) if (!(k in nuevos)) storage.removeItem(PREFIJO_AJUSTE + k);
      for (const [k, val] of Object.entries(nuevos)) escribir(PREFIJO_AJUSTE + k, JSON.stringify(val));
      escribir(CLAVE_INDICE, JSON.stringify(nombresNuevos));
    } catch (e) {
      for (const [c, t] of previo) {
        try { if (t === null || t === undefined) storage.removeItem(c); else storage.setItem(c, t); } catch { /* sin más remedio */ }
      }
      return { ok: false, error: e.message };
    }
    avisar();
    return { ok: true };
  }

  return { instantanea, leerDia, guardarDia, actualizar, alCambiar, exportar, importar, leerAjuste, guardarAjuste };
}
