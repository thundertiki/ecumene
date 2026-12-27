"""The published lists behind the farming subject, each read into rows [name, lon, lat, year, plus or minus, kind, source].
Years are astronomical (1 BC = 0). Which files: fetch.sh next to this. Downloads are data: run Python with -I."""
import collections, csv, math, re, unicodedata
import docx, numpy as np, xlrd

BP = lambda age: 1950 - age            # calibrated years before 1950
BC = lambda year: 1 - year             # "5500 BC"


def tidy(name):
    name = unicodedata.normalize('NFC', str(name)).replace('・', '-').replace('（', ' (').replace('）', ')').replace('―', '-')
    name = ''.join(c for c in name if not unicodedata.combining(c))
    name = re.sub(r'\s+', ' ', name).strip(' .,;')
    if name.count('(') > name.count(')'): name = name[:name.rindex('(')].strip()
    name = re.sub(r'\s*\((?:ASM|MNA|AZ)\)', '', name)
    # Codes and notes the lists carry along: "Mbilap_ 4", "Diantoubao (DTB )", "Okbang 1 [= Ogbang]".
    name = re.sub(r'_\s*', ' ', name)
    name = re.sub(r'\s*\[[^\]]*\]|\s*\(\s*[A-Z]{2,6}\s*\)', '', name)
    name = re.sub(r'(?<=[a-z])\(', ' (', name)
    name = re.sub(r'\s+', ' ', name).strip()
    if name.isupper() and ' ' in name and not any(c.isdigit() for c in name): name = name.title().replace(' Du ', ' du ')
    if re.fullmatch(r'[A-Z]{1,3}(-?\s?\d+)?|R\.D\. \d+', name): return f'Site {name}'  # a survey's code, the only name it has
    return name[0].upper() + name[1:] if name else name


class Curve:
    """Calibrates radiocarbon ages: the middle of the calendar years an age can stand for, and half their spread."""
    def __init__(self, file):
        rows = np.array([[float(x) for x in l.split(',')[:3]] for l in open(file) if l[:1].isdigit()])
        rows = rows[np.argsort(rows[:, 0])]
        self.cal = np.arange(0, 14000, 5)
        self.age, self.err = (np.interp(self.cal, rows[:, 0], rows[:, k]) for k in (1, 2))

    def year(self, age, err):
        s2 = err ** 2 + self.err ** 2
        p = np.exp(-(age - self.age) ** 2 / (2 * s2)) / np.sqrt(s2)
        c = np.cumsum(p) / p.sum()
        lo, mid, hi = (self.cal[np.searchsorted(c, q)] for q in (.16, .5, .84))
        return BP(float(mid)), float(hi - lo) / 2


def pinhasi(d):
    s = xlrd.open_workbook(f'{d}/pinhasi.xls').sheet_by_index(0)
    for r in range(2, s.nrows):
        v = s.row_values(r)
        # "ABT": Arabian herders and fishers without crops.
        if v[0] == 'SITE' and 'ABT' not in str(v[6]) and isinstance(v[11], float):
            yield [tidy(v[3]), v[2], v[1], BP(v[11]), v[12] or None, 'wheat', 'pinhasi']


def gangal(d):
    table = None
    for l in open(f'{d}/gangal.txt', encoding='utf8'):
        m = re.search(r'Table (S\d)', l)
        if m and (f'Table {m[1]}:' in l or 'continued' in l): table = m[1]
        if table == 'S2': m = re.match(r'\s*\d+\s+(?:\S+(?: \S+)?\s{2,})?(\S.*?)\s{2,}(\d+\.\d+)\s+(\d+\.\d+)\s+(-?\d{3,5})\s+(\d+)', l)
        elif table in ('S4', 'S5'): m = re.match(r'\s*\d+\s+(\S.*?)\s{2,}(\d+\.\d+)\s+(\d+\.\d+)\s+(\d{4})\s+(\d+)', l)
        else: m = None
        # West of 44 degrees the same places are in Pinhasi's list.
        if m and float(m[3]) > 44: yield [tidy(m[1]), float(m[3]), float(m[2]), BC(float(m[4])), float(m[5]), 'wheat', 'gangal']


