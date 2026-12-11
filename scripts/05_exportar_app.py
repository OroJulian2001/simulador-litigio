"""Paso 5. Exporta de simulador.db lo que usa la app (sin textos completos). Salida: app/data/*.json"""
import sqlite3, json, sys, statistics, datetime, collections
db=sys.argv[1] if len(sys.argv)>1 else "datos/simulador.db"
c=sqlite3.connect(db)
J={f"OM0{i}":f"{10+i}" for i in range(1,10)}
def d(a,b):
    try: return (datetime.date.fromisoformat(b)-datetime.date.fromisoformat(a)).days
    except: return None
# Universo: juicios contra bancos (boletín)
U=c.execute("select juzgado,expediente,banco,primer_acuerdo,desenlace,fecha_desenlace,n_acuerdos,tuvo_amparo from expedientes where vs_banco=1 and primer_acuerdo>='2019-03-01'").fetchall()
emb={"total":len(U),"desenlaces":collections.Counter(r[4] for r in U),
     "por_juzgado":{},"por_banco":{},"dias":{}}
for k in ["sentencia","convenio","desistimiento","caducidad","desechamiento"]:
    xs=[d(r[3],r[5]) for r in U if r[4]==k and d(r[3],r[5]) is not None and d(r[3],r[5])>=0]
    if xs: emb["dias"][k]={"n":len(xs),"p25":int(statistics.quantiles(xs,n=4)[0]) if len(xs)>3 else min(xs),"mediana":int(statistics.median(xs)),"p75":int(statistics.quantiles(xs,n=4)[2]) if len(xs)>3 else max(xs)}
for r in U:
    for key,val in (("por_juzgado",J.get(r[0],r[0])),("por_banco",r[2] or "?")):
        emb[key].setdefault(val,collections.Counter())[r[4]]+=1
emb["amparo_entre_sentencias"]={"n":sum(1 for r in U if r[4]=="sentencia"),"con_amparo":sum(1 for r in U if r[4]=="sentencia" and r[7])}
json.dump(emb,open("data/embudo.json","w"),ensure_ascii=False,separators=(",",":"))
print("universo",len(U),dict(emb["desenlaces"]))
