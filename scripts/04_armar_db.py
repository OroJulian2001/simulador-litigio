"""Paso 4. Arma datos/simulador.db con: acuerdos del boletín (tipificados por evento), expedientes (universo y desenlace),
sentencias (índice + variables extraídas del texto por reglas) y la tabla 'clasificacion' para revisión con IA/humano."""
import json, glob, re, sqlite3, os, unicodedata, datetime
DB="datos/simulador.db"
def N(s): s=unicodedata.normalize("NFD",(s or "").upper()); return re.sub(r"\s+"," ","".join(c for c in s if unicodedata.category(c)!="Mn"))
EV=[("desistimiento",r"DESIST"),("convenio",r"CONVENIO"),("caducidad",r"CADUCIDAD"),("amparo",r"AMPARO|COLEGIADO|AUTORIDAD FEDERAL|EJECUTORIA"),("sentencia",r"SENTENCIA DEFINITIVA|SE DICTA SENTENCIA|DICTA SENTENCIA"),
("pago",r"BILLETE DE DEPOSITO|COMPROBANTE(S)? DE PAGO|CONSIGNA|ENDOSO"),("ejecucion",r"EMBARGO|REQUERIMIENTO DE PAGO|EJECUCION|REMATE|CAUSA(DO)? ESTADO|TERMINO VOLUNTARIO"),
("audiencia_juicio",r"AUDIENCIA DE JUICIO"),("audiencia_preliminar",r"AUDIENCIA PRELIMINAR"),("diferimiento",r"DIFIERE|SE DIFIRIO|REPROGRAM|NUEVA FECHA"),("pericial",r"PERIT|PERICIAL|DICTAMEN"),
("rebeldia",r"REBELDIA|CONTESTADA EN SENTIDO NEGATIVO|PRECLU[IY]DO SU DERECHO A CONTESTAR"),("contestacion",r"CONTESTA(NDO|CION)? (DE |LA )?DEMANDA|SE TIENE CONTESTAND|POR CONTESTAD"),("emplazamiento",r"EMPLAZ"),
("prevencion",r"PREVIEN|PREVENCION|ACLARE|REGULARICE"),("desechamiento",r"DESECHA|NO SE ADMITE"),("admision",r"SE ADMITE|ADMITE DEMANDA|ADMISION"),("recurso",r"REVOCACION|APELACION|RECURSO"),
("incidente",r"INCIDENT"),("exhorto",r"EXHORTO"),("promocion",r"SE RECIBE|POR HECHAS|SE TIENE")]
def evento(t):
    t=N(t)
    for k,p in EV:
        if re.search(p,t): return k
    return "otro"
BANK=[("MERCANTIL DEL NORTE","Banorte"),("BANORTE","Banorte"),("SCOTIABANK","Scotiabank"),("SANTANDER","Santander"),("NACIONAL DE MEXICO","Banamex"),("BANAMEX","Banamex"),("BBVA","BBVA"),("BANCOMER","BBVA"),("HSBC","HSBC"),("BANCO AZTECA","Banco Azteca"),("INBURSA","Inbursa"),("AMERICAN EXPRESS","American Express"),("BANCOPPEL","BanCoppel"),("BANREGIO","Banregio"),("BANCO REGIONAL","Banregio"),("NU MEXICO","Nu"),("HEY BANCO","Hey Banco"),("AFIRME","Afirme"),("BANBAJIO","BanBajío"),("BANCO DEL BAJIO","BanBajío"),("MIFEL","Mifel"),("SPIN BY OXXO","Spin by OXXO"),("INVEX","Invex"),("INSTITUCION DE BANCA MULTIPLE","Otro banco")]
def banco(s):
    s=N(s)
    for k,v in BANK:
        if re.search(r"\b"+re.escape(k)+r"\b",s): return v
    return None
def normexp(e):
    m=re.match(r"0*(\d+)\s*[/-]\s*(\d{2,4})",(e or "").strip())
    if not m: return None
    y=m.group(2); return f"{int(m.group(1))}/{('20'+y) if len(y)==2 else y}"
if os.path.exists(DB): os.remove(DB)
con=sqlite3.connect(DB); cur=con.cursor()
cur.executescript(open(os.path.join(os.path.dirname(__file__),"esquema.sql")).read())
rows=[]
for f in glob.glob("datos/boletin/*.json"):
    for a in json.load(open(f)):
        ex=normexp(a.get("EXP"))
        if ex: rows.append((a.get("CVE_JUZ"),ex,(a.get("FCH_ACU") or "")[:10],(a.get("FCH_PRO") or "")[:10],a.get("BOLETIN") or "",a.get("NOTIFICACI"),a.get("act_names"),a.get("dem_names"),a.get("DESCRIP"),evento(a.get("BOLETIN"))))
