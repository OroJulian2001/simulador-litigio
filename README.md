# Simulador de litigio · Usucapión en Jalisco

**Antes de demandar la usucapión, ensaya el juicio.** Primer módulo de un sistema de inteligencia judicial para México: convierte las sentencias y el boletín judicial *públicos* en un acompañante que ordena tu caso, te lleva por la ruta correcta y te muestra cómo se han resuelto juicios como el tuyo en los juzgados civiles de Guadalajara.

Hecho en el Legal AI Hackathon de Lawgic (11 de diciembre de 2026).

## El problema
- Regularizar una casa por usucapión parece sencillo y no lo es: se pierde por la causa generadora, la buena fe, el tiempo, los testigos… y por errores de forma, como no demandar a todos los que debían ser llamados.
- Nadie mide cómo resuelven los juzgados, cuánto tardan ni qué pasa en la apelación. La IA genérica responde cosas que no pasan en la práctica.

## Dos caras
- **Cliente (`/cliente`):** una conversación que filtra el caso. Pregunta lo que deciden los juicios según las sentencias, lee sus documentos con OCR y le repregunta con base en ellos ("aquí dice que te vendió X, ¿es quien aparece en el Registro?"). Le da el camino probable y un estimado de tiempo con datos reales, y envía la ficha al abogado por WhatsApp.
- **Abogado (la liga de la ficha):** la ficha en bandeja de plata (documentos con su estado, respuestas, pendientes), **casos espejo** (uno que ganó y uno que perdió, con qué cuidar), **pedir documentos** al cliente por WhatsApp, el simulador, el plan, el borrador de demanda y **"Revisa tu demanda"**: sube tu Word o PDF y lo compara con 13 puntos que decidieron los juicios leídos.

## Lo nuevo: "Regulariza"
- **Dictado por voz** (reconocimiento de voz del navegador) y **documentos con OCR en el navegador** (Tesseract.js / pdf.js): contrato, escritura, certificado del Registro. Extrae fechas, partes, superficie, folio y si hay fecha cierta.
- **Tu camino:** proforma, usucapión, información de dominio, sucesión o vía agraria, con cuántas sentencias públicas hay de cada una.
- **Pregúntale a las sentencias:** búsqueda BM25 sobre 1,700 fragmentos de 69 sentencias reales; una IA gratuita contesta sólo con esos fragmentos y cita expediente y juzgado con liga al PDF oficial. Sin IA, muestra los pasajes tal cual.
- **Modo abogado:** borrador de demanda de usucapión (partes con litisconsorcio y Registro Público, prestaciones, hechos, pruebas, criterios más citados) descargable en Word, y las defensas probables de la contraparte según por qué se han caído los juicios.

## Qué hace
1. **Cuéntanos qué pasó.** Una IA gratuita (OpenRouter, cascada de modelos `:free`) sólo ordena tu relato en datos; si falla, reglas locales. No da opinión jurídica.
2. **Tu ruta.** Árbol de decisión escrito por un litigante (`data/flujo_usucapion.json`), con los artículos del Código Civil del Estado de Jalisco (arts. 856–899) y alertas: tierra ejidal, poseedor derivado, mala fe, interrupción, titular registral distinto, copropiedad. Lo dudoso va marcado *por verificar*.
3. **Simula tu juicio.** Casos gemelos (juicios reales parecidos al tuyo), el mismo caso en cada juzgado, por qué se caen las usucapiones, dónde se atoran y qué pasa en la apelación y el amparo.

**La IA ordena; la ley y los datos deciden.** Ningún número sin su n; con menos de 10 casos: "datos insuficientes".

## Hallazgos del piloto
- 754 juicios de usucapión con boletín (2019–2026): mediana de **17 meses** de la primera actuación a la sentencia; **22%** por edictos; **29%** con rebeldía; **40%** apelados.
- De las resoluciones de Sala que constan en el boletín (n=82), **51% revocan o modifican**.
- 65 sentencias analizadas (juzgados 1.º, 5.º, 8.º y 11.º civil): ganaron 35; **15 no llegaron al fondo por fallas de forma**, la principal el litisconsorcio pasivo necesario no integrado.

- **A quién se demanda importa:** cuando además del particular se demanda al Registro Público, 32% llega a la orden de inscribir (n=158), contra 22% si sólo se demanda a particulares (n=187). Correlación, no causa.
- **Integrar un litisconsorcio a medio juicio cuesta un año:** mediana de 28.8 meses contra 16.8 (n=14). Los edictos suman ~13 meses.
- **Lo que citan los jueces:** 59 sentencias citan 303 criterios distintos; el más citado (26) es el de la certeza de la fecha del justo título (registro 2008083). Cada juzgado tiene su propio repertorio.

## Datos (públicos, descargados el 11 de diciembre de 2026)
| Fuente | Qué es |
|---|---|
| API pública de sentencias del Consejo de la Judicatura de Jalisco | Índice de 975 sentencias de usucapión, Juzgados Civiles 1.º–13.º (primer partido judicial); 100 seleccionadas para el piloto |
| API pública del boletín judicial del mismo Consejo | ~1.1 millones de acuerdos de esos juzgados, 2019–2026 |
| Unión por juzgado + expediente | Ruta procesal de cada juicio: edictos, rebeldía, revocación, apelación y resultado en Sala, amparo, inscripción |

## Cómo reproducir
```bash
python3 scripts/00_bajar_boletin.py datos/boletin 2019-01-01 2026-12-11      # boletín juzgados civiles
python3 scripts/01_listar_sentencias.py --materia 2 --acciones 126:Usucapion --juzgados 1-14
python3 scripts/02_bajar_pdfs.py 1.5 datos/indice_demo.json                   # PDFs (versiones públicas)
bash scripts/03_extraer_texto.sh                                              # texto (pdftotext / OCR)
python3 scripts/04_armar_db_usucapion.py datos/boletin                        # datos/usucapion.db
python3 scripts/06_clasificar_usucapion.py                                    # clasificación por reglas
python3 scripts/05_exportar_usucapion.py                                      # data/*.json para la app
python3 scripts/07_cruce_demandados.py                                        # a quién se demandó × resultado
python3 scripts/08_tesis_citadas.py                                           # criterios citados en las sentencias
```
Publicación: Vercel (sitio estático + función `api/clasificar.js`). Variable de entorno `OPENROUTER_API_KEY`.

## Limitaciones
- Clasificación automática por reglas sobre una muestra piloto; se revisa a mano y se amplía.
- Sesgo de publicación (sólo sentencias que causaron estado); por eso se cruza con el boletín.
- Análisis por juzgado, no por juez. No es asesoría legal.

## Cómo escala
El motor (flujo + datos públicos + simulador) sirve para cualquier acción del catálogo del Consejo: el primer prototipo fue cargos bancarios no reconocidos (archivos `data/flujo.json`, `data/sentencias.json`); siguen nulidad de escritura, reivindicatoria y daño moral, y cualquier jurisdicción de derecho civil que publique sentencias y listas de acuerdos.
