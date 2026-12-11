/* Despacho: clientes de iguala, bitácora, calendario con bolitas y acceso al portal con código.
   Independiente: todo vive en el navegador del abogado (localStorage). El portal del cliente
   recibe una copia cifrada con su código (AES-GCM, clave derivada con PBKDF2). */
(function(){
if(!(/modo=abo/.test(location.search)||/abogado/.test(location.pathname)))return;if(/#ficha=/.test(location.hash)&&!/abogado/.test(location.pathname))return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const ymd=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`;
const hoy=()=>ymd(new Date());
const PELOTA={nos:"Nosotros",cli:"El cliente",juz:"El juzgado",con:"La contraparte"};
const KEY="despacho_v1";

/* ---------- datos ---------- */
function ejemplo(){
  const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return ymd(x)};
  return {asuntos:[
    {id:"a1",cliente:"Comercializadora Los Arcos, S.A. de C.V.",asunto:"Cobro de pagarés a Distribuidora Norte",exp:"JEM 000/2026 Mercantil",pelota:"juz",tel:"",
     prox:{fecha:d(3),que:"Audiencia de pruebas"},
     bit:[{f:d(-20),t:"Presentamos la demanda y se admitió."},{f:d(-9),t:"El demandado fue emplazado en su domicilio."},{f:d(-2),t:"Contestaron la demanda; preparamos las pruebas para la audiencia."}]},
    {id:"a2",cliente:"Comercializadora Los Arcos, S.A. de C.V.",asunto:"Revisión de contrato de arrendamiento de bodega",exp:"Consultoría",pelota:"cli",tel:"",
     prox:{fecha:d(1),que:"Nos mandan el contrato firmado"},
     bit:[{f:d(-5),t:"Enviamos el contrato revisado con 4 cambios sugeridos."}]},
    {id:"a3",cliente:"Laura Méndez Ochoa",asunto:"Usucapión de casa en Tlaquepaque",exp:"JCO 000/2026 Civil",pelota:"nos",tel:"",
     prox:{fecha:d(6),que:"Presentar escrito de pruebas"},
     bit:[{f:d(-14),t:"Recibimos su contrato y recibos; armamos la demanda."}]}
  ],accesos:[]};
}
let DB;
try{DB=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!DB||!DB.asuntos)DB=ejemplo();
const guarda=()=>{try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){}};
guarda();
let SEL=DB.asuntos[0]?.id;
let MES=new Date();MES.setDate(1);

/* ---------- cifrado ---------- */
const b64u=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function cifra(obj,codigo){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(codigo),"PBKDF2",false,["deriveKey"]);
  const k=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:250000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k,new TextEncoder().encode(JSON.stringify(obj))));
  const all=new Uint8Array(salt.length+iv.length+ct.length);all.set(salt);all.set(iv,16);all.set(ct,28);
  return b64u(all);
}
const nuevoCodigo=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");

/* ---------- estilos ---------- */
const st=document.createElement("style");
st.textContent=`
#s_despacho .grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:16px}
@media(max-width:820px){#s_despacho .grid2{grid-template-columns:minmax(0,1fr)}}
.bola{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:baseline}
.bola.nos{background:var(--accent)}.bola.cli{background:var(--form)}.bola.juz{background:var(--neutral)}.bola.con{background:var(--bad)}
#s_despacho tr.sel td{background:var(--accent-soft)}
#s_despacho tr[data-id]{cursor:pointer}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;font-size:13px}
.cal .dh{color:var(--ink3);text-align:center;padding:4px 0}
.cal .d{min-height:64px;border:1px solid var(--rule);border-radius:var(--r-1);padding:4px 6px;background:var(--surface)}
.cal .d.fuera{background:var(--paper);color:var(--ink3)}
.cal .d.hoy{border-color:var(--accent)}
.cal .ev{display:block;font-size:12px;line-height:1.3;margin-top:3px;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bit{list-style:none;padding:0;margin:8px 0 0}.bit li{border-left:2px solid var(--rule);padding:0 0 12px 14px}
.bit .f{font-size:13px;color:var(--ink3)}
.frm{display:grid;gap:8px;margin-top:12px}
.frm input,.frm select,.frm textarea{font:inherit;padding:8px 10px;border:1px solid var(--rule);border-radius:var(--r-1);background:var(--paper);color:var(--ink);min-height:0}
.codigo{font-size:28px;font-weight:600;letter-spacing:.08em;color:var(--ink)}
`;
document.head.appendChild(st);

