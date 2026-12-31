# Crea la plantilla limpia de la matriz de la U.E. Sucre: sin datos personales ni notas,
# sin fórmulas en las hojas que llena ZauLink, sin vínculo externo y con recálculo al abrir.
import re, sys, zipfile, os, shutil
SRC, OUT = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(SRC)
files = {n: z.read(n) for n in z.namelist()}
wbx = files['xl/workbook.xml'].decode()
rels = files['xl/_rels/workbook.xml.rels'].decode()
sheets = dict(re.findall(r'<sheet [^>]*?name="([^"]+)"[^>]*?r:id="(rId\d+)"', wbx))
rid2t = dict(re.findall(r'Id="(rId\d+)"[^>]*?Target="([^"]+)"', rels)) | {a: b for b, a in re.findall(r'Target="([^"]+)"[^>]*?Id="(rId\d+)"', rels)}
path = {n: 'xl/' + rid2t[r] for n, r in sheets.items()}
col = lambda s: sum((ord(ch) - 64) * 26 ** i for i, ch in enumerate(reversed(s)))
L = lambda n: (L((n - 1) // 26) if n > 26 else '') + chr(65 + (n - 1) % 26)
cellre = re.compile(r'<c r="([A-Z]+)(\d+)"([^>]*?)(?:/>|>(.*?)</c>)', re.S)

def limpia_celda(attrs):
    attrs = re.sub(r'\s(t|cm|vm)="[^"]*"', '', attrs)
    return attrs

def procesar(nombre, borrar, quitar_formula):
    """borrar(c,r): vaciar la celda (valor y fórmula). quitar_formula(c,r): quitar fórmula y dejar vacía.
    En todas las celdas con fórmula se quita el valor guardado (para no dejar nombres en caché)."""
    p = path[nombre]; x = files[p].decode()
    def f(m):
        c, r, attrs, body = m.group(1), int(m.group(2)), m.group(3), m.group(4) or ''
        ci = col(c)
        if borrar(ci, r) or (quitar_formula(ci, r) and '<f' in body):
            return f'<c r="{c}{r}"{limpia_celda(attrs)}/>'
        if '<f' in body:
            body2 = re.sub(r'<v>.*?</v>', '', body, flags=re.S)
            return f'<c r="{c}{r}"{limpia_celda(attrs)}>{body2}</c>'
        return m.group(0)
    x = cellre.sub(f, x)
    files[p] = x.encode()

no = lambda c, r: False
# Datos: datos del docente/curso (los pone ZauLink o el docente)
procesar('Datos', lambda c, r: c == 4 and 5 <= r <= 16, no)
# Nómina: cédula, nombre, correo, celular
procesar('Nómina', lambda c, r: 2 <= c <= 7 and 6 <= r <= 55, no)
# Trimestres: notas (C..AH filas 9-58) y nombres de insumos (fila 8, C-G y K-O)
for t in ('PrimerTrimestre', 'SegundoTrimestre', 'TercerTrimestre'):
    procesar(t, lambda c, r: (3 <= c <= 34 and 9 <= r <= 58) or (r == 8 and (3 <= c <= 7 or 11 <= c <= 15)), no)
# Informes: la lista de estudiantes con nota menor a 7 (A18:B35) la escribe ZauLink
for t in ('InformeT1', 'InformeT2', 'InformeT3', 'InformeFinal'):
    procesar(t, lambda c, r: c <= 2 and 18 <= r <= 35, no)
# Resumen final: promedios, supletorio y estado los escribe ZauLink
procesar('ResumenFinal', lambda c, r: 3 <= c <= 10 and 10 <= r <= 59, no)
# Resto de hojas: solo quitar valores guardados de las fórmulas
for n in sheets:
    if n not in ('Datos', 'Nómina', 'PrimerTrimestre', 'SegundoTrimestre', 'TercerTrimestre', 'InformeT1', 'InformeT2', 'InformeT3', 'InformeFinal', 'ResumenFinal'):
        procesar(n, no, no)

# Vínculo externo (ResumenFinal!B4 apuntaba a un archivo de otra computadora)
p = path['ResumenFinal']; x = files[p].decode()
x = re.sub(r'<c r="B4"([^>]*?)>.*?</c>', lambda m: f'<c r="B4"{limpia_celda(m.group(1))} t="inlineStr"><is><t>DOCENTE:</t></is></c>', x, count=1, flags=re.S)
files[p] = x.encode()
wbx = re.sub(r'<externalReferences>.*?</externalReferences>', '', wbx, flags=re.S)
wbx = re.sub(r'<definedNames>.*?</definedNames>', '', wbx, flags=re.S)       # nombres basura de LET (#NAME?)
wbx = re.sub(r'<calcPr[^>]*/>', '<calcPr fullCalcOnLoad="1"/>', wbx)
files['xl/workbook.xml'] = wbx.encode()
rels = re.sub(r'<Relationship [^>]*externalLink[^>]*/>', '', rels)
files['xl/_rels/workbook.xml.rels'] = rels.encode()
for n in list(files):
    if n.startswith('xl/externalLinks/'): del files[n]
ct = files['[Content_Types].xml'].decode()
ct = re.sub(r'<Override [^>]*externalLink[^>]*/>', '', ct); files['[Content_Types].xml'] = ct.encode()

# Rehacer sharedStrings solo con los textos que siguen en uso (los nombres borrados desaparecen)
ss = files['xl/sharedStrings.xml'].decode()
items = re.findall(r'<si>.*?</si>', ss, re.S)
usados = {}
sheetpaths = [p for p in files if re.match(r'xl/worksheets/sheet\d+\.xml$', p)]
for p in sheetpaths:
    for m in re.finditer(r'<c r="[A-Z]+\d+"[^>]*?t="s"[^>]*?>\s*<v>(\d+)</v>', files[p].decode()):
        usados.setdefault(int(m.group(1)), None)
orden = sorted(usados); nuevo = {o: i for i, o in enumerate(orden)}
for p in sheetpaths:
    x = files[p].decode()
    x = re.sub(r'(<c r="[A-Z]+\d+"[^>]*?t="s"[^>]*?>\s*<v>)(\d+)(</v>)', lambda m: m.group(1) + str(nuevo[int(m.group(2))]) + m.group(3), x)
    files[p] = x.encode()
head = re.match(r'(.*?<sst[^>]*?)(\s(count|uniqueCount)="\d+")*(\s*>)', ss, re.S)
sst_open = re.search(r'<sst[^>]*>', ss).group(0)
sst_open = re.sub(r'\s(count|uniqueCount)="\d+"', '', sst_open).replace('<sst', f'<sst count="{len(orden)}" uniqueCount="{len(orden)}"', 1)
files['xl/sharedStrings.xml'] = (ss[:ss.index('<sst')] + sst_open + ''.join(items[o] for o in orden) + '</sst>').encode()
# Autor del archivo
core = files['docProps/core.xml'].decode()
core = re.sub(r'<dc:creator>.*?</dc:creator>', '<dc:creator>ZauLink</dc:creator>', core)
core = re.sub(r'<cp:lastModifiedBy>.*?</cp:lastModifiedBy>', '<cp:lastModifiedBy>ZauLink</cp:lastModifiedBy>', core)
files['docProps/core.xml'] = core.encode()

with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as o:
    for n in z.namelist():
        if n in files: o.writestr(n, files[n])
print('ok', len(orden), 'textos compartidos de', len(items))