cur.executemany("INSERT INTO acuerdos(juzgado,expediente,fecha,fecha_promocion,texto,notificacion,actor,demandado,tipo_juicio,evento) VALUES (?,?,?,?,?,?,?,?,?,?)",rows)
cur.execute("CREATE INDEX ix_ac ON acuerdos(juzgado,expediente,fecha)"); con.commit()
exp={}
for juz,ex,fe,ac,de,ev in cur.execute("SELECT juzgado,expediente,fecha,actor,demandado,evento FROM acuerdos ORDER BY juzgado,expediente,fecha"):
    d=exp.setdefault((juz,ex),{"ac":None,"de":None,"ev":[]})
    d["ac"]=ac or d["ac"]; d["de"]=de or d["de"]; d["ev"].append((fe,ev))
out=[]
for (juz,ex),d in exp.items():
    b=banco(d["de"]); vs=int(bool(b and not banco(d["ac"])))
    des,fd="en_tramite",None
    for i,(fe,e) in enumerate(d["ev"]):
        if e=="desechamiento" and i>2: continue
        if e in("desistimiento","convenio","caducidad","sentencia","desechamiento") and (des=="en_tramite" or e=="sentencia"): des,fd=e,fe
    evs={e for _,e in d["ev"]}
    out.append((juz,ex,d["ac"],d["de"],b,vs,d["ev"][0][0],d["ev"][-1][0],len(d["ev"]),des,fd,int("sentencia" in evs),int("amparo" in evs)))
cur.executemany("INSERT INTO expedientes VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",out); con.commit()
# Sentencias
def has(t,*p): return int(any(x in t for x in p))
def fecha_tras(t,ancla):
    M={"ENERO":1,"FEBRERO":2,"MARZO":3,"ABRIL":4,"MAYO":5,"JUNIO":6,"JULIO":7,"AGOSTO":8,"SEPTIEMBRE":9,"SETIEMBRE":9,"OCTUBRE":10,"NOVIEMBRE":11,"DICIEMBRE":12}
    i=t.find(ancla)
    if i<0: return None
    m=re.search(r"(\d{1,2}) (?:[A-Z]+ )?DE ("+"|".join(M)+r") (?:DE|DEL) (\d{4})",t[i:i+1500])
    try: return datetime.date(int(m.group(3)),M[m.group(2)],int(m.group(1))).isoformat() if m else None
    except ValueError: return None
idx=json.load(open("datos/indice_sentencias.json"))
for r in idx:
    juz=f"OM0{r['judged_id']-42}"; ex=normexp(r["expediente"]) or r["expediente"]
    p=f"datos/textos/{r['id']}.txt"; t=N(open(p,encoding="utf-8",errors="ignore").read()) if os.path.exists(p) else ""
    leg=int(len(t)>800)
    k=max(t.rfind("SE RESUELVE"),t.rfind("R E S U E L V E"),t.rfind("PROPOSICIONES"),t.rfind("PUNTOS RESOLUTIVOS")); rs=t[k:k+6000] if k>=0 else t[int(len(t)*.85):]
    fav=has(rs,"ACREDITO SU ACCION","PROBO SU ACCION","PROCEDENTE LA ACCION","SE DECRETA LA NULIDAD","SE DECLARA LA NULIDAD","SE CONDENA A LA DEMANDADA","SE CONDENA A LA PARTE DEMANDADA","SE CONDENA A LA INSTITUCION")
    des=has(rs,"NO ACREDITO SU ACCION","NO PROBO SU ACCION","IMPROCEDENTE LA ACCION","SE ABSUELVE","RESULTO IMPROCEDENTE")
    res="parcial" if fav and des else "favorable" if fav else "desfavorable" if des else "sin_clasificar"
    fdem=fecha_tras(t,"PRESENTACION DE DEMANDA") or fecha_tras(t,"OFICIALIA DE PARTES")
    cur.execute("INSERT OR REPLACE INTO sentencias VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(str(r["id"]),juz,ex,r["accion"],r["fecha_publicacion"],r.get("juez_id"),(r.get("urls_pdf") or [""])[0],p,leg,
      has(t,"NO RECONOC","INSTITUCION DE BANCA","INSTITUCION DE CREDITO","TARJETA DE CREDITO","TARJETA DE DEBITO","CARGOS NO AUTORIZ","BANCA ELECTRONICA","BANCA POR INTERNET"),res,
      has(t,"PERICIAL EN INFORMATICA","PERICIAL INFORMATICA","PERITO EN INFORMATICA","MATERIA DE INFORMATICA"),has(t,"BITACORA"),has(t,"ACLARACION","RECLAMACION ANTE LA INSTITUCION","FOLIO DE ACLARACION"),has(t,"CONDUSEF"),
      has(t,"TOKEN","NIP","CONTRASENA","AUTENTICACION","CODIGO DE SEGURIDAD","OTP"),int(bool(re.search(r"ARTICULO 100[^.]{0,60}INSTITUCIONES DE CREDITO",t))),
      int(bool(re.search(r"SE CONDENA[^.]{0,120}COSTAS",rs))),fdem,rs[:1500]))
con.commit()
q=lambda s:cur.execute(s).fetchall()
print("acuerdos",q("select count(*) from acuerdos"),"expedientes",q("select count(*) from expedientes"),"vs_banco",q("select count(*) from expedientes where vs_banco=1"))
print("sentencias",q("select count(*),sum(legible),sum(bancario) from sentencias"),q("select resultado_reglas,count(*) from sentencias where bancario=1 group by 1"))
