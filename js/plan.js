/* El plan: validación, búsqueda del día y de la semana siguiente, y peso objetivo efectivo. */
import { lunesDe, sumarDias, diasEntre } from './fechas.js';

const UNIDADES = ['g', 'kg', 'ml', 'l', 'ud'];
const MOMENTOS = ['desayuno', 'comida', 'merienda', 'cena', 'snack'];
const TIPOS_EJERCICIO = ['compuesto', 'aislamiento'];
const TIPOS_HABITO = ['cantidad', 'si-no'];
const TIPOS_ESTUDIO = ['teoria', 'ejercicios', 'repaso', 'simulacro'];
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

const esFecha = f => typeof f === 'string' && RE_FECHA.test(f) &&
  sumarDias(f, 0) === f; // descarta fechas imposibles como 2026-02-30
const esObjeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const esNumero = x => typeof x === 'number' && Number.isFinite(x);
const esEnteroPositivo = x => Number.isInteger(x) && x > 0;
const esTexto = x => typeof x === 'string' && x.trim() !== '';

/* Hora del día como «HH:MM» (00:00 a 23:59), con dos cifras en cada parte. */
export const esHora = h => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

export function validarPlan(plan) {
  const errores = [];
  const err = t => errores.push(t);

  if (!esObjeto(plan)) return { ok: false, errores: ['El plan no es un objeto válido.'] };

  if (plan.version !== 1) err('La versión del plan no es compatible: se esperaba 1 y llegó ' + JSON.stringify(plan.version) + '.');
  if (!esFecha(plan.actualizado)) err('La fecha «actualizado» del plan no es válida (AAAA-MM-DD).');

  const habitos = Array.isArray(plan.habitos) ? plan.habitos : [];
  if (!Array.isArray(plan.habitos)) err('Faltan los hábitos del plan.');
  const idsHabito = new Set();
  habitos.forEach(h => {
    if (!h || !h.id) return err('Hay un hábito sin id.');
    if (idsHabito.has(h.id)) err('El hábito «' + h.id + '» está repetido.');
    idsHabito.add(h.id);
    if (!esTexto(h.nombre)) err('El hábito «' + h.id + '» no tiene nombre.');
    if (!TIPOS_HABITO.includes(h.tipo)) err('El hábito «' + h.id + '» tiene un tipo no válido: ' + h.tipo + '.');
    if (h.tipo === 'cantidad' && !(h.meta > 0)) err('El hábito «' + h.id + '» necesita una meta mayor que cero.');
  });

  const ejercicios = esObjeto(plan.ejercicios) ? plan.ejercicios : {};
  if (!esObjeto(plan.ejercicios)) err('Falta el catálogo de ejercicios.');
  for (const [clave, e] of Object.entries(ejercicios)) {
    if (!e || !e.nombre) err('El ejercicio «' + clave + '» no tiene nombre.');
    if (!e || !TIPOS_EJERCICIO.includes(e.tipo)) err('El ejercicio «' + clave + '» tiene un tipo no válido (compuesto o aislamiento).');
  }

  const ingredientes = esObjeto(plan.ingredientes) ? plan.ingredientes : {};
  if (!esObjeto(plan.ingredientes)) err('Falta el catálogo de ingredientes.');
  for (const [clave, i] of Object.entries(ingredientes)) {
    if (clave !== clave.toLowerCase()) err('El ingrediente «' + clave + '» debe escribirse en minúsculas.');
    if (!i || !i.seccion) err('El ingrediente «' + clave + '» no tiene sección del supermercado.');
    if (i && i.precio !== undefined) validarPrecio(i.precio, clave, err);
  }

  const temas = new Set();
  const examenes = Array.isArray(plan.examenes) ? plan.examenes : [];
  if (!Array.isArray(plan.examenes)) err('Faltan los exámenes del plan.');
  const idsExamen = new Set();
  examenes.forEach(x => {
    if (!x || !x.id) return err('Hay un examen sin id.');
    if (idsExamen.has(x.id)) err('El examen «' + x.id + '» está repetido.');
    idsExamen.add(x.id);
    if (!esTexto(x.asignatura)) err('El examen «' + x.id + '» no tiene asignatura.');
    if (!esFecha(x.fecha)) err('El examen «' + x.id + '» tiene una fecha no válida.');
    (Array.isArray(x.temas) ? x.temas : []).forEach(t => {
      if (!t || !t.id) return err('El examen «' + x.id + '» tiene un tema sin id.');
      if (temas.has(t.id)) err('El tema «' + t.id + '» está repetido.');
      temas.add(t.id);
      if (!esFecha(t.limite)) err('El tema «' + t.id + '» tiene una fecha límite no válida.');
    });
  });

  if (!Array.isArray(plan.semanas) || plan.semanas.length === 0) {
    err('El plan no tiene semanas.');
    return { ok: errores.length === 0, errores };
  }

  const iniciosVistos = new Set();
  plan.semanas.forEach(s => {
    if (!s || !esFecha(s.inicio)) return err('Hay una semana con fecha de inicio no válida.');
    if (lunesDe(s.inicio) !== s.inicio) err('La semana que empieza el ' + s.inicio + ' no empieza en lunes.');
    if (iniciosVistos.has(s.inicio)) err('La semana del ' + s.inicio + ' está repetida.');
    iniciosVistos.add(s.inicio);
    if (s.objetivo !== undefined) {
      if (!esObjeto(s.objetivo)) err('El objetivo de la semana del ' + s.inicio + ' no es válido.');
      else for (const campo of ['gimnasio', 'carrera', 'minimos']) {
        const v = s.objetivo[campo];
        if (v !== undefined && !(Number.isInteger(v) && v >= 0 && v <= 7)) err('El objetivo de la semana del ' + s.inicio + ' tiene «' + campo + '» no válido (un número entero de 0 a 7).');
      }
    }
    if (!esObjeto(s.dias)) return err('La semana del ' + s.inicio + ' no tiene días.');

    for (const [fecha, dia] of Object.entries(s.dias)) {
      if (!esFecha(fecha) || lunesDe(fecha) !== s.inicio) {
        err('El día ' + fecha + ' no pertenece a la semana del ' + s.inicio + '.');
      }
      if (!esObjeto(dia)) { err('El día ' + fecha + ' no es válido.'); continue; }

      const idsComida = new Set();
      (Array.isArray(dia.comidas) ? dia.comidas : []).forEach(c => {
        const nombre = c && c.nombre ? c.nombre : '(sin nombre)';
        if (!c || !c.id) return err('Una comida del ' + fecha + ' («' + nombre + '») no tiene id.');
        if (idsComida.has(c.id)) err('El id de comida «' + c.id + '» está repetido el ' + fecha + '.');
        idsComida.add(c.id);
        if (!MOMENTOS.includes(c.momento)) err('La comida «' + nombre + '» (' + fecha + ') tiene un momento no válido: ' + c.momento + '.');
        if (c.hora !== undefined && !esHora(c.hora)) err('La comida «' + nombre + '» (' + fecha + ') tiene una hora no válida: ' + JSON.stringify(c.hora) + ' (se espera HH:MM, por ejemplo 08:45).');
        (Array.isArray(c.ingredientes) ? c.ingredientes : []).forEach(i => {
          if (!i || !i.nombre) return err('La comida «' + nombre + '» (' + fecha + ') tiene un ingrediente sin nombre.');
          if (!UNIDADES.includes(i.unidad)) err('La comida «' + nombre + '» (' + fecha + '): el ingrediente «' + i.nombre + '» usa la unidad «' + i.unidad + '», que no es válida.');
          if (!(i.cantidad > 0)) err('La comida «' + nombre + '» (' + fecha + '): el ingrediente «' + i.nombre + '» necesita una cantidad mayor que cero.');
        });
      });

      if (dia.entreno) validarEntreno(dia.entreno, fecha, ejercicios, err);

      const idsEstudio = new Set();
      (Array.isArray(dia.estudio) ? dia.estudio : []).forEach(b => {
        if (!b || !b.id) return err('Un bloque de estudio del ' + fecha + ' no tiene id.');
        if (idsEstudio.has(b.id)) err('El id de estudio «' + b.id + '» está repetido el ' + fecha + '.');
        idsEstudio.add(b.id);
        if (b.examen && !idsExamen.has(b.examen)) err('El bloque de estudio «' + b.id + '» (' + fecha + ') apunta al examen «' + b.examen + '», que no existe.');
        if (b.tema && !temas.has(b.tema)) err('El bloque de estudio «' + b.id + '» (' + fecha + ') apunta al tema «' + b.tema + '», que no existe.');
        if (b.hora !== undefined && !esHora(b.hora)) err('El bloque de estudio «' + b.id + '» (' + fecha + ') tiene una hora no válida: ' + JSON.stringify(b.hora) + ' (se espera HH:MM, por ejemplo 09:30).');
        if (b.tipo && !TIPOS_ESTUDIO.includes(b.tipo)) err('El bloque de estudio «' + b.id + '» (' + fecha + ') tiene un tipo no válido: ' + b.tipo + '.');
      });
    }
  });

  validarUnidadesDePrecio(ingredientes, plan.semanas, err);

  return { ok: errores.length === 0, errores };
}

