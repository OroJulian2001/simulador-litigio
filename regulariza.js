/* Regulariza: voz, documentos con OCR, vía para regularizar, "Pregúntale a las sentencias" y borrador de demanda. Todo gratis: reconocimiento de voz del navegador, Tesseract.js, pdf.js y modelos :free de OpenRouter. */
(function(){
const $=s=>document.getElementById(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const norm=t=>(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
let MODO="cli";const DOCS=[];window.REG_DOCS=DOCS;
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
 r.onend=()=>{btn._rec=null;btn.classList.remove("rec");btn.innerHTML=btn.dataset.lbl;if(alTerminar)alTerminar()};
 btn.dataset.lbl=btn.dataset.lbl||btn.innerHTML;btn.textContent="Detener";btn.classList.add("rec");btn._rec=r;r.start()}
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
 const st=el.querySelector("[data-st]"),bar=el.querySelector(".prog i"),prog=v=>bar.style.transform="scaleX("+Math.min(1,v)+")";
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
 inf:{n:"Información de dominio (ad perpetuam)",c:null,d:"El inmueble no tiene antecedentes en el Registro Público: se acredita la posesión con testigos para inscribirlo por primera vez."},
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
 if(k==="usu"){const A=getR().analizadas;return `<div class="evi"><b>${A.n} sentencias leídas:</b> ${A.sentido.procede} ganaron, ${A.sentido.improcede} perdieron en el fondo y ${A.sentido.sin_fondo} se cayeron por forma.</div>`}
 const L=VD.filter(x=>x.via===k);if(!L.length)return "";
 if(k==="pro"){const c=t=>L.filter(x=>x.sen===t).length;return `<div class="evi"><b>${L.length} sentencias leídas:</b> ${c("procede")} condenaron a escriturar, ${c("improcede")} se negaron y ${c("sin_fondo")} se cayeron por forma. <a data-v="pro">ver casos</a></div>`}
 if(k==="inf"){const inm=L.filter(x=>x.obj==="inmueble").length;return `<div class="evi"><b>${L.length} resoluciones leídas:</b> sólo ${inm} eran de inmuebles (las dos procedieron); las demás eran de vehículos con factura perdida. <a data-v="inf">ver casos</a></div>`}
 return `<div class="evi"><b>${L.length} sentencias leídas:</b> todas aprueban la partición y adjudican el inmueble; luego se paga el impuesto y se protocoliza ante notario. <a data-v="suc">ver casos</a></div>`}
function casos(k,el){const L=VD.filter(x=>x.via===k),nx=el.nextElementSibling;if(nx&&nx.classList.contains("lista")){nx.remove();return}
 const d=document.createElement("div");d.className="lista";d.style.textAlign="left";d.innerHTML=L.map(x=>`<div style="margin:6px 0"><a href="${x.url}" target="_blank" rel="noopener"><b>Exp. ${esc(x.e)}, ${esc(x.j)}</b></a>: ${({procede:"procedió",improcede:"no procedió",sin_fondo:"se cayó por forma",adjudica:"adjudicó",parcial:"procedió en parte"})[x.sen]}${x.obj?" ("+x.obj+")":""}${x.mot?" ("+esc(x.mot)+")":""}<br><span class="tiny">${esc(x.razon)}</span></div>`).join("");el.after(d)}
window.afterOrdenar=(d,t)=>{const {v,r}=decide(d,t);window.VIA=v;
 $("via").innerHTML=`<div class="vias">${Object.entries(VIAS).map(([k,o])=>`<div class="via ${k===v?"on":""}"><div class="vn">${o.n}</div><div class="vc">${o.c?o.c.toLocaleString("es-MX")+" sentencias públicas":k==="suc"?"juzgados familiares":k==="inf"?"jurisdicción voluntaria":"ejido, RAN o Tribunal Agrario"}</div><div class="small" style="margin-top:6px">${o.d}</div>${evi(k)}</div>`).join("")}</div>
 <div class="card" style="margin-top:14px"><b>${v?"Por qué este camino":"Ojo: ningún camino de propiedad por ahora"}</b><ul class="why2">${r.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
 ${v==="usu"?`<div class="opts"><button class="primary" id="b_go">Seguir con la ruta de usucapión</button></div>`:`<p class="small muted" style="margin-top:8px">${v==="pro"?"En las proformas leídas, lo que decide es probar <b>el contrato, el pago total del precio y que quien vendió es el titular registral</b>. Se cayeron por no probar el pago, porque el vendedor no tenía derecho a vender, por no demandar a todos los copropietarios, por mal emplazamiento o por dejar de promover (caducidad). Pregúntale a las sentencias para ver los casos.":v==="inf"?"En las dos de inmuebles que leímos, el juez pidió: <b>certificado de que el inmueble no está inscrito</b>, testigos de arraigo, plano y datos catastrales, aviso a colindantes, Síndico y Procuraduría Social, y edictos. Sin oposición, la resolución se inscribe como título. Ojo: no hace cosa juzgada; si alguien se opone, se va a juicio.":v==="suc"?"En las sucesiones leídas, el juez aprueba la partición y adjudica el inmueble; después se pagan impuestos y se protocoliza ante notario. Un tropiezo frecuente: que el nombre del difunto no coincida en sus documentos.":v?"El análisis con sentencias de esta vía es el siguiente módulo.":""}</p><div class="opts"><button id="b_go">Ver también la ruta de usucapión</button></div>`}</div>`;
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
 <details ${resp?"":"open"} style="margin-top:8px"><summary class="small" style="cursor:pointer">${F.length} sentencia${F.length===1?"":"s"} consultada${F.length===1?"":"s"}</summary>${F.map(f=>`<div class="fr" id="fr_${k}_${f.n}"><b>[${f.n}] Exp. ${esc(f.e)} · Juzgado ${esc(f.j)}${f.sen?` · ${({procede:"ganó",improcede:"perdió en el fondo",sin_fondo:"se cayó por forma"})[f.sen]}`:""}</b> · <a href="${f.url}" target="_blank" rel="noopener">abrir sentencia</a><br>${hl(f.texto.slice(0,600))}…</div>`).join("")}</details>`;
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
 <ol><li><b>Documental privada:</b> ${esc(ct.tipo||"contrato privado")}${ct.fecha?" de fecha "+esc(ct.fecha):""}, que se perfecciona con el <b>reconocimiento de contenido y firma</b> a cargo de ${trans}${ct.fecha_cierta==="sí"?"":`, ${ph("y los medios para acreditar la certeza de su fecha: ratificación, pagos, recibos o testigos del acto")}`}; para el caso de objeción, se ofrece desde ahora la <b>pericial en grafoscopía</b>.</li>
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
/* ---------- Ficha que manda el cliente (cliente.html → #ficha=...) ---------- */
(function(){
const $=s=>document.getElementById(s),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),norm=t=>(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
const m=location.hash.match(/ficha=([A-Za-z0-9_-]+)/);if(!m)return;
let F;try{const b=atob(m[1].replace(/-/g,"+").replace(/_/g,"/"));F=JSON.parse(new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))))}catch(e){return}
try{const B=JSON.parse(localStorage.getItem("bandeja")||"[]");if(!B.find(x=>x.h===m[1]))B.unshift({h:m[1],nombre:F.nombre,fecha:F.fecha,via:F.via_nombre,docs:(F.docs||[]).length});localStorage.setItem("bandeja",JSON.stringify(B.slice(0,30)))}catch(e){}
const R=F.respuestas||{};
const LBL={tipo:"Inmueble",causa:"Cómo lo adquirió",doc_causa:"Documento de la causa",desde:"Posee desde",registro:"Registro Público",vendedor:"Vendedor",localizable:"Titular localizable",reclamo:"Reclamos o demandas",servicios:"Predial, agua o luz",testigos:"Testigos",certificado:"Certificado registral"};
const filas=Object.entries(R).map(([k,v])=>k.startsWith("doc_")&&k!=="doc_causa"?`<tr><td>Sobre su documento</td><td>${esc(v)}</td></tr>`:`<tr><td>${esc(LBL[k]||k)}</td><td>${esc(v)}</td></tr>`).join("");
const docs=(F.docs||[]).map(d=>`<tr><td><b>${esc(d.tipo)}</b></td><td>${esc(d.estado)}</td><td>${[d.fecha&&"Fecha "+d.fecha,d.transmite&&"Transmite "+d.transmite,d.adquiere&&"Adquiere "+d.adquiere,d.titular&&"Titular "+d.titular,d.superficie,d.folio&&"Folio "+d.folio].filter(Boolean).map(esc).join("; ")||"Sin datos legibles"}</td><td>${d.rol==="causa"&&d.fecha_cierta!=="sí"?'<span class="ver">sin fecha cierta visible</span>':""}${/copia|foto/.test(norm(d.estado))&&d.rol==="causa"?' <span class="ver">pedir original</span>':""}</td></tr>`).join("");
const P=[],c=(F.docs||[]).find(d=>d.rol==="causa");
if(/otra|no se/.test(norm(R.registro||""))||/no,/.test(norm(R.doc_mismo_vendedor||"")))P.push(["Demandar al titular registral y a quien le transmitió (litisconsorcio).","¿Qué pasa si no demando a quien me vendió?"]);
if(!c||c.fecha_cierta!=="sí")P.push(["Definir cómo se probará la fecha del contrato (ratificación, recibos, testigos del acto).","¿Sirve un contrato privado sin fecha cierta?"]);
if(!/^si$/.test(norm(R.testigos||"")))P.push(["Conseguir y preparar 2 o 3 testigos con modo, tiempo y lugar.","¿Qué deben declarar los testigos?"]);
else P.push(["Preparar a los testigos: modo, tiempo y lugar.","¿Qué deben declarar los testigos?"]);
if(!/aqui/.test(norm(R.certificado||"")))P.push(["Solicitar certificado de inscripción e historial registral.","¿Qué pasa si el demandado no contesta?"]);
if(/vendio/.test(norm(R.registro||"")))P.push(["Revisar proforma: contrato, pago total y titularidad del vendedor.","El vendedor no me quiere firmar la escritura"]);
if(/hered|regal/.test(norm(R.causa||"")))P.push(["Revisar si procede sucesión antes de cualquier juicio.","Heredé la casa de mi papá, ¿qué sigue?"]);
if(/sin papeles/.test(norm(R.causa||"")))P.push(["Posesión sin título: plazo de mala fe (10 años).","¿Cuándo la posesión no es en concepto de dueño?"]);
const sec=document.createElement("section");sec.className="panel";sec.id="s_ficha";
sec.innerHTML=`<div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2>Ficha de ${esc(F.nombre||"cliente")}</h2><p class="tiny">Recibida por WhatsApp el ${esc(F.fecha||"")}. Lo dijo el cliente y lo leyó el OCR: corrobora antes de usar.</p></div><span class="tag">Camino probable: ${esc(F.via_nombre||"por definir")}</span></div>
<h3 style="margin-top:12px">Documentos</h3><table class="tb"><thead><tr><th>Documento</th><th>Lo tiene en</th><th>Lo que dice</th><th>Revisar</th></tr></thead><tbody>${docs||'<tr><td colspan="4">No subió documentos.</td></tr>'}</tbody></table>
<h3 style="margin-top:16px">Sus respuestas</h3><table class="tb"><tbody>${filas}</tbody></table>
${F.relato?`<h3 style="margin-top:16px">En sus palabras</h3><p class="small">${esc(F.relato)}</p>`:""}${(F.notas||[]).length?`<p class="small"><b>Notas:</b> ${F.notas.map(esc).join(" ")}</p>`:""}
<h3 style="margin-top:16px">Pendientes y lo que dicen las sentencias</h3><div>${P.map(([t,q])=>`<div class="it2"><span>${esc(t)}</span><button data-q="${esc(q)}">Ver sentencias</button></div>`).join("")}</div>
<h3 style="margin-top:16px">Casos espejo</h3><div id="espejo" class="small muted">Buscando el caso más parecido entre las sentencias leídas…</div>
<h3 style="margin-top:16px">Pedirle documentos al cliente</h3><div id="pide">${["Certificado de inscripción e historial registral","Original del contrato","Recibos de pago del precio","Recibos de predial y agua","Identificación oficial","Datos de 2 o 3 testigos"].map((x,i)=>`<label class="it2" style="justify-content:flex-start"><input type="checkbox" value="${esc(x)}" ${i<1&&!/aqui/.test(norm(R.certificado||""))?"checked":""}> ${esc(x)}</label>`).join("")}<div class="row" style="margin-top:8px"><input id="pide_otro" placeholder="Otro documento" style="flex:1;padding:8px 12px;border:1px solid var(--rule);border-radius:var(--r-2);background:var(--paper)"><button id="b_pide">Pedir por WhatsApp${F.tel?" al "+esc(F.tel):""}</button></div></div>
<div class="row noprint" style="margin-top:16px"><button class="primary" id="b_fic">Analizar el caso con el simulador</button><span class="tiny">Llena tu caso, el camino y la ruta con estas respuestas.</span></div>`;
const host=$("s_chat");host.parentNode.insertBefore(sec,host);
(F.docs||[]).forEach(d=>window.REG_DOCS&&REG_DOCS.push({nombre:d.nombre,txt:"",datos:{tipo:d.tipo,fecha:d.fecha,partes:{transmite:d.transmite,adquiere:d.adquiere||F.nombre},titular_registral:d.titular,folio_registral:d.folio,superficie:d.superficie,inmueble:d.inmueble,fecha_cierta:d.fecha_cierta,fecha_cierta_por:d.fecha_cierta_por,firmas:d.firmas}}));
const st=document.createElement("style");st.textContent=`.tb{width:100%;border-collapse:collapse;font-size:14px}.tb th,.tb td{border-bottom:1px solid var(--rule);padding:8px;text-align:left;vertical-align:top}.tb th{font-weight:500;color:var(--ink2)}.it2{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--rule)}.it2 button{flex:0 0 auto;font-size:13px;padding:6px 12px}`;document.head.appendChild(st);
sec.querySelectorAll("button[data-q]").forEach(b=>b.onclick=()=>{$("q").value=b.dataset.q;$("b_q").click();$("s_chat").scrollIntoView({behavior:"smooth"})});
document.querySelector('#modo button[data-m="abo"]').click();
const frase=[R.tipo&&("Es una "+R.tipo.toLowerCase()+"."),/compr/.test(norm(R.causa))?"Lo compré con contrato.":/hered|regal/.test(norm(R.causa))?"Lo heredé, me lo donaron.":/prest|rent/.test(norm(R.causa))?"Me lo prestaron, lo rento.":"Llegué sin papeles, sin ningún documento.",R.desde&&("Vivo ahí desde el año "+String(R.desde).replace(/\D/g,"")+"."),/vendio/.test(norm(R.registro||""))?"En el registro está a nombre de quien me lo vendió.":/otra/.test(norm(R.registro||""))?"En el registro está a nombre de otra persona.":/no esta/.test(norm(R.registro||""))?"No está inscrito en el registro.":"No sé a nombre de quien está.",/no se|no lo/.test(norm(R.localizable||R.vendedor||""))?"No sé dónde vive.":"",/fallec/.test(norm(R.localizable||R.vendedor||""))?"Ya falleció.":"",/niega/.test(norm(R.vendedor||""))?"No me quiere firmar.":"",/nunca/.test(norm(R.reclamo||""))?"Nadie me ha reclamado.":"Me han reclamado.",F.relato||""].filter(Boolean).join(" ");
$("b_fic").onclick=()=>{$("relato").value=frase;$("b_ordenar").click()};
const cod=o=>{const b=new TextEncoder().encode(JSON.stringify(o));let s="";b.forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
$("b_pide").onclick=()=>{const L=[...$("pide").querySelectorAll("input[type=checkbox]:checked")].map(x=>x.value);const o=$("pide_otro").value.trim();if(o)L.push(o);if(!L.length)return;
 const link=location.origin+"/#pide="+encodeURIComponent(JSON.stringify(L))+"&f="+cod(F);
 window.open(`https://wa.me/${F.tel?"52"+F.tel:""}?text=${encodeURIComponent(`Hola ${(F.nombre||"").split(" ")[0]}, para avanzar con tu asunto necesito: ${L.join(", ")}. Aquí puedes enviarlos: ${link}`)}`,"_blank")};
/* casos espejo */
function espejo(){const D=window.getDATA&&getDATA();if(!D){setTimeout(espejo,500);return}
 fetch("data/vias.json").then(r=>r.json()).catch(()=>[]).then(V=>{const via=F.via,ORDN=["","Primero","Segundo","Tercero","Cuarto","Quinto","Sexto","Séptimo","Octavo","Noveno","Décimo","Décimo Primero","Décimo Segundo","Décimo Tercero"];
  const CUIDA={"litisconsorcio no integrado: se repone el procedimiento":"Llamar a juicio al titular registral y a quien transmitió; en ese caso se repuso todo el procedimiento.","elementos de la acción no acreditados":"Acreditar cada elemento con prueba directa: causa generadora, posesión como dueño, pacífica, continua y pública.","causa generadora no acreditada":"Probar el acto de adquisición y su fecha con algo más que el contrato privado.","nulidad de actuaciones (emplazamiento)":"Emplazar bien: identificar a quien recibe y verificar el domicilio; si son edictos, agotar la búsqueda.","se dejan a salvo los derechos":"Revisar la vía y la legitimación antes de demandar.","absolución sin estudiar el fondo":"Revisar presupuestos procesales antes de demandar.","no acreditó posesión en concepto de dueño":"Probar actos de dueño: predial, mejoras, servicios a su nombre.","buena fe no acreditada":"Acreditar el justo título; si no, el plazo es el de mala fe."};
  let gan=null,per=null,html="";
  if(via==="pro"){const P=V.filter(x=>x.via==="pro");gan=P.find(x=>x.sen==="procede"&&/rebeld|titular|registr/i.test(x.razon))||P.find(x=>x.sen==="procede");per=P.find(x=>x.sen!=="procede");
   const li=x=>`<a href="${x.url}" target="_blank" rel="noopener">Exp. ${esc(x.e)}, ${esc(x.j)}</a>: ${esc(x.razon)}`;
   html=`<div class="card"><b>Así se ganó uno igual.</b> ${li(gan)}</div><div class="card alerta"><b>Así se perdió uno parecido.</b> ${li(per)}</div><div class="card"><b>Cuida:</b><ol><li>Contrato con fecha y firmas.</li><li>Pago total del precio con recibos o transferencias.</li><li>Que quien vendió es el titular registral (certificado).</li><li>Demandar a todos los copropietarios o a la sucesión si falleció, y emplazar bien.</li></ol></div>`}
  else{const edi=/no|fallec/.test(norm(R.localizable||""))?1:0,cg=/compr/.test(norm(R.causa||""))?"compraventa":null;
   const sc=x=>(x.edi==edi?1:0)+(cg&&x.cg===cg?1:0)+(x.reb?0.3:0);const A=D.filter(x=>["procede","improcede","sin_fondo"].includes(x.sen)&&x.url).sort((a,b)=>sc(b)-sc(a));
   gan=A.find(x=>x.sen==="procede");per=A.find(x=>x.sen!=="procede");
   const li=x=>`<a href="${x.url}" target="_blank" rel="noopener">Exp. ${esc(x.e)}, Juzgado ${ORDN[x.j]} de lo Civil</a>`;
   const C=[CUIDA[per&&per.mot]||"",CUIDA["litisconsorcio no integrado: se repone el procedimiento"],"Probar la certeza de la fecha del contrato (criterio más citado, registro 2008083).","Testigos que precisen modo, tiempo y lugar (en 6 sentencias que lo citan, 5 no ganaron).",edi?"Agotar la búsqueda del titular antes de pedir edictos.":"Emplazar en el domicilio correcto."].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,4);
   html=`<div class="card"><b>Así se ganó uno igual.</b> ${li(gan)}: usucapión ${gan.cg?"por "+esc(gan.cg):""}${gan.edi?", con emplazamiento por edictos":""}${gan.reb?", demandado en rebeldía":""}; procedió${gan.dias?" en unos "+Math.round(gan.dias/30.4)+" meses":""}.</div>
   <div class="card alerta"><b>Así se perdió uno parecido.</b> ${li(per)}: ${per.sen==="sin_fondo"?"se cayó por forma":"perdió en el fondo"}${per.mot?" ("+esc(per.mot)+")":""}.</div>
   <div class="card"><b>Para lograr la sentencia favorable, cuida:</b><ol>${C.map(x=>`<li>${esc(x)}</li>`).join("")}</ol></div>`}
  $("espejo").innerHTML=html})}
espejo();
setTimeout(()=>sec.scrollIntoView({behavior:"smooth"}),400);
})();
/* ---------- Revisa tu demanda: checklist contra las sentencias ---------- */
(function(){
const $=s=>document.getElementById(s),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),norm=t=>(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
const has=(x,...re)=>re.every(r=>r.test(x));
const PUNTOS=[
 {g:"Partes",t:"Demanda al titular registral",f:x=>/titular registral|propietario registral|aparece inscrit|a nombre de/.test(x),por:"El Código Civil de Jalisco ordena demandar a quien aparece como dueño en el Registro (art. 898).",q:"¿Qué pasa si no demando al titular registral?"},
 {g:"Partes",t:"Llama también a quien transmitió la posesión (causante / vendedor)",f:x=>/causante|litisconsor|vendedor|cedente|enajenante/.test(x),por:"Fue la falla de forma más común: 7 juicios repuestos desde el principio por no integrar el litisconsorcio.",q:"¿Qué pasa si no demando a quien me vendió?"},
 {g:"Partes",t:"Demanda o da intervención al Registro Público y a Catastro",f:x=>/registro publico/.test(x)&&/catastro/.test(x),por:"Con el Registro Público como demandado, 32% llegó a la orden de inscribir contra 22% sólo contra particulares (boletín, correlación).",q:"inscripción de la sentencia en el Registro Público"},
 {g:"Prestaciones",t:"Pide declarar la usucapión y la inscripción / cancelación en el Registro",f:x=>/usucapion|prescripcion positiva|prescripcion adquisitiva/.test(x)&&/inscrib|inscripcion/.test(x),por:"La sentencia que declara la usucapión se inscribe y sirve de título (art. 899).",q:"se ordena la inscripción de la sentencia"},
 {g:"Hechos",t:"Narra la causa generadora con fecha, partes y entrega de la posesión",f:x=>/causa generadora|justo titulo|contrato/.test(x)&&/(19|20)\d\d/.test(x),por:"\"Causa generadora no acreditada\" negó 5 usucapiones de las leídas.",q:"causa generadora de la posesión no acreditada"},
 {g:"Hechos",t:"Afirma posesión en concepto de dueño, pacífica, continua y pública",f:x=>/concepto de (dueno|propietario)/.test(x)&&/pacific/.test(x)&&/continu/.test(x)&&/public/.test(x),por:"Son los elementos que el juez estudia uno por uno; 8 sentencias negaron por \"elementos no acreditados\".",q:"¿Cuándo la posesión no es en concepto de dueño?"},
 {g:"Hechos",t:"Define buena o mala fe y el plazo (5 o 10 años)",f:x=>/buena fe|mala fe/.test(x)&&/(cinco|diez|5|10) anos/.test(x),por:"Sin justo título probado, el plazo es el de mala fe (10 años).",q:"posesión de buena fe justo título plazo"},
 {g:"Pruebas",t:"Explica cómo se acredita la certeza de la fecha del contrato privado",f:x=>/fecha cierta|certeza de la fecha|ratific|reconocimiento de (contenido y )?firma/.test(x),por:"Criterio más citado en las sentencias leídas (registro 2008083): aunque la ley no exija fecha cierta, la certeza de la fecha del justo título debe probarse.",q:"¿Sirve un contrato privado sin fecha cierta?"},
 {g:"Pruebas",t:"Ofrece el contrato privado con su perfeccionamiento (reconocimiento de contenido y firma, o cotejo/pericial si se objeta)",f:x=>/reconocimiento de (contenido|firma)|ratificacion de (contenido|firma)|pericial (en )?(grafoscop|caligraf)/.test(x),por:"Si la contraparte objeta un documento privado, a quien lo ofrece le toca probar su autenticidad (criterio citado en 12 sentencias, registro 216783). Ofrécelo ya con su perfeccionamiento.",q:"documentos privados objeción carga de la prueba"},
 {g:"Pruebas",t:"Testimonial con interrogatorio sobre modo, tiempo y lugar",f:x=>/testimonial|testigos/.test(x)&&/modo|tiempo y lugar|interrogatorio/.test(x),por:"La tesis que descarta testigos que no precisan circunstancias aparece en 6 sentencias; 5 no ganaron. Evita testigos parientes: en una proforma se desestimó la testimonial por parentesco.",q:"¿Qué deben declarar los testigos?"},
 {g:"Pruebas",t:"Ofrece certificado de inscripción e historial registral",f:x=>/certificado|historial registral|libertad de gravamen/.test(x),por:"Acredita contra quién debe dirigirse la demanda y la inscripción a cancelar.",q:"certificado del Registro Público titular"},
 {g:"Pruebas",t:"Ofrece inspección judicial y documentales de actos de dueño (predial, agua, mejoras)",f:x=>/inspeccion/.test(x)&&/predial|agua|servicios|mejoras/.test(x),por:"Sirven para acreditar posesión pública y en concepto de dueño.",q:"inspección judicial posesión"},
 {g:"Emplazamiento",t:"Señala domicilio de cada demandado o pide edictos tras agotar la búsqueda",f:x=>/domicilio/.test(x)&&(/edictos/.test(x)?/informes|busqueda|desconoce/.test(x):true),por:"3 usucapiones y 1 proforma se cayeron por nulidad del emplazamiento.",q:"nulidad del emplazamiento edictos"}];
async function leer(file){if(/\.docx$/i.test(file.name)){const r=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});return r.value}
 if(/\.pdf$/i.test(file.name)){const pdfjs=window.pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;let t="";for(let p=1;p<=pdf.numPages;p++){t+=(await (await pdf.getPage(p)).getTextContent()).items.map(i=>i.str).join(" ")+"\n"}return t}
 return await file.text()}
