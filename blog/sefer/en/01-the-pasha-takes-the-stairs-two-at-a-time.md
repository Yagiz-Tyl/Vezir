---
baslik: The pasha takes the stairs two at a time
ozet: On the new account Vezir's blitz rating has reached 2800. It owes that to a better teacher, a head that doubled in size, and my graphics card's night shift. There's also a draw offer it turned down ten times.
tarih: 2026-12-20
kapak: s01-merdiven-en.jpg
slug: the-pasha-takes-the-stairs-two-at-a-time
seri: 1
---

# The pasha takes the stairs two at a time

A new blog, a new campaign. Vezir is the chess engine I'm writing from scratch. Its first six parts are in [The Vizier's Divan](https://yagiz-tyl.github.io/vezir/en/index.html); this blog is the story that starts with its new Lichess account.

When I closed the Divan I made a promise: the pasha's head has grown, now it's his eyes' turn. Stronger engines were searching much deeper than Vezir in the same time, and I was getting ready to teach Vezir to see further.

Then I did what I always do, and measured first.

On the cover there's a staircase. Each step is a gain measured in games over the last two weeks; the height of the step is the size of the gain. The bottom step is where the first blog ended: the 512-neuron network. At the top stands the door of the new council. I'll get to the sign hanging on it in a moment.

## Not the eyes, the judgement

I put Vezir side by side with stronger engines and compared, position by position, what each of them did. How fast they think, how deep they go, how good their moves are.

The first surprise was speed: Vezir looks at as many positions per second as they do. The second surprise was bigger. One of the engines that beats us was thinking at exactly Vezir's depth, and another was even shallower. Both of them still won.

So the problem wasn't how far Vezir looked, but what it saw when it got there. I showed every engine's network the same positions and compared its verdict with that of a strong referee. Among the engines with neural networks, Vezir's verdicts were the worst.

>> There was nothing wrong with my eyes. I was just misreading what I saw. I'll take that as a consolation.

I'd seen this in the first blog too. The fourth network didn't get any stronger when it saw more of our own data. I also had one network read all of our data, every one of 234 million positions. Same result: no difference. It was a wall, and now the reason for the wall was clear.

## A better teacher

Until now Vezir's network had always learned from Vezir's own games. Next to each position I wrote down the result of Vezir's own short think. In other words, the student was studying with an answer key it had written itself. That works up to a point. Then the student has learned everything the teacher knows, and it stops there.

The fix was a better teacher. The chess world has a huge, openly shared data set: billions of positions from games a very strong engine¹ played against itself, each with the result of that engine's deep think. I downloaded one month's slice of it. It came to more than three billion positions. Even the ones that survived filtering are six times all of our own data.

I didn't touch the network's structure. Same 512 neurons, same head. The only thing that changed was who was teaching it.

>>> +64 | ± 19 | The network trained on the new data, against the one trained on ours | accepted

Same student, better teacher, +64 Elo.

## The graphics card's night shift

Training on that much data the old way would have taken weeks. Until now I trained the networks on the computer's processor. The 512-neuron network from the first blog took about three hours.

My desktop has a graphics card. Graphics cards are very good at exactly the kind of maths neural networks want: doing the same simple operation on thousands of numbers at once. I moved training there. The card now reads close to two million positions a second. The new network got through four billion positions in a little over half an hour.

>> By day the graphics card belongs to the sultan, by night to me. Nobody has complained. At least the graphics card hasn't said anything.

## The head grows again: 1024

A better teacher reopened an old question. In the first blog I took the head from 256 to 512 because it was full. With the new data, could 512 be full too?

I doubled the middle layer² once more: 1024 neurons. Same graphics card, same data. I made one more change: the network's final verdict now depends on how many pieces are left on the board. A crowded middlegame and a three-piece endgame each get their own “last word”. They're not the same game, and they shouldn't be looked at with the same eye.

The price of a bigger head is speed, again. Vezir does more maths in every position; depending on where I measured, it became 11 to 22 percent slower. But it understands every position it looks at better, and that more than pays the price.

>>> +85 | ± 21 | The 1024-neuron network, against the 512 trained on the new data | accepted

That's the tallest step on the staircase. On the cover, the pasha is standing on it.

## The pasha leaves the browser

Until now Vezir played on Lichess using browser technology³. It's easy and runs everywhere, but it can't use the computer's full power.

I turned Vezir into a program that runs directly on Windows. I also wired the neural network's maths to the processor's special instructions that can add sixteen numbers in one go. On the first try the program was no faster than the browser version. The reason was that the tool that built the program took a roundabout route every time it kept a separate notebook for each line of thought. I switched to a different compiler, and for the first time Vezir really got faster.

>>> +35 | ± 19 | The Windows program, against Vezir in the browser | accepted

35 Elo without adding a single line of chess knowledge. Same pasha, faster horse.

## Three small steps

Three small search tweaks also passed their matches. One uses the “pass”⁴ trick a little more boldly, one gets faster by skipping wasted work, and one gives up earlier on lines where it's clearly ahead. Each brought between 8 and 12 Elo. Small, but it adds up; the “tuning” step on the cover is the three of them together.

A fourth idea, extending the search less after checking moves, went to the graveyard. Readers of [the Divan's Part III](https://yagiz-tyl.github.io/vezir/en/posts/graveyard-of-ideas.html) know the place: crowded, but peaceful.

If I stack the steps end to end, that's roughly 200 Elo since the end of the first blog. Roughly, because each match was played under slightly different conditions. But the direction is beyond doubt.

---

## The new council

At the end of the first blog Vezir was moving to a new account, [VezirBOT](https://lichess.org/@/VezirBOT). The pasha entered the new council with no seniority, but brought everything above with him: the new network, the new data, the Windows program.

On the old account its blitz rating had stopped in the 2530s. VezirBOT reached 2800 within its first days: 70 wins, 23 draws and 15 losses in its first 108 games. By the time this post went up the rating was at 2860; the steps in between are for the next post.

>> Nobody in the new council calls me “my lord” yet. But everyone who sits across from me now thinks twice.

## Technically impossible

While going through the bot's past games I came across something: a game lost on time, and while we were ahead. Out of hundreds of games, one lost on time, so what, you might say. But this was a critical mistake. When I designed the bot, I built it to move according to its remaining time: however much time it had, it estimated how much of the game was left and spent its time accordingly. Technically it was impossible for it to lose on time. Or so I thought.

I had only one hypothesis for how this could happen, and I didn't really believe it: the switch to the 1024 network. As the tests showed, that network had won me a serious amount of Elo, but it had also made Vezir up to 22 percent slower. Still, apart from the click mistake in [the Divan's Part IV](https://yagiz-tyl.github.io/vezir/en/posts/bot-froze-on-a-mouse-click.html), the bot had never lost on time.

When I opened the game move by move, it turned out the network wasn't to blame.

A one-minute game, in the endgame. Two bishops and a few pawns left, the bishops on squares of the same colour. Vezir thought it was about a pawn ahead. The endgame tablebase⁵ said otherwise: a draw, nobody can win. The opponent knew it and offered a draw. Vezir declined. The opponent offered again. Vezir declined again. This happened ten times.

In Vezir's eyes every offer was a trap; after all, it was ahead. Then for nearly forty moves it shuffled its bishop back and forth, and finally ran out of time. It lost a game nobody could win, because it refused a draw.

>> A pasha doesn't accept offers lightly. But he should have looked at his clock, I'll admit that.

The logs showed something else too: on every move, outside its thinking time, Vezir lost about a fifth of a second. Sending the move, getting the reply, getting ready for the next position. In a three-minute game nobody notices. In a game with seven seconds left on the clock, it's everything. A time plan can be perfect; if it doesn't know about those invisible seconds, the clock still runs out.

Now Vezir knows two things. If the tablebase says draw, or if it's short of time in an endgame it can't win, it accepts the draw, and offers one itself if needed. And when it plans its clock, it counts that invisible loss too.

## Learning to save, not just to spend

If you remember, in the Divan's Part V ([“+159 Elo without teaching it any chess”](https://yagiz-tyl.github.io/vezir/en/posts/plus-159-elo-without-teaching.html)) we taught our engine to use its time efficiently and gained a serious amount of Elo. But now I had to teach it to save time. Compared with our opponents, Vezir spent far more of its time early in the game, and because it had little time left later on, it lost depth. Most of our losses came from that loss of depth late in the game.

The logs showed it clearly. Against a strong opponent, around move forty the opponent still had half of its clock or more, while Vezir had a fifth of its own. Most of the losses came after move forty-six, with around ten seconds left. At that point Vezir has to think in a hurry, and the depth it can reach nearly halves.

The new time plan does four things. It gives less time early in the game and more as the game goes on. If the best move stays the same as it thinks, it stops early; if it keeps changing its mind, it thinks a little longer. In games without an increment, it splits the remaining time as if at least thirty more moves were ahead. And if the opponent plays the move it was already thinking about on the opponent's time, it doesn't throw that thinking away.

I ran two matches: one with a small increment per move, one with no increment at all.

>>> +11 | ± 8 | The new time plan, games with an increment | accepted

>>> +41 | ± 16 | The new time plan, games without an increment | accepted

Without an increment the gain is almost four times bigger. It makes sense: there, a second you spend never comes back.

>> The first time I saw the hourglass I wanted to use all the sand at once. It turns out you have to put a little aside.

## The imaginary draw

One more thing kept coming up in the losses. When Vezir saw a position for the second time in a game, it counted it as a draw. The rule actually says three times. That shortcut usually works, but in some games Vezir spent dozens of moves seeing the position as more equal than it was. The pasha was dreaming of a draw nobody wanted.

Now a position from the game's history only counts as a draw when it comes up a third time. The match showed neither harm nor a clear benefit; on average it's slightly positive. But it's a bug fix: if the rule says three, Vezir says three.

## Office hours

I also added a rule. Vezir now plays at most 100 games a day against bots. Once the count is full, it politely tells incoming bot challenges “later” and stops sending challenges itself. That's the sign hanging on the door on the cover: “Come back tomorrow.”

There's no limit for people. If a human wants to challenge Vezir, the council's door is always open.

## The lesson that's left

The third thing the losses showed is a slow slide in the middlegame. No single big mistake; small, quiet concessions that pile up. The opening book, on the other hand, came out clean: Vezir usually leaves the book in good shape. The trouble starts after the book.

## What's next

The new time plan and the repetition rule are now in the bot. Next up is the middlegame: the first of the ideas to sharpen the search has passed its match and is in the bot too; the rest are queued. Whether they join the council or the graveyard, we'll see.

I'm also curious how many steps this staircase has. I'm putting everything together into a long test that measures Vezir's real strength. The result is on the next page.

>> The sign on the door says “come back tomorrow”. So I'll come back tomorrow. The staircase goes on.

Vezir's source code is on GitHub: [github.com/Yagiz-Tyl/vezir](https://github.com/Yagiz-Tyl/vezir)

---

## Notes

1. **A very strong engine:** Leela Chess Zero. An engine that learns by playing against itself; it shares its training data under a licence anyone can use. Vezir's network learned from these positions, but Vezir's code and network are entirely its own.
2. **Middle layer:** The layer of a neural network between the input (the board) and the output (the score). Its technical name is the “hidden layer”. The more neurons it has, the more detail the network can hold in mind, and the slower it is to compute.
3. **Browser technology:** WebAssembly. A program format that runs fast inside browsers. It runs the same on every computer, but can't use some of the processor's special instructions.
4. **Pass:** The “null move” trick in chess engines. The engine thinks: “if I'm still doing very well even after handing the move to my opponent, there's no need to think deeply about this line.” There are no passes in chess, but it helps while thinking.
5. **Endgame tablebase:** A ready-made list of the exact result of every position with only a few pieces left. When seven or fewer pieces remain, Vezir looks it up and knows, without thinking, whether the position is a win, a draw or a loss.
