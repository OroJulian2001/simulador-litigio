// "Pregúntale a las sentencias": busca en el acervo (versiones públicas de sentencias de usucapión, Jalisco)
// los fragmentos más relevantes y pide a una IA gratuita que conteste SÓLO con ellos, citando cada sentencia.
// Sin llave o si la IA falla, devuelve los fragmentos tal cual (modo extractivo).
import { createRequire } from "module";
import { ia, ULTIMO } from "./_ia.js";
const require = createRequire(import.meta.url);
const CORPUS = require("./_corpus.json");
const STOP = new Set("a al ante bajo con contra de del desde el en entre hacia hasta la las le les lo los mas me mi no nos o para pero por que se si sin sobre su sus te tu un una uno y ya es son fue ser esta este esto como cual cuando donde quien qué que hay tengo tiene puedo puede debo debe mis yo".split(" "));
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const tok = s => norm(s).match(/[a-zñ0-9]{3,}/g)?.filter(w => !STOP.has(w)).map(w => w.length > 6 ? w.slice(0, 6) : w) || [];
const SYN = { vended: ["litisc", "causan", "vendedo"], vendio: ["litisc", "causan"], testig: ["testim", "atesta", "modo", "tiempo", "lugar"], fecha: ["cierta"], contra: ["justo", "titulo"], demand: ["litisc"], contes: ["rebeld", "confes"], duenio: ["concep", "propie"], dueno: ["concep", "propie"], hered: ["sucesi", "herenc", "adjudi"], herenc: ["sucesi", "adjudi"], fallec: ["sucesi", "albace"], escrit: ["profor", "otorga"], firmar: ["profor", "otorga"], pague: ["precio", "pago"] };
let IDX = null;
function index() {
  if (IDX) return IDX;
  const docs = CORPUS.chunks.map(c => { const t = tok(c.t); const tf = {}; t.forEach(w => tf[w] = (tf[w] || 0) + 1); return { c, tf, len: t.length }; });
  const df = {}; docs.forEach(d => Object.keys(d.tf).forEach(w => df[w] = (df[w] || 0) + 1));
  const avg = docs.reduce((a, d) => a + d.len, 0) / docs.length;
  IDX = { docs, df, avg, N: docs.length }; return IDX;
}
function buscar(q, k = 6) {
  const { docs, df, avg, N } = index();
  let qt = tok(q); qt = qt.concat(...qt.map(w => SYN[w] || []));
  const sc = docs.map(d => { let s = 0; for (const w of qt) { const f = d.tf[w]; if (!f) continue; const idf = Math.log(1 + (N - df[w] + .5) / (df[w] + .5)); s += idf * f * 2.2 / (f + 1.2 * (.25 + .75 * d.len / avg)); } return { d, s }; })
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const out = [], per = {}, vistos = {}, same = {};
  for (const x of sc) { const sid = x.d.c.sid; if (per[sid]) continue; const key = norm(x.d.c.t).replace(/[^a-z]/g, "").slice(0, 120); same[key] = (same[key] || 0) + 1; if (same[key] > 2) continue; per[sid] = 1; out.push(x.d.c); if (out.length >= k) break; }
  return out;
}
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const q = String(req.body?.pregunta || "").slice(0, 500).trim();
  if (q.length < 5) return res.status(400).json({ error: "Escribe tu pregunta." });
  const frag = buscar(q).map((c, i) => ({ n: i + 1, sid: c.sid, ...CORPUS.meta[c.sid], texto: c.t.slice(0, 1200) }));
  if (!frag.length) return res.status(200).json({ respuesta: null, fragmentos: [] });
  const ctx = frag.map(f => `[${f.n}] Exp. ${f.e}, Juzgado ${f.j}:\n${f.texto}`).join("\n\n");
  const r = await ia([
    { role: "system", content: "Eres un asistente de investigación jurídica. Contestas en español claro y breve (máximo 8 líneas) SÓLO con base en los fragmentos de sentencias (usucapión, proforma o sucesiones) de juzgados de Guadalajara, Jalisco, que se te dan. Cada afirmación lleva su cita entre corchetes, p. ej. [2]. Si los fragmentos no responden la pregunta, dilo así. No inventes artículos, tesis ni datos. No des opinión jurídica: describe lo que resolvieron los jueces." },
    { role: "user", content: `Pregunta: ${q}\n\nFragmentos:\n${ctx}` }
  ], { max: 700 });
  return res.status(200).json({ respuesta: r?.text || null, modelo: r?.model || null, fragmentos: frag, diag: r ? undefined : ULTIMO.errores });
}
export { buscar };
