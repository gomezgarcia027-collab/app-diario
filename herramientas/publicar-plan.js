/* Cifra plan/plan.json y escribe plan/plan.cifrado.json (lo único que se sube).
   Uso: node herramientas/publicar-plan.js [--nueva-contraseña]
   La contraseña vive en el Llavero de macOS (servicio "app-diario-plan", o el
   de APP_DIARIO_LLAVERO si está definida; solo para pruebas). */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, openSync, closeSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { ReadStream } from 'node:tty';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { cifrarPlan } from '../js/cifrado.js';
import { validarPlan } from '../js/plan.js';
import { codificarParaLlavero, decodificarDeLlavero } from './codificar-llavero.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const rutaPlan = raiz + 'plan/plan.json';
const rutaSobre = raiz + 'plan/plan.cifrado.json';
const SERVICIO = process.env.APP_DIARIO_LLAVERO || 'app-diario-plan';
const CUENTA = 'plan';

function salir(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

function enGit(ruta) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', ruta], { cwd: raiz, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function leerLlavero() {
  try {
    return decodificarDeLlavero(execFileSync('security', ['find-generic-password', '-s', SERVICIO, '-a', CUENTA, '-w'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\n$/, ''));
  } catch {
    return null;
  }
}

function borrarLlavero() {
  try {
    execFileSync('security', ['delete-generic-password', '-s', SERVICIO, '-a', CUENTA], { stdio: 'ignore' });
  } catch { /* no existía */ }
}

// Pide una línea por la terminal (/dev/tty) sin mostrar lo que se escribe.
async function pedirSinEco(pregunta) {
  let fd;
  try { fd = openSync('/dev/tty', 'r+'); } catch { salir('No hay terminal para pedir la contraseña.'); }
  const entrada = new ReadStream(fd);
  const mudo = new Writable({ write(_trozo, _enc, cb) { cb(); } });
  process.stderr.write(pregunta);
  execFileSync('stty', ['-echo'], { stdio: [fd, 'ignore', 'ignore'] });
  try {
    const rl = createInterface({ input: entrada, output: mudo, terminal: false });
    return await new Promise(res => rl.once('line', linea => { rl.close(); res(linea); }));
  } finally {
    execFileSync('stty', ['echo'], { stdio: [fd, 'ignore', 'ignore'] });
    process.stderr.write('\n');
    entrada.destroy();
    try { closeSync(fd); } catch { /* ya cerrado */ }
  }
}

async function pedirContraseñaNueva() {
  const a = await pedirSinEco('Contraseña del plan: ');
  const b = await pedirSinEco('Repítela: ');
  if (!a) salir('La contraseña no puede estar vacía.');
  if (a !== b) salir('Las contraseñas no coinciden.');
  return a;
}

function guardarLlavero(contraseña) {
  execFileSync('security', ['add-generic-password', '-U', '-s', SERVICIO, '-a', CUENTA, '-w', codificarParaLlavero(contraseña)], { stdio: 'ignore' });
}

async function principal() {
  const nueva = process.argv.includes('--nueva-contraseña');

  if (enGit('plan/plan.json')) salir('plan/plan.json está en git: quítalo con git rm --cached');
  if (!existsSync(rutaPlan)) salir('No existe plan/plan.json');

  let plan;
  try { plan = JSON.parse(readFileSync(rutaPlan, 'utf8')); } catch (e) { salir('plan/plan.json no es JSON válido: ' + e.message); }
  const { ok, errores } = validarPlan(plan);
  if (!ok) {
    console.error('plan/plan.json no es válido:');
    for (const e of errores) console.error('  - ' + e);
    process.exit(1);
  }

  if (nueva) borrarLlavero();
  let contraseña = nueva ? null : leerLlavero();
  if (!contraseña) {
    contraseña = await pedirContraseñaNueva();
    guardarLlavero(contraseña);
  }

  let sal;
  if (!nueva && existsSync(rutaSobre)) {
    try { sal = JSON.parse(readFileSync(rutaSobre, 'utf8')).sal; } catch { /* sobre ilegible: sal nueva */ }
  }

  const sobre = await cifrarPlan(plan, contraseña, sal);
  writeFileSync(rutaSobre, JSON.stringify(sobre, null, 2) + '\n');

  console.log('Plan cifrado en plan/plan.cifrado.json');
  console.log('Semanas incluidas: ' + plan.semanas.map(s => s.inicio).join(', '));
  if (!sal) console.log('Sal nueva: el móvil pedirá la contraseña otra vez.');
  console.log('Siguiente paso: git add plan/plan.cifrado.json && git commit && git push');
}

principal();
