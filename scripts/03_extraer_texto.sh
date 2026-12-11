#!/bin/bash
# Paso 3. Extrae el texto de cada PDF (pdftotext; si no hay texto, OCR con tesseract en español).
mkdir -p datos/textos
for f in datos/pdf/*.pdf; do o="datos/textos/$(basename "$f" .pdf).txt"; [ -s "$o" ] && continue
  pdftotext -layout "$f" "$o" 2>/dev/null
  if [ $(wc -c < "$o") -lt 800 ] && command -v tesseract >/dev/null; then
    tmp=$(mktemp -d); pdftoppm -r 200 -png "$f" "$tmp/p" && for p in "$tmp"/p*.png; do tesseract "$p" - -l spa 2>/dev/null; done > "$o"; rm -rf "$tmp"; fi
done
echo "textos: $(ls datos/textos | wc -l)"
