// Llamada a OpenRouter con cascada de modelos gratuitos. La llave vive en OPENROUTER_API_KEY (variable de entorno de Vercel).
export const MODELOS = (process.env.OPENROUTER_MODELS || "meta-llama/llama-3.3-70b-instruct:free,google/gemma-3-27b-it:free,mistralai/mistral-small-3.2-24b-instruct:free,qwen/qwen-2.5-72b-instruct:free,deepseek/deepseek-chat-v3-0324:free")
  .split(",").map(s => s.trim()).filter(Boolean);
export async function ia(messages, { json = false, max = 900 } = {}) {
  if (!process.env.OPENROUTER_API_KEY) return null;
  for (const model of MODELOS) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST", signal: ctl.signal,
        headers: { "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Simulador de litigio" },
        body: JSON.stringify({ model, temperature: 0.1, max_tokens: max, messages })
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json(); const txt = j?.choices?.[0]?.message?.content || "";
      if (!txt.trim()) continue;
      if (json) { const m = txt.match(/\{[\s\S]*\}/); if (!m) continue; try { return { model, data: JSON.parse(m[0]) }; } catch { continue; } }
      return { model, text: txt.trim() };
    } catch { continue; }
  }
  return null;
}
