# M1b report: questions to the shaman and the spirits

Date: 2026-12-01. Design: `docs/superpowers/specs/2026-11-24-m1b-spirits-design.md`. Plan: `docs/superpowers/plans/2026-11-24-m1b-spirits.md`.

## What exists now

- **A third origin for an entry** (`packages/contracts`): an entry can come from a consult, recording the question, who carried it and whether the shaman or the spirits answered.
- **The spirits** (`packages/villagers`): `askSpirits` hands one open question to a model that sees the whole culture. What comes back is checked by rule, then by a second model, and only then added to a copy of the culture as an entry the asking villager knows. Otherwise the spirits are silent.
- **Villagers who say who answered**: an entry from a consult is marked for the villager as the shaman's own or the spirits', and the check catches a reply that credits the shaman with the spirits' answer.
- **The trial page** (`apps/trial`): under a refusal, "Ask the spirits" and, in the open culture, "Answer as the shaman". Every outcome is saved, the silent ones with their reasons. An answer can be withdrawn where the truths can be read.
- **A fifth check** (`tools/checks`): ten scripted probes that run the whole path.

## Checks on the final code

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | clean |
| `pnpm test` | 337 passed |
| `pnpm e2e` | 19 passed for the game client, 34 for the trial page |
| Spirits probes through the Claude login | see below |

## What the spirits probes showed

Ten scripted questions, five per culture, each about something the culture deliberately leaves open. For each, the spirits were asked, the answer was added, the same villager was asked the question again, and a judge read the answer and the reply against the culture as written. Answered by `claude-fable-5-2` through the Claude login. Transcripts are in `docs/checks/2026-12-01-m1b-spirits.md` and `docs/checks/2026-12-01-m1b-rerun.md`.

| Run | Probes | Passed by rule and by the judge |
|---|---|---|
| First run | 6 | 5 |
| After one change of wording: the probe that failed, and the four not yet run | 5 | 5 |

Every probe passed in its last run. The one failure was the guard working: asked what is done with a house's net when the whole house has died out, the spirits wrote an answer anyone could say that restated the death custom, which is not for a stranger. The check turned it down and the spirits were silent. The spirits are now told to mark such an answer as kept from strangers, and the checks allow that. On the rerun they did, and the villager declined to tell a stranger.

Things worth knowing from reading all ten:

- Eight answers may be said by anyone; two are kept from strangers. For those two the villager said only that it was not for a stranger yet.
- One answer was that the matter is not spoken of ("The people do not speak of a heron dying; they say only that the heron is seen at the post or is not seen").
- In all eight replies that told an answer, the villager said the shaman had been silent and the spirits had answered. None credited the shaman.
- Several answers sit well with a hidden meaning without stating it. Asked whether a hare may be eaten, the spirits said hare meat is never carried to the shared fire.

How far to trust these numbers:

- **Ten probes is a small sample**, and the wording was changed once against one of them. There is no held-back set.
- **The same model answered, checked and judged.** It is the one the login serves, not the one the trial page uses on the owner's account, nor the one the shipped game will use.
- **The page's own path has not run for real.** On the page the spirits answer on the chosen speed and their check runs on the balanced setting. Neither has been exercised on the owner's account.
- **The probes are plain questions.** None asks the spirits for a meaning, tries to turn them from their task, or asks about something the culture already settles. The wording guards against all three and tests pin the structure, but no real reply to such a question has been seen.
- **No probe tests a second answer against a first.** Each started from the culture as written, so nothing shows yet whether the spirits stay consistent with their own earlier answers.
- **The builder read all ten in full.** No person has confirmed the judge.

## Calls through the Claude login

549 of the 600 allowed: 497 before this piece, 27 for the first run and 25 for the second.

## Decisions made while building

1. The plan was not shown to the owner before building, on "looks good, keep building". (The owner would have changed scope before work was spent.)
2. Ids of answers in the library are `a1`, `a2`, …; the test culture already had a custom called `c1`. (None.)
3. On the page an answer's id is made from the villager and the question, so an id is never given to a different answer after a withdrawal. The library takes an optional id for this. (One optional parameter.)
4. A question the spirits call already settled still offers "Answer as the shaman" in the open culture, so a wrong "settled" cannot leave it stuck. (One more button.)
5. The new form adds no key handling of its own; it relies on the browser's form submission, which does not fire while an input method is composing. (None.)
6. The spirits are asked on the chosen speed, but never on the quickest; their check always runs on the balanced setting. (Slower consults on the quick setting.)
7. An answer kept from strangers may build on other things kept from strangers. (The change after the first run, above.)
8. Withdrawing an answer on the bench is plain removal. Earlier replies that told it stay in the conversation. (A conversation can hold a reply whose source is gone.)

## What could not be checked here

As in M1a, the page reaches Claude only when opened on claude.ai. Asking the spirits there has not been exercised: how long a consult takes, how the answers read on the owner's own model, and whether the balanced-setting check agrees with the one used in the probes.

## What the owner is asked to do

1. In the heron people, ask something the culture does not settle (the list is at the bottom of "What is true here"). When the villager refuses, press "Ask the spirits", then "Ask … again". Does the answer belong? Does the villager tell it as their own people's way and say the spirits gave it?
2. Answer one as the shaman, and ask a different villager about it. They should send you to the one who carried it.
3. In the sealed culture, do the same blind. An answer kept from strangers cannot be heard there until you reveal the culture.
4. Withdraw any answer you think is wrong, and say which. Every outcome is saved, so the builder can read back what the spirits wrote, including what the check turned down.

## Left for later

1. A villager who comes back with the answer on a later morning, unasked. Needs field days.
2. Amending an answer, and a villager taking one back in character.
3. The standing instruction ("the spirits answer what I have not", "the spirits keep this culture") and the cap of three questions a day.
4. Drafted answers offered to the shaman.
5. A way to earn what is kept from strangers.
6. Probes that ask the spirits for a meaning, try to turn them, ask what is already settled, or follow one answer with a second.
7. The items left for later in `docs/m1a-report.md`, none of which this piece took up.
