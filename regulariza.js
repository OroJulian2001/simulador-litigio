/* Regulariza: voz, documentos con OCR, vía para regularizar, "Pregúntale a las sentencias" y borrador de demanda. Todo gratis: reconocimiento de voz del navegador, Tesseract.js, pdf.js y modelos :free de OpenRouter. */
(function(){
const $=s=>document.getElementById(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const norm=t=>(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
let MODO="cli";const DOCS=[];
/* ---------- modo ciudadano / abogado ---------- */
$("modo").querySelectorAll("button").forEach(b=>b.onclick=()=>{MODO=b.dataset.m;$("modo").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
 document.body.classList.toggle("cli",MODO==="cli");$("abo_box").classList.toggle("hidden",MODO!=="abo"||$("s_plan").classList.contains("hidden"));
 $("relato_ayuda").textContent=MODO==="abo"?"Pega o dicta los hechos que te contó tu cliente y sube sus documentos. Te damos la vía, la evidencia de los juzgados y un borrador de demanda listo para revisar.":"Dícta o escribe cómo llegaste a tener la casa o el terreno, y sube fotos de los papeles que tengas. La app los lee y te dice qué camino te toca para ponerla a tu nombre."});
/* ---------- voz ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function dictar(btn,campo,alTerminar){if(!SR){alert("Tu navegador no permite dictado. Usa Chrome, Edge o Safari.");return}
 if(btn._rec){btn._rec.stop();return}
 const r=new SR();r.lang="es-MX";r.continuous=true;r.interimResults=true;const base=campo.value?campo.value.trim()+" ":"";
 r.onresult=e=>{let fin="",tmp="";for(let i=0;i<e.results.length;i++){(e.results[i].isFinal?(fin+=e.results[i][0].transcript):(tmp+=e.results[i][0].transcript))}campo.value=base+fin+tmp};
 r.onend=()=>{btn._rec=null;btn.classList.remove("rec");btn.textContent=btn.dataset.lbl;if(alTerminar)alTerminar()};
 btn.dataset.lbl=btn.dataset.lbl||btn.textContent;btn.textContent="■ Detener";btn.classList.add("rec");btn._rec=r;r.start()}
$("b_mic").onclick=()=>dictar($("b_mic"),$("relato"));
$("b_qmic").onclick=()=>dictar($("b_qmic"),$("q"),()=>{if($("q").value.trim().length>5)preguntar()});
/* ---------- documentos: OCR en el navegador ---------- */
const drop=$("drop");["dragover","dragenter"].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.add("over")}));
["dragleave","drop"].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.remove("over")}));
drop.addEventListener("drop",ev=>[...ev.dataTransfer.files].forEach(leerDoc));
$("f_docs").onchange=e=>{[...e.target.files].forEach(leerDoc);e.target.value=""};
async function pdfTexto(file,prog){const pdfjs=window.pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
 const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;let txt="",thumb=null;const n=Math.min(pdf.numPages,4);
 for(let p=1;p<=n;p++){const pg=await pdf.getPage(p);const tc=await pg.getTextContent();let t=tc.items.map(i=>i.str).join(" ");
  if(p===1||t.trim().length<80){const vp=pg.getViewport({scale:2});const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
   if(p===1)thumb=c.toDataURL("image/jpeg",.6);if(t.trim().length<80){const r=await Tesseract.recognize(c,"spa",{logger:m=>m.status==="recognizing text"&&prog((p-1+m.progress)/n)});t=r.data.text}}
  txt+=t+"\n";prog(p/n)}return{txt,thumb}}
