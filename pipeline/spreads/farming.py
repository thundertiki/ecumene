"""Farming, the first subject of Spreads -> public/data/spreads/farming.json. The format: docs/pipeline.md, "Spreads".
Reads the published lists (lists.py) and farming.places.json (places by hand, stray dates to leave out). Downloads: fetch.sh.
Run from the repo's root: ~/venvs/ecumene/bin/python -I pipeline/spreads/farming.py
"""
import base64, collections, csv, json, math, os, re, sys, unicodedata
import h5py, numpy as np, pyproj, shapefile
from scipy.ndimage import gaussian_filter, label
from shapely.geometry import shape
from shapely.ops import transform
import shapely

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lists

RAW, OUT = 'pipeline/raw/farming', 'public/data/spreads/farming.json'
FROM, NEVER = -9599, 6000
KM, KM_PER_YEAR = 400, 1.1
hand = json.load(open(f'{HERE}/farming.places.json', encoding='utf8'))


def plain(name):
    s = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', s)


# ---- One place per name or spot, with its dates, earliest first ----
rows = [r for r in lists.read(RAW) if r[3] >= FROM and abs(r[2]) < 75]
drop = {(d['name'], d['source']) for d in hand['drop']}
rows = [r for r in rows if (r[0], r[6]) not in drop]
for r in rows: r[0] = hand['rename'].get(r[0], r[0])
rows += [[p[0], p[1], p[2], p[3], p[4], p[5], 'hand', *p[6:]] for p in hand['places']]

# p3k14c gives the middle of a district: where another list has the same place, its position is used.
exact = collections.defaultdict(list)
for r in rows:
    if r[6] != 'p3k14c': exact[plain(r[0])].append(r)
for r in rows:
    if r[6] != 'p3k14c' or len(plain(r[0])) < 4: continue
    twin = next((q for q in exact[plain(r[0])] if lists.km(r, q) < 500), None)
    if twin: r[1:3] = twin[1:3]


def too_soon(r):
    return r[6] != 'hand' and any(b[0] <= r[1] <= b[2] and b[1] <= r[2] <= b[3] and r[3] < n['year'] for n in hand['notBefore'] for b in n['boxes'])


rows = sorted((r for r in rows if not too_soon(r)), key=lambda r: r[3])
places = []  # lists of rows
cells = collections.defaultdict(list)
for r in rows:
    key, home = plain(r[0]), (round(r[1]), round(r[2]))
    for p in (p for i in (-1, 0, 1) for j in (-1, 0, 1) for p in cells[(home[0] + i, home[1] + j)]):
        q, far = plain(p[0][0]), lists.km(r, p[0])
        named = min(len(key), len(q)) >= 5 and (key.startswith(q) or q.startswith(key))
        if far < 1 or (named and far < 40):
            p.append(r)
            break
    else:
        places.append([r])
        cells[home].append(places[-1])

# ---- Stray early dates: an early date counts when two other places near it have one no more than 400 years later ----
def doubtful(r):
    if r[6] == 'hand' or r[0] in keep: return False
    if r[6] == 'bantu': return r[3] < 1
    if r[6] == 'p3k14c': return r[5] == 'maize' and r[2] > 24  # elsewhere the crop itself was dated, and places are few
    return r[3] < -2200


keep = {k['name'] for k in hand['keep']}
lonely = []
while True:
    changed = False
    first = [p[0] for p in places]
    lat, lon, year = (np.radians([r[k] for r in first]) if k < 3 else np.array([r[k] for r in first], float) for k in (2, 1, 3))
    for i, p in enumerate(places):
        r = p[0]
        if not doubtful(r): continue
        d = 6371 * np.arccos(np.clip(np.sin(lat) * math.sin(lat[i]) + np.cos(lat) * math.cos(lat[i]) * np.cos(lon - lon[i]), -1, 1))
        if ((d < 450) & (year <= r[3] + 400)).sum() - 1 < 2:
            lonely.append(p.pop(0))
            changed = True
    places = [p for p in places if p]
    if not changed: break
