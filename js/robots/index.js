/* Coordinador de robots: une los avisos, quita los resueltos y los ordena. */
import { sumarDias, diasEntre } from '../fechas.js';
import { robotProgresion } from './progresion.js';
import { robotExamenes } from './examenes.js';
import { robotPesoHabitos } from './peso-habitos.js';

const DIAS_COPIA = 14;
const ORDEN_NIVEL = { atencion: 0, info: 1 };

function avisoCopia(datos, hoy) {
  const ultima = datos.ultimaCopia;
  if (ultima && diasEntre(ultima, hoy) <= DIAS_COPIA) return [];
  return [{
    id: `copia:${hoy}`, robot: 'copia', nivel: 'info',
    titulo: 'Toca hacer una copia de seguridad',
    texto: ultima
      ? `Hace más de ${DIAS_COPIA} días de la última copia. Un minuto en Ajustes y tus datos quedan a salvo`
      : 'Todavía no has hecho ninguna copia. Un minuto en Ajustes y tus datos quedan a salvo',
    accion: { tipo: 'ir', pantalla: 'ajustes' }
  }];
}

const ROBOTS = [
  robotProgresion,
  robotExamenes,
  robotPesoHabitos,
  (_plan, datos, hoy) => avisoCopia(datos, hoy)
];

/* Todos los avisos de todos los robots, sin filtrar resueltos ni ordenar.
   Un robot que falla (por ejemplo, con un dato raro del plan) se salta: los demás siguen. */
export function todosLosAvisos(plan, datos, hoy) {
  return ROBOTS.flatMap(robot => {
    try {
      return robot(plan, datos, hoy);
    } catch (e) {
      console.error('Un robot ha fallado y se ha saltado:', e);
      return [];
    }
  });
}

function estaResuelto(datos, id, ahora) {
  const r = datos.resueltos?.[id];
  if (!r) return false;
  if (r.estado === 'hecho') return true;
  return r.estado === 'manana' && ahora < r.hasta;
}

/* Avisos pendientes: sin los resueltos y con "atencion" antes que "info". */
export function ejecutarRobots(plan, datos, hoy, ahora) {
  return todosLosAvisos(plan, datos, hoy)
    .filter(a => !estaResuelto(datos, a.id, ahora))
    .sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel]);
}

/* Marca un aviso como "hecho" o "manana" (oculto hasta las 7:00 del día siguiente). */
export function resolverAviso(datos, id, estado, hoy) {
  if (!datos.resueltos) datos.resueltos = {};
  datos.resueltos[id] = estado === 'manana'
    ? { estado, hasta: sumarDias(hoy, 1) + 'T07:00' }
    : { estado: 'hecho' };
}
