"""How the farming mock-up of docs/plans/globe-spreads-farming.md was made: reads the four site lists, drops stray dates, draws
the front. Downloads and their names in <dir>: the plan's "Sources". land.json: borders/c/ne.json as GeoJSON.
Needs xlrd, python-docx, numpy, scipy, shapely, contourpy; gang2.txt is `pdftotext -layout` of the PDF. Run: python -I farming-sites.py <dir>"""
import sys
D=sys.argv[1]
import re,csv,json,struct,math,collections,xlrd,docx,numpy as np
from shapely.geometry import shape,Polygon,MultiPolygon,mapping,Point
from shapely.ops import unary_union
from shapely import make_valid,prepared
from scipy.ndimage import gaussian_filter
import contourpy
S=[] # name,lon,lat,t,crop,src
# Europe and the Near East
s=xlrd.open_workbook(D+'/pin.xls').sheet_by_index(0); n=0
for r in range(2,s.nrows):
    v=s.row_values(r)
    if v[0]!='SITE' or 'ABT' in str(v[6]) or not isinstance(v[11],float): continue
    S.append([v[3],v[2],v[1],1950-v[11],'wheat','pin'])
# South Asia, one date a site (table S2), and the archaeological dates (S4, S5)
L=open(D+'/gang2.txt').read().split('\n'); tab=None; raw=collections.Counter()
for l in L:
    m=re.search(r'Table (S\d)',l); 
    if m and ('Table '+m.group(1)+':' in l or 'continued' in l): tab=m.group(1)
    if tab=='S2': m=re.match(r'\s*\d+\s+(?:\S+(?: \S+)?\s{2,})?(\S.*?)\s{2,}(\d+\.\d+)\s+(\d+\.\d+)\s+(-?\d{3,5})\b',l)
    elif tab in('S4','S5'): m=re.match(r'\s*\d+\s+(\S.*?)\s{2,}(\d+\.\d+)\s+(\d+\.\d+)\s+.*?(\d{4})\b',l)
    else: m=None
    if m:
        raw[tab]+=1
        lon=float(m.group(3)); 
        if lon>44: S.append([m.group(1),lon,float(m.group(2)),-float(m.group(4)),'wheat','gan'])
print(raw)
# Rice
k=open(D+'/rice/Rice Archaeological Database.kml',encoding='utf8').read()
for m in re.findall(r'<Placemark>(.*?)</Placemark>',k,re.S):
    d=dict((a.strip(),b.strip()) for a,b in re.findall(r"<Data name='([^']*)'>\s*<value>(.*?)</value>",m,re.S))
    if d['Cultivation ?'].upper()!='TRUE': continue
    try: S.append([re.search('<name>(.*?)</name>',m).group(1),float(d['Longitude']),float(d['Latitude']),float(d['Est. Date Median']),'rice','ric'])
    except ValueError: pass
# Bantu-speaking Africa
for t in docx.Document(D+'/bantu.docx').tables:
    for r in t.rows[1:]:
        c=[x.text.strip() for x in r.cells]
        try: S.append([c[0],float(c[2]),float(c[1]),1950-float(c[5]),'africa','ban'])
        except ValueError: pass
S=[x for x in S if abs(x[2])<75 and x[3]>-9600 and x[0] and not (x[5]=='ban' and x[3]<-1500)]
# one, the earliest, for each name
best={}
for x in S:
    key=(x[0],round(x[1]),round(x[2]))
    if key not in best or x[3]<best[key][3]: best[key]=x
