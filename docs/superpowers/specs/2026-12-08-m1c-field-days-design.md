# M1c, field days and the notebook: design

Date: 2026-12-08
Status: built on the owner's "continue"; the calls in section 9 are the author's and have not been read by the owner
Parent: `docs/superpowers/specs/2026-11-23-fieldwork-game-design.md`, section 5.2, and the parts of 5.3 and 5.4 that need days. Builds on M1a (villagers) and M1b (the spirits).

## 1. Summary

The owner can now play the anthropologist's fieldwork alone, as a study of a culture kept by the spirits. A study has five field days. A day allows three encounters: talking with one villager, or watching a custom. Looking at things is free. A villager who cannot answer says they will ask; that night the spirits answer, and the next morning the villager comes back with what they were told. Everything said and seen is logged, and the owner clips passages into evidence and arranges a simple symbol board.

It is played on the same private page as the villager bench, under a second heading.

## 2. Goals, non-goals, anti-goals

**Goals**

1. A study of either culture can be started, played over five days, and picked up again on a later visit.
2. A day allows three encounters. Talking with a villager is one encounter of at most twelve exchanges; watching a custom is one encounter. Looking is free.
3. A question a villager will not answer is carried to the shaman, at most three a day. Past three, the villager still refuses and nothing is carried.
4. Ending a day hands that day's questions to the spirits. Nothing else is needed for the next day to open.
5. Each morning the villagers who went to ask come back. Hearing them is free. A villager tells the answer in their own words and says who gave it, or says it is not for a stranger.
6. Everything said and seen is logged by day without the owner doing anything.
7. Any logged passage can be clipped as an evidence card. Cards can be pinned to a symbol board: things, people and acts, joined by "stands for", "opposed to", "goes with" and "turns into".
8. Every rule above is decided by one library that the page calls, and that the service will later host unchanged.
9. During a study nothing of the culture's hidden record is shown: no entry text, no check results, no reasons.

**Non-goals**

- Joining a custom. Villagers warming to the visitor, and so any way to earn what is kept from strangers. Suggested questions. A second player, the wait of up to 24 hours, the shaman answering. The ethnography, the Reading and the Return (the next piece). Languages other than English. The 3D scene.

**Anti-goals**

- The page decides that a question is carried, how many encounters remain, or what a villager knows.
- An answer reaches the visitor before it has passed the spirits' checks and the villager's reply has passed its own.
- Clearing or restarting a study loses it without asking.

## 3. A study

A study is of one culture and holds its own copy of that culture, starting from the culture as written. Answers given on the bench are not part of it, and answers given in a study do not reach the bench.

A study is in one of three states: a **day** (1 to 5), a **night**, or **over**.

**A day.** Three encounters. One encounter can be open at a time.

- *Talk.* Choosing a villager opens a talk. It costs its encounter when the first line is said, so a talk opened by mistake costs nothing. It ends when the owner leaves it or after twelve exchanges. Going back to the same villager later is a new encounter; they remember everything said before.
- *Watch.* Choosing a custom costs an encounter and shows a passage, written by the culture's author, of what a visitor sees. It says nothing of what the custom means.
- *Look.* Things and places, each with a short description written by the author. Free.

**Carried questions.** When a villager refuses to invent an answer, the question is carried to the shaman, and the page says so. A day carries at most three. The same question from the same villager is carried once in a study. Past three, the refusal stands and the page says no more can be carried today.

**The night.** Ending the day hands each question carried that day to the spirits, one after another, exactly as in M1b: a checked answer joins the study's culture; otherwise the spirits are silent, or say it is already known. If Claude cannot be reached partway, the night stops where it is and can be resumed; nothing is asked twice.

**The morning.** The next day opens with a list of who came back. For each:

| What the spirits did | What the visitor gets |
|---|---|
| Answered | The villager speaks first, as an ordinary checked reply: what they were told and who gave it, or that it is not for a stranger. If the reply is caught, nothing is shown, and the owner can ask to hear it again. |
| Said it is already known | A line from the page: who went to ask, and who to ask instead. No model is called. |
| Were silent | A line from the page: neither the shaman nor the spirits gave an answer. No model is called. |

Hearing is free and can be done at any time that day.

After the fifth day and its night there is a last morning, and the fieldwork is over. The notebook stays open. What comes next is the ethnography.

## 4. The notebook

- **The log.** One list per day: every line said, every reply, each thing watched or looked at, each morning return, and the page's own lines (a question was carried; the day ended).
- **Evidence.** Any reply, watched passage, description or morning return can be clipped. A card holds the passage, where it came from ("Maëlle, day 2"), and a note the owner may add. A card can be thrown away.
- **The board.** A list of cards for things, people and acts, each with a name and an optional note, and a list of links between two cards, each labelled "stands for", "opposed to", "goes with" or "turns into". Evidence can be pinned to a card or a link. Removing a card removes its links.

## 5. On the page

The page gains two headings at the top: "Villager bench" (everything as before) and "Field study".

Under "Field study": choose a culture and begin, or carry on with the study under way. Then: the day and the encounters left; who can be talked to, what can be watched, what can be looked at; the open encounter; this morning's returns; "End the day"; and the notebook with its three parts. For the sealed culture the study shows its name as "the sealed culture" until the culture has been revealed on the bench.

A reply can be marked "That's wrong", as on the bench.

## 6. What the cultures gain

Each custom gains a passage of 60 to 140 words for a watcher. Each culture gains four to six things to look at, each with a description of at most 60 words. Both are the author's text, are held to the same rule as the stories (no guarded statement word for word), and say only what can be seen.

## 7. Where the rules live

A new library, `packages/study`, holds a study's state and every rule in sections 3 and 4 as functions from a state and an intention to a new state. It needs only "ask a model" and the time. It depends on the contracts and the villager library and nothing else. The page saves what it returns and draws it.

The villager library gains the morning return: one checked reply in which the villager speaks first.

## 8. Checks

- A scripted study of five days, run on a stand-in for the model with no network, that exercises every rule: encounters used up, a talk ending at twelve exchanges, a fourth question not carried, a night that stops and resumes, each kind of morning, the last morning, clipping and the board.
- Four real morning returns through the Claude login, two per culture, read by the builder and judged as in M1b. About 20 calls; 30 remain under the ceiling of 600.

## 9. Calls made by the author

1. The next piece is field days and the notebook, as proposed in the M1a design.
2. It is played on the same page and link as the bench, under a second heading.
3. A solo study is always "kept by the spirits": questions go to them at nightfall, with no wait.
4. A talk costs its encounter at the first line said, not when it is opened.
5. Watching and looking show the author's own text. No model narrates.
6. A morning return that is caught shows nothing and can be asked for again. Nothing is retried by itself.
7. A study starts from the culture as written and keeps its own answers.
8. Villagers do not yet warm to the visitor. The design names this as the first thing to cut, and it needs real runs that the remaining calls do not allow.
9. Clipping takes a whole passage, not a selection within it.
10. Only one study per culture is kept. Starting another asks first and replaces it.
