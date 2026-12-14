# Kullanım: uci_olc.py motor_yolu fen_dosyası çıktı.json "go movetime 2000" [opt=val ...]
import subprocess, sys, json, time, os
eng, fenf, out, gocmd = sys.argv[1:5]
opts = [a.split('=',1) for a in sys.argv[5:]]
fens = [l.split(';')[0].strip() for l in open(fenf) if l.strip()]
p = subprocess.Popen([eng], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1, cwd=os.path.dirname(eng))
def send(s): p.stdin.write(s+'\n'); p.stdin.flush()
def wait(tok):
    lines=[]
    while True:
        l=p.stdout.readline()
        if not l: raise SystemExit('motor kapandı')
        lines.append(l.strip())
        if l.startswith(tok): return lines
send('uci'); wait('uciok')
for k,v in opts: send(f'setoption name {k} value {v}')
send('isready'); wait('readyok')
res=[]
for fen in fens:
    send('ucinewgame'); send('isready'); wait('readyok')
    send(f'position fen {fen}'); t0=time.time(); send(gocmd)
    lines=wait('bestmove'); el=time.time()-t0
    per={}
    for l in lines:
        if not l.startswith('info') or ' pv ' not in l or 'currmove' in l or 'lowerbound' in l or 'upperbound' in l: continue
        t=l.split(); d=dict()
        for key in ('depth','nodes','time','seldepth'):
            if key in t: d[key]=int(t[t.index(key)+1])
        if 'depth' in d and 'nodes' in d: per[d['depth']]=d
    best=lines[-1].split()[1]
    res.append(dict(fen=fen, best=best, wall=el, depths=sorted(per.values(), key=lambda x:x['depth'])))
send('quit')
json.dump(res, open(out,'w'))
