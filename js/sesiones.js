/* Historial de un ejercicio a partir de los registros del móvil. */

/* Las n últimas sesiones anteriores a hoy con series apuntadas, la más reciente primero. */
export function ultimasSesiones(datos, ejercicio, hoy, n = 3) {
  return Object.keys(datos.dias || {})
    .filter(f => f < hoy)
    .sort()
    .reverse()
    .map(fecha => ({ fecha, serie: datos.dias[fecha].series?.[ejercicio] }))
    .filter(s => s.serie?.hechas?.length > 0)
    .slice(0, n)
    .map(({ fecha, serie }) => ({ fecha, objetivo: serie.objetivo, hechas: serie.hechas }));
}
