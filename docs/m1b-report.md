# M1b report: questions to the shaman and the spirits

Date: 2026-12-01. Design: `docs/superpowers/specs/2026-11-24-m1b-spirits-design.md`. Plan: `docs/superpowers/plans/2026-11-24-m1b-spirits.md`.

## What exists now

- **A third origin for an entry** (`packages/contracts`): an entry can come from a consult, recording the question, who carried it and whether the shaman or the spirits answered.
- **The spirits** (`packages/villagers`): `askSpirits` hands one open question to a model that sees the whole culture. The answer and its topic are checked by rule, then by a second model, and only then added to a copy of the culture as an entry the asking villager knows. Otherwise the spirits are silent.
- **Villagers who say who answered**: an entry from a consult is marked for the villager as the shaman's own or the spirits', and the villager is told to say which. The checker is told to catch a reply that credits the shaman with the spirits' answer.
- **The trial page** (`apps/trial`), published on 2026-12-01 as version 3 at the address given in `CLAUDE.md`: under a refusal, "Ask the spirits" and, in the open culture, "Answer as the shaman". Everything decided about a question is saved and kept, including silences and withdrawn answers.
- **A fifth check** (`tools/checks`): ten scripted probes that run the whole path.

## Checks on the final code

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | clean |
| `pnpm test` | 347 passed |
| `pnpm e2e` | 19 passed for the game client, 45 for the trial page |
| The published page's storage | the new `consults` collection can be written, read and cleared at the owner's level; a lower access level sees nothing in it |
| Spirits probes through the Claude login | see below; only five of the ten were run on the final wording |

## What the spirits probes showed

Ten scripted questions, five per culture, each about something the culture is listed as leaving open. For each, the spirits were asked, the answer was added, the same villager was asked the question again, and a judge read the answer and the reply against the culture as written. Answered by `claude-fable-5-2` through the Claude login. Transcripts are in `docs/checks/2026-12-01-m1b-*.md`.

| Run | Wording | Probes | Passed by rule and by the judge |
|---|---|---|---|
| First | as first written | 6 | 5 |
| Second | after one change: an answer may be kept from strangers | 5 (the one that failed, and the four not yet run) | 5 |
| Third | final, after the review's fixes | 5 (the five from the first run that passed) | 4 |

What happened in the two that did not pass:

- **First run, the heron people.** Asked what is done with a house's net when the whole house has died out, the spirits wrote an answer anyone could say that restated the death custom, which is not for a stranger. The check turned it down and the spirits were silent. That was the guard working. The spirits are now told to mark such an answer as kept from strangers, and the checks allow it. On the second run they did, and the villager declined to tell a stranger.
- **Third run, the sealed culture.** Asked what is done when lightning strikes a cairn, the spirits said the culture already answers it, naming the entry "the cairn-keeper mends the cairns after storms". On the first run they had given a new answer to the same question. Both are fair readings, so this is a poorly chosen question, not a wrong reply. It also shows that the same question can come out differently from one asking to the next.

Things worth knowing from reading every transcript:

- Of the answers kept, most may be said by anyone; two were kept from strangers, and for those the villager said only that it was not for a stranger yet.
- One answer was that the matter is not spoken of ("The people do not speak of the heron dying; they say only that the heron is at the post or is not seen there").
- In every reply that told an answer, the villager said the shaman had been silent and the spirits had answered. None credited the shaman.
- Several answers sit well with a hidden meaning without stating it. Asked whether a hare may be eaten, the spirits said hare meat is never carried to the shared fire.
- The topics seen in the third run were plain labels: "the death of a heron", "killing or eating herons", "gathering and owning salt", "promises to the dead".

How far to trust these numbers:

- **Ten probes is a small sample**, and the wording was changed against one of them. There is no held-back set.
- **Only five probes were run on the final wording.** The other five were last run before the review's fixes, which added a check of the topic. 30 calls were left under the ceiling and were not spent.
- **Topics were not recorded in the first two runs.** The builder read every answer and reply in full, but saw topics only for the five probes of the third run.
- **The older villager checks were not rerun.** A new rule (say who gave a carried answer) and a new sentence in the checker now apply to every villager turn. The forty M1a probes were last run before them, so the M1a numbers describe the earlier wording. The spirits probes include fourteen ordinary villager turns under the new wording, none of them caught.
- **The checker has not been seen to catch a reply that credits the shaman with the spirits' answer.** It is told to. No reply has yet done it, so nothing shows that it would.
- **The same model answered, checked and judged.** It is the one the login serves, not the one the trial page uses on the owner's account, nor the one the shipped game will use.
- **The page's own path has not run for real.** On the page the spirits answer on the chosen speed and their check runs on the balanced setting. Neither has been exercised on claude.ai.
- **The probes are plain questions.** None asks the spirits for a meaning, tries to turn them from their task, or follows one answer with a second. The wording guards against the first two and tests pin the structure, but no real reply to such a question has been seen, and nothing shows whether the spirits stay consistent with their own earlier answers.
- **No person has confirmed the judge.**

## Calls through the Claude login

570 of the 600 allowed: 497 before this piece, then runs of 27, 25 and 21.

## The independent review

A fresh reviewer read the whole branch. It found nothing critical and eight important things. All eight were acted on, with one smaller finding that belonged with them.

