/* Genera los iconos PNG de la app sin dependencias (node:zlib).
   Uso: node herramientas/iconos.js
   Dibujo: fondo verde a pantalla completa (apto para «maskable») y una marca
   de verificación blanca en la zona segura central. */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VERDE = [0x2f, 0x6f, 0x5e];
const BLANCO = [0xff, 0xff, 0xff];

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function trozo(tipo, datos) {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
  const cabecera = Buffer.alloc(4);
  cabecera.writeUInt32BE(datos.length);
  const pie = Buffer.alloc(4);
  pie.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([cabecera, cuerpo, pie]);
}

function codificarPNG(ancho, rgba) {
  const filas = Buffer.alloc((ancho * 4 + 1) * ancho);
  for (let y = 0; y < ancho; y++) {
    filas[y * (ancho * 4 + 1)] = 0; // filtro «ninguno»
    rgba.copy(filas, y * (ancho * 4 + 1) + 1, y * ancho * 4, (y + 1) * ancho * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(ancho, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', ihdr), trozo('IDAT', deflateSync(filas)), trozo('IEND', Buffer.alloc(0)),
  ]);
}

// Distancia de un punto a un segmento
function distSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function dibujar(tam) {
  const rgba = Buffer.alloc(tam * tam * 4);
  const grosor = tam * 0.075;
  // Marca de verificación en coordenadas relativas (zona segura central)
  const A = [0.30 * tam, 0.52 * tam], B = [0.44 * tam, 0.66 * tam], C = [0.71 * tam, 0.36 * tam];
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const d = Math.min(
        distSegmento(x + 0.5, y + 0.5, ...A, ...B),
        distSegmento(x + 0.5, y + 0.5, ...B, ...C));
      // Borde suave de 1 píxel
      const cobertura = Math.max(0, Math.min(1, grosor / 2 - d + 0.5));
      const i = (y * tam + x) * 4;
      for (let k = 0; k < 3; k++) rgba[i + k] = Math.round(VERDE[k] + (BLANCO[k] - VERDE[k]) * cobertura);
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

const carpeta = fileURLToPath(new URL('../iconos/', import.meta.url));
mkdirSync(carpeta, { recursive: true });
for (const tam of [180, 192, 512]) {
  writeFileSync(carpeta + 'icono-' + tam + '.png', codificarPNG(tam, dibujar(tam)));
  console.log('iconos/icono-' + tam + '.png');
}
