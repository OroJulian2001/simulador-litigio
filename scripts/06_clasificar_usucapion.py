"""Paso 6. Clasifica por reglas cada sentencia de usucapión: sentido del fallo, motivo cuando no se estudia o no prospera el fondo,
causa generadora, buena o mala fe, pruebas. Salida: datos/clasificacion_usucapion.json (se revisa a mano en muestra)."""
import json,re,glob,os,unicodedata
def N(t): t=unicodedata.normalize("NFD",t.upper()); return re.sub(r"\s+"," ","".join(c for c in t if unicodedata.category(c)!="Mn"))
def busca(t,*ps): return any(re.search(p,t) for p in ps)
out={}
for f in glob.glob("datos/textos/*.txt"):
    sid=os.path.basename(f)[:-4]; t=N(open(f,encoding="utf-8",errors="ignore").read())
    if len(t)<800: out[sid]={"legible":False}; continue
    fin=t[int(len(t)*0.55):]
    if busca(fin,r"LITISCONSORCIO") and busca(fin,r"REPONER EL PROCEDIMIENTO|REPOSICION DEL PROCEDIMIENTO|AMPLIAR LA DEMANDA|SE ORDENA REPONER"): s,mot="sin_fondo","litisconsorcio no integrado: se repone el procedimiento"
    elif busca(fin,r"NULIDAD DE (LAS )?ACTUACIONES|SE DECRETA LA NULIDAD DEL E"): s,mot="sin_fondo","nulidad de actuaciones (emplazamiento)"
    elif busca(fin,r"SIN ENTRAR AL (ESTUDIO|ANALISIS) DEL FONDO"): s,mot="sin_fondo","absolución sin estudiar el fondo"
    elif busca(fin,r"SE DEJAN? A SALVO (LOS )?DERECHOS"): s,mot="sin_fondo","se dejan a salvo los derechos"
    elif busca(fin,r"HA OPERADO LA (USUCAPION|PRESCRIPCION)",r"ACREDITO (LOS ELEMENTOS|LA ACCION|SU ACCION)",r"JUSTIFICO LOS ELEMENTOS CONSTITUTIVOS",r"SE HA CONVERTIDO EN PROPIETARI",r"CORRESPONDE A .{0,60}EL DOMINIO PLENO",r"SE DECLARA (JUDICIALMENTE )?(QUE )?.{0,80}PROPIETARI"): s,mot="procede",None
    elif busca(fin,r"NO SE ACREDITARON LOS ELEMENTOS",r"NO (LOGRO|LOGRARON) ACREDITAR",r"NO JUSTIFICO (LA TOTALIDAD|LOS ELEMENTOS)",r"NO ACREDITO (LOS ELEMENTOS|SU ACCION|LA ACCION)",r"IMPROCEDENTE LA ACCION",r"SE ABSUELVE"): s,mot="improcede",None
    else: s,mot="sin_clasificar",None
    if s=="improcede":
        cand=[("causa generadora no acreditada",r"CAUSA GENERADORA"),("no acreditó posesión en concepto de dueño",r"CONCEPTO DE (DUENO|PROPIETARIO)"),("no acreditó el tiempo de posesión",r"(TIEMPO|TERMINO|PLAZO) (NECESARIO|REQUERIDO|EXIGIDO|DE (CINCO|DIEZ|5|10))"),
              ("buena fe no acreditada",r"BUENA FE"),("testigos insuficientes o contradictorios",r"TESTIGOS|TESTIMONIAL"),("identidad del inmueble no acreditada",r"IDENTIDAD DEL INMUEBLE|IDENTIFICACION DEL INMUEBLE"),("fecha cierta del documento",r"FECHA CIERTA")]
        zona=" ".join(m.group(0) for m in re.finditer(r".{0,300}NO (SE )?(ACREDIT|DEMOSTR|JUSTIFIC|PROB)\w*.{0,300}",t))
        mot=next((n for n,p in cand if re.search(p,zona)),"elementos de la acción no acreditados")
    cg="compraventa" if busca(t,r"CONTRATO (PRIVADO )?DE COMPRA ?VENTA|COMPRAVENTA") else "cesion" if busca(t,r"CESION DE DERECHOS") else "donacion" if busca(t,r"DONACION") else "herencia" if busca(t,r"HERENCIA|POR SUCESION") else "otra"
    out[sid]={"legible":True,"sentido":s,"motivo":mot,"causa_generadora":cg,"mala_fe":busca(t,r"USUCAPION (DE )?MALA FE|DE MALA FE") and not busca(t,r"DE BUENA FE"),
      "testigos":busca(t,r"TESTIMONIAL|TESTIGOS"),"inspeccion":busca(t,r"INSPECCION (JUDICIAL|OCULAR)"),"rebeldia":busca(t,r"REBELDIA|DECLARADA? REBELDE"),"edictos":busca(t,r"EDICTOS"),
      "allanamiento":busca(t,r"SE ALLAN"),"reconvencion":busca(t,r"RECONVENCION"),"costas":busca(fin,r"SE CONDENA[^.]{0,150}COSTAS")}
json.dump(out,open("datos/clasificacion_usucapion.json","w"),ensure_ascii=False,indent=0)
from collections import Counter
L=[v for v in out.values() if v.get("legible")]
print(len(out),"legibles",len(L)); print(Counter(v["sentido"] for v in L)); print(Counter(v["motivo"] for v in L if v["motivo"])); print(Counter(v["causa_generadora"] for v in L))