function revisa(texto,origen){const x=norm(texto);const res=PUNTOS.map(p=>({...p,ok:p.f(x)}));const ok=res.filter(r=>r.ok).length;
 let g="";$("rev").innerHTML=`<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><div><b>${ok} de ${res.length} puntos cubiertos</b> <span class="tiny">(${esc(origen)})</span></div><div class="tiny">Lo que tenían los casos que ganaron</div></div><div class="prog" style="height:8px;margin-top:8px"><i style="transform:scaleX(${ok/res.length})"></i></div></div>`+
 res.map(r=>{const head=r.g!==g?`<h3 style="margin-top:16px">${r.g}</h3>`:"";g=r.g;return head+`<div class="it2"><div><div>${r.ok?'<b style="color:var(--good)">Cubierto.</b>':'<b style="color:var(--bad)">Falta.</b>'} ${esc(r.t)}</div><div class="tiny">${esc(r.por)}</div></div><button data-q="${esc(r.q)}">Ver sentencias</button></div>`}).join("");
 $("rev").querySelectorAll("button[data-q]").forEach(b=>b.onclick=()=>{$("q").value=b.dataset.q;$("b_q").click();$("s_chat").scrollIntoView({behavior:"smooth"})})}
$("f_dem").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;$("dem_st").textContent="Leyendo "+f.name+"…";try{const t=await leer(f);$("dem_st").textContent=`${f.name}: ${t.split(/\s+/).length} palabras leídas.`;revisa(t,f.name)}catch(err){$("dem_st").textContent="No pude leer el archivo."}};
$("b_dem_usar").onclick=()=>{if(!$("demanda").innerText.trim()){$("b_plan").click();setTimeout(()=>{$("b_dem").click();setTimeout(()=>{revisa($("demanda").innerText,"borrador generado");$("s_rev").scrollIntoView({behavior:"smooth"})},300)},300);return}revisa($("demanda").innerText,"borrador generado")};
})();

