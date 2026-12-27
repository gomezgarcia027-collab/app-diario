/* Lista de ejercicios para montar la sesión, por grupos, y actividades de carrera y otras.
   El catálogo une la lista, los ejercicios del plan y los propios del usuario. Funciones puras. */

export const GRUPOS = { superior: 'Tren superior', inferior: 'Tren inferior', core: 'Core' };

// [clave, nombre, músculo, series, reps, descanso, opciones]
// corporal: se hace con el propio cuerpo (0 kg); unidad: qué son las «repeticiones» si no son repeticiones.
const LISTA = {
  superior: [
    ['press-banca', 'Press de banca', 'Pecho', 4, 8, 120],
    ['press-inclinado-mancuernas', 'Press inclinado con mancuernas', 'Pecho', 3, 10, 90, { incremento: 2 }],
    ['press-banca-mancuernas', 'Press de banca con mancuernas', 'Pecho', 3, 10, 90, { incremento: 2 }],
    ['fondos', 'Fondos en paralelas', 'Pecho', 3, 8, 90, { corporal: true }],
    ['flexiones', 'Flexiones', 'Pecho', 3, 15, 60, { corporal: true }],
    ['aperturas-polea', 'Aperturas en polea', 'Pecho', 3, 12, 60, { tipo: 'aislamiento' }],
    ['dominadas', 'Dominadas', 'Espalda', 4, 6, 120, { corporal: true }],
    ['dominadas-lastre', 'Dominadas con lastre', 'Espalda', 4, 5, 120],
    ['jalon-pecho', 'Jalón al pecho en polea', 'Espalda', 3, 10, 90],
    ['remo-mancuerna', 'Remo con mancuerna a una mano', 'Espalda', 3, 10, 75, { incremento: 2 }],
    ['remo-barra', 'Remo con barra', 'Espalda', 3, 8, 90],
    ['remo-polea', 'Remo sentado en polea', 'Espalda', 3, 10, 75],
    ['press-militar', 'Press militar con barra', 'Hombro', 4, 6, 120],
    ['press-militar-mancuernas', 'Press militar con mancuernas', 'Hombro', 3, 10, 90, { incremento: 2 }],
    ['elevaciones-laterales', 'Elevaciones laterales', 'Hombro', 3, 15, 45, { tipo: 'aislamiento' }],
    ['face-pull', 'Face pull en polea', 'Hombro', 3, 15, 45, { tipo: 'aislamiento' }],
    ['pajaros', 'Pájaros con mancuernas', 'Hombro', 3, 15, 45, { tipo: 'aislamiento' }],
    ['curl-biceps', 'Curl de bíceps con barra', 'Brazo', 3, 10, 60, { tipo: 'aislamiento' }],
    ['curl-mancuernas', 'Curl con mancuernas', 'Brazo', 3, 12, 45, { tipo: 'aislamiento' }],
    ['curl-martillo', 'Curl martillo', 'Brazo', 3, 12, 45, { tipo: 'aislamiento' }],
    ['extension-triceps', 'Extensión de tríceps en polea', 'Brazo', 3, 12, 45, { tipo: 'aislamiento' }],
    ['press-frances', 'Press francés', 'Brazo', 3, 10, 60, { tipo: 'aislamiento' }],
    ['slam-ball', 'Lanzamiento de balón medicinal al suelo', 'Potencia', 3, 6, 60]
  ],
  inferior: [
    ['sentadilla', 'Sentadilla con barra', 'Cuádriceps', 4, 6, 150],
    ['sentadilla-goblet', 'Sentadilla goblet', 'Cuádriceps', 3, 12, 75, { incremento: 2 }],
    ['prensa', 'Prensa de piernas', 'Cuádriceps', 3, 10, 90, { incremento: 5 }],
    ['bulgaras', 'Sentadilla búlgara con mancuernas', 'Cuádriceps', 3, 8, 75, { incremento: 2 }],
    ['zancadas', 'Zancadas con mancuernas', 'Cuádriceps', 3, 10, 75, { incremento: 2 }],
    ['extension-cuadriceps', 'Extensión de cuádriceps', 'Cuádriceps', 3, 12, 60, { tipo: 'aislamiento' }],
    ['peso-muerto', 'Peso muerto', 'Glúteo y femoral', 3, 5, 150],
    ['peso-muerto-rumano', 'Peso muerto rumano', 'Glúteo y femoral', 3, 8, 120],
    ['hip-thrust', 'Hip thrust con barra', 'Glúteo y femoral', 3, 10, 90],
    ['curl-femoral', 'Curl femoral', 'Glúteo y femoral', 3, 12, 60, { tipo: 'aislamiento' }],
    ['gemelo-pie', 'Elevación de gemelos de pie', 'Gemelo', 4, 12, 45, { tipo: 'aislamiento' }],
    ['gemelo-sentado', 'Elevación de gemelos sentado', 'Gemelo', 3, 15, 45, { tipo: 'aislamiento' }],
    ['saltos-cajon', 'Saltos al cajón', 'Potencia', 3, 4, 60, { corporal: true }],
    ['swing-kb', 'Swing con kettlebell', 'Potencia', 3, 12, 60, { incremento: 4 }]
  ],
  core: [
    ['plancha', 'Plancha', 'Abdomen', 3, 45, 45, { corporal: true, tipo: 'aislamiento', unidad: 'segundos' }],
    ['plancha-lateral', 'Plancha lateral', 'Abdomen', 3, 30, 30, { corporal: true, tipo: 'aislamiento', unidad: 'segundos por lado' }],
    ['rueda-abdominal', 'Rueda abdominal', 'Abdomen', 3, 8, 60, { corporal: true, tipo: 'aislamiento' }],
    ['elevaciones-piernas', 'Elevaciones de piernas colgado', 'Abdomen', 3, 10, 60, { corporal: true, tipo: 'aislamiento' }],
    ['crunch-polea', 'Crunch en polea', 'Abdomen', 3, 12, 45, { tipo: 'aislamiento' }],
    ['dead-bug', 'Dead bug', 'Abdomen', 3, 10, 30, { corporal: true, tipo: 'aislamiento' }],
    ['pallof', 'Press Pallof en polea', 'Estabilidad', 3, 12, 45, { tipo: 'aislamiento' }],
    ['paseo-granjero', 'Paseo del granjero', 'Estabilidad', 3, 40, 60, { incremento: 2, unidad: 'metros' }],
    ['lanz-rotacional', 'Lanzamiento rotacional de balón a la pared', 'Potencia', 3, 6, 60]
  ]
};

