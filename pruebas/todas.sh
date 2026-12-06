#!/bin/sh
# Ejecuta todas las pruebas; se detiene en el primer fallo.
cd "$(dirname "$0")/.." || exit 1
for f in pruebas/prueba-*.js; do
  echo "== $f"
  node "$f" || exit 1
done
echo "Todas las pruebas pasan"
