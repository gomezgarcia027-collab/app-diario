/* Pruebas de la codificación de la contraseña en el Llavero. Uso: node pruebas/prueba-publicar.js */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { codificarParaLlavero, decodificarDeLlavero } from '../herramientas/codificar-llavero.js';

let n = 0;
const ok = t => { n++; console.log('  ✓ ' + t); };

for (const c of ['simple-1234', 'contraseña-ñá', '日本語 🔑', 'a:b "c" \'d\'']) {
  const g = codificarParaLlavero(c);
  assert.match(g, /^b64:[A-Za-z0-9+/=]+$/);
  assert.equal(decodificarDeLlavero(g), c);
}
ok('ida y vuelta (ASCII, ñ/á, Unicode); lo guardado es ASCII');
assert.equal(decodificarDeLlavero('antigua-1234'), 'antigua-1234');
ok('entrada antigua sin prefijo se devuelve tal cual');

if (process.platform === 'darwin') {
  const s = 'app-diario-prueba-ida-vuelta';
  const sec = a => execFileSync('security', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    sec(['add-generic-password', '-U', '-s', s, '-a', 'plan', '-w', codificarParaLlavero('contraseña-ñá')]);
    const leido = sec(['find-generic-password', '-s', s, '-a', 'plan', '-w']).replace(/\n$/, '');
    assert.equal(decodificarDeLlavero(leido), 'contraseña-ñá');
    ok('ida y vuelta real por el Llavero con ñ/á');
  } finally {
    try { sec(['delete-generic-password', '-s', s, '-a', 'plan']); } catch { /* ya no existe */ }
  }
}
// .gitignore: en plan/ solo se pueden subir el ejemplo y el plan cifrado
{
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const ignorado = ruta => {
    try { execFileSync('git', ['check-ignore', '-q', '--no-index', ruta], { cwd: raiz, stdio: 'ignore' }); return true; } catch { return false; }
  };
  for (const r of ['plan/plan.json', 'plan/borrador.json', 'plan/plan-semana-2.json', '.claude/settings.local.json', '.superpowers/x.md', '.DS_Store']) {
    assert.equal(ignorado(r), true, r);
  }
  for (const r of ['plan/ejemplo.json', 'plan/plan.cifrado.json', 'js/app.js']) assert.equal(ignorado(r), false, r);
  ok('.gitignore: ningún borrador en claro de plan/ ni .claude/ se puede subir');
}
console.log(n + ' pruebas de publicación correctas');
