import json, math, sys
g=lambda a: math.exp(sum(math.log(max(v,1)) for v in a)/len(a))
base=None
for n in sys.argv[1:]:
    r=json.load(open(f'abl-{n}.json'))
    nodes=[x['depths'][-1]['nodes'] for x in r]
    gm=g(nodes)
    if base is None: base=gm
    print(f"{n:8} d13 düğüm (geo ort) {gm:10.0f}  oran {gm/base:5.2f}")
