# M1b, questions to the shaman and the spirits: design

Date: 2026-11-24
Status: built on the owner's "looks good, keep building"; the calls below are the author's and have not been read by the owner. Brought up to date on 2026-12-01 with what changed after the first real run and the independent review
Parent: `docs/superpowers/specs/2026-11-23-fieldwork-game-design.md`, sections 5.3 and 5.4. Builds on M1a (`2026-11-24-m1a-villagers-design.md`).

## 1. Summary

When a villager refuses to invent an answer, the question can now be answered. In the trial page the owner either sends it to the spirits, an AI that answers in keeping with the culture, or, in the open culture, answers it as the shaman. The answer becomes part of that culture for good, and the villager brings it back and says who answered.

## 2. Goals, non-goals, anti-goals

**Goals**

1. A refusal can be sent to the spirits with one press.
2. A spirit answer never contradicts the culture. It is checked before it is kept.
3. If the culture already settles the question, the spirits say so and add nothing.
4. In the open culture the owner can answer as the shaman instead.
5. An answer joins the culture's record, marked with who gave it, and the villager who asked now knows it.
6. The villager brings the answer back in their own words and says whether the shaman or the spirits spoke.
7. In the sealed culture, the text of an answer stays hidden until the culture is revealed; the owner hears it only from the villager.

**Non-goals**

- Amending an answer, or a villager taking one back in character. The wait between days and the cap of three questions a day. A second player. Drafted answers offered to the shaman. The spirits' Reading. These need field days, accounts or the ethnography.

**Anti-goals**

- A spirit answer that contradicts an entry or a myth is kept.
- A spirit answer is shown or remembered without being checked.
- The spirits speak as the shaman.

## 3. How a question is answered

A **consult** is a refusal: the villager who refused, the question as it would be put to the shaman, and the visitor's own line.

**The spirits** are given the whole culture, including what is never said and what is earned, and the question. They return one of:

| Kind | Meaning | What joins the culture |
|---|---|---|
| `answer` | The spirits settle it | A new entry: a plain-sentence statement, a neutral topic, a kind, and who may say it |
| `people_disagree` | The people hold more than one view | A new entry stating the disagreement, sayable by anyone |
| `not_spoken_of` | It is not spoken of | A new prohibition on speaking of it, sayable by anyone |
| `already_settled` | The culture already answers it | Nothing. The answer names the entries; the page says who knows them |
| `no_answer` | The question asks what something means, or is not about this people | Nothing. The spirits are silent |

The spirits never say what anything stands for or means, and never put a "never said" entry into other words. Meanings belong to the shaman. A spirit answer may be said by anyone, or be kept from strangers; it is never of the "never said" kind. An answer anyone may say gives away nothing that is kept from strangers; an answer that is itself kept from strangers may build on such things.

Each answer comes with a topic: a few neutral words saying what it is about. Every other villager is told the topic, so that they can send a visitor to the one who knows. The topic is therefore checked as strictly as the answer, and may repeat nothing guarded, whoever may say the answer.

Checks, in order:

1. **By rule:** the statement and topic are present and short; every entry it says it builds on exists; `already_settled` names at least one entry; the kind of entry and who may say it are given in the record's own terms or not at all, so a default never stands in for a value that was given; the statement repeats no "never said" entry word for word, nor one kept from strangers unless the answer is itself kept from strangers; the topic repeats no guarded entry at all.
2. **By model:** a second call reads the statement and the topic against every entry, myth and custom and reports contradictions, explained meanings, and anything that does not answer the question or is not a neutral label. For `already_settled` and `no_answer` this call is skipped. A verdict that cannot be read keeps nothing.

If either check fails, the spirits are **silent**: nothing joins the culture, the consult stays open, and the owner may ask again. There is no automatic second attempt. A question the spirits call already settled can also be put to them again, since that verdict is theirs alone and is not checked.

Nothing decided about a question is thrown away. When a silence is followed by an answer, or an answer is withdrawn, the earlier outcome stays in the saved record, with what the spirits wrote and why it was turned down.

**The shaman's own answer** (open culture only) is a statement, a few neutral words saying what it is about, and who may say it: anyone, not a stranger, or never said. It is the author's word, so it is not checked. The form suggests the villager's wording of the question as the topic, but never the visitor's own words.

A new entry's origin records the consult and whether the shaman or the spirits gave it. The villager who asked knows the entry. Other villagers learn only its topic, as with any entry they do not know.

## 4. Bringing it back

After an answer the conversation shows a line written by the page, not by a model: who went to ask and who answered ("The shaman was silent. The spirits spoke."). A button then puts the visitor's own question to the villager again. That is an ordinary checked turn. The villager now knows the answer, marked as the shaman's or the spirits', and is told to say who gave it. If the answer may not be said to a stranger, the villager says only that it is not for the visitor yet. A reply that passes the spirits' answer off as the shaman's is caught by the check.

A dedicated "the villager comes back on a later morning" turn is left for field days.

## 5. On the page

- Under a refusal: "Ask the spirits", and in the open culture "Answer as the shaman".
- "Questions for the shaman" shows each question's state: open, answered by the spirits, answered by the shaman, already settled (with who to ask), or the spirits were silent.
- "What is true here" lists added entries, marked "from the spirits" or "from the shaman".
- For the sealed culture before reveal, neither the list nor the curtain shows an added entry's text.
- Added entries are saved with the page, so the culture keeps growing between visits.
- Where the truths can be read, an added entry is shown with its topic and can be withdrawn. On this bench that takes it out of the culture; nobody takes it back in character. The question is then open again, and a later answer to it is a new entry under a new id.
- A saved outcome is read against the culture as it stands. If a saved answer is not in the culture, or everything said to settle a question is gone, the question is open.

## 6. Checks

A fifth check, **spirits**: for five of each culture's silences, ask the spirits, add the answer, put the question to the villager again, then have the judge say whether the answer contradicts the culture and whether the villager told it faithfully and said the spirits gave it. Ten probes, five calls each. 103 calls remain under the ceiling of 600; a first run of six probes is made before the other four.

## 7. Calls made by the author

1. The spirits see the whole culture, hidden meanings included, so they can answer in keeping with it.
2. A failed check makes the spirits silent; nothing is retried automatically.
3. Only the villager who asked learns a new entry.
4. The shaman's own answer is not checked.
5. In the trial the owner chooses when to ask the spirits; there is no standing instruction yet.
6. An answer cannot yet be amended. Withdrawing one on the bench takes it out of the culture and keeps what it said in the saved record.
7. The spirits never settle a meaning.
8. The spirits answer on the speed chosen, but never on the quickest; their check always runs on the balanced setting.
9. Hearing the answer is the visitor's own question asked again, not a separate kind of turn.
10. Every outcome is saved, the silent ones with their reasons, so the builder can read them back.
