import json, math
H={}
for k in range(4):
    for r in json.load(open(f'hakem-out{k}.json')): H[r['fen']]=r['bestscore']
def rank(a):
    o=sorted(range(len(a)),key=lambda i:a[i]); r=[0]*len(a)
    for k,i in enumerate(o): r[i]=k
    return r
def pear(x,y):
    n=len(x); mx=sum(x)/n; my=sum(y)/n
    sx=math.sqrt(sum((a-mx)**2 for a in x)); sy=math.sqrt(sum((b-my)**2 for b in y))
    return sum((a-mx)*(b-my) for a,b in zip(x,y))/(sx*sy)
for d in ('d1','d6'):
    print(f"--- {d}: hakem (Berserk d22) skoruyla ilişki, |hakem|<=600 konumlar")
    for e in ['vezir','patricia','pawn','ethereal','stormphrax','obsidian']:
        S=json.load(open(f'{d}-{e}.json'))
        xs=[];ys=[];agree=0;na=0
        for f,ref in H.items():
            s=S.get(f)
            if s is None or ref is None or abs(ref)>600: continue
            s=max(-600,min(600,s)); xs.append(s); ys.append(ref)
            if abs(ref)>=60: na+=1; agree+= (s>0)==(ref>0)
        print(f"{e:11} n={len(xs)}  Pearson {pear(xs,ys):.3f}  Spearman {pear(rank(xs),rank(ys)):.3f}  işaret uyumu (|hakem|>=60) {agree}/{na}")
