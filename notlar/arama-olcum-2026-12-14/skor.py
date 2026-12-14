# skor.py motor fenler çıktı "go ..." : her konum için son skoru kaydeder
import subprocess, sys, json, os
eng, fenf, out, gocmd = sys.argv[1:5]
fens=[l.strip() for l in open(fenf) if l.strip()]
p=subprocess.Popen([eng],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1,cwd=os.path.dirname(eng))
def send(s): p.stdin.write(s+'\n'); p.stdin.flush()
def wait(tok):
    ls=[]
    while True:
        l=p.stdout.readline()
        if not l: raise SystemExit('kapandı')
        ls.append(l.strip())
        if l.startswith(tok): return ls
send('uci'); wait('uciok'); send('isready'); wait('readyok')
res={}
for f in fens:
    send('ucinewgame'); send('isready'); wait('readyok'); send('position fen '+f); send(gocmd)
    sc=None
    for l in wait('bestmove'):
        t=l.split()
        if 'score' in t and 'lowerbound' not in t and 'upperbound' not in t:
            i=t.index('score'); sc=int(t[i+2]) if t[i+1]=='cp' else (3000 if int(t[i+2])>0 else -3000)
    res[f]=sc
send('quit'); json.dump(res,open(out,'w'))