/* ---------- Vista de abogado: bandeja de fichas (/abogado) ---------- */
(function(){
const $=s=>document.getElementById(s),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const q=new URLSearchParams(location.search);if(!(q.get("modo")==="abo"||/abogado/.test(location.pathname)))return;if(/ficha=/.test(location.hash)&&!/abogado/.test(location.pathname))return;
document.querySelector('#modo button[data-m="abo"]').click();
const EJ={nombre:"Mario Pérez Ruiz",tel:"3312345678",fecha:new Date().toISOString().slice(0,10),via:"usu",via_nombre:"usucapión",relato:"Mi tío me vendió la casa en 2014; la señora que aparece en el Registro ya no vive ahí.",notas:[],
 respuestas:{tipo:"Casa o terreno en ciudad",causa:"Lo compré",doc_causa:"Sí, el original",doc_mismo_vendedor:"Aquí dice que quien vende es ROBERTO GARCIA LOPEZ. ¿Es la misma persona que aparece como dueña en el Registro? → No, es otra persona",doc_ratificado:"No veo que este contrato se haya ratificado. ¿Lo llevaron con algún notario, juez o al Registro? → No",doc_precio:"¿Ya pagaste todo el precio? → Sí, todo y tengo recibos",desde:"2014",registro:"De otra persona",localizable:"No",reclamo:"Nunca",servicios:"A mi nombre",testigos:"Sí",certificado:"No, me falta sacarlo"},
 docs:[{rol:"causa",estado:"Sí, el original",tipo:"contrato privado de compraventa",fecha:"2014-03-15",transmite:"ROBERTO GARCIA LOPEZ",adquiere:"MARIO PEREZ RUIZ",superficie:"160 metros cuadrados",firmas:"sí",fecha_cierta:"no se ve"}]};
const cod=o=>{const b=new TextEncoder().encode(JSON.stringify(o));let s="";b.forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
let B=[];try{B=JSON.parse(localStorage.getItem("bandeja")||"[]")}catch(e){}
const sec=document.createElement("section");sec.className="panel";sec.id="s_bandeja";
sec.innerHTML=`<div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2>Bandeja de fichas</h2><p class="tiny">Cada cliente que termina la conversación en <a href="/">la página del cliente</a> te manda su ficha por WhatsApp; al abrirla queda aquí.</p></div><div class="row"></div></div>
<table class="tb" style="margin-top:8px"><thead><tr><th>Cliente</th><th>Recibida</th><th>Camino probable</th><th>Documentos</th><th></th></tr></thead><tbody>
${B.map(x=>`<tr><td><b>${esc(x.nombre)}</b></td><td>${esc(x.fecha)}</td><td>${esc(x.via)}</td><td>${x.docs}</td><td><a href="#ficha=${x.h}" data-h="${x.h}">Abrir ficha</a></td></tr>`).join("")}
<tr><td><b>${EJ.nombre}</b> <span class="ver">ejemplo</span></td><td>${EJ.fecha}</td><td>${EJ.via_nombre}</td><td>1</td><td><a href="#ficha=${cod(EJ)}" data-h="ej">Abrir ficha</a></td></tr></tbody></table>`;
const host=$("s_chat");host.parentNode.insertBefore(sec,host);
sec.querySelectorAll("a[data-h]").forEach(a=>a.setAttribute("href",location.pathname+a.getAttribute("href")));
})();

window.addEventListener("hashchange",()=>{if(/ficha=/.test(location.hash))location.reload()});
