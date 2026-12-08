/**
 * App Diario: puente con Google Calendar.
 *
 * Se pega en script.google.com (Proyecto nuevo) y se despliega como «Aplicación web».
 * Devuelve en JSON los eventos de tus calendarios visibles desde 7 días antes hasta
 * 28 días después de hoy. Solo se puede leer con la clave secreta (parámetro «clave»).
 *
 * Pasos (el detalle está en LEEME.md, «Conectar Google Calendar»):
 *   1. Ejecuta una vez la función crearClave y copia la clave que sale en el registro.
 *   2. Implementar > Nueva implementación > Aplicación web:
 *      «Ejecutar como: yo» y «Quién tiene acceso: cualquier usuario».
 *   3. Al enlace /exec que te da, añade ?clave=LA_CLAVE y pégalo en Ajustes > Calendario.
 */

// Cuántos días mirar hacia atrás y hacia delante.
var DIAS_ATRAS = 7;
var DIAS_ADELANTE = 28;

/**
 * Genera una clave aleatoria de 32 caracteres, la guarda en las propiedades del script
 * y la escribe en el registro de ejecución. Si la vuelves a ejecutar, la clave anterior
 * deja de valer (así se revoca el acceso).
 */
function crearClave() {
  // Un UUID sin guiones son 32 caracteres hexadecimales aleatorios.
  var clave = Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('CLAVE', clave);
  Logger.log('Tu clave es: ' + clave);
}

/** Se ejecuta cuando la app abre el enlace. */
function doGet(e) {
  var parametros = (e && e.parameter) || {};
  var resultado;

  // Paso 1: comprobar la clave. Sin clave guardada nadie entra.
  var guardada = PropertiesService.getScriptProperties().getProperty('CLAVE');
  if (!guardada || parametros.clave !== guardada) {
    resultado = { error: 'clave' };
  } else {
    resultado = {
      formato: 'app-diario-calendario',
      version: 1,
      generado: new Date().toISOString(),
      eventos: recogerEventos()
    };
  }
  return responder(resultado, parametros.callback);
}

/** Junta los eventos de todos los calendarios visibles en la ventana de días. */
function recogerEventos() {
  var ahora = new Date();
  var desde = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - DIAS_ATRAS);
  var hasta = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + DIAS_ADELANTE + 1);
  var eventos = [];

  // Paso 2: recorrer los calendarios que no están ocultos.
  var calendarios = CalendarApp.getAllCalendars();
  for (var i = 0; i < calendarios.length; i++) {
    var cal = calendarios[i];
    if (cal.isHidden() !== false) continue;
    var zona = cal.getTimeZone();

    // Paso 3: leer los eventos y saltar los que has rechazado.
    var lista = cal.getEvents(desde, hasta);
    for (var j = 0; j < lista.length; j++) {
      var ev = lista[j];
      if (ev.getMyStatus() === CalendarApp.GuestStatus.NO) continue;
      eventos.push(darFormato(ev, cal, zona));
    }
  }
  return eventos;
}

/** Un evento con la forma que lee la app. Las horas van en la hora local del calendario;
    las fechas de los de todo el día, en la zona del script (ver abajo). */
function darFormato(ev, cal, zona) {
  var todoElDia = ev.isAllDayEvent();
  var inicio, fin;
  if (todoElDia) {
    // Los de todo el día van como AAAA-MM-DD y con «fin» exclusivo (el día siguiente al último).
    // Apps Script los da a medianoche en la zona horaria del SCRIPT, así que se leen en esa zona
    // (en la del calendario, si es otra, podrían caer en otro día).
    var zonaScript = Session.getScriptTimeZone();
    inicio = Utilities.formatDate(ev.getAllDayStartDate(), zonaScript, 'yyyy-MM-dd');
    fin = Utilities.formatDate(ev.getAllDayEndDate(), zonaScript, 'yyyy-MM-dd');
  } else {
    inicio = Utilities.formatDate(ev.getStartTime(), zona, "yyyy-MM-dd'T'HH:mm");
    fin = Utilities.formatDate(ev.getEndTime(), zona, "yyyy-MM-dd'T'HH:mm");
  }
  return {
    id: ev.getId(),
    calendario: cal.getName(),
    color: cal.getColor(),
    titulo: ev.getTitle(),
    inicio: inicio,
    fin: fin,
    todoElDia: todoElDia
  };
}

/**
 * Devuelve el JSON. Si viene «callback» responde en JSONP (callback(json)); el nombre se
 * limpia para que solo tenga letras, números, _, $ y puntos, y nadie pueda colar código.
 */
function responder(objeto, callback) {
  var json = JSON.stringify(objeto);
  if (callback) {
    var nombre = String(callback).replace(/[^A-Za-z0-9_$.]/g, '');
    if (nombre) {
      return ContentService.createTextOutput(nombre + '(' + json + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