async function leerDoc(file){const id="d"+Date.now()+Math.random().toString(36).slice(2,6),d={id,nombre:file.name,txt:"",datos:null};DOCS.push(d);
 const el=document.createElement("div");el.className="doc";el.innerHTML=`<div class="th">${file.type.includes("pdf")?"PDF":"…"}</div><div><b>${esc(file.name)}</b><div class="tiny" data-st>Leyendo el documento…</div><div class="prog"><i></i></div><div data-out></div></div>`;$("docs").appendChild(el);
 const st=el.querySelector("[data-st]"),bar=el.querySelector(".prog i"),prog=v=>bar.style.width=Math.round(100*v)+"%";
 try{let txt="";if(file.type.includes("pdf")){const r=await pdfTexto(file,prog);txt=r.txt;if(r.thumb)el.querySelector(".th").outerHTML=`<img src="${r.thumb}">`}
  else{const url=URL.createObjectURL(file);el.querySelector(".th").outerHTML=`<img src="${url}">`;st.textContent="Leyendo con OCR (en tu navegador; el archivo no sale de tu equipo)…";
   const r=await Tesseract.recognize(file,"spa",{logger:m=>m.status==="recognizing text"&&prog(m.progress)});txt=r.data.text}
  d.txt=txt.replace(/\s+/g," ").trim();prog(1);st.textContent=`Texto leído: ${d.txt.split(" ").length} palabras. Extrayendo datos…`;
  let datos=null,fuente="reglas locales";
  try{const r=await fetch("api/documento",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({texto:d.txt})});if(r.ok){const j=await r.json();datos=j.datos;fuente="IA gratuita ("+j.modelo+")"}}catch(e){}
  d.datos=Object.assign(local(d.txt),datos||{});pintaDoc(el,d,fuente)}
 catch(e){st.textContent="No se pudo leer este archivo ("+e.message+").";console.error(e)}}
const MES={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
function local(t){const x=norm(t),d={observaciones:[]};
 d.tipo=/escritura publica|ante la fe del (licenciado|notario)|protocolo/.test(x)&&/notari/.test(x)?"escritura pública":/certificad|libertad de gravamen|historial registral|folio real/.test(x)?"certificado de libertad de gravamen / historial registral":/cesion de derechos/.test(x)?"cesión de derechos":/compraventa|vendedor|comprador/.test(x)?"contrato privado de compraventa":/predial/.test(x)?"recibo de predial":/testamento/.test(x)?"testamento":/ejid/.test(x)?"constancia ejidal":"otro";
 const f=x.match(/(\d{1,2})\s*(?:\(?[a-z]+\)?\s*)?de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(?:del?\s+)?(?:ano\s+)?(\d{4})/);if(f)d.fecha=`${f[3]}-${String(MES[f[2]]).padStart(2,"0")}-${f[1].padStart(2,"0")}`;
 d.fecha_cierta=/ratific|certific(o|a) (las )?firmas|ante la fe|inscrit/.test(x)?"sí":"no se sabe";
 const NO=/^(CONTRATO|PRIVADO|COMPRAVENTA|PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA|EL|LA|LOS|VENDEDOR|COMPRADOR|CLAUSULAS|CLÁUSULAS|DECLARACIONES|JALISCO|MEXICO|MÉXICO)$/;
 const nombres=[...t.matchAll(/\b([A-ZÁÉÍÓÚÑ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ]{2,}){1,4})\b/g)].map(m=>({n:m[1].split(/\s+/).filter(w=>!NO.test(w)).join(" "),i:m.index})).filter(m=>m.n.split(" ").length>=2);
 const iv=t.search(/VENDEDOR|vendedor|parte vendedora/),ic=t.search(/COMPRADOR|comprador|parte compradora/);
 const antes=i=>{const c=nombres.filter(m=>m.i<i);return c.length?c[c.length-1].n:null};
 const vn=iv>=0?antes(iv):null;let cn=null;if(ic>=0){const c=nombres.filter(m=>m.i<ic&&m.n!==vn);cn=c.length?c[c.length-1].n:null}
 d.partes={transmite:vn,adquiere:cn};
 const fo=t.match(/folio\s*(?:real)?\s*(?:n[uú]mero|no\.?)?\s*([0-9]{3,})/i);d.folio_registral=fo?fo[1]:null;
 const su=t.match(/(\d[\d,\.]*)\s*(m2|m²|metros cuadrados)/i);d.superficie=su?su[0]:null;
 d.firmas=/firma/.test(x)?"sí":"no se ve";return d}
