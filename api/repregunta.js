// Con los datos leídos de un documento, propone 1 o 2 preguntas de seguimiento para el cliente (lenguaje sencillo).
import { ia, ULTIMO } from "./_ia.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const doc = JSON.stringify(req.body?.doc || {}).slice(0, 2500), ctx = JSON.stringify(req.body?.respuestas || {}).slice(0, 1200);
  const r = await ia([
    { role: "system", content: "Ayudas a un abogado de Jalisco a preparar un juicio para regularizar un inmueble (usucapión, proforma, sucesión o información de dominio). Recibes los datos leídos por OCR de un documento del cliente y sus respuestas. Propón máximo 2 preguntas cortas, en lenguaje sencillo (tú), que aclaren lo que el documento muestra y que importa para el juicio: quién es el dueño registral, si coincide con quien vendió, fecha cierta del contrato, pago completo del precio, firmas, medidas, gravámenes, si vive quien firmó. Cita el dato del documento en la pregunta (\"Aquí dice que…\"). Devuelve SOLO JSON: {\"preguntas\":[{\"q\":\"...\",\"opciones\":[\"Sí\",\"No\",\"No sé\"]}]}" },
    { role: "user", content: `Documento: ${doc}\nRespuestas: ${ctx}` }
  ], { json: true, max: 400 });
  if (!r) return res.status(503).json({ error: "sin_ia", diag: ULTIMO.errores });
  return res.status(200).json({ modelo: r.model, preguntas: (r.data.preguntas || []).slice(0, 2) });
}
