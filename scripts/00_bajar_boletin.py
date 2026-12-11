"""Paso 0. Descarga el boletín judicial (API pública del Consejo de la Judicatura de Jalisco) de los Juzgados 11.º-19.º Oral Mercantil, día por día.
Uso: python3 scripts/00_bajar_boletin.py datos/boletin 2019-01-01 2026-12-11"""
import json, os, sys, datetime, urllib.request, time
from concurrent.futures import ThreadPoolExecutor
OUT=sys.argv[1] if len(sys.argv)>1 else "datos/boletin"; JUZ=(sys.argv[4] if len(sys.argv)>4 else ",".join(f"C{i:02d}" for i in range(1,14))).split(","); ini=datetime.date.fromisoformat(sys.argv[2]); fin=datetime.date.fromisoformat(sys.argv[3])
os.makedirs(OUT,exist_ok=True)
jobs=[]
d=ini
while d<=fin:
    if d.weekday()<5:
        for juz in JUZ: jobs.append((juz,d.isoformat()))
    d+=datetime.timedelta(days=1)
def get(job):
    juz,fe=job; p=os.path.join(OUT,f"{juz}_{fe}.json")
    if os.path.exists(p): return 0
    for i in range(5):
        try:
            r=urllib.request.urlopen(f"https://api.cjj.gob.mx/bulletin/zmg_date?judged={juz}&date={fe}",timeout=40).read()
            j=json.loads(r)
            json.dump(j.get('data') or [],open(p,'w')); return len(j.get('data') or [])
        except Exception as e: time.sleep(2+3*i)
    return -1
t=time.time(); tot=0; err=0
with ThreadPoolExecutor(8) as ex:
    for k,n in enumerate(ex.map(get,jobs)):
        if n<0: err+=1
        else: tot+=n
        if k%900==0: print(k,len(jobs),tot,err,int(time.time()-t),flush=True)
print('FIN',len(jobs),tot,err,int(time.time()-t),flush=True)