const LBL={tipo:"Documento",fecha:"Fecha",transmite:"Transmite",adquiere:"Adquiere",inmueble:"Inmueble",superficie:"Superficie",folio_registral:"Folio registral",titular_registral:"Titular registral",firmas:"Firmas",fecha_cierta:"Fecha cierta"};
function pintaDoc(el,d,fuente){const D=d.datos,v={...D,transmite:D.partes?.transmite,adquiere:D.partes?.adquiere};
 const kv=Object.entries(LBL).filter(([k])=>v[k]).map(([k,l])=>`<b>${l}</b><span>${esc(v[k])}${k==="fecha_cierta"&&v[k]!=="sí"?' <span class="ver">ojo: hay que probar la fecha</span>':""}${k==="fecha_cierta"&&v[k]==="sí"&&D.fecha_cierta_por?" · "+esc(D.fecha_cierta_por):""}</span>`).join("");
 const obs=(D.observaciones||[]).slice(0,3).map(o=>`<li>${esc(o)}</li>`).join("");
 el.querySelector("[data-st]").innerHTML=`Leído con OCR · datos extraídos con ${esc(fuente)}. <a href="#" data-t>ver texto</a>`;
 el.querySelector("[data-out]").innerHTML=`<div class="kv" style="margin-top:6px">${kv||"<span class='tiny'>No se reconocieron datos; revisa la foto.</span>"}</div>${obs?`<ul class="small" style="margin:6px 0 0;padding-left:18px">${obs}</ul>`:""}<div class="tiny hidden" data-txt style="margin-top:6px;max-height:140px;overflow:auto;background:#FAF8F3;padding:8px;border-radius:8px">${esc(d.txt.slice(0,3000))}</div>`;
 el.querySelector("[data-t]").onclick=e=>{e.preventDefault();el.querySelector("[data-txt]").classList.toggle("hidden")}}
window.docsResumen=()=>DOCS.filter(d=>d.datos).map(d=>{const D=d.datos;return `[Documento: ${D.tipo||""}${D.fecha?", fecha "+D.fecha:""}${D.partes?.transmite?", transmite "+D.partes.transmite:""}${D.partes?.adquiere?", adquiere "+D.partes.adquiere:""}${D.titular_registral?", titular registral "+D.titular_registral:""}${D.fecha_cierta?", fecha cierta: "+D.fecha_cierta:""}]`}).join(" ");
/* ---------- vía para regularizar ---------- */
const VIAS={pro:{n:"Proforma: otorgamiento y firma de escritura",c:1719,d:"Tienes contrato y quien te vendió es el dueño registral: se le demanda que firme la escritura (o la firma el juez en su rebeldía)."},
 usu:{n:"Usucapión (prescripción positiva)",c:975,d:"Posees como dueño el tiempo de ley y el inmueble está a nombre de otra persona o no puedes conseguir su firma: el juez te declara propietario."},
 inf:{n:"Información de dominio (ad perpetuam)",c:1142,d:"El inmueble no tiene antecedentes en el Registro Público: se acredita la posesión con testigos para inscribirlo por primera vez."},
 suc:{n:"Sucesión (testamentaria o intestamentaria)",c:null,d:"El dueño registral falleció y el inmueble es de su herencia: primero se tramita la sucesión en un juzgado familiar."},
 agr:{n:"Vía agraria",c:null,d:"Es parcela o solar ejidal: no se regulariza con estas acciones civiles, sino ante el ejido, el RAN o el Tribunal Agrario."}};
function decide(d,t){const x=norm(t),r=[];let v="usu";
 const fallecio=/(fallec|muri)/.test(x),heredo=/(hered|herencia|sucesion|testamento|intestad)/.test(x),noIns=/(no (esta|aparece) (inscrit|registrad|en el registro)|sin antecedentes registrales|no tiene antecedentes)/.test(x),seNiega=/(no (me )?quiere (firmar|escriturar)|se niega|no me ha escriturado|nunca me escritur)/.test(x);
 const docs=DOCS.map(x=>x.datos).filter(Boolean),contrato=docs.find(z=>/contrato|cesion/.test(norm(z.tipo))),escr=docs.find(z=>/escritura/.test(norm(z.tipo))),cert=docs.find(z=>/certificad|historial/.test(norm(z.tipo)));
 if(d.tipo==="ejidal"){v="agr";r.push("Dijiste que es parcela, solar o terreno ejidal.")}
 else if(d.causa==="derivada"){v=null;r.push("Posees por cuenta de otro (renta, préstamo o encargo): así no corre el plazo para usucapir.")}
 else if(noIns){v="inf";r.push("Dijiste que el inmueble no aparece inscrito en el Registro Público.")}
 else if(heredo&&!contrato&&d.causa!=="compraventa"){v="suc";r.push("Hablas de herencia o de una persona fallecida sin contrato de compra.")}
 else if((d.causa==="compraventa"||contrato)&&d.registro==="vendedor"&&!fallecio&&d.localizable!=="no"){v="pro";r.push("Tienes contrato y quien te vendió aparece como dueño en el Registro.");if(seNiega)r.push("Y se niega a firmar la escritura.")}
 else{v="usu";if(d.registro==="otro")r.push("El inmueble sigue a nombre de otra persona, no de quien te vendió.");if(d.localizable==="no")r.push("No sabes dónde localizar al titular registral.");if(fallecio)r.push("Quien aparece como dueño falleció.");if(d.anios)r.push(`Llevas unos ${d.anios} años poseyendo.`)}
 if(contrato){r.push(`Documento leído: ${contrato.tipo}${contrato.fecha?" del "+contrato.fecha:""}.`);if(contrato.fecha_cierta!=="sí")r.push("Tu contrato no muestra fecha cierta (ratificación o inscripción): habrá que probar su fecha.")}
 if(escr)r.push("Subiste una escritura pública: verifica si ya está inscrita a tu nombre; tal vez no necesitas juicio.");
 if(cert&&cert.titular_registral)r.push(`Según el certificado, el titular registral es ${cert.titular_registral}.`);
 return{v,r}}