/* Entreno de un día: ejercicios del catálogo con series y repeticiones enteras (peso y descanso
   opcionales, numéricos) y cardio con nombre (minutos y km opcionales, numéricos). */
function validarEntreno(entreno, fecha, catalogo, err) {
  if (!esObjeto(entreno)) return err('El entreno del ' + fecha + ' no es válido.');
  const { ejercicios = [], cardio = [] } = entreno;
  if (entreno.hora !== undefined && !esHora(entreno.hora)) err('El entreno del ' + fecha + ' tiene una hora no válida: ' + JSON.stringify(entreno.hora) + ' (se espera HH:MM, por ejemplo 12:30).');
  if (entreno.duracion !== undefined && !(esNumero(entreno.duracion) && entreno.duracion > 0)) err('El entreno del ' + fecha + ' tiene una duración no válida (minutos, mayor que cero).');
  if (!Array.isArray(ejercicios)) err('Los ejercicios del entreno del ' + fecha + ' deben ser una lista.');
  else ejercicios.forEach(e => {
    if (!e || !catalogo[e.ejercicio]) return err('El entreno del ' + fecha + ' usa el ejercicio «' + (e && e.ejercicio) + '», que no está en plan.ejercicios.');
    const quien = 'El ejercicio «' + e.ejercicio + '» del ' + fecha;
    if (!esEnteroPositivo(e.series)) err(quien + ' necesita un número de series entero mayor que cero.');
    if (!esEnteroPositivo(e.reps)) err(quien + ' necesita un número de repeticiones entero mayor que cero.');
    if (e.peso !== undefined && !(esNumero(e.peso) && e.peso >= 0)) err(quien + ' tiene un peso no válido (un número de kg, 0 o más).');
    if (e.descanso !== undefined && !(esNumero(e.descanso) && e.descanso >= 0)) err(quien + ' tiene un descanso no válido (segundos, 0 o más).');
  });
  if (!Array.isArray(cardio)) err('El cardio del entreno del ' + fecha + ' debe ser una lista.');
  else cardio.forEach(c => {
    if (!esObjeto(c) || !esTexto(c.nombre)) return err('Un cardio del ' + fecha + ' no tiene nombre.');
    for (const campo of ['minutos', 'km']) {
      if (c[campo] !== undefined && !(esNumero(c[campo]) && c[campo] >= 0)) err('El cardio «' + c.nombre + '» del ' + fecha + ' tiene ' + campo + ' no numéricos.');
    }
  });
}

