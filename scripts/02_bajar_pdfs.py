"""Paso 2. Descarga los PDFs de las sentencias listadas (versiones públicas). Se puede interrumpir y retomar.
Uso: python3 scripts/02_bajar_pdfs.py [pausa_segundos] [indice.json]  -> datos/pdf/<id>.pdf"""
import json, os, sys, time, ssl, urllib.request, urllib.error
H={"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0","Referer":"https://sentencias.cjj.gob.mx/","Origin":"https://sentencias.cjj.gob.mx","Accept":"application/pdf,*/*"}
PAUSA=float(sys.argv[1]) if len(sys.argv)>1 else 2.0
idx=json.load(open(sys.argv[2] if len(sys.argv)>2 else "datos/indice_sentencias.json")); os.makedirs("datos/pdf",exist_ok=True)
try:
    import certifi; CTX=ssl.create_default_context(cafile=certifi.where())
except Exception:
    CTX=ssl.create_default_context()
ok=falla=0
for n,r in enumerate(idx,1):
    dst=f"datos/pdf/{r['id']}.pdf"
    if os.path.exists(dst) and os.path.getsize(dst)>1000: ok+=1; continue
    hecho=False; ultimo=""
    def pref(u):
        carpeta,archivo=u.split("/repo/")[1].split("/",1)
        return 0 if archivo.split("-")[1]==carpeta else 1
    urls=sorted(r.get("urls_pdf") or [],key=pref)
    for u in urls:
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=20,context=CTX).read()
            if b[:4]==b"%PDF": open(dst,"wb").write(b); hecho=True; break
            ultimo="no es PDF"
        except urllib.error.HTTPError as e:
            ultimo=f"HTTP {e.code}"
            if e.code in (429,503): time.sleep(20)
        except Exception as e:
            ultimo=f"{type(e).__name__}: {e}"[:120]
    ok+=hecho; falla+=not hecho
    print(f"{n}/{len(idx)} {'OK' if hecho else 'FALLA '+ultimo} {r['id']}",flush=True)
    time.sleep(PAUSA)
print("FIN ok",ok,"falla",falla)