let VD=[];fetch("data/vias.json").then(r=>r.json()).then(d=>VD=d).catch(()=>{});
function evi(k){const getD=window.getDATA,getR=window.getRES;
 if(k==="usu"){const A=getR().analizadas;return `<div class="evi"><b>${A.n} sentencias leídas:</b> ${A.sentido.procede} ganaron · ${A.sentido.improcede} perdieron en el fondo · ${A.sentido.sin_fondo} se cayeron por forma.</div>`}
 const L=VD.filter(x=>x.via===k);if(!L.length)return "";
 if(k==="pro"){const c=t=>L.filter(x=>x.sen===t).length;return `<div class="evi"><b>${L.length} sentencias leídas:</b> ${c("procede")} condenaron a escriturar · ${c("improcede")} se negaron · ${c("sin_fondo")} se cayeron por forma. <a data-v="pro">ver casos</a></div>`}
 return `<div class="evi"><b>${L.length} sentencias leídas:</b> todas aprueban la partición y adjudican el inmueble; luego se paga el impuesto y se protocoliza ante notario. <a data-v="suc">ver casos</a></div>`}
function casos(k,el){const L=VD.filter(x=>x.via===k),nx=el.nextElementSibling;if(nx&&nx.classList.contains("lista")){nx.remove();return}
 const d=document.createElement("div");d.className="lista";d.style.textAlign="left";d.innerHTML=L.map(x=>`<div style="margin:6px 0"><a href="${x.url}" target="_blank" rel="noopener"><b>Exp. ${esc(x.e)} · ${esc(x.j)}</b> ↗</a> · ${({procede:"procedió",improcede:"no procedió",sin_fondo:"se cayó por forma",adjudica:"adjudicó"})[x.sen]}${x.mot?" ("+esc(x.mot)+")":""}<br><span class="tiny">${esc(x.razon)}</span></div>`).join("");el.after(d)}
window.afterOrdenar=(d,t)=>{const {v,r}=decide(d,t);window.VIA=v;
 $("via").innerHTML=`<div class="vias">${Object.entries(VIAS).map(([k,o])=>`<div class="via ${k===v?"on":""}"><div class="vn">${o.n}</div><div class="vc">${o.c?o.c.toLocaleString("es-MX")+" sentencias públicas":k==="suc"?"juzgados familiares":"ejido, RAN o Tribunal Agrario"}</div><div class="small" style="margin-top:6px">${o.d}</div>${evi(k)}</div>`).join("")}</div>
 <div class="card" style="margin-top:14px"><b>${v?"Por qué este camino":"Ojo: ningún camino de propiedad por ahora"}</b><ul class="why2">${r.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
 ${v==="usu"?`<div class="opts"><button class="primary" id="b_go">Seguir con la ruta de usucapión ↓</button></div>`:`<p class="small muted" style="margin-top:8px">${v==="pro"?"En las proformas leídas, lo que decide es probar <b>el contrato, el pago total del precio y que quien vendió es el titular registral</b>. Se cayeron por no probar el pago, porque el vendedor no tenía derecho a vender, por no demandar a todos los copropietarios, por mal emplazamiento o por dejar de promover (caducidad). Pregúntale a las sentencias para ver los casos.":v==="suc"?"En las sucesiones leídas, el juez aprueba la partición y adjudica el inmueble; después se pagan impuestos y se protocoliza ante notario. Un tropiezo frecuente: que el nombre del difunto no coincida en sus documentos.":v?"El análisis con sentencias de esta vía es el siguiente módulo.":""}</p><div class="opts"><button id="b_go">Ver también la ruta de usucapión</button></div>`}</div>`;
 $("s_via").classList.remove("hidden");document.querySelectorAll('#nav a[href="#s_via"]').forEach(a=>a.classList.remove("dis"));$("s_via").scrollIntoView({behavior:"smooth"});
 $("via").querySelectorAll("a[data-v]").forEach(a=>a.onclick=()=>casos(a.dataset.v,a.closest(".vias")));
 $("b_go").onclick=()=>start()};
