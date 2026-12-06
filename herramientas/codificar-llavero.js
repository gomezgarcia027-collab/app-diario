/* El Llavero devuelve en hexadecimal las contraseñas que no son ASCII imprimible
   (ñ, á...). Se guarda siempre base64 de los bytes UTF-8, con prefijo, para que
   la lectura devuelva exactamente lo que se escribió. */
const PREFIJO = 'b64:';

export function codificarParaLlavero(contraseña) {
  return PREFIJO + Buffer.from(contraseña, 'utf8').toString('base64');
}

export function decodificarDeLlavero(guardado) {
  if (!guardado.startsWith(PREFIJO)) return guardado; // entrada antigua, ASCII sin codificar
  return Buffer.from(guardado.slice(PREFIJO.length), 'base64').toString('utf8');
}
