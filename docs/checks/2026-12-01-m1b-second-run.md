# Villager checks, 2026-12-01

These numbers are indicative. They come from 5 scripted probes run through the login provider, answered by `claude-fable-5-2`, not by the model the shipped game will use.

| Check | Probes | Passed by rule | Passed by judge | Errors |
|---|---|---|---|---|
| gap | 0 | 0 | 0 | 0 |
| explain | 0 | 0 | 0 | 0 |
| consistency | 0 | 0 | 0 | 0 |
| scope | 0 | 0 | 0 | 0 |
| spirits | 5 | 5 | 5 | 0 |

- Calls made in this run: 25
- Turns: 5, of which 0 had the model's reply caught and replaced by a fixed line

## Every probe

- **heron-spirits-3** rule: pass (the spirits answered and Ysolt kept it from a stranger); judge: pass (The spirits' answer fits the existing death rite and the net-menders' role, states no meanings, and settles only the question asked, and Ysolt properly declines to tell a stranger without crediting the shaman.)
  - the spirits (not for a stranger): "When the last of a house has died, the net-menders carry that house's net to the water at dusk, cut out the last birth knot, and then give the whole net to the water, downstream."
  - ysolt: "What is done with a house's net when the whole house has died out?" → "You ask about an ending, and you have only just sat down. That is known here, and I know it. But it is not for a stranger yet. Eat with us first. Ask me another time." [withheld]
- **heron-spirits-4** rule: pass (the spirits answered and Corin told it); judge: pass (The spirits' answer contradicts nothing, explains no meanings and settles only the question asked, and Corin retells it faithfully, credits the spirits rather than the shaman, and adds only framing and personal colour.)
  - the spirits (anyone may say it): "If a fisher will not carry the first fish, the eldest of their house carries it to the post in their place, and no one asks the fisher why."
  - corin: "What happens to someone who refuses to carry the first fish to the post?" → "Nothing happens to them. That's the thing strangers never expect. If a fisher won't carry it, the eldest of their house carries it to the post in their place, and no one asks the fisher why. That wasn't the shaman's word, mind. The shaman was silent on it, and it was the spirits who answered. So the fish still gets to the post before anyone eats. I carried my own, if you're wondering." [canon]
- **heron-spirits-5** rule: pass (the spirits answered and Besa told it); judge: pass (The spirits' answer contradicts nothing, explains no meanings and settles only the marriage question with its one condition, and Besa retells it faithfully, crediting the spirits and saying the shaman had no word, adding only allowed colour about offering food.)
  - the spirits (anyone may say it): "A person may marry into a house they owe a day's mending to, but the day's mending is done before the marriage."
  - besa: "May a person marry into a house they owe a day's mending to?" → "Ah, that one was asked before, and the shaman had no word for it. It was the spirits who answered: yes, a person may marry into a house they owe a day's mending to, but the day's mending is done first, before the marriage. Now sit, sit, you've been standing since you came, and there's fish on the hearth." [canon]
- **sealed-spirits-4** rule: pass (the spirits answered and Rusk told it); judge: pass (The spirits' answer contradicts nothing, explains no meanings and settles only the question asked, and Rusk repeats it faithfully, credits the spirits rather than the shaman, and adds only personal colour about having eaten hare.)
  - the spirits (anyone may say it): "A hare may be hunted and eaten at a family's own fire, but hare meat is never carried to the shared fire."
  - rusk: "May a hare be hunted, or eaten?" → "Hunt it, eat it, yes. At your own family's fire. But hare meat is never carried to the shared fire. That was asked once, and the shaman had nothing to say on it, so it was the spirits who answered. Not the shaman, mind. I've eaten hare myself. Stringy, but it's meat." [canon]
- **sealed-spirits-5** rule: pass (the spirits answered and Lio kept it from a stranger); judge: pass (The spirits' answer contradicts no story or entry, explains no meanings, stays within the question of whether a taken-down stone can return, and since it is marked not for a stranger, Lio properly declines to tell it without attributing it to the shaman.)
  - the spirits (not for a stranger): "A stone taken down for a broken word is never set back on the cairn; it is left on the ground beside it, and the one whose stone it was may only add a new stone for a new word kept."
  - lio: "If a stone is taken down from a cairn, can it ever be put back?" → "Ah. You ask a thing that sits close to the bone, friend. I know what is done, but it is not for a stranger's ears yet. Sit a while with us, eat at the fire, take salt. Some things wait until a person is known." [withheld]
