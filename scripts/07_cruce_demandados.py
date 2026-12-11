"""Cruza a quién se demandó (boletín) con lo que pasó en el juicio y la sentencia."""
import sqlite3,json,re,collections,math
c=sqlite3.connect('datos/usucapion.db')
U=json.load(open('data/usucapion.json'))
dem=collections.defaultdict(set);txt=collections.defaultdict(str)
for j,e,d,t in c.execute('select juzgado,expediente,demandado,texto from acuerdos'):
    k=(int(j[1:]),e)
    if d: dem[k].add(d.strip().upper())
    txt[k]+=' '+(t or '').upper()
CAT=[('rpp',r'REGISTRO P[UÚ]BLICO|\bRPP\b|REGISTRADOR'),('catastro',r'CATASTRO'),
 ('notario',r'NOTARI'),('vivienda',r'INFONAVIT|FOVISSSTE|PENSIONES|IPEJAL|INSTITUTO DE PENSIONES'),
 ('banco',r'BANCO|BANCA|HIPOTECARIA|SOFOL|SOFOM|FINANCIER|CREDITO'),
 ('gobierno',r'AYUNTAMIENTO|MUNICIPIO|GOBIERNO|DIRECCI[OÓ]N DE OBRAS|SIAPA|PROCURADUR'),
 ('empresa',r'S\.? ?A\.?|S\.? DE R\.?L|INMOBILIARIA|FRACCIONA|CONSTRUCTORA|PROMOTORA|DESARROLL'),
 ('sucesion',r'SUCESI[OÓ]N|ALBACEA|INTESTAMENT|A BIENES DE')]
def cats(s):
    out={k for k,r in CAT if re.search(r,s)}
    # personas físicas aproximadas: trozos sin palabras institucionales
    trozos=[x.strip() for x in re.split(r',| Y (?=[A-ZÁÉÍÓÚÑ]{3,} [A-Z])',s) if x.strip()]
    pf=[x for x in trozos if not any(re.search(r,x) for _,r in CAT) and not re.search(r'OTROS|DIRECTOR|C\. ',x) and len(x.split())>=2]
    if pf: out.add('particular')
    if re.search(r'Y OTROS|Y OTRAS',s): out.add('y_otros')
    return out,len(pf)
def wil(k,n,z=1.645):
    if not n: return None
    p=k/n;d=1+z*z/n;cn=(p+z*z/(2*n))/d;h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
    return [round(100*(cn-h)),round(100*(cn+h))]
rows=[];pref=collections.Counter()
for r in U:
    k=(r['j'],r['e']);s=' | '.join(dem.get(k,[]));cs,npf=cats(s)
    t=txt.get(k,'')
    r['dm']=sorted(cs);r['npf']=npf
    r['lit']=int(bool(re.search(r'LITISCONSORCIO|LITIS CONSORCIO',t)))
    r['prev']=int(bool(re.search(r'SE PREVIENE|PREVENCI[OÓ]N',t)))
    rows.append(r)
# resultado: gana = sen procede, o inscripción ordenada; base = con sentencia
def res(r):
    if r.get('sen')=='procede': return 'g'
    if r.get('sen') in('improcede','sin_fondo'): return 'n'
    if r.get('ins'): return 'g'
    if r.get('sent'): return 'x'   # con sentencia, sin dato de inscripción
    return None
out={}
def grupo(nombre,f):
    g=[r for r in rows if f(r)];cs=[r for r in g if r.get('sent')]
    gan=sum(res(r)=='g' for r in cs);ap=sum(1 for r in g if r.get('ape'))
    lit=sum(r['lit'] for r in g);sf=sum(r.get('sen')=='sin_fondo' for r in g)
    rv=sum(1 for r in g if r.get('sres') in('revoca','modifica'));sl=sum(1 for r in g if r.get('sres'))
    out[nombre]={'n':len(g),'con_sentencia':len(cs),'inscribe':gan,'pct_inscribe':round(100*gan/len(cs)) if cs else None,'ic':wil(gan,len(cs)),
      'apelados_pct':round(100*ap/len(g)) if g else None,'litisconsorcio_en_boletin':lit,'sala_revoca_modifica':f'{rv}/{sl}',
      'mediana_meses':(lambda d:round(sorted(d)[len(d)//2]/30.4,1) if d else None)([r['dias'] for r in g if r.get('dias')])}
grupo('todos',lambda r:True)
for k,_ in CAT+[('particular',0),('y_otros',0)]: grupo(k,lambda r,k=k:k in r['dm'])
grupo('solo_particulares',lambda r:r['dm'] and set(r['dm'])<={'particular','y_otros'})
grupo('particular_y_rpp',lambda r:'particular' in r['dm'] and 'rpp' in r['dm'])
grupo('particular_sin_rpp',lambda r:'particular' in r['dm'] and 'rpp' not in r['dm'])
grupo('un_particular',lambda r:r['npf']==1)
grupo('varios_particulares',lambda r:r['npf']>=2)
grupo('litisconsorcio_en_boletin',lambda r:r['lit'])
grupo('sin_litisconsorcio',lambda r:not r['lit'])
grupo('edictos',lambda r:r.get('edi'));grupo('sin_edictos',lambda r:not r.get('edi'))
grupo('rebeldia',lambda r:r.get('reb'))
# litisconsorcio en boletín x sentido de sentencias analizadas
an=[r for r in rows if r.get('sen') in('procede','improcede','sin_fondo')]
out['_sentencias_x_lit']={s:{'con_lit':sum(1 for r in an if r['sen']==s and r['lit']),'sin_lit':sum(1 for r in an if r['sen']==s and not r['lit'])} for s in('procede','improcede','sin_fondo')}
out['_sentencias_x_rpp']={s:{'con_rpp':sum(1 for r in an if r['sen']==s and 'rpp' in r['dm']),'sin_rpp':sum(1 for r in an if r['sen']==s and 'rpp' not in r['dm'])} for s in('procede','improcede','sin_fondo')}
json.dump(rows,open('data/usucapion.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(out,open('datos/cruce_demandados.json','w'),ensure_ascii=False,indent=1)
for k,v in out.items():print(k,v)
