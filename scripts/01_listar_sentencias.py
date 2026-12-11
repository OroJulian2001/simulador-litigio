"""Paso 1. Lista las sentencias públicas de una acción (por defecto Usucapión, materia civil) de los Juzgados Civiles 1.º-13.º
(primer partido judicial, Jalisco) desde la API pública del Consejo de la Judicatura, y obtiene la liga de cada PDF.
Salida: datos/indice_sentencias.json"""
import json, time, urllib.request, os, sys
from urllib.parse import quote
API="https://apisentencias-v2.cjj.gob.mx"; STORAGE="https://storage.sentencias.cjj.gob.mx"
import argparse
ap=argparse.ArgumentParser(); ap.add_argument("--materia",type=int,default=2); ap.add_argument("--acciones",default="126:Usucapion")
ap.add_argument("--juzgados",default="1-14"); ap.add_argument("--salida",default="datos/indice_sentencias.json"); A=ap.parse_args()
MATERIA=A.materia; ACCIONES={int(k):v for k,v in (x.split(":") for x in A.acciones.split(","))}
a,b=map(int,A.juzgados.split("-")); JUZGADOS={j:f"juzgado_{j}" for j in range(a,b+1)}
H={"User-Agent":"Mozilla/5.0 (investigacion juridica; versiones publicas)"}
def pedir(u):
    for i in range(6):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=40).read())
        except Exception: time.sleep(2*(i+1))
    return {}
def listar(a,j):
    b=f"{API}/sentence?matter_id={MATERIA}&crime_id={a}&judged_id={j}&url=sentence&pageOffset="
    p0=pedir(b+"0").get("data") or []
    if not p0: return []
    p1=pedir(b+"1").get("data") or []
    por_reg=bool(p1 and len(p0)>1 and p1[0]["id"]==p0[1]["id"])
    vis={x["id"]:x for x in p0}; pag=0
    while True:
        pag+=1; off=len(vis) if por_reg else pag
        nuevos=[x for x in (pedir(b+str(off)).get("data") or []) if x["id"] not in vis]
        if not nuevos: break
        for x in nuevos: vis[x["id"]]=x
    return list(vis.values())
def ligas(sid):
    d=(pedir(f"{API}/sentence/id/{sid}").get("data") or {}); s=d.get("sentence") or {}
    car=[str(s.get("user_created_id") or ""),str(s.get("judged_id") or ""),"[object_Object]"]
    return [f"{STORAGE}/repo/{quote(c)}/{quote(f['file'])}" for f in (d.get("sentence_file") or []) if f.get("file") for c in dict.fromkeys(x for x in car if x)]
if __name__=="__main__":
    os.makedirs("datos",exist_ok=True); out=[]
    for a,an in ACCIONES.items():
        for j,jn in JUZGADOS.items():
            L=listar(a,j); print(an,jn,len(L),flush=True)
            for x in L:
                out.append({"id":x["id"],"accion":an,"juzgado":(x.get("judged") or jn).strip(),"judged_id":j,"expediente":x["record"].strip(),"juez_id":x.get("user_judge_id"),
                            "tipo_sentencia_id":x.get("sentence_type_id"),"fecha_publicacion":(x.get("publication_date") or "")[:10],"periodo":x.get("period")})
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as ex:
        for r,u in zip(out,ex.map(lambda r:ligas(r["id"]),out)): r["urls_pdf"]=u
    json.dump(out,open(A.salida,"w"),ensure_ascii=False,indent=1)
    print("TOTAL",len(out),"con liga",sum(1 for r in out if r["urls_pdf"]))
