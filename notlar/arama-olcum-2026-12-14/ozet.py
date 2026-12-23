import json, sys, math, statistics as st
def load(n): return json.load(open(n+'.json'))
names = sys.argv[1:]
print(f"{'motor':12} {'ort.derinlik':>12} {'medyan':>7} {'knps':>7} {'d10 düğüm(geo)':>15} {'d14 düğüm':>10} {'EBF 8-14':>9}")
for n in names:
    r = load(n)
    deps=[x['depths'][-1]['depth'] for x in r if x['depths']]
    nps=[]; d10=[]; d14=[]; ebf=[]
    for x in r:
        ds={d['depth']:d for d in x['depths']}
        last=x['depths'][-1]
        if last.get('time',0)>500: nps.append(last['nodes']/last['time'])
        if 10 in ds: d10.append(ds[10]['nodes'])
        if 14 in ds: d14.append(ds[14]['nodes'])
        if 8 in ds and 14 in ds and ds[8]['nodes']>0: ebf.append((ds[14]['nodes']/ds[8]['nodes'])**(1/6))
    g=lambda a: math.exp(sum(math.log(max(v,1)) for v in a)/len(a)) if a else float('nan')
    print(f"{n:12} {st.mean(deps):12.1f} {st.median(deps):7.0f} {st.mean(nps):7.0f} {g(d10):15.0f} {g(d14):10.0f} {g(ebf):9.2f}  (n={len(r)}, d14 var={len(d14)})")