export const FAMILIA_UNIDAD = { g: 'peso', kg: 'peso', ml: 'volumen', l: 'volumen', ud: 'unidades' };

/* La unidad del precio debe poder convertirse a la que usan las comidas (g↔kg, ml↔l, ud). */
function validarUnidadesDePrecio(ingredientes, semanas, err) {
  const usadas = {}; // clave del ingrediente → unidades que usan las comidas
  for (const s of semanas) {
    if (!s || !esObjeto(s.dias)) continue;
    for (const dia of Object.values(s.dias)) {
      for (const c of (esObjeto(dia) && Array.isArray(dia.comidas) ? dia.comidas : [])) {
        for (const i of (c && Array.isArray(c.ingredientes) ? c.ingredientes : [])) {
          if (!i || typeof i.nombre !== 'string') continue;
          (usadas[i.nombre.toLowerCase()] ||= new Set()).add(i.unidad);
        }
      }
    }
  }
  for (const [clave, ing] of Object.entries(ingredientes)) {
    const p = ing && ing.precio;
    if (!esObjeto(p) || !(p.unidad in FAMILIA_UNIDAD)) continue; // ya lo señala validarPrecio
    for (const u of usadas[clave] || []) {
      if (u in FAMILIA_UNIDAD && FAMILIA_UNIDAD[u] !== FAMILIA_UNIDAD[p.unidad]) {
        err('El precio del ingrediente «' + clave + '» está en «' + p.unidad + '», que no se puede convertir a «' + u + '», la unidad que usan las comidas.');
      }
    }
  }
}

