/* Robot vigilante de exámenes: solo la cuenta atrás. Qué estudiar y cuándo lo dice el usuario con sus
   tareas, así que no avisa de temas atrasados ni del ritmo. El estado de los temas es para «Estudios». */
import { diasEntre, fechaLarga } from '../fechas.js';

const DIAS_PRONTO = 14;

// "20 de diciembre": fechaLarga sin el nombre del día.
const fechaCorta = f => fechaLarga(f).split(' ').slice(1).join(' ');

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

export function robotExamenes(plan, datos, hoy) {
  const avisos = [];
  const accion = { tipo: 'ir', pantalla: 'estudios' };
  for (const { examen, dias } of estadoExamenes(plan, datos, hoy)) {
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