S=sorted(best.values(),key=lambda x:x[3])
def km(a,b): return 6371*math.acos(min(1,math.sin(math.radians(a[2]))*math.sin(math.radians(b[2]))+math.cos(math.radians(a[2]))*math.cos(math.radians(b[2]))*math.cos(math.radians(a[1]-b[1]))))
S=[x for x in S if not (-11<x[1]<2 and x[2]>50.2 and x[3]<-4100) and not (42<x[1]<60 and x[2]<29 and x[3]<-3500)]
near=[x for x in S if x[0] in('Shangshan','Ganj Dareh') or x[3]<-8500 or sum(1 for y in S if y is not x and y[3]<=x[3]+400 and km(x,y)<450)>=2]
odd=[x for x in S if x not in near]; print('alone',len(odd),[(x[0],x[5],round(x[1]),round(x[2]),round(x[3])) for x in odd][:45]); S=near
print(collections.Counter(x[5] for x in S)); print('UK',[(x[0],round(x[3])) for x in S if -11<x[1]<2 and x[2]>50.2][:8])

for c in ['pin','gan','ric','ban']: print(c,[(x[0],round(x[3])) for x in S if x[5]==c][:4])
# land
T=json.load(open(D+'/land.json'))
land=unary_union([make_valid(shape(f['geometry'])).buffer(0) for f in T['features'] if f['geometry']]).simplify(.04).buffer(0)
# Arrival surface: T(x)=min(t_i + d/v) within R km
gx=np.arange(-180,180.01,.5); gy=np.arange(-60,72.01,.5); X,Y=np.meshgrid(gx,gy)
def field(sites,R=420.,v=1.1):
    F=np.full(X.shape,9e3)
    for _,lo,la,t,_,_ in sites:
        w=R/111/max(.2,math.cos(math.radians(min(80,abs(la)+4)))); h=R/111
        i0,i1=np.searchsorted(gx,[lo-w,lo+w]); j0,j1=np.searchsorted(gy,[la-h,la+h]); q=(slice(j0,j1),slice(i0,i1))
        d=6371*np.arccos(np.clip(np.sin(np.radians(Y[q]))*math.sin(math.radians(la))+np.cos(np.radians(Y[q]))*math.cos(math.radians(la))*np.cos(np.radians(X[q]-lo)),-1,1))
        F[q]=np.minimum(F[q],np.where(d<R,t+d/v,9e3))
    return F
def area(F,t,sig=1.0,clip=True):
    M=gaussian_filter((F<=t).astype(float),sig)
    g=contourpy.contour_generator(gx,gy,M,fill_type='OuterOffset')
    P=[]
    pts,offs=g.filled(.42,9)
    for p,o in zip(pts,offs):
        rings=[p[o[i]:o[i+1]] for i in range(len(o)-1)]
        if len(rings[0])>3:
            q=make_valid(Polygon(rings[0],[r for r in rings[1:] if len(r)>3])); P.append(q)
    if not P: return Polygon()
    u=unary_union(P); return u.intersection(land) if clip else u
def rnd(g): 
    m=mapping(g.simplify(.05)); 
    return json.loads(json.dumps(m),parse_float=lambda s:round(float(s),2))
feat=lambda g,**p:{'type':'Feature','geometry':rnd(g),'properties':p}
def polys(g):
    if g.geom_type=='GeometryCollection': g=unary_union([q for q in g.geoms if q.area>0])
    return g
FA=field(S); out={'sites':[dict(n=x[0],lon=round(x[1],3),lat=round(x[2],3),t=round(x[3]),c=x[4],s=x[5]) for x in S],'front':{},'crop':{},'bands':[]}
DATES=[-7000,-5500,-4000,-3000,-1000,1]
steps=list(range(-9500,1501,500))
prev=None
for t in steps:
    a=polys(area(FA,t)); out['bands'].append(feat(a,t=t)); 
for t in DATES: out['front'][t]=feat(polys(area(FA,t)),t=t)
CF={c:field([x for x in S if x[4]==c]) for c in dict.fromkeys(x[4] for x in S)}
for t in DATES:
    out['crop'][t]=[]
    for c,Fc in CF.items():
        a=polys(area(Fc,t))
        if not a.is_empty: out['crop'][t].append(feat(a,c=c))
json.dump(out,open(D+'/farm.json','w'))