/* Precio de referencia de un ingrediente: lo que cuesta un envase ({ euros, cantidad, unidad }). */
function validarPrecio(precio, clave, err) {
  const quien = 'El precio del ingrediente «' + clave + '»';
  if (!esObjeto(precio)) return err(quien + ' no es válido: debe ser { euros, cantidad, unidad }.');
  if (!(esNumero(precio.euros) && precio.euros > 0)) err(quien + ' necesita unos euros mayores que cero.');
  if (!(esNumero(precio.cantidad) && precio.cantidad > 0)) err(quien + ' necesita una cantidad mayor que cero.');
  if (!UNIDADES.includes(precio.unidad)) err(quien + ' usa la unidad «' + precio.unidad + '», que no es válida.');
}

/* Día del plan para una fecha. Pasadas las semanas del plan se repite el mismo día de la última. */
export function diaDelPlan(plan, fecha) {
  const semanas = plan && Array.isArray(plan.semanas) ? plan.semanas : [];
  if (semanas.length === 0) return null;
  const lunes = lunesDe(fecha);
  const exacta = semanas.find(s => s.inicio === lunes);
  if (exacta) {
    const dia = exacta.dias[fecha];
    return dia ? { dia, semanaInicio: exacta.inicio, repetida: false } : null;
  }
  const ultima = semanas.reduce((a, b) => (b.inicio > a.inicio ? b : a));
  if (lunes < ultima.inicio) return null; // antes del plan, o hueco entre semanas
  const dia = ultima.dias[sumarDias(ultima.inicio, diasEntre(lunes, fecha))];
  return dia ? { dia, semanaInicio: ultima.inicio, repetida: true } : null;
}

export function semanaSiguiente(plan, fecha) {
  const inicio = sumarDias(lunesDe(fecha), 7);
  const semanas = plan && Array.isArray(plan.semanas) ? plan.semanas : [];
  return semanas.find(s => s.inicio === inicio) || null;
}

/* Lo que se guarda en ajustesEntreno al aceptar un aviso de progresión: lleva la publicación
   del plan con la que se aceptó. */
export function ajusteAceptado(plan, peso, hoy) {
  return { peso, fecha: hoy, plan: plan.actualizado };
}

/* El peso aceptado de un aviso solo vale mientras siga el plan con el que se aceptó:
   en cuanto el entrenador publica otro, manda el peso del plan nuevo.
   Si el peso lo dijo el usuario (pesoPropio), manda siempre el suyo. */
export function pesoObjetivoEfectivo(plan, ejercicioPlan, ajustesEntreno) {
  if (ejercicioPlan.pesoPropio) return ejercicioPlan.peso;
  const ajuste = ajustesEntreno && ajustesEntreno[ejercicioPlan.ejercicio];
  if (ajuste && ajuste.plan === plan.actualizado) return ajuste.peso;
  return ejercicioPlan.peso;
}