left = {id(p[0]) for p in places}
print(len(places), 'places;', len(lonely), 'stray dates left out')
if '-v' in sys.argv:
    for r in lonely: print('  stray', r[0], r[6], round(r[1], 1), round(r[2], 1), round(r[3]))
first = sorted((p[0] for p in places), key=lambda r: r[3])

# ---- How common farming was: ArchaeoGLOBE's regions, as a grid of quarter degrees ----
STEP = 0.25
W, H = int(360 / STEP), int(150 / STEP)  # 90 N to 60 S
back = pyproj.Transformer.from_crs('+proj=eck4 +ellps=WGS84', 'EPSG:4326', always_xy=True)
sf = shapefile.Reader(f'{RAW}/regions/r')
gx, gy = -180 + (np.arange(W) + .5) * STEP, 90 - (np.arange(H) + .5) * STEP
X, Y = np.meshgrid(gx, gy)
fwd = pyproj.Transformer.from_crs('EPSG:4326', '+proj=eck4 +ellps=WGS84', always_xy=True)
EX, EY = fwd.transform(X, Y)
region = np.zeros((H, W), int)
for s in sf.shapeRecords():
    g = shapely.make_valid(shape(s.shape.__geo_interface__))
    shapely.prepare(g)
    region[shapely.contains_xy(g, EX, EY)] = s.record['Archaeo_ID']
RATED = [-8049, -6049, -4049, -2049, -1049, -49, 950, 1500, 1750, 1850]
LEVEL = {'none': 0, 'minimal': 1, 'common': 2, 'widespread': 3}
regions = {}
for v in csv.DictReader(open(f'{RAW}/ARCHAEOGLOBE_CONSENSUS_ASSESSMENT.tab', encoding='latin1')):
    ex, inn = ([LEVEL[v[k].strip().lower()] for k in v if re.match(rx, k)] for rx in ('EXAG', 'INAG'))
    assert len(ex) == len(inn) == len(RATED)
    regions[int(v['Region'])] = [v['Label'].strip(), ''.join(str(max(a, b)) for a, b in zip(ex, inn))]
assert set(np.unique(region)) - {0} == set(regions), 'regions and ratings do not match'
runs = []
flat = region.ravel()
at = np.flatnonzero(np.diff(flat, prepend=-1))
for a, b in zip(at, [*at[1:], len(flat)]): runs += [int(flat[a]), int(b - a)]


def region_of(lon, lat):
    i, j = int((lon + 180) / STEP) % W, int((90 - lat) / STEP)
    box = region[max(0, j - 3):j + 4, max(0, i - 3):i + 4]
    near = box[box > 0]
    return region[j, i] or (np.bincount(near).argmax() if len(near) else 0)


# A place long before its region has any farming in the experts' eyes is suspect: printed, to look at.
for r in first:
    id_ = region_of(r[1], r[2])
    if not id_: continue
    level = regions[id_][1]
    k = next((k for k, c in enumerate(level) if c != '0'), None)
    if k is None or r[3] < (RATED[k - 1] if k else -99999) - 900: print('  before its region:', r[0], r[6], round(r[3]), regions[id_])

# ---- The front: when farming had come near, every half degree ----
FSTEP = 0.5
fx, fy = -180 + np.arange(int(360 / FSTEP)) * FSTEP, 78 - np.arange(int(140 / FSTEP)) * FSTEP
FX, FY = np.meshgrid(np.radians(fx), np.radians(fy))
T = np.full(FX.shape, float(NEVER))
for r in first:
    lo, la = math.radians(r[1]), math.radians(r[2])
    rows_ = np.flatnonzero(np.abs(fy - r[2]) < 6)
    sub = np.s_[rows_[0]:rows_[-1] + 1]
    d = 6371 * np.arccos(np.clip(np.sin(FY[sub]) * math.sin(la) + np.cos(FY[sub]) * math.cos(la) * np.cos(FX[sub] - lo), -1, 1))
    T[sub] = np.minimum(T[sub], np.where(d < KM, r[3] + d / KM_PER_YEAR, NEVER))
# Kinks between places are smoothed, but never with land beyond every place's reach.
near = T < NEVER
soft = lambda a: gaussian_filter(a, 0.8, mode=('nearest', 'wrap'))
T = np.where(near, soft(np.where(near, T, 0)) / np.maximum(soft(near.astype(float)), 1e-9), NEVER)

