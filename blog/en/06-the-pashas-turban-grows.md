---
baslik: The pasha's turban grows
ozet: The third network brought +178 Elo, the fourth brought nothing, and the fifth needed a bigger head. Meanwhile the bot spent 14 hours waiting for a move that was never coming.
tarih: 2026-12-14
kapak: 06-kavukluk-en.jpg
slug: the-pashas-turban-grows
seri: 6
---

# The pasha's turban grows

In Part II I wrote about one of Vezir's weaknesses: it knows how to attack, not how to wait. In puzzles it almost never missed a mate or a fork, but it stumbled in zugzwang and in queen endgames. That's why I filled the third neural network's data with endgames.

This part is the story of that network and the ones that came after it. On the cover there's a *kavukluk*: the ornate wall shelf where old Ottoman households rested their turbans for the night. Ours has five places, one for each of Vezir's neural networks: Net 1 to Net 4, and a fifth labelled simply 512. The taller the turban, the stronger the network. The fifth place is empty, because the tallest turban isn't on the shelf; it's on the pasha's head, with a jewelled plume on top.

## The third network: +178

The third network was trained on roughly eighteen times as much data as the second: more than 140 million positions, a third of them endgames with ten pieces or fewer. The network's structure didn't change at all. It just read a much thicker book.

Then it played the second network. The test didn't need long to decide: accepted, **+178 Elo**. That's the biggest jump in the series, bigger even than the hourglass's +159. It's why the third turban on the cover towers over the second.

>>> +178 | ± 53 | The third network against the second | accepted

The lesson is simple: most of Vezir's misjudgements came not from a bad idea but from too little data. Show it enough endgames and it learns endgames.

## The fourth network: same height

The next step suggested itself: even more data. The fourth network was trained on close to 170 million positions, some of them from the third network's own games. The third and fourth played over a thousand games.

Result: no difference. The two networks came out equal.

>>> −1.8 | ± 14.2 | The fourth network against the third | no difference

The fourth turban on the cover is the same height as the third. That's not a drawing mistake; that's the measurement. The most likely explanation: the network's middle layer¹ had 256 neurons, and that head was full. It was like squeezing books onto a full shelf; every new book pushed an old one out. More knowledge needed more room.

## 512: a bigger head

I doubled the middle layer: 512 neurons instead of 256.

A bigger head has two costs. The first is speed: every position takes more arithmetic. I measured it; in the browser Vezir slowed down by only about 9%. The second is training: loading all that data into memory in one go is heavy work. So I reworked the training program: it can now read the data piece by piece, using less than a tenth of the memory for the same job.

The 512-neuron network played the third one: **+48 Elo**, accepted. On the cover its turban isn't on the shelf but on the pasha's head. It also wears the *sorguç*: the jewelled plume Ottomans pinned to a turban to show rank. That's Vezir's new rank. The bot on Lichess now plays with this network.

>>> +48 | ± 24 | The 512-neuron network against the third | accepted

>> The sorguç suits me very well. Nobody has said otherwise.

Looking back, I did a little sum. In Part II, Vezir's network was losing to the handcrafted rules by up to 142 Elo. If I chain all the tests end to end, today's network is roughly 400 Elo ahead of those rules. Roughly, because each test ran under slightly different conditions. But the direction is beyond doubt, and all of it came after that missing 2.6 was put back.

---

## A 14-hour wait

Meanwhile, things kept happening to the bot. If you read Part IV, this won't surprise you.

One morning I opened the bot's logs. Vezir hadn't played a single game all night. It had turned down every challenge with “later”, because it was busy. With what?

The evening before, a game against another bot had started. The opponent never made its first move. Lichess normally cancels games like that quickly, but this one had started from a challenge, so it didn't. And Vezir, a courteous pasha, waited. For **14 hours**.

>> Perhaps my opponent was thinking. It would be rude to disturb someone who is thinking.

In Part II I wrote that Vezir didn't know how to wait. I was wrong: it waits beautifully, exactly where it shouldn't.

Vezir now has a gatekeeper. If the opponent doesn't make its first move within 30 seconds, the game is aborted. If the opponent leaves, Vezir claims the win. If the server goes quiet for a while, the connection is renewed. And if none of that works, after five minutes the game is abandoned and the seat goes to new opponents.

## Two pashas, one council

In Part IV, one pasha sat on two councils. Another night, the opposite happened. Two Vezirs played at the same time on the same Lichess account: one with four cores, the other with eleven. Two windows, two separate programs, one account. Both were sending challenges, both were accepting games. As far as Lichess could tell, there was a single bot, thinking at two different speeds.

Now the first Vezir to start hangs a lock on the council door. If a second Vezir tries to start, it sees the lock, prints “another bot is already running” and shuts itself down. A council has room for one pasha.

## A pawn up, and happy to draw

And there's one problem whose fix is still being tested.

Against a bot rated about 160 points lower, Vezir was a pawn up. Then it repeated the same position three times and the game was drawn. It wasn't a bug: Vezir saw the position as nearly equal, and to Vezir a draw was worth exactly zero. But a draw against a much weaker opponent costs you rating points on Lichess.

Chess has a name for this: **contempt**². Strong players do it too; against a weaker opponent they don't settle for a draw easily. I'm teaching Vezir to like draws a little less, depending on the opponent's rating. The idea is ready and now it's playing its match. Council or graveyard? We'll see.

## Today

Everything in this series happened on Vezir's first bot account. There, its blitz rating climbed from the 2300s in Part I to above 2500. Now Vezir is moving to a new account, [VezirBOT](https://lichess.org/@/VezirBOT). At the start of every game it will greet its opponent in Turkish and English, “Merhaba, good luck”, and say it was made in Turkey. Its rating starts from zero: the pasha enters the new council with no seniority, but he brings his turban.

What's next? Long matches against stronger engines made one thing very clear: in the same time, they search 27 to 30 half-moves deep, while Vezir stops at 22. The pasha's head has grown. Now it's his eyes' turn: he needs to see further.

This blog ends here. In six parts, Vezir went from a very self-confident random-move machine to a 2500 bot. A new blog starts with the new account: [The Vizier's Campaign](https://yagiz-tyl.github.io/vezir/sefer/en/index.html). That's where I'll tell the climb from zero on the new account, and the 2800 goal. The Divan closes here; the pasha sets out on campaign.

>> The new ledger's first page is blank. I've already mixed the ink.

Vezir's source code is on GitHub: [github.com/Yagiz-Tyl/vezir](https://github.com/Yagiz-Tyl/vezir)

---

## Notes

1. **Middle layer:** The layer of a neural network between the input (the board) and the output (the score). Its technical name is the “hidden layer”. The more neurons it has, the more detail the network can hold in mind, and the slower it is to compute.
2. **Contempt:** The engine counting a draw as slightly negative instead of zero. That way it doesn't settle for repetitions or draws against a weaker opponent too easily, and keeps playing for more.
