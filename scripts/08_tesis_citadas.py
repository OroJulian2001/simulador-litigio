"""Extrae los criterios (registro digital del SJF y rubro) que citan las sentencias. Uso: python3 scripts/08_tesis_citadas.py"""
import re,glob,json,collections,os
cnt=collections.defaultdict(set);rub=collections.defaultdict(collections.Counter);ep={}
for f in glob.glob('datos/textos/*.txt'):
    sid=os.path.basename(f)[:-4];t=re.sub(r'\s+',' ',open(f,errors='ignore').read())
    for m in re.finditer(r'[Rr]egistro(?: digital)?[:.]? *(?:n[uú]mero|No\.?)? *(\d{6,7})',t):
        r=m.group(1);cnt[r].add(sid);post=t[m.end():m.end()+900]
        q=re.search(r'[“"]\s*([A-ZÁÉÍÓÚÑÜ0-9][A-ZÁÉÍÓÚÑÜ0-9 ,;:\.\-\(\)/°ª«»\']{25,}?)(?=\.\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]|[”"])',post) or re.search(r'\b([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ ,;\.\-\(\)]{30,}?)(?=\.\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ])',post)
        if q: rub[r][q.group(1).strip(' .')[:260]]+=1
        ep.setdefault(r,'jurisprudencia' if re.search(r'jurisprudencia|/J\.',t[max(0,m.start()-350):m.start()],re.I) else 'tesis aislada')
out=[{'registro':r,'n':len(s),'sids':sorted(s),'rubro':rub[r].most_common(1)[0][0] if rub[r] else '','tipo':ep.get(r)} for r,s in sorted(cnt.items(),key=lambda x:-len(x[1]))]
json.dump(out,open('datos/tesis_citadas.json','w'),ensure_ascii=False,indent=1)
