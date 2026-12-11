"""Paso 4 (usucapión). Une el índice de sentencias con el boletín de los juzgados civiles (por juzgado + expediente),
tipifica los acuerdos de cada juicio y, si existen textos, extrae variables de la sentencia por reglas.
Salida: datos/usucapion.db"""
import json, glob, re, sqlite3, os, unicodedata, datetime, sys
DB="datos/usucapion.db"; BOL=sys.argv[1] if len(sys.argv)>1 else "datos/boletin"
def N(s): s=unicodedata.normalize("NFD",(s or "").upper()); return re.sub(r"\s+"," ","".join(c for c in s if unicodedata.category(c)!="Mn"))
def normexp(e):
    m=re.match(r"0*(\d+)\s*[/-]\s*(\d{2,4})",(e or "").strip())
    if not m: return None
    y=m.group(2); return f"{int(m.group(1))}/{('20'+y) if len(y)==2 else y}"
EV=[("desistimiento",r"DESIST"),("convenio",r"CONVENIO"),("caducidad",r"CADUCIDAD"),("amparo",r"AMPARO|COLEGIADO|AUTORIDAD FEDERAL|EJECUTORIA"),
("apelacion",r"APELACION|REMITASE A LA (H\.? )?SALA|SE REMITEN? .*SALA|TOCA"),("sentencia",r"SENTENCIA DEFINITIVA|SE DICTA SENTENCIA|DICTA SENTENCIA|SE RESUELVE EL JUICIO"),
("inscripcion",r"REGISTRO PUBLICO|INSCRIPCION|INSCRIBA|GIRESE OFICIO AL DIRECTOR"),("edictos",r"EDICTO"),("ejecucion",r"CAUSA(DO)? ESTADO|EJECUTORIADA|EJECUCION"),
("pruebas",r"PRUEBA|TESTIMONIAL|TESTIGO|INSPECCION|CONFESIONAL|DESAHOG"),("rebeldia",r"REBELDIA|CONTESTADA EN SENTIDO NEGATIVO|PRECLU[IY]DO SU DERECHO"),
("contestacion",r"CONTESTA(NDO|CION)? (DE |LA )?DEMANDA|POR CONTESTAD"),("emplazamiento",r"EMPLAZ"),("prevencion",r"PREVIEN|PREVENCION|ACLARE|REGULARICE"),
("desechamiento",r"DESECHA|NO SE ADMITE"),("admision",r"SE ADMITE|ADMITE DEMANDA|ADMISION"),("recurso",r"REVOCACION|RECURSO"),("exhorto",r"EXHORTO"),("promocion",r"SE RECIBE|POR HECHAS|SE TIENE")]
def evento(t):
    t=N(t)
    for k,p in EV:
        if re.search(p,t): return k
    return "otro"
idx=json.load(open("datos/indice_sentencias.json"))
want={}
for r in idx:
    ex=normexp(r["expediente"])
    if ex: want.setdefault((f"C{r['judged_id']-1:02d}",ex),[]).append(r)
if os.path.exists(DB): os.remove(DB)
con=sqlite3.connect(DB); cur=con.cursor()
cur.executescript("""CREATE TABLE acuerdos(juzgado TEXT, expediente TEXT, fecha TEXT, texto TEXT, actor TEXT, demandado TEXT, tipo_juicio TEXT, evento TEXT);
CREATE TABLE sentencias(id TEXT PRIMARY KEY, juzgado TEXT, expediente TEXT, fecha_publicacion TEXT, juez_id INTEGER, url TEXT, legible INTEGER,
 resultado_reglas TEXT, causa_generadora TEXT, buena_fe TEXT, testigos INTEGER, inspeccion INTEGER, rebeldia INTEGER, edictos INTEGER, titular_registral INTEGER,
 contrato_privado INTEGER, fecha_cierta INTEGER, coposeedor INTEGER, condena_costas INTEGER, fecha_demanda TEXT, extracto_resolutivos TEXT);
CREATE TABLE clasificacion(sentencia_id TEXT PRIMARY KEY, resultado TEXT, causa_derrota TEXT, prueba_determinante TEXT, cita TEXT, confianza TEXT, revisado_humano INTEGER DEFAULT 0);""")
n=0
for f in glob.glob(f"{BOL}/*.json"):
    for a in json.load(open(f)):
        ex=normexp(a.get("EXP")); k=(a.get("CVE_JUZ"),ex)
        if k in want:
            cur.execute("INSERT INTO acuerdos VALUES (?,?,?,?,?,?,?,?)",(k[0],ex,(a.get("FCH_ACU") or "")[:10],a.get("BOLETIN") or "",a.get("act_names"),a.get("dem_names"),a.get("DESCRIP"),evento(a.get("BOLETIN")))); n+=1
