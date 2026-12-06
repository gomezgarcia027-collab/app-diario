/* Fechas locales en formato "AAAA-MM-DD". Nunca se usa toISOString (da la fecha UTC). */

const dos = n => String(n).padStart(2, '0');
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function aFecha(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

function aISO(f) {
  return f.getFullYear() + '-' + dos(f.getMonth() + 1) + '-' + dos(f.getDate());
}

export function hoyISO(ahora = new Date()) {
  return aISO(ahora);
}

export function ahoraLocal(ahora = new Date()) {
  return aISO(ahora) + 'T' + dos(ahora.getHours()) + ':' + dos(ahora.getMinutes());
}

export function sumarDias(fecha, n) {
  const f = aFecha(fecha);
  f.setDate(f.getDate() + n);
  return aISO(f);
}

export function lunesDe(fecha) {
  const f = aFecha(fecha);
  return sumarDias(fecha, -((f.getDay() + 6) % 7));
}

export function diasEntre(a, b) {
  const x = aFecha(a), y = aFecha(b);
  // Se usa UTC solo para contar días enteros sin que influya el cambio de hora.
  return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) -
    Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 86400000);
}

export function nombreDia(fecha) {
  return DIAS[aFecha(fecha).getDay()];
}

export function fechaLarga(fecha) {
  const f = aFecha(fecha);
  return nombreDia(fecha) + ' ' + f.getDate() + ' de ' + MESES[f.getMonth()];
}
