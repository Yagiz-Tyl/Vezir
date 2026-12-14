import json, sys
H={}
for k in range(4):
    for r in json.load(open(f'hakem-out{k}.json')): H[r['fen']]=r
conds=sys.argv[1:]
print(f"{'koşul':14} {'ort.kayıp':>9} {'medyan':>6} {'>=50':>5} {'>=100':>6} {'>=200':>6} {'en iyi ile aynı':>15}")
for c in conds:
    R=json.load(open(f'sec-{c}.json'))
    loss=[]; same=0; n=0
    for x in R:
        h=H[x['fen']]; b=h['bestscore']; s=h['moves'].get(x['best'])
        if b is None or s is None: continue
        if abs(b)>800 and abs(s)>800: continue   # karar verilmiş konumlar
        b=max(min(b,1000),-1000); s=max(min(s,1000),-1000)
        l=max(0,b-s); loss.append(l); n+=1; same+= x['best']==h['best']
    loss.sort()
    print(f"{c:14} {sum(loss)/n:9.1f} {loss[n//2]:6d} {sum(l>=50 for l in loss):5d} {sum(l>=100 for l in loss):6d} {sum(l>=200 for l in loss):6d} {same:10d}/{n}")