/* ---------- sección ---------- */
const sec=document.createElement("section");sec.className="panel";sec.id="s_despacho";
const host=$("s_bandeja")||$("s_chat");host.parentNode.insertBefore(sec,host.nextSibling&&host.id==="s_bandeja"?host.nextSibling:host);

function pinta(){
  const A=DB.asuntos,a=A.find(x=>x.id===SEL)||A[0];
  const orden=[...A].sort((x,y)=>(x.prox?.fecha||"9")<(y.prox?.fecha||"9")?-1:1);
  sec.innerHTML=`
<div class="row" style="justify-content:space-between;align-items:flex-start">
 <div><h2>Despacho: clientes de iguala</h2>
 <p class="tiny">La bolita dice a quién le toca mover cada asunto. Todo se guarda en este navegador.</p></div>
 <div class="row small"><span><span class="bola nos"></span>Nosotros</span><span><span class="bola cli"></span>Cliente</span><span><span class="bola juz"></span>Juzgado</span><span><span class="bola con"></span>Contraparte</span></div>
</div>
<table class="tb" style="margin-top:12px"><thead><tr><th>Cliente y asunto</th><th>Le toca a</th><th>Lo que sigue</th></tr></thead><tbody>
${orden.map(x=>`<tr data-id="${x.id}" class="${a&&x.id===a.id?"sel":""}" tabindex="0"><td><b>${esc(x.cliente)}</b><br><span class="tiny">${esc(x.asunto)} · ${esc(x.exp)}</span></td><td><span class="bola ${x.pelota}"></span>${PELOTA[x.pelota]}</td><td>${x.prox?.fecha?`${esc(x.prox.fecha)}<br><span class="tiny">${esc(x.prox.que)}</span>`:"—"}</td></tr>`).join("")}
</tbody></table>
<div class="row" style="margin-top:10px"><button id="d_nuevo">Nuevo asunto</button></div>

<div class="grid2">
 <div>
  <h3>Calendario</h3>
  <div class="row" style="justify-content:space-between;margin-bottom:8px"><button id="c_ant" aria-label="Mes anterior">‹</button><b>${MES.toLocaleDateString("es-MX",{month:"long",year:"numeric"})}</b><button id="c_sig" aria-label="Mes siguiente">›</button></div>
  <div class="cal">${cal()}</div>
 </div>
 <div>${a?detalle(a):"<p class='muted'>Agrega un asunto.</p>"}</div>
</div>

<h3 style="margin-top:28px">Accesos al portal del cliente</h3>
<p class="tiny">Cada acceso es una liga con la bitácora cifrada y un código de 6 dígitos. Manda la liga y el código en mensajes separados. Cada liga vale 30 días; si actualizas la bitácora, da acceso otra vez para que vea lo nuevo.</p>
${DB.accesos.length?`<table class="tb"><thead><tr><th>Cliente</th><th>WhatsApp</th><th>Dado el</th><th>Código</th><th>Vence</th><th></th></tr></thead><tbody>
${DB.accesos.map(x=>`<tr><td>${esc(x.cliente)}</td><td>${esc(x.tel||"—")}</td><td>${esc(x.f)}</td><td>${esc(x.codigo)}</td><td>${esc(x.vence||"")}</td><td><a href="${esc(x.liga)}" target="_blank" rel="noopener">Abrir</a></td></tr>`).join("")}</tbody></table>`:"<p class='muted small'>Todavía no das acceso a nadie.</p>"}
<div id="d_acceso"></div>`;
  eventos(a);
}

function cal(){
  const y=MES.getFullYear(),m=MES.getMonth();
  const ini=new Date(y,m,1),off=(ini.getDay()+6)%7;
  const ev={};DB.asuntos.forEach(x=>{if(x.prox?.fecha)(ev[x.prox.fecha]=ev[x.prox.fecha]||[]).push(x)});
  let h=["L","M","M","J","V","S","D"].map(d=>`<div class="dh">${d}</div>`).join("");
  for(let i=0;i<42;i++){
    const d=new Date(y,m,1-off+i),k=ymd(d);
    if(i>=35&&d.getMonth()!==m)break;
    h+=`<div class="d ${d.getMonth()!==m?"fuera":""} ${k===hoy()?"hoy":""}">${d.getDate()}${(ev[k]||[]).map(x=>`<span class="ev" title="${esc(x.cliente+": "+x.prox.que)}"><span class="bola ${x.pelota}"></span>${esc(x.prox.que)}</span>`).join("")}</div>`;
  }
  return h;
}

