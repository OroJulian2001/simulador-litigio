// Lee el texto (OCR hecho en el navegador) de un documento del inmueble y extrae los datos útiles para regularizar.
import { ia, ULTIMO } from "./_ia.js";
const INSTR = `Recibes el texto (obtenido por OCR, puede tener errores) de un documento sobre un inmueble en México.
Extrae SOLO lo que diga el documento; si no aparece, null. No opines. Devuelve SOLO JSON:
{"tipo":"contrato privado de compraventa"|"cesión de derechos"|"escritura pública"|"certificado de libertad de gravamen / historial registral"|"recibo de predial"|"recibo de agua o luz"|"testamento"|"constancia ejidal"|"otro",
 "fecha":"AAAA-MM-DD o texto", "partes":{"transmite":string|null,"adquiere":string|null},
 "inmueble":string|null, "superficie":string|null, "folio_registral":string|null,
 "titular_registral":string|null, "firmas":"sí"|"no"|"no se ve",
 "fecha_cierta":"sí"|"no"|"no se sabe",  // ratificación ante notario/juez/registro, inscripción o certificación
 "fecha_cierta_por":string|null, "observaciones":[string]}`;
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const texto = String(req.body?.texto || "").slice(0, 9000);
  if (texto.length < 40) return res.status(400).json({ error: "texto_corto" });
  const r = await ia([{ role: "system", content: INSTR }, { role: "user", content: texto }], { json: true, max: 700 });
  if (!r) return res.status(503).json({ error: "sin_ia", diag: ULTIMO.errores });
  return res.status(200).json({ modelo: r.model, datos: r.data });
}
