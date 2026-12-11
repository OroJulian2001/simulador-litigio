// Llamada a OpenRouter con cascada de modelos gratuitos. La llave vive en OPENROUTER_API_KEY (variable de entorno de Vercel).
export const MODELOS = (process.env.OPENROUTER_MODELS || "google/gemma-4-31b-it:free,meta/muse-ember-1.1:free,nvidia/nemotron-3.5-super-vl:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free,nvidia/nemotron-3.5-lightning:free")
  .split(",").map(s => s.trim()).filter(Boolean);
export const ULTIMO = { errores: [] };
export async function ia(messages, { json = false, max = 900 } = {}) {
  ULTIMO.errores = [];
  if (!process.env.OPENROUTER_API_KEY) { ULTIMO.errores.push("sin_llave"); return null; }
  for (const model of MODELOS) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST", signal: ctl.signal,
        headers: { "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Simulador de litigio" },
        body: JSON.stringify({ model, temperature: 0.1, max_tokens: max, messages })
      });
      clearTimeout(t);
      if (!r.ok) { ULTIMO.errores.push(model + ": HTTP " + r.status + " " + (await r.text()).slice(0, 160)); continue; }
      const j = await r.json(); const msg = j?.choices?.[0]?.message || {}; const txt = msg.content || "";
      if (!txt.trim()) { ULTIMO.errores.push(model + ": vacío"); continue; }
      if (json) { const m = txt.match(/\{[\s\S]*\}/); if (!m) continue; try { return { model, data: JSON.parse(m[0]) }; } catch { continue; } }
      return { model, text: txt.trim() };
    } catch (e) { ULTIMO.errores.push(model + ": " + (e.name || "error")); continue; }
  }
  return null;
}
