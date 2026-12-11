// Función serverless (Vercel). Recibe el relato del usuario (usucapión) y devuelve las respuestas del árbol prellenadas.
// La llave va en la variable de entorno OPENROUTER_API_KEY (nunca en el código).
// Cascada de modelos gratuitos: si uno falla, intenta el siguiente (OPENROUTER_MODELS, separados por coma).
const MODELOS = (process.env.OPENROUTER_MODELS || "google/gemma-4-31b-it:free,meta/muse-ember-1.1:free,nvidia/nemotron-3.5-super-vl:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-lightning:free")
  .split(",").map(s => s.trim()).filter(Boolean);
const INSTRUCCION = `Eres un asistente que ORDENA el relato de una persona que quiere regularizar un inmueble por usucapión en Jalisco, México.
No das opinión jurídica. Solo extraes datos del relato. Si un dato no está en el relato, pon null.
Devuelve SOLO un JSON con estas claves:
{"tipo": "urbano"|"rustico"|"ejidal"|null,
 "causa": "compraventa"|"donacion_herencia"|"derivada"|"sin_titulo"|null,  // derivada = renta, comodato, préstamo, encargado
 "documento": "si"|"incompleto"|"no"|null,
 "anios": number|null,  // años de posesión
 "interrupcion": "si"|"no"|null,  // si le han demandado, desposeído o reconoció a otro como dueño
 "registro": "vendedor"|"otro"|"no_se"|null,  // a nombre de quién está en el Registro Público
 "localizable": "si"|"no"|null,  // si se sabe dónde localizar al titular registral
 "copropiedad": "si"|"no"|null,
 "resumen": "una frase neutra de lo que pasó"}`;
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const relato = String((req.body && req.body.relato) || "").slice(0, 4000);
  if (relato.length < 20) return res.status(400).json({ error: "Cuéntanos un poco más de lo que pasó." });
  if (!process.env.OPENROUTER_API_KEY) return res.status(503).json({ error: "sin_llave" });
  for (const modelo of MODELOS) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${String(process.env.OPENROUTER_API_KEY||"").trim()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelo, temperature: 0, messages: [{ role: "system", content: INSTRUCCION }, { role: "user", content: relato }] })
      });
      if (!r.ok) continue;
      const j = await r.json();
      const txt = j?.choices?.[0]?.message?.content || "";
      const m = txt.match(/\{[\s\S]*\}/);
      if (!m) continue;
      return res.status(200).json({ modelo, datos: JSON.parse(m[0]) });
    } catch (e) { continue; }
  }
  return res.status(502).json({ error: "ningun_modelo" });
}
