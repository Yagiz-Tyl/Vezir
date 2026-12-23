import chess.pgn, random, sys
random.seed(14)
f=open('/mnt/project-files/gece-maclari/2026-12-07/oyunlar.pgn')
games=[]
while True:
    g=chess.pgn.read_game(f)
    if g is None: break
    games.append(g)
random.shuffle(games)
out=[]
for g in games:
    b=g.board(); moves=list(g.mainline_moves())
    if len(moves)<40: continue
    k=random.randint(18, min(110, len(moves)-6))
    for m in moves[:k]: b.push(m)
    if b.is_check() or len(b.piece_map())<10: continue
    out.append(b.fen())
    if len(out)>=160: break
open('p160.epd','w').write('\n'.join(out)+'\n')
print(len(games), len(out))