function detalle(a){
  return `<h3>${esc(a.asunto)}</h3><p class="tiny" style="margin:0">${esc(a.cliente)} · ${esc(a.exp)}</p>
<ul class="bit">${[...a.bit].sort((x,y)=>x.f<y.f?1:-1).map(b=>`<li><div class="f">${esc(b.f)}</div>${esc(b.t)}</li>`).join("")||"<li class='muted'>Sin entradas.</li>"}</ul>
<form class="frm" id="f_bit">
 <label class="small">Lo que hicimos hoy, en palabras para el cliente<textarea name="t" rows="2" required style="min-height:60px;width:100%"></textarea></label>
 <div class="row"><label class="small">Ahora le toca a <select name="p">${Object.entries(PELOTA).map(([k,v])=>`<option value="${k}" ${k===a.pelota?"selected":""}>${v}</option>`).join("")}</select></label></div>
 <div class="row"><label class="small">Siguiente fecha <input type="date" name="pf" value="${esc(a.prox?.fecha||"")}"></label><label class="small" style="flex:1">Qué pasa ese día <input name="pq" value="${esc(a.prox?.que||"")}" style="width:100%"></label></div>
 <div class="row"><button class="primary" type="submit">Guardar en la bitácora</button><button type="button" id="d_dar">Dar acceso al portal</button></div>
</form>`;
}

function eventos(a){
  sec.querySelectorAll("tr[data-id]").forEach(tr=>{
    const go=()=>{SEL=tr.dataset.id;pinta()};
    tr.addEventListener("click",go);tr.addEventListener("keydown",e=>{if(e.key==="Enter")go()});
  });
  $("c_ant").onclick=()=>{MES.setMonth(MES.getMonth()-1);pinta()};
  $("c_sig").onclick=()=>{MES.setMonth(MES.getMonth()+1);pinta()};
  $("d_nuevo").onclick=()=>{
    const cliente=prompt("Cliente");if(!cliente)return;
    const asunto=prompt("Asunto (por ejemplo: Cobro de pagarés)")||"Asunto";
    const exp=prompt("Expediente (opcional)")||"";
    const x={id:"a"+Date.now(),cliente,asunto,exp,pelota:"nos",tel:"",prox:{fecha:"",que:""},bit:[]};
    DB.asuntos.push(x);SEL=x.id;guarda();pinta();
  };
  if(!a)return;
  $("f_bit").onsubmit=e=>{
    e.preventDefault();const f=new FormData(e.target);
    a.bit.push({f:hoy(),t:f.get("t").trim()});a.pelota=f.get("p");a.prox={fecha:f.get("pf"),que:f.get("pq").trim()};
    guarda();pinta();
  };
  $("d_dar").onclick=()=>darAcceso(a);
}

async function darAcceso(a){
  const box=$("d_acceso");
  const tel=(prompt("WhatsApp del cliente (10 dígitos)",a.tel||"")||"").replace(/\D/g,"");
  a.tel=tel;
  const codigo=nuevoCodigo();
  const v=new Date();v.setDate(v.getDate()+30);const vence=ymd(v);
  const abo=(new URLSearchParams(location.search).get("abogado")||"").replace(/\D/g,"");
  const datos={cliente:a.cliente,asuntos:DB.asuntos.filter(x=>x.cliente===a.cliente).map(x=>({asunto:x.asunto,exp:x.exp,pelota:x.pelota,prox:x.prox,bit:x.bit})),abogado:abo,generado:hoy(),vence};
  const liga=location.origin+"/portal#d="+await cifra(datos,codigo);
  DB.accesos.unshift({cliente:a.cliente,tel,f:hoy(),codigo,liga,vence});guarda();pinta();
  const wa=t=>tel?`https://wa.me/52${tel}?text=${encodeURIComponent(t)}`:`https://wa.me/?text=${encodeURIComponent(t)}`;
  $("d_acceso").innerHTML=`<div class="card"><p class="small" style="margin:0">Acceso listo para <b>${esc(a.cliente)}</b>. Código:</p>
<div class="codigo">${codigo}</div>
<div class="row" style="margin-top:8px"><a class="tag" target="_blank" rel="noopener" href="${wa("Hola, aquí puede ver el avance de sus asuntos: "+liga)}">1. Mandar la liga por WhatsApp</a>
<a class="tag" target="_blank" rel="noopener" href="${wa("Su código de acceso es "+codigo)}">2. Mandar el código</a>
<a class="tag" target="_blank" rel="noopener" href="${esc(liga)}">Ver como cliente</a></div></div>`;
}

pinta();
window.DESPACHO={db:()=>DB,sel:id=>{SEL=id;pinta()}};
})();