def rice(d):
    k = open(f'{d}/rice/Rice Archaeological Database.kml', encoding='utf8').read()
    for m in re.findall(r'<Placemark>(.*?)</Placemark>', k, re.S):
        v = {a.strip(): b.strip() for a, b in re.findall(r"<Data name='([^']*)'>\s*<value>(.*?)</value>", m, re.S)}
        if v['Cultivation ?'].upper() != 'TRUE': continue
        num = lambda key: float(v[key])
        try: yield [tidy(re.search('<name>(.*?)</name>', m)[1]), num('Longitude'), num('Latitude'), num('Est. Date Median') + 1, abs(num('Finish Date') - num('Start Date')) / 2, 'rice', 'rice']
        except ValueError: pass


def bantu(d):
    for t in docx.Document(f'{d}/bantu.docx').tables:
        for r in t.rows[1:]:
            c = [x.text.strip() for x in r.cells]
            try: row = [tidy(c[0]), float(c[2]), float(c[1]), BP(float(c[5])), float(c[4]), 'bantu', 'bantu']
            except ValueError: continue
            if row[3] > -1500: yield row  # older layers there are of hunters


def japan(d, north):
    for v in csv.DictReader(open(f'{d}/japan.csv', encoding='utf-8-sig')):
        if v['UseForAnalyses'] != 'TRUE': continue
        y, e = north.year(float(v['C14Age']), float(v['C14Error']))
        name = re.sub(r'\s*(iseki(gun)?|kaizuka)$', '', v['SiteName_en'])
        yield [tidy(name), float(v['Longitude']), float(v['Latitude']), y, e, 'rice', 'japan']


GRAINS = [('maize', r'zea|maize|\bcorn\b|corncob'), ('rice', r'oryza|\brice\b'), ('millet', r'setaria|panicum|foxtail|broomcorn|\bmillet'),
          ('wheat', r'hordeum|triticum|\bwheat|\bbarley'), ('pearl', r'pennisetum|pearl millet'), ('sorghum', r'sorghum')]


def p3k14c(d, north, south):
    for v in csv.DictReader(open(f'{d}/p3k/dates.csv', encoding='utf8')):
        what = f"{v['Taxa']} {v['Material']}"
        if not v['Lat'] or not v['Long'] or not v['Age'] or 'soil' in what: continue
        lon, lat, area = float(v['Long']), float(v['Lat']), v['Continent']
        kind = next((k for k, rx in GRAINS if re.search(rx, what, re.I)), None)
        if area == 'Africa' and kind == 'millet': kind = 'pearl'
        ok = {'North America': ('maize',), 'Central America': ('maize',), 'South America': ('maize',),
              'Asia': ('rice', 'millet', 'wheat'), 'Africa': ('pearl', 'sorghum', 'rice')}.get(area, ())
        if kind not in ok: continue
        age, err = float(v['Age']), float(v['Error'] or 0)
        if not 0 < err <= 130 or age < 150: continue
        try:
            if kind == 'maize' and float(v['d13C']) < -16: continue  # maize is around -10: this was another plant
        except ValueError: pass
        y, e = (south if lat < 0 else north).year(age, err)
        # The oldest maize dates of this list are mistakes: sure finds begin about 2100 BC in the Southwest, and AD 1 east of the Plains.
        if v['Country'] == 'USA' and y < (-2150 if lon < -100 else 1): continue
        name = re.sub(r'\s+([A-Z]{1,2}:[\w:]+|LA ?\d+|\d{1,2}[A-Z]{1,2}\d+|\d+-\w+)\b.*$', '', tidy(v['SiteName']))
        where = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', v['Province'] or v['Country'])
        yield [tidy(name) or f'Site in {where}', lon, lat, y, e, kind, 'p3k14c']


def read(d):
    north, south = Curve(f'{d}/intcal20.14c'), Curve(f'{d}/shcal20.14c')
    rows = [*pinhasi(d), *gangal(d), *rice(d), *bantu(d), *japan(d, north), *p3k14c(d, north, south)]
    print('read', dict(collections.Counter(r[6] for r in rows)))
    return rows


def km(a, b):
    (x, y), (u, v) = [(math.radians(p[1]), math.radians(p[2])) for p in (a, b)]
    return 6371 * math.acos(max(-1, min(1, math.sin(y) * math.sin(v) + math.cos(y) * math.cos(v) * math.cos(x - u))))
