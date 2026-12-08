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

/* Repintar en segundo plano (al volver a la app, al llegar el calendario o un plan nuevo) sigue
   una sola regla: nunca mientras se escribe en un campo de la pantalla, porque repintar borraría lo
   escrito (los campos guardan en «change») y cerraría el teclado. Lo que no se repinta ahora se ve
   en el siguiente pintado, que vuelve a leerlo todo. */

/* ¿Hay un campo (input, textarea o select) de la pantalla con el foco? Recibe el contenedor de la
   pantalla y el elemento activo (document.activeElement). */
export function escribiendoEn(contenedor, activo) {
  return !!activo && activo !== contenedor && !!contenedor?.contains(activo) &&
    typeof activo.matches === 'function' && activo.matches('input, textarea, select');
}

const CINCO_MINUTOS = 5 * 60 * 1000;

/* Al volver a la app se repinta si cambió el día, venció un «Mañana» o se completó un temporizador
   entretanto; y en «Hoy», además, si pasaron 5 minutos desde el último pintado, para que
   «Ahora / siguiente» y la línea de la hora no se queden viejos (iOS reanuda la app sin recargarla).
   Opciones: ruta (la pantalla pintada), msDesdePintado, vencido (se completó un temporizador)
   y escribiendo (hay un campo con el foco: entonces nunca). */
export function hayQueRepintar(antes, despues, resueltos, { ruta = null, msDesdePintado = 0, vencido = false, escribiendo = false } = {}) {
  if (escribiendo) return false;
  if (vencido || antes.hoy !== despues.hoy) return true;
  if (ruta === 'hoy' && msDesdePintado >= CINCO_MINUTOS) return true;
  return Object.values(resueltos || {}).some(r =>
    r && r.estado === 'manana' && antes.ahora < r.hasta && r.hasta <= despues.ahora);
}

/* Tras descargar el calendario en segundo plano. La copia solo se guarda si el enlace sigue siendo el
   que se descargó (si entretanto se pulsó «Quitar» o se cambió, la descarga ya no vale). Se repinta
   solo si además cambiaron los eventos, la pantalla los enseña (Hoy o Semana) y no se está escribiendo. */
export function trasDescargarCalendario({ enlace, enlaceActual, antes, copia, ruta, escribiendo = false }) {
  if (!copia || !enlace || enlace !== enlaceActual) return { guardar: false, repintar: false };
  const cambiaron = JSON.stringify(antes?.eventos ?? null) !== JSON.stringify(copia.eventos);
  return { guardar: true, repintar: cambiaron && !escribiendo && (ruta === 'hoy' || ruta === 'semana') };
}

const MEDIA_HORA = 30 * 60 * 1000;

/* Al volver a la app se busca un plan nuevo si cambió el día o pasó más de media hora desde
   la última carga (iOS reanuda la app instalada sin recargarla). Tiempos en milisegundos. */
export function hayQueRecargarPlan(antes, despues, ultimaCarga, ahoraMs) {
  return antes.hoy !== despues.hoy || ahoraMs - ultimaCarga > MEDIA_HORA;
}

/* Tras recargar solo se repinta si llegó otro plan, cambió el origen o ahora pide la contraseña
   (y, como todo repintado en segundo plano, no mientras se escribe: lo comprueba app.js). */
export function cambioLaCarga(antes, despues) {
  if (!antes) return true;
  return (antes.plan?.actualizado ?? null) !== (despues.plan?.actualizado ?? null) ||
    antes.origen !== despues.origen || !!antes.pideContraseña !== !!despues.pideContraseña;
}
