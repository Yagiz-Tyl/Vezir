# hakem.py motor fen_listesi(json: [{fen, moves:[...]}]) çıktı.json derinlik
import subprocess, sys, json, os
eng, inp, out, depth = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
jobs = json.load(open(inp))
p = subprocess.Popen([eng], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1, cwd=os.path.dirname(eng))
def send(s): p.stdin.write(s+'\n'); p.stdin.flush()
def wait(tok):
    ls=[]
    while True:
        l=p.stdout.readline()
        if not l: raise SystemExit('kapandı')
        ls.append(l.strip())
        if l.startswith(tok): return ls
def score(ls):
    sc=None
    for l in ls:
        t=l.split()
        if l.startswith('info') and 'score' in t and 'lowerbound' not in t and 'upperbound' not in t:
            i=t.index('score'); k,v=t[i+1],int(t[i+2])
            sc = v if k=='cp' else (100000-abs(v)*100)*(1 if v>0 else -1)
    return sc
send('uci'); wait('uciok'); send('setoption name Hash value 64'); send('isready'); wait('readyok')
res=[]
for j in jobs:
    send('ucinewgame'); send('isready'); wait('readyok')
    send('position fen '+j['fen']); send(f'go depth {depth}'); ls=wait('bestmove')
    best=ls[-1].split()[1]; r={'fen':j['fen'],'best':best,'bestscore':score(ls),'moves':{}}
    for m in j['moves']:
        if m==best: r['moves'][m]=r['bestscore']; continue
        send('position fen '+j['fen']); send(f'go depth {depth} searchmoves {m}'); r['moves'][m]=score(wait('bestmove'))
    res.append(r)
send('quit'); json.dump(res, open(out,'w'))
