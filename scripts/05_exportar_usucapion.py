"""Paso 5 (usucapión). Exporta a data/usucapion.json una fila por juicio (sin textos completos) con la ruta procesal
reconstruida del boletín (edictos, rebeldía, revocación, apelación y resultado en Sala, amparo, inscripción) y,
si existen, las variables de la sentencia. También data/usucapion_resumen.json."""
import sqlite3, re, json, datetime, statistics, collections, unicodedata
c=sqlite3.connect("datos/usucapion.db")
def N(s): s=unicodedata.normalize("NFD",(s or "").upper()); return "".join(ch for ch in s if unicodedata.category(ch)!="Mn")
E=collections.defaultdict(list)
for j,e,f,ev,t in c.execute("select juzgado,expediente,fecha,evento,texto from acuerdos order by juzgado,expediente,fecha"): E[(j,e)].append((f,ev,N(t)))
SALAS={"TERCERA":3,"CUARTA":4,"QUINTA":5,"SEPTIMA":7,"OCTAVA":8,"NOVENA":9}
def dias(a,b):
    try: return (datetime.date.fromisoformat(b)-datetime.date.fromisoformat(a)).days
    except: return None
S={}
for r in c.execute("select id,juzgado,expediente,fecha_publicacion,resultado_reglas,causa_generadora,buena_fe,testigos,inspeccion,edictos,contrato_privado,condena_costas,legible from sentencias"):
    S.setdefault((r[1],r[2]),r)
rows=[]
for (j,e),v in E.items():
    evs=[x[1] for x in v]; fs=[x[0] for x in v if x[1]=="sentencia"]
    sala=None; sres=None; rev=None; amp=None
    for f,ev,t in v:
        m=re.search(r"(TERCERA|CUARTA|QUINTA|SEPTIMA|OCTAVA|NOVENA) SALA",t)
        if m: sala=SALAS[m.group(1)]
        m2=re.search(r"SALA.{0,250}?\b(CONFIRMA|REVOCA|MODIFICA)\w*\b.{0,40}?(SENTENCIA|RESOLUCION|AUTO|FALLO)",t)
        if m2: sres={"CONFIRMA":"confirma","REVOCA":"revoca","MODIFICA":"modifica"}[m2.group(1)]
        if "RECURSO DE REVOCACION" in t:
            rev="revoca" if re.search(r"SE REVOCA|REVOCA EL AUTO|PROCEDENTE",t) else "no_revoca" if re.search(r"NO (SE )?REVOCA|CONFIRMA|IMPROCEDENTE|NO SE ADMITE",t) else rev or "interpuesto"
        if re.search(r"NO AMPARA|NIEGA EL AMPARO",t): amp="negado"
        elif re.search(r"(?<!NO )AMPARA Y PROTEGE|CONCEDE EL AMPARO",t): amp="concedido"
        elif re.search(r"SOBRESE",t) and "AMPARO" in t: amp=amp or "sobreseido"
        elif "AMPARO" in t: amp=amp or "en_tramite"
    s=S.get((j,e))
    d=dias(v[0][0],fs[0]) if fs else None
    rows.append({"j":int(j[1:]),"e":e,"sent":int(bool(fs)),"dias":d if d and d>0 else None,"acu":sum(1 for x in v if not fs or x[0]<=fs[0]),
      "edi":int("edictos" in evs),"reb":int("rebeldia" in evs),"ape":int("apelacion" in evs),"sala":sala,"sres":sres,"rev":rev,"amp":amp,"ins":int("inscripcion" in evs and bool(fs)),
      "res":s[4] if s else None,"cg":s[5] if s else None,"bf":s[6] if s else None,"tes":s[7] if s else None,"insp":s[8] if s else None,"cos":s[11] if s else None,"leg":s[12] if s else 0})
json.dump(rows,open("data/usucapion.json","w"),ensure_ascii=False,separators=(",",":"))
R=collections.Counter
res={"juicios":len(rows),"con_sentencia":sum(r["sent"] for r in rows),"edictos":sum(r["edi"] for r in rows),"rebeldia":sum(r["reb"] for r in rows),
 "apelacion":sum(r["ape"] for r in rows),"sala":dict(R(r["sres"] for r in rows if r["sres"])),"revocacion":dict(R(r["rev"] for r in rows if r["rev"])),
 "amparo":dict(R(r["amp"] for r in rows if r["amp"])),"inscripcion":sum(r["ins"] for r in rows)}
ds=[r["dias"] for r in rows if r["dias"]]; q=statistics.quantiles(ds,n=4)
res["dias_a_sentencia"]={"n":len(ds),"p25":int(q[0]),"mediana":int(q[1]),"p75":int(q[2])}
res["acuerdos_hasta_sentencia_mediana"]=statistics.median([r["acu"] for r in rows if r["sent"]])
json.dump(res,open("data/usucapion_resumen.json","w"),ensure_ascii=False,indent=1); print(json.dumps(res,ensure_ascii=False))
