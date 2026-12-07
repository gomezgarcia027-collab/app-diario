/* Pruebas del puente con Google Calendar. Uso: node pruebas/prueba-calendario.js */
import assert from 'node:assert/strict';
import {
  validarCalendario, eventosDelDia, estadoCalendario, hayQueDescargar, descargarCalendario, esEnlaceValido
} from '../js/calendario.js';

const ok = t => console.log('  ✓ ' + t);
const ev = (id, inicio, fin, extra = {}) => ({ id, calendario: 'C', color: '#123456', titulo: 'T' + id, inicio, fin, todoElDia: false, ...extra });
const buena = eventos => ({ formato: 'app-diario-calendario', version: 1, generado: '2026-12-09T10:00:00Z', eventos });

(async () => {
  // validarCalendario
  {
    const r = validarCalendario(buena([ev('a', '2026-12-09T10:00', '2026-12-09T11:00')]));
    assert.equal(r.ok, true);
    assert.equal(r.copia.eventos.length, 1);
    ok('validarCalendario acepta una respuesta válida');

    assert.equal(validarCalendario({ ...buena([]), formato: 'otro' }).ok, false);
    assert.equal(validarCalendario({ ...buena([]), version: 2 }).ok, false);
    assert.equal(validarCalendario({ ...buena([]), eventos: 'x' }).ok, false);
    assert.equal(validarCalendario(null).ok, false);
    assert.equal(validarCalendario('hola').ok, false);
    ok('validarCalendario rechaza formato, versión o eventos erróneos');

    const e = validarCalendario({ error: 'clave' });
    assert.equal(e.ok, false);
    assert.equal(e.error, 'La clave del enlace no es válida');
    ok('{ error: "clave" } da el error de la clave');

    const m = validarCalendario(buena([
      ev('a', '2026-12-09T10:00', '2026-12-09T11:00'),
      { ...ev('b', '2026-12-09T10:00', '2026-12-09T11:00'), id: '' },
      { ...ev('c', '2026-12-09T10:00', '2026-12-09T11:00'), titulo: undefined },
      ev('d', 'mañana', 'x'),
      ev('e', '2026-12-10', '2026-12-11', { todoElDia: true }),
      null, 5
    ]));
    assert.deepEqual(m.copia.eventos.map(x => x.id), ['a', 'e']);
    ok('descarta los eventos inválidos y conserva el resto');

    const f = validarCalendario(buena([
      ev('t1', '2026-12-09T10:00', ''),
      ev('t2', '2026-12-09T10:00', 'x'),
      ev('t3', '2026-12-09T10:00', '2026-12-09'),
      ev('t4', '2026-12-09T10:00', null),
      ev('d1', '2026-12-09', '', { todoElDia: true }),
      ev('d2', '2026-12-09', '2026-12-10T10:00', { todoElDia: true }),
      ev('d3', '2026-12-09', '2026-12-11', { todoElDia: true }),
      ev('m1', '2026-12-09T10:00', '2026-12-09T11:00', { todoElDia: true }),
      ev('m2', '2026-12-09', '2026-12-10', { todoElDia: false })
    ])).copia.eventos;
    const por = Object.fromEntries(f.map(x => [x.id, x]));
    assert.equal(por.t1.fin, '2026-12-09T10:00');
    assert.equal(por.t2.fin, '2026-12-09T10:00');
    assert.equal(por.t3.fin, '2026-12-09T10:00');
    assert.equal(por.t4.fin, '2026-12-09T10:00');
    assert.equal(por.d1.fin, '2026-12-10');
    assert.equal(por.d2.fin, '2026-12-10');
    assert.equal(por.d3.fin, '2026-12-11');
    assert.equal(por.m1, undefined);
    assert.equal(por.m2, undefined);
    ok('un «fin» mal formado cae al inicio (con hora) o al día siguiente (todo el día); inicio de otra forma se descarta');
  }

  // eventosDelDia
  {
    const copia = validarCalendario(buena([
      ev('hora', '2026-12-09T10:00', '2026-12-09T11:00'),
      ev('todo', '2026-12-09', '2026-12-10', { todoElDia: true }),
      ev('viaje', '2026-12-08', '2026-12-11', { todoElDia: true }),
      ev('noche', '2026-12-08T22:00', '2026-12-09T02:00'),
      ev('otro', '2026-12-12T10:00', '2026-12-12T11:00')
    ])).copia;
    const ids = f => eventosDelDia(copia, f).map(e => e.id).sort();
    assert.deepEqual(ids('2026-12-09'), ['hora', 'noche', 'todo', 'viaje']);
    assert.deepEqual(ids('2026-12-10'), ['viaje']);
    assert.deepEqual(ids('2026-12-11'), []);
    assert.deepEqual(ids('2026-12-12'), ['otro']);
    assert.deepEqual(eventosDelDia(null, '2026-12-09'), []);
    ok('eventosDelDia filtra por fecha, con fin exclusivo y varios días');
  }

  // estadoCalendario
  {
    const t0 = Date.UTC(2026, 11, 9, 10);
    const min = 60000, h = 3600000;
    const c = d => ({ descargado: t0 - d });
    assert.deepEqual(estadoCalendario(c(5 * min), t0), { texto: 'Actualizado hace 5 min', viejo: false });
    assert.deepEqual(estadoCalendario(c(3 * h), t0), { texto: 'Sin conexión: usando lo de hace 3 h', viejo: false });
    assert.deepEqual(estadoCalendario(c(30 * h), t0), { texto: 'Sin conexión: usando lo de hace 30 h', viejo: true });
    assert.equal(estadoCalendario(c(0), t0).texto, 'Actualizado ahora');
    assert.equal(estadoCalendario(null, t0).texto, 'Sin datos del calendario');
    ok('estadoCalendario da el texto y viejo a 5 min, 3 h y 30 h');
  }

  // hayQueDescargar
  {
    const t0 = Date.UTC(2026, 11, 9, 10);
    assert.equal(hayQueDescargar(null, t0), true);
    assert.equal(hayQueDescargar({ descargado: t0 - 16 * 60000 }, t0), true);
    assert.equal(hayQueDescargar({ descargado: t0 - 14 * 60000 }, t0), false);
    assert.equal(hayQueDescargar({}, t0), true);
    ok('hayQueDescargar: sí a los 16 min, no a los 14');
  }

  // descargarCalendario
  {
    const enlace = 'https://script.google.com/macros/s/ABC/exec?clave=K';
    const respuesta = (cuerpo, okHttp = true, estado = 200) => ({ ok: okHttp, status: estado, json: async () => cuerpo });
    const r = await descargarCalendario({
      fetch: async () => respuesta(buena([ev('a', '2026-12-09T10:00', '2026-12-09T11:00')])), enlace, ahoraMs: 123
    });
    assert.equal(r.copia.descargado, 123);
    assert.equal(r.copia.eventos.length, 1);
    ok('descargarCalendario con respuesta buena da la copia con descargado');

    const r5 = await descargarCalendario({ fetch: async () => respuesta({}, false, 500), enlace, ahoraMs: 1 });
    assert.ok(r5.error && !r5.copia);
    ok('una respuesta 500 da error');

    const rc = await descargarCalendario({ fetch: async () => respuesta({ error: 'clave' }), enlace, ahoraMs: 1 });
    assert.equal(rc.error, 'La clave del enlace no es válida');
    ok('una respuesta con clave errónea da ese error');

    const rj = await descargarCalendario({ fetch: async () => ({ ok: true, json: async () => { throw new Error('x'); } }), enlace, ahoraMs: 1 });
    assert.ok(rj.error);
    ok('un cuerpo que no es JSON da error');

    let senal;
    const rt = await descargarCalendario({
      fetch: (u, o) => { senal = o && o.signal; return new Promise(() => {}); }, enlace, ahoraMs: 1, tiempoMs: 50
    });
    assert.ok(rt.error);
    assert.ok(senal && senal.aborted);
    ok('un fetch que no responde da error al agotarse el tiempo y aborta');

    const rl = await descargarCalendario({ fetch: async () => { throw new Error('sin red'); }, enlace, ahoraMs: 1 });
    assert.ok(rl.error);
    ok('un fetch que lanza da error sin lanzar');

    const rn = await descargarCalendario({ fetch: async () => respuesta(buena([])), enlace: '', ahoraMs: 1 });
    assert.ok(rn.error);
    ok('sin enlace da error');
  }

  // esEnlaceValido
  {
    assert.equal(esEnlaceValido('https://script.google.com/macros/s/AKfycbx-_1/exec?clave=abc123'), true);
    assert.equal(esEnlaceValido('  https://script.google.com/macros/s/AKfycbx/exec?clave=abc  '), true);
    assert.equal(esEnlaceValido('https://script.google.com/macros/s/AKfycbx/exec'), false);
    assert.equal(esEnlaceValido('https://script.google.com/macros/s/AKfycbx/exec?clave='), false);
    assert.equal(esEnlaceValido('http://script.google.com/macros/s/AKfycbx/exec?clave=abc'), false);
    assert.equal(esEnlaceValido('https://ejemplo.com/macros/s/AKfycbx/exec?clave=abc'), false);
    assert.equal(esEnlaceValido('https://script.google.com.malo.com/macros/s/A/exec?clave=abc'), false);
    assert.equal(esEnlaceValido(''), false);
    assert.equal(esEnlaceValido(null), false);
    ok('esEnlaceValido distingue enlaces buenos y malos');
  }
  console.log('Calendario: todo bien');
})();
