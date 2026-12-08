/* Cómo se escriben los números y las series en la interfaz (coma decimal, sin separador de miles,
   para que lo que se muestra en un campo lo vuelva a leer leerNumero). */

export function numero(n) {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/* Dinero a la española: «23,40 €». */
export function euros(n) {
  return n.toFixed(2).replace('.', ',') + ' €';
}

export function cantidad(ingrediente) {
  return numero(ingrediente.cantidad) + ' ' + ingrediente.unidad;
}

export function textoObjetivo({ series, reps, peso }) {
  return series + ' × ' + reps + (peso > 0 ? ' @ ' + numero(peso) + ' kg' : '');
}

/* "3 × 8 @ 60 kg" si todas las series son iguales; "62,5 kg × 8, 9, 7" si solo coincide el peso;
   si no, una a una. */
export function resumenSesion(hechas) {
  const iguales = hechas.every(h => h.kg === hechas[0].kg && h.reps === hechas[0].reps);
  if (iguales && hechas.length > 1) return textoObjetivo({ series: hechas.length, reps: hechas[0].reps, peso: hechas[0].kg });
  if (hechas.every(h => !(h.kg > 0))) return hechas.map(h => h.reps).join(', ') + ' reps';
  if (hechas.every(h => h.kg === hechas[0].kg)) return numero(hechas[0].kg) + ' kg × ' + hechas.map(h => h.reps).join(', ');
  return hechas.map(h => numero(h.kg) + ' kg × ' + h.reps).join(', ');
}

/* Paso de los botones − y + de un hábito: alrededor de 1/8 de la meta, redondeado a 1, 2, 2,5 o 5. */
export function pasoHabito(habito) {
  if (!(habito.meta > 0)) return 1;
  const x = habito.meta / 8;
  const escala = 10 ** Math.floor(Math.log10(x));
  const m = x / escala;
  const redondo = [1, 2, 2.5, 5, 10].reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
  return Math.max(Number((redondo * escala).toPrecision(6)), 0.01);
}

/* "Carrera continua, 35 min, 5 km". */
export function textoCardio(c) {
  return [c.nombre, c.minutos ? c.minutos + ' min' : null, c.km ? numero(c.km) + ' km' : null].filter(Boolean).join(', ');
}
