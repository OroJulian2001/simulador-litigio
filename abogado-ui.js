/* Vista del abogado: menú lateral y pantalla "Hoy". Reacomoda las secciones existentes en vistas. */
(function(){
if(!/abogado/.test(location.pathname))return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const ymd=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`;
const PEL={nos:"Nosotros",cli:"El cliente",juz:"El juzgado",con:"La contraparte"};

const VISTAS=[
 {k:"hoy",t:"Hoy",ids:["s_hoy"]},
 {k:"bandeja",t:"Bandeja de fichas",ids:["s_bandeja"]},
 {k:"clientes",t:"Clientes e iguala",ids:["s_despacho"]},
 {k:"caso",t:"Analizar un caso",ids:["s_ficha","s_relato","s_via","s_ruta","s_sim","s_plan"]},
 {k:"preguntale",t:"Pregúntale a las sentencias",ids:["hero","s_chat"]},
 {k:"escrito",t:"Revisar un escrito",ids:["s_rev"]}
];

const st=document.createElement("style");
st.textContent=`
body.app .wrap{max-width:1280px;display:grid;grid-template-columns:220px minmax(0,1fr);gap:32px;align-items:start;padding-top:24px}
body.app header,body.app #nav{display:none!important}
body.app footer{grid-column:2}
.side{position:sticky;top:24px;display:flex;flex-direction:column;gap:2px}
.side .logo{margin:0 0 20px 12px}
.side a{display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:var(--ink2);font-size:15px;padding:9px 12px;border-radius:var(--r-1);transition:background-color .15s}
.side a:hover{background:var(--sunk)}
.side a.on{background:var(--surface);color:var(--ink);font-weight:600;border:1px solid var(--rule)}
.side .n{font-size:12px;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:1px 8px;font-weight:500}
.side .pie{margin:20px 12px 0;font-size:13px;color:var(--ink3)}
.vista-off{display:none!important}
#s_hoy{background:none;border:0;padding:0}
#s_hoy h1{font-size:34px;margin:2px 0 4px}
.hoy-g{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:20px;margin-top:20px}
.hoy-g .panel{margin:0}
.ficha-c{border:1px solid var(--rule);border-radius:var(--r-2);padding:12px 14px;margin-top:10px;background:var(--paper)}
.sem{list-style:none;padding:0;margin:8px 0 0}.sem li{display:grid;grid-template-columns:56px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid var(--rule)}
.sem .dia{font-size:13px;color:var(--ink3);line-height:1.2}.sem .dia b{display:block;font-size:22px;color:var(--ink)}
#s_hoy tr[data-id]{cursor:pointer}#s_hoy tr[data-id]:hover td{background:var(--sunk)}
@media(max-width:900px){body.app .wrap{grid-template-columns:minmax(0,1fr)}.side{position:static;flex-direction:row;flex-wrap:wrap}.side .logo,.side .pie{display:none}body.app footer{grid-column:1}.hoy-g{grid-template-columns:minmax(0,1fr)}}
`;
document.head.appendChild(st);
document.body.classList.add("app");

const wrap=document.querySelector(".wrap");
const side=document.createElement("nav");side.className="side";side.setAttribute("aria-label","Secciones");
const main=document.createElement("main");main.id="main";
[...wrap.children].forEach(ch=>{if(ch.tagName!=="FOOTER")main.appendChild(ch)});
wrap.insertBefore(main,wrap.firstChild);wrap.insertBefore(side,main);

const hoy=document.createElement("section");hoy.id="s_hoy";hoy.className="panel";
main.insertBefore(hoy,main.firstChild);

function nFichas(){try{return JSON.parse(localStorage.getItem("bandeja")||"[]").length+1}catch(e){return 1}}
function menu(act){
  side.innerHTML=`<div class="logo">Regulariza</div>`+VISTAS.map(v=>`<a href="#v=${v.k}" data-v="${v.k}" class="${v.k===act?"on":""}">${v.t}${v.k==="bandeja"?`<span class="n">${nFichas()}</span>`:""}</a>`).join("")+
  `<div class="pie"><a href="/" target="_blank" rel="noopener" style="padding:0;display:inline">Ver lo que ve el cliente</a></div>`;
  side.querySelectorAll("a[data-v]").forEach(a=>a.onclick=e=>{e.preventDefault();ver(a.dataset.v)});
}

function pintaHoy(){
  const DB=window.DESPACHO?window.DESPACHO.db():{asuntos:[]};
  const A=[...DB.asuntos].sort((x,y)=>(x.prox?.fecha||"9")<(y.prox?.fecha||"9")?-1:1);
  const mias=A.filter(x=>x.pelota==="nos").length;
  const hoyD=new Date();
  const fichas=[...document.querySelectorAll("#s_bandeja tbody tr")].slice(0,3).map(tr=>({n:tr.cells[0].innerText.replace("ejemplo","").trim(),via:tr.cells[2].innerText,h:tr.querySelector("a")?.getAttribute("href")}));
  const sem=[];for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()+i);const k=ymd(d);A.filter(x=>x.prox?.fecha===k).forEach(x=>sem.push({d,x}))}
  hoy.innerHTML=`
<p class="tiny" style="margin:0">${hoyD.toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long"})}</p>
<div class="row" style="justify-content:space-between;align-items:flex-end">
 <h1>Hoy tienes ${mias} ${mias===1?"pelota":"pelotas"} en tu cancha</h1>
 <div class="row small"><span><span class="bola nos"></span>Nosotros</span><span><span class="bola cli"></span>Cliente</span><span><span class="bola juz"></span>Juzgado</span><span><span class="bola con"></span>Contraparte</span></div>
</div>
<div class="hoy-g">
 <div class="panel"><h3>Expedientes</h3>
  <table class="tb"><thead><tr><th>Asunto</th><th>Le toca a</th><th>Lo que sigue</th></tr></thead><tbody>
  ${A.map(x=>`<tr data-id="${x.id}" tabindex="0"><td><b>${esc(x.cliente)}</b><br><span class="tiny">${esc(x.asunto)} · ${esc(x.exp)}</span></td><td><span class="bola ${x.pelota}"></span>${PEL[x.pelota]}</td><td>${x.prox?.fecha?`${esc(x.prox.fecha)}<br><span class="tiny">${esc(x.prox.que)}</span>`:"—"}</td></tr>`).join("")}
  </tbody></table>
 </div>
 <div class="panel"><h3>Bandeja de fichas nuevas</h3>
  ${fichas.map(f=>`<div class="ficha-c"><b>${esc(f.n)}</b><div class="tiny">${esc(f.via)}</div><a href="${esc(f.h)}" class="tag" style="display:inline-block;margin-top:8px">Abrir ficha</a></div>`).join("")||"<p class='muted small'>Sin fichas nuevas.</p>"}
 </div>
 <div class="panel" style="grid-column:1/-1"><h3>Esta semana</h3>
  <ul class="sem">${sem.map(s=>`<li><div class="dia">${s.d.toLocaleDateString("es-MX",{weekday:"short"})}<b>${s.d.getDate()}</b></div><div><span class="bola ${s.x.pelota}"></span><b>${esc(s.x.prox.que)}</b><div class="tiny">${esc(s.x.cliente)} · ${esc(s.x.asunto)}</div></div></li>`).join("")||"<li><div></div><div class='muted'>Nada agendado en los próximos 7 días.</div></li>"}</ul>
 </div>
</div>`;
  hoy.querySelectorAll("tr[data-id]").forEach(tr=>{const go=()=>{window.DESPACHO&&window.DESPACHO.sel(tr.dataset.id);ver("clientes")};tr.onclick=go;tr.onkeydown=e=>{if(e.key==="Enter")go()}});
}

function ver(k){
  const ids=new Set(VISTAS.flatMap(v=>v.ids));
  const on=new Set((VISTAS.find(v=>v.k===k)||VISTAS[0]).ids);
  ids.forEach(id=>{const el=$(id);if(el)el.classList.toggle("vista-off",!on.has(id))});
  if(k==="hoy")pintaHoy();
  menu(k);window.scrollTo(0,0);
  try{history.replaceState(null,"",location.pathname+location.search+(/ficha=/.test(location.hash)&&k==="caso"?location.hash:""))}catch(e){}
}

/* botones que llevan a Pregúntale desde otras vistas */
document.addEventListener("click",e=>{const b=e.target.closest("button[data-q]");if(b&&!$("s_chat").contains(b))setTimeout(()=>ver("preguntale"),0)},true);
window.REG_VER=ver;

/* la bandeja abre fichas en la misma página */
window.addEventListener("hashchange",()=>{if(/ficha=/.test(location.hash))location.reload()});

ver(/ficha=/.test(location.hash)?"caso":"hoy");
})();