/* ---------- Pregúntale a las sentencias ---------- */
const SUG=["¿Qué pasa si no demando a quien me vendió?","El vendedor no me quiere firmar la escritura","Heredé la casa de mi papá, ¿qué sigue?","¿Sirve un contrato privado sin fecha cierta?","¿Qué deben declarar los testigos?"];
$("sugs").innerHTML=SUG.map(q=>`<button>${q}</button>`).join("");
$("sugs").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("q").value=b.textContent;preguntar()});
$("b_q").onclick=preguntar;$("q").addEventListener("keydown",e=>{if(e.key==="Enter")preguntar()});
async function preguntar(){const q=$("q").value.trim();if(q.length<5)return;$("orb").classList.add("think");setTimeout(()=>$("orb").classList.remove("think"),2500);const box=document.createElement("div");box.className="qa";box.innerHTML=`<div class="small"><b>${esc(q)}</b></div><div class="tiny" style="margin-top:6px">Buscando en las sentencias…</div>`;$("ans").prepend(box);
 let j=null;try{const r=await fetch("api/preguntar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pregunta:q})});if(r.ok)j=await r.json()}catch(e){}
 if(!j){box.querySelector(".tiny").textContent="No se pudo consultar ahora. Intenta de nuevo.";return}
 const F=j.fragmentos||[],terms=norm(q).match(/[a-zñ]{5,}/g)||[];
 const hl=t=>{let h=esc(t);terms.forEach(w=>{h=h.replace(new RegExp("("+w.slice(0,6)+"[a-záéíóúñ]*)","gi"),"<mark>$1</mark>")});return h};
 const resp=j.respuesta?esc(j.respuesta).replace(/\n/g,"<br>").replace(/\[(\d+)\]/g,(m,n)=>{const f=F[n-1];return f?`<sup><a href="#fr_${box.dataset.k=box.dataset.k||Math.random().toString(36).slice(2,7)}_${n}">${n}</a></sup>`:m}):"";
 const k=box.dataset.k||(box.dataset.k=Math.random().toString(36).slice(2,7));
 box.innerHTML=`<div class="small"><b>${esc(q)}</b></div>${resp?`<div class="r" style="margin-top:8px">${resp}</div><div class="tiny" style="margin-top:6px">Respuesta redactada por IA gratuita (${esc(j.modelo)}) sólo con los fragmentos de abajo. Verifica en la sentencia.</div>`:`<div class="tiny" style="margin-top:8px">${F.length?"Estos son los pasajes de sentencias que tratan tu pregunta:":"No encontré sentencias que traten esto."}</div>`}
 <details ${resp?"":"open"} style="margin-top:8px"><summary class="small" style="cursor:pointer">${F.length} sentencia${F.length===1?"":"s"} consultada${F.length===1?"":"s"}</summary>${F.map(f=>`<div class="fr" id="fr_${k}_${f.n}"><b>[${f.n}] Exp. ${esc(f.e)} · Juzgado ${esc(f.j)}${f.sen?` · ${({procede:"ganó",improcede:"perdió en el fondo",sin_fondo:"se cayó por forma"})[f.sen]}`:""}</b> · <a href="${f.url}" target="_blank" rel="noopener">abrir sentencia ↗</a><br>${hl(f.texto.slice(0,600))}…</div>`).join("")}</details>`;
 box.querySelectorAll("sup a").forEach(a=>a.onclick=e=>{e.preventDefault();box.querySelector("details").open=true;document.getElementById(a.getAttribute("href").slice(1)).scrollIntoView({behavior:"smooth",block:"center"})})}
/* ---------- plan: mostrar caja de abogado ---------- */
const obs=new MutationObserver(()=>{if(!$("s_plan").classList.contains("hidden"))$("abo_box").classList.toggle("hidden",MODO!=="abo")});obs.observe($("s_plan"),{attributes:true});
/* ---------- borrador de demanda ---------- */
const ph=t=>`<span class="ph">[${t}]</span>`;
function demanda(){const CRU=getCRU(),RES=getRES(),docs=DOCS.map(x=>x.datos).filter(Boolean),ct=docs.find(z=>/contrato|cesion/.test(norm(z.tipo)))||{},ce=docs.find(z=>/certificad|historial/.test(norm(z.tipo)))||{};
 const rel=$("relato").value.trim(),A=window.ANS_EXPORT?ANS_EXPORT():{},anios=A.tiempo===2?"diez":"cinco",bf=A.causa_generadora===3?"de mala fe":"de buena fe";
 const actor=ct.partes?.adquiere||ph("NOMBRE DEL ACTOR"),trans=ct.partes?.transmite||ph("NOMBRE DE QUIEN TRANSMITIÓ"),tit=ce.titular_registral||ct.titular_registral||ph("TITULAR REGISTRAL");
 const inm=ct.inmueble||ce.inmueble||ph("UBICACIÓN, MEDIDAS Y LINDEROS DEL INMUEBLE"),folio=ce.folio_registral||ct.folio_registral||ph("FOLIO REAL / DATOS DE INSCRIPCIÓN"),fecha=ct.fecha||ph("FECHA DEL CONTRATO");
 const tes=(CRU.tesis||[]).slice(0,4).map(t=>`<li>${esc(t.rubro.slice(0,160))}${t.rubro.length>160?"…":""} Registro digital ${t.registro}. ${ph("verificar vigencia")}</li>`).join("");
 const hechos=rel.split(/(?<=\.)\s+/).filter(x=>x.length>25).map(x=>`<li>${esc(x)} ${ph("redactar en tercera persona y precisar")}</li>`).join("");
 return `<p><b>C. JUEZ DE LO CIVIL DEL PRIMER PARTIDO JUDICIAL EN EL ESTADO DE JALISCO, EN TURNO.<br>P R E S E N T E.</b></p>
 <p>${actor}, por mi propio derecho, señalando como domicilio para recibir notificaciones ${ph("DOMICILIO PROCESAL")} y autorizando en términos amplios a ${ph("ABOGADOS AUTORIZADOS Y CÉDULAS")}, ante Usted comparezco para demandar en la <b>VÍA CIVIL ORDINARIA</b> ${ph("verificar vía")} la acción de <b>USUCAPIÓN (prescripción positiva)</b>, en contra de:</p>
 <ol type="a"><li><b>${tit}</b>, como titular registral del inmueble, con domicilio en ${ph("DOMICILIO o solicitar emplazamiento por edictos")};</li>
 <li><b>${trans}</b>, como causante de mi posesión, litisconsorte pasivo necesario, con domicilio en ${ph("DOMICILIO")};</li>
 <li><b>C. Director del Registro Público de la Propiedad y de Comercio del Estado de Jalisco</b>, para efectos de la inscripción;</li>
 <li><b>C. Director de Catastro del Municipio de ${ph("MUNICIPIO")}</b>.</li></ol>
 <h4>P R E S T A C I O N E S</h4>
 <ol type="A"><li>La declaración judicial de que ha operado a mi favor la usucapión respecto del inmueble ubicado en ${inm}, inscrito bajo ${folio}, por haberlo poseído en concepto de propietario, ${bf}, en forma pacífica, continua y pública por más de ${anios} años.</li>
 <li>Que se ordene la cancelación de la inscripción a favor de ${tit} y la inscripción de la sentencia en el Registro Público de la Propiedad, para que me sirva de título de propiedad.</li>
 <li>Que se gire oficio a Catastro para el cambio de propietario.</li><li>El pago de gastos y costas del juicio.</li></ol>
 <h4>H E C H O S</h4>
 <ol><li>Con fecha ${fecha}, el suscrito celebró con ${trans} ${esc(ct.tipo||"contrato privado de compraventa")} respecto del inmueble descrito, que constituye la causa generadora de mi posesión y del cual derivó la entrega material del inmueble. ${ct.fecha_cierta==="sí"?"Dicho documento cuenta con fecha cierta"+(ct.fecha_cierta_por?" ("+esc(ct.fecha_cierta_por)+")":"")+".":ph("PRECISAR CÓMO SE ACREDITA LA CERTEZA DE LA FECHA DEL CONTRATO")}</li>
 <li>Desde esa fecha he poseído el inmueble en concepto de propietario, de manera pacífica, continua y pública, realizando actos de dominio como ${ph("pago de predial, agua, mejoras…")}.</li>
 <li>El inmueble aparece inscrito en el Registro Público a nombre de ${tit}, bajo ${folio}.</li>${hechos}</ol>
 <h4>D E R E C H O</h4>
 <p>Fondo: artículos 880, 889, 890, 898 y 899 del Código Civil del Estado de Jalisco ${ph("verificar")}. Procedimiento: Código de Procedimientos Civiles del Estado de Jalisco ${ph("artículos de la vía ordinaria")}. Sirven de apoyo los criterios que con mayor frecuencia citan los juzgados civiles del primer partido judicial en esta materia:</p><ul>${tes}</ul>
 <h4>P R U E B A S</h4>
 <ol><li><b>Documental privada:</b> ${esc(ct.tipo||"contrato privado")}${ct.fecha?" de fecha "+esc(ct.fecha):""}${ct.fecha_cierta==="sí"?"":`, ${ph("y los medios para acreditar la certeza de su fecha: ratificación, pagos, recibos o testigos del acto")}`}.</li>
 <li><b>Documental pública:</b> certificado de inscripción e historial registral del inmueble ${ce.tipo?"(exhibido)":ph("solicitar al Registro Público")}.</li>
 <li><b>Testimonial:</b> a cargo de ${ph("dos testigos")}, que declararán sobre la causa generadora y la posesión, precisando circunstancias de <b>modo, tiempo y lugar</b>.</li>
 <li><b>Documentales:</b> recibos de predial, agua y servicios a nombre del suscrito.</li><li><b>Inspección judicial</b> en el inmueble.</li><li><b>Confesional</b> a cargo de los demandados.</li><li><b>Instrumental de actuaciones y presuncional legal y humana.</b></li></ol>
 <p>Por lo expuesto, <b>A USTED C. JUEZ, atentamente pido:</b> PRIMERO. Tenerme por presentado demandando en los términos de este escrito. SEGUNDO. Emplazar a los demandados ${ph("y, en su caso, ordenar edictos")}. TERCERO. En su oportunidad, dictar sentencia declarando procedente la usucapión.</p>
 <p style="text-align:center;margin-top:24px">P R O T E S T O &nbsp; L O &nbsp; N E C E S A R I O<br>Guadalajara, Jalisco, a ${ph("FECHA")}<br><br>${actor}</p>`}
function defensas(){const A=getRES().analizadas.motivos;const m=(k)=>A[k]||0;
 return `<div class="card alerta"><b>Lo que probablemente opondrá la contraparte (y en qué se han caído las usucapiones)</b><ul>
 <li><b>Falta de litisconsorcio:</b> no se llamó a todos (titular y causante). ${m("litisconsorcio no integrado: se repone el procedimiento")} sentencias repuestas por esto. <i>Ya cubierto en el borrador.</i></li>
 <li><b>Falta de certeza de la fecha del justo título:</b> el contrato privado se impugna por fecha. Es el criterio más citado (registro 2008083).</li>
 <li><b>Elementos de la acción y causa generadora no acreditados:</b> ${m("elementos de la acción no acreditados")+m("causa generadora no acreditada")} sentencias negaron por esto. La testimonial debe precisar modo, tiempo y lugar.</li>
 <li><b>Posesión derivada o interrumpida:</b> alegarán que poseías por otro (renta, comodato) o que hubo reclamo.</li>
 <li><b>Nulidad del emplazamiento:</b> ${m("nulidad de actuaciones (emplazamiento)")} juicios cayeron por emplazar mal, sobre todo con edictos.</li></ul></div>`}
$("b_dem").onclick=()=>{$("defensas").innerHTML=defensas();$("demanda").innerHTML=demanda();$("demanda").classList.remove("hidden");$("b_doc").classList.remove("hidden");$("demanda").scrollIntoView({behavior:"smooth"})};
$("b_doc").onclick=()=>{const html=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:"Times New Roman";font-size:12pt;line-height:1.5} h4{text-align:center} .ph{background:yellow}</style></head><body>${$("demanda").innerHTML}</body></html>`;
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["﻿",html],{type:"application/msword"}));a.download="Borrador demanda usucapion.doc";a.click()};
})();
