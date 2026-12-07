/* Robot vigilante de exámenes: temas atrasados, ritmo de estudio y cuenta atrás. */
import { diasEntre, sumarDias, lunesDe, fechaLarga } from '../fechas.js';
import { diaDelPlan } from '../plan.js';

const UMBRAL_RITMO = 0.7;
const DIAS_PRONTO = 14;

// "20 de diciembre": fechaLarga sin el nombre del día.
const fechaCorta = f => fechaLarga(f).split(' ').slice(1).join(' ');
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

// Bloques del plan (fechas reales, no semanas repetidas) con ese tema.
function bloquesDelTema(plan, temaId) {
  const salida = [];
  for (const semana of plan.semanas || []) {
    for (const [fecha, dia] of Object.entries(semana.dias || {})) {
      for (const b of dia.estudio || []) {
        if (b.tema === temaId) salida.push({ fecha, bloque: b });
      }
    }
  }
  return salida;
}

const todosHechos = (datos, bloques) => bloques.length > 0 &&
  bloques.every(({ fecha, bloque }) => datos.dias?.[fecha]?.estudio?.[bloque.id]?.hecho === true);

/* Estudiado: marcado a mano o con todos sus bloques hechos (también los que aún no han llegado).
   Vencido: pasó el límite y no está al día, es decir, falta algún bloque de hasta hoy. */
function estadoTema(plan, datos, tema, hoy) {
  const manual = datos.temasEstudiados?.[tema.id] === true;
  const bloques = bloquesDelTema(plan, tema.id);
  const estudiado = manual || todosHechos(datos, bloques);
  const alDia = estudiado || todosHechos(datos, bloques.filter(b => b.fecha <= hoy));
  return { tema, estudiado, vencido: tema.limite < hoy && !alDia };
}

// Texto de la insignia de cuenta atrás: «hoy», «mañana» o «en N días».
export function textoCuentaAtras(dias) {
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return 'en ' + dias + ' días';
}

export function estadoExamenes(plan, datos, hoy) {
  return (plan.examenes || [])
    .filter(e => e.fecha >= hoy)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
    .map(examen => ({
      examen,
      dias: diasEntre(hoy, examen.fecha),
      temas: (examen.temas || []).map(tema => estadoTema(plan, datos, tema, hoy))
    }));
}

const perteneceA = (bloque, examen) =>
  bloque.examen ? bloque.examen === examen.id : bloque.asignatura === examen.asignatura;

// Minutos planificados y hechos de un examen en los 7 días anteriores a hoy.
function minutosSemanaPasada(plan, datos, examen, hoy) {
  let planificados = 0, hechos = 0;
  for (let i = 7; i >= 1; i--) {
    const fecha = sumarDias(hoy, -i);
    const dia = diaDelPlan(plan, fecha);
    if (!dia) continue;
    for (const b of dia.dia.estudio || []) {
      if (!perteneceA(b, examen)) continue;
      planificados += b.minutos || 0;
      const registro = datos.dias?.[fecha]?.estudio?.[b.id];
      if (registro?.hecho === true) {
        hechos += typeof registro.minutos === 'number' ? registro.minutos : (b.minutos || 0);
      }
    }
  }
  return { planificados, hechos };
}

export function robotExamenes(plan, datos, hoy) {
  const avisos = [];
  const accion = { tipo: 'ir', pantalla: 'estudios' };
  for (const { examen, dias, temas } of estadoExamenes(plan, datos, hoy)) {
    for (const { tema, vencido } of temas) {
      if (!vencido) continue;
      avisos.push({
        id: `examen:tema:${tema.id}`, robot: 'examenes', nivel: 'atencion',
        titulo: `${tema.nombre}: toca ponerse al día`,
        texto: `"${tema.nombre}" (${examen.asignatura}) debía estar listo el ${fechaCorta(tema.limite)}. ` +
          `${dias === 1 ? 'Queda 1 día' : 'Quedan ' + dias + ' días'} para el examen: recupéralo esta semana`,
        accion
      });
    }

    const { planificados, hechos } = minutosSemanaPasada(plan, datos, examen, hoy);
    if (planificados > 0 && hechos < planificados * UMBRAL_RITMO) {
      avisos.push({
        id: `examen:ritmo:${examen.id}:${lunesDe(hoy)}`, robot: 'examenes', nivel: 'atencion',
        titulo: `${examen.asignatura}: retomar el ritmo`,
        texto: `La semana pasada hiciste ${hechos} de ${planificados} minutos de ${examen.asignatura}. ` +
          `Con un par de sesiones esta semana vuelves a ir al día`,
        accion
      });
    }

    if (dias <= DIAS_PRONTO) {
      const cuando = dias === 0 ? 'es hoy' : dias === 1 ? 'es mañana' : `es en ${dias} días`;
      avisos.push({
        id: `examen:pronto:${examen.id}`, robot: 'examenes', nivel: 'info',
        titulo: `${examen.asignatura}: cuenta atrás`,
        texto: `El examen de ${examen.asignatura} ${cuando} (${fechaCorta(examen.fecha)}). ` +
          `Repasa con calma lo que ya tienes y deja descansar la víspera`,
        accion
      });
    }
  }
  return avisos;
}
