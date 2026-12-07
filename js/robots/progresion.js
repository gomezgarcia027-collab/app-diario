/* Robot entrenador de progresión: propone subir o bajar el peso según las últimas sesiones. */

const num = x => String(x).replace('.', ',');

function completa({ objetivo, hechas }) {
  return hechas.length >= objetivo.series &&
    hechas.every(h => h.reps >= objetivo.reps && h.kg >= objetivo.peso);
}

function incrementoDe(ficha) {
  if (!ficha) return 1;
  if (ficha.incremento != null) return ficha.incremento;
  return ficha.tipo === 'compuesto' ? 2.5 : 1;
}

// Sesiones del ejercicio anteriores a hoy con series apuntadas, la más reciente primero.
function sesionesDe(ejercicio, datos, hoy) {
  return Object.keys(datos.dias || {})
    .filter(f => f < hoy)
    .sort()
    .reverse()
    .map(f => ({ fecha: f, serie: datos.dias[f].series?.[ejercicio] }))
    .filter(s => s.serie && s.serie.hechas?.length > 0);
}

export function robotProgresion(plan, datos, hoy) {
  const ejercicios = new Set();
  for (const dia of Object.values(datos.dias || {})) {
    for (const e of Object.keys(dia.series || {})) ejercicios.add(e);
  }
  const avisos = [];
  for (const e of [...ejercicios].sort()) {
    const sesiones = sesionesDe(e, datos, hoy);
    if (!sesiones.length) continue;
    const ultima = sesiones[0];
    // El entrenador ya la vio en el resumen y la tuvo en cuenta en el plan publicado después.
    if (plan.actualizado && ultima.fecha < plan.actualizado) continue;
    const { objetivo } = ultima.serie;
    if (!(objetivo.peso > 0)) continue;
    const ficha = plan.ejercicios?.[e];
    const nombre = ficha?.nombre ?? e;

    if (completa(ultima.serie)) {
      const peso = objetivo.peso + incrementoDe(ficha);
      avisos.push({
        id: `progresion:${e}:${ultima.fecha}`, robot: 'progresion', nivel: 'info',
        titulo: `${nombre}: toca subir`,
        texto: `Completaste las ${objetivo.series}×${objetivo.reps} de ${nombre} con ${num(objetivo.peso)} kg. La próxima vez prueba con ${num(peso)} kg`,
        accion: { tipo: 'ajustar-peso', ejercicio: e, peso }
      });
    } else if (sesiones[1] && !completa(sesiones[1].serie) && sesiones[1].serie.objetivo.peso === objetivo.peso) {
      const peso = Math.floor(objetivo.peso * 0.9 * 2) / 2;
      avisos.push({
        id: `progresion:${e}:${ultima.fecha}`, robot: 'progresion', nivel: 'atencion',
        titulo: `${nombre}: una semana de afianzar`,
        texto: `${nombre} se te ha resistido dos sesiones con ${num(objetivo.peso)} kg. Baja a ${num(peso)} kg, afianza la técnica y vuelve a subir`,
        accion: { tipo: 'ajustar-peso', ejercicio: e, peso }
      });
    }
  }
  return avisos;
}