# ---- Cropland: from AD 1 on, land also counts from the year crops cover 1% of it (HYDE), where no list has a place ----
SHARE, CROPS_FROM = 0.01, 1
hyde = h5py.File(f'{RAW}/hyde-cropland.nc')
hyde_years = np.round(hyde['time'][:] / 365).astype(int) + 1
LAT = np.radians(90 - (np.arange(2160) + .5) / 12)
CELL = (6371 * math.pi / 180 / 12) ** 2 * np.cos(LAT)[:, None] * np.ones((1, 4320))
wide = lambda a: gaussian_filter(a, 0.7, mode=('nearest', 'wrap'))


def on_front(a):
    """Cells of a twelfth of a degree, summed around the points of the front's grid."""
    top = round((90 - fy[0]) * 12) - 3
    return np.roll(a, 3, axis=1)[top:top + 6 * len(fy)].reshape(len(fy), 6, len(fx), 6).sum((1, 3))


crops = np.full(T.shape, float(NEVER))
before = None
for k in np.flatnonzero((hyde_years >= CROPS_FROM - 1) & ((hyde_years < 1950) | (hyde_years % 10 == 0) | (hyde_years == hyde_years[-1]))):
    a, year = hyde['cropland'][k], max(int(hyde_years[k]), CROPS_FROM)
    if before is None:
        ground = on_front(np.where(a > -1, CELL, 0))
        LAND = np.maximum(wide(ground), 1e-9)
    now = np.where(ground > 0, wide(on_front(np.where(a > -1, a, 0))) / LAND, 0)
    new = (now >= SHARE) & (crops == NEVER)
    # Between two of its dates, by how far the share had come.
    crops[new] = year if before is None else (before[1] + (year - before[1]) * (SHARE - before[0]) / np.maximum(now - before[0], 1e-9))[new]
    before = now, year
patches, _ = label(np.minimum(T, crops) < NEVER, np.ones((3, 3)))
size = np.bincount(patches.ravel())
crops[(size[patches] < 4) & (T == NEVER) & (ground > 1500)] = NEVER  # specks inland; small islands stay
print('cropland adds', int(((crops < T) & (T == NEVER)).sum()), 'cells to', int((T < NEVER).sum()))
T = np.minimum(T, crops)

# ---- Write ----
known = set(hand['known'])
def row(r):
    out = [r[0], round(r[1], 2), round(r[2], 2), round(r[3]), round(r[4] / 10) * 10 if r[4] else None, r[5], '' if r[6] == 'hand' else r[6]]
    extra = dict(r[7]) if len(r) > 7 and r[7] else {}
    if r[0] in known or r[6] == 'hand': extra['known'] = True
    return [*out, extra] if extra else out

data = {
    **{k: hand[k] for k in ('id', 'title', 'dot', 'line', 'land', 'summary')},
    'from': FROM, 'opens': -5499, 'unit': 'year', 'fresh': 500, 'every': 100,
    'kinds': hand['kinds'], 'sources': hand['sources'], 'starts': hand['starts'],
    'places': [row(r) for r in first],
    'front': {'km': KM, 'kmPerYear': KM_PER_YEAR, 'band': 1000, 'cropland': {'source': 'hyde', 'from': CROPS_FROM, 'percent': round(SHARE * 100), 'fine': 1700, 'every': 10}, 'west': -180, 'north': 78, 'step': FSTEP, 'width': T.shape[1], 'height': T.shape[0],
              'years': base64.b64encode(np.round(T).astype('<i2').tobytes()).decode()},
    'rated': {**hand['rated'], 'source': 'archaeoglobe', 'years': RATED, 'step': STEP, 'width': W, 'regions': regions, 'runs': runs},
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(data, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
index = [{k: data[k] for k in ('id', 'title', 'summary', 'from')} | {'places': len(first)}]
json.dump(index, open(os.path.dirname(OUT) + '/index.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(dict(collections.Counter(r[6] for r in first)), os.path.getsize(OUT) // 1000, 'kB')