con.commit(); cur.execute("CREATE INDEX ix ON acuerdos(juzgado,expediente,fecha)")
def has(t,*p): return int(any(x in t for x in p))
def fecha_tras(t,ancla):
    M={"ENERO":1,"FEBRERO":2,"MARZO":3,"ABRIL":4,"MAYO":5,"JUNIO":6,"JULIO":7,"AGOSTO":8,"SEPTIEMBRE":9,"SETIEMBRE":9,"OCTUBRE":10,"NOVIEMBRE":11,"DICIEMBRE":12}
    i=t.find(ancla)
    if i<0: return None
    m=re.search(r"(\d{1,2}) (?:[A-Z]+ )?DE ("+"|".join(M)+r") (?:DE|DEL) (\d{4})",t[i:i+1500])
    try: return datetime.date(int(m.group(3)),M[m.group(2)],int(m.group(1))).isoformat() if m else None
    except ValueError: return None
for r in idx:
    juz=f"C{r['judged_id']-1:02d}"; ex=normexp(r["expediente"]) or r["expediente"]
    p=f"datos/textos/{r['id']}.txt"; t=N(open(p,encoding="utf-8",errors="ignore").read()) if os.path.exists(p) else ""
    leg=int(len(t)>800)
    k=max(t.rfind("SE RESUELVE"),t.rfind("R E S U E L V E"),t.rfind("PROPOSICIONES"),t.rfind("PUNTOS RESOLUTIVOS"),t.rfind("RESOLUTIVOS"))
    rs=t[k:k+6000] if k>=0 else t[int(len(t)*.85):]
    fav=has(rs,"PROCEDENTE LA ACCION","ACREDITO SU ACCION","PROBO SU ACCION","HA OPERADO LA USUCAPION","SE HA CONSUMADO","SE DECLARA QUE","PROPIETARI","OPERADO A SU FAVOR","ADQUIRIDO POR USUCAPION")
    des=has(rs,"IMPROCEDENTE","NO ACREDITO","NO PROBO","SE ABSUELVE","NO PROCEDE","NO HA LUGAR")
    res="parcial" if fav and des else "favorable" if fav else "desfavorable" if des else "sin_clasificar"
    cg="compraventa" if has(t,"CONTRATO PRIVADO DE COMPRAVENTA","CONTRATO DE COMPRAVENTA","COMPRAVENTA") else "cesion" if has(t,"CESION DE DERECHOS") else "donacion" if has(t,"DONACION") else "herencia" if has(t,"HERENCIA","SUCESION","FALLECIMIENTO") else "otra" if leg else None
    bf="mala_fe" if has(t,"MALA FE") and not has(t,"BUENA FE") else "buena_fe" if has(t,"BUENA FE") else None
    cur.execute("INSERT OR REPLACE INTO sentencias VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(str(r["id"]),juz,ex,r.get("fecha_publicacion"),r.get("juez_id"),(r.get("urls_pdf") or [""])[0],leg,res if leg else None,cg,bf,
     has(t,"TESTIMONIAL","TESTIGOS"),has(t,"INSPECCION JUDICIAL","INSPECCION OCULAR"),has(t,"REBELDIA","CONTESTADA EN SENTIDO NEGATIVO"),has(t,"EDICTOS"),
     has(t,"REGISTRO PUBLICO DE LA PROPIEDAD","TITULAR REGISTRAL","FOLIO REAL"),has(t,"CONTRATO PRIVADO"),has(t,"FECHA CIERTA"),has(t,"COPROPIET","COPOSEED"),
     int(bool(re.search(r"SE CONDENA[^.]{0,150}COSTAS",rs))),fecha_tras(t,"PRESENTACION DE LA DEMANDA") or fecha_tras(t,"OFICIALIA DE PARTES"),rs[:1500]))
con.commit()
q=lambda s:cur.execute(s).fetchall()
print("acuerdos ligados",n,"expedientes con boletin",q("select count(distinct juzgado||expediente) from acuerdos"))
print("sentencias",q("select count(*),sum(legible) from sentencias"),q("select resultado_reglas,count(*) from sentencias group by 1"))
