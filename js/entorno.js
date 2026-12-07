/* Reloj de la app y service worker, con los atajos de desarrollo solo en localhost. */
import { hoyISO, ahoraLocal, sumarDias } from './fechas.js';

const esLocal = u => u.hostname === 'localhost' || u.hostname === '127.0.0.1';

/* { hoy, ahora } locales. En localhost, ?hoy=AAAA-MM-DD simula ese día a la hora actual. */
export function relojDe(url, fecha = new Date()) {
  const real = { hoy: hoyISO(fecha), ahora: ahoraLocal(fecha) };
  const u = new URL(url);
  const simulado = u.searchParams.get('hoy');
  if (!esLocal(u) || !simulado || !/^\d{4}-\d{2}-\d{2}$/.test(simulado) || sumarDias(simulado, 0) !== simulado) return real;
  return { hoy: simulado, ahora: simulado + real.ahora.slice(10) };
}

/* En localhost la caché del service worker serviría archivos viejos mientras se desarrolla. */
export function usarServiceWorker(url) {
  const u = new URL(url);
  return !esLocal(u) || u.searchParams.get('sw') === '1';
}

/* Al volver a la app solo se repinta si cambió el día o venció un «Mañana» entretanto;
   así no se borra de la pantalla lo que se estaba escribiendo. */
export function hayQueRepintar(antes, despues, resueltos) {
  if (antes.hoy !== despues.hoy) return true;
  return Object.values(resueltos || {}).some(r =>
    r && r.estado === 'manana' && antes.ahora < r.hasta && r.hasta <= despues.ahora);
}

const MEDIA_HORA = 30 * 60 * 1000;

/* Al volver a la app se busca un plan nuevo si cambió el día o pasó más de media hora desde
   la última carga (iOS reanuda la app instalada sin recargarla). Tiempos en milisegundos. */
export function hayQueRecargarPlan(antes, despues, ultimaCarga, ahoraMs) {
  return antes.hoy !== despues.hoy || ahoraMs - ultimaCarga > MEDIA_HORA;
}

/* Tras recargar solo se repinta si llegó otro plan, cambió el origen o ahora pide la contraseña. */
export function cambioLaCarga(antes, despues) {
  if (!antes) return true;
  return (antes.plan?.actualizado ?? null) !== (despues.plan?.actualizado ?? null) ||
    antes.origen !== despues.origen || !!antes.pideContraseña !== !!despues.pideContraseña;
}