export const BIBLIOTECA = Object.fromEntries(Object.entries(LISTA).flatMap(([grupo, lista]) =>
  lista.map(([clave, nombre, musculo, series, reps, descanso, opciones]) =>
    [clave, { nombre, grupo, musculo, series, reps, descanso, tipo: 'compuesto', ...(opciones || {}) }])));

export const ACTIVIDADES = {
  rodaje: 'Rodaje', series: 'Series', tirada: 'Tirada larga', tenis: 'Tenis', padel: 'Pádel', andar: 'Andar'
};

const POR_DEFECTO = { musculo: 'Otros', series: 3, reps: 10, descanso: 60, tipo: 'compuesto' };
const esObjeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);

/* { [clave]: ficha }. El plan manda sobre la lista en lo que trae (nombre, tipo, incremento);
   un ejercicio del plan que no está en la lista entra en Core, bajo «Otros», salvo que traiga su grupo. */
export function catalogo(plan, datos) {
  const cat = {};
  for (const [k, e] of Object.entries(BIBLIOTECA)) cat[k] = { ...e };
  for (const [k, e] of Object.entries(plan?.ejercicios || {})) {
    if (esObjeto(e)) cat[k] = { ...POR_DEFECTO, grupo: 'core', ...cat[k], ...e };
  }
  for (const [k, e] of Object.entries(datos?.ejerciciosPropios || {})) {
    if (!cat[k] && esObjeto(e) && typeof e.nombre === 'string' && GRUPOS[e.grupo]) {
      cat[k] = { ...POR_DEFECTO, musculo: 'Tuyos', ...e, propio: true };
    }
  }
  return cat;
}

/* El plan con todos los ejercicios conocidos, para que cualquier pantalla encuentre su nombre. */
export function planConCatalogo(plan, datos) {
  return plan ? { ...plan, ejercicios: catalogo(plan, datos) } : plan;
}

/* Clave libre para un ejercicio propio: «Remo en máquina» → «propio-remo-en-maquina». */
export function claveNueva(nombre, cat) {
  const base = 'propio-' + (nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ejercicio');
  let clave = base;
  for (let i = 2; cat[clave]; i++) clave = base + '-' + i;
  return clave;
}

/* ¿Ya existe un ejercicio con ese nombre? (sin distinguir mayúsculas ni acentos) */
export function mismoNombre(nombre, cat) {
  const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  return Object.values(cat).some(e => llano(e.nombre) === llano(nombre));
}