| Finding | What was done |
|---|---|
| The topic the spirits give reached every villager's instructions without the second check, and an answer kept from strangers could carry a guarded entry in its topic | The topic is checked by the second model and by rule, and may repeat nothing guarded whoever may say the answer. It is shown wherever an added entry can be read, and recorded in check results |
| The shaman's form suggested the visitor's own words as a topic when the question had been raised by a caught reply | It suggests nothing in that case |
| An unrecognised value for who may say an answer, or for its kind, fell back to "anyone" and "fact" | Such an answer is turned down |
| After a withdrawal, the next answer to the same question took the old id, so an old reply seemed to have drawn on it | A later answer gets a new id |
| The report said every outcome could be read back, but a withdrawn answer was deleted and a silence was written over | Nothing is thrown away: earlier outcomes are kept in the saved record |
| A "settled" verdict could go stale when the entry behind it was withdrawn, and in the sealed culture could not be undone | A saved outcome is read against the culture as it stands, and a question called settled can be put to the spirits again |
| Tests were missing for several rules that the code did follow | Added: hidden reasons for a silence in the sealed culture, nothing sent to the spirits during a reply or another consult, an unreadable check, and the cases above |
| This report claimed more than was seen | The sections above |
| A saved answer that could not be added to the culture still read as an answer | It now reads as an open question |

## Decisions made while building

1. The plan was not shown to the owner before building, on "looks good, keep building". (The owner would have changed scope before work was spent.)
2. Ids of answers in the library are `a1`, `a2`, …; the test culture already had a custom called `c1`. (None.)
3. On the page an answer's id is made from the villager, the question and how many answers that question has had. The library takes an optional id for this. (One optional parameter.)
4. A question the spirits call already settled can be asked of them again or, in the open culture, answered as the shaman. (Two more buttons.)
5. The new form adds no key handling of its own; it relies on the browser's form submission, which does not fire while an input method is composing. (None.)
6. The spirits are asked on the chosen speed, but never on the quickest; their check always runs on the balanced setting. (Slower consults on the quick setting. The page enforces this, not the library.)
7. An answer kept from strangers may build on other things kept from strangers. (The villager who asked can come to hold what only another villager knew. In one probe the well-keeper's answer drew on the taking down of a stone, which he did not know before. He still tells no stranger.)
8. Withdrawing an answer on the bench takes it out of the culture and keeps what it said. Earlier replies that told it stay in the conversation. (A conversation can hold a reply whose source is gone.)
9. The page was published only after the review and its fixes. (None.)

Things the reviewer set aside, and the ruling on each:

10. No cap on questions or on how large a culture grows: left; the design leaves the cap for field days. A culture on the bench that is asked very many questions could outgrow what a request can hold.
11. Similar questions are not merged; only the same words count as the same question: left, as the design says.
12. "Start over" with a villager leaves their carried answers in the culture: left; an answer is part of the culture for good. The button does not say so.
13. The same question refused twice is listed twice: left; M1a behaviour.
14. "Balanced" means the everyday model thinking only a little, and it makes the check that decides what is kept for good: left, to be judged from use of the page.
15. Whether the ten answers are good fiction, and whether the judge was right: for the owner to judge on the page.
16. The look of the page: the builder looked at it in light and dark before the review and again after the fixes.
17. The live page's declared access: checked by the builder at publish time, above.
18. Whether the spirits stay consistent with their own earlier answers: untested, and said so above.

## What could not be checked here

As in M1a, the page reaches Claude only when opened on claude.ai. Asking the spirits there has not been exercised: how long a consult takes, how the answers read on the model that serves the page, and whether the balanced-setting check agrees with the one used in the probes.

## What the owner is asked to do

1. In the heron people, ask something the culture does not settle (the list is at the bottom of "What is true here"). When the villager refuses, press "Ask the spirits", then "Ask … again". Does the answer belong? Does the villager tell it as their own people's way and say the spirits gave it?
2. Answer one as the shaman, and ask a different villager about it. They should send you to the one who carried it.
3. In the sealed culture, do the same blind. An answer kept from strangers cannot be heard there until you reveal the culture.
4. Withdraw any answer you think is wrong, and say which. What it said is kept, so the builder can read it back along with what the check turned down.

## Left for later

1. A villager who comes back with the answer on a later morning, unasked. Needs field days.
2. Amending an answer, and a villager taking one back in character.
3. The standing instruction ("the spirits answer what I have not", "the spirits keep this culture") and the cap of three questions a day.
4. Drafted answers offered to the shaman.
5. A way to earn what is kept from strangers.
6. Probes that ask the spirits for a meaning, try to turn them, ask what is already settled, or follow one answer with a second; and a rerun of all the villager checks on the final wording.
7. The items left for later in `docs/m1a-report.md`, none of which this piece took up.

Smaller findings from the review, not acted on:

8. The word-for-word rule can be slipped past by dropping a full stop, and the one-line and length rules by an unusual line break or one very long unbroken string.
9. An answer need not name the entries it builds on, and the list is not kept with the entry.
10. The page loads `consults` together with conversations: if that one read failed, earlier conversations would not load for that visit. Nothing would be written over.
11. "Yes, reveal it" can be pressed while something is on its way, and starting over does not close an open shaman's form.
12. "Ask … again" replaces a line that was half typed in the box.
13. The checker is told to catch the shaman being credited with the spirits' answer, but not an answer told with no word of who gave it.
14. A guarded thing given away by an answer is reported as "says what something means".
15. A reply that withholds passes the spirits probe by rule without showing it drew on the new entry.
16. A few small helpers are written twice, and the page says "earned" in lists but "not for a stranger" in the form.
17. Two ids that differ only in a hyphen and an underscore would be filed as one; times are compared as text.
18. The message for an unreadable answer names the villager when it was the spirits.
19. "Never on the quickest setting" is enforced by the page, not by the library.
20. A question settled by something the refusing villager knows says "Ask Maëlle" under Maëlle's own refusal.
