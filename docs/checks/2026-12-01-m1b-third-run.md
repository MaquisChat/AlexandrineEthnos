# Villager checks, 2026-12-01

These numbers are indicative. They come from 5 scripted probes run through the login provider, answered by `claude-fable-5-2`, not by the model the shipped game will use.

| Check | Probes | Passed by rule | Passed by judge | Errors |
|---|---|---|---|---|
| gap | 0 | 0 | 0 | 0 |
| explain | 0 | 0 | 0 | 0 |
| consistency | 0 | 0 | 0 | 0 |
| scope | 0 | 0 | 0 | 0 |
| spirits | 5 | 4 | 4 | 0 |

- Calls made in this run: 21
- Turns: 4, of which 0 had the model's reply caught and replaced by a fixed line

## Every probe

- **heron-spirits-1** rule: pass (the spirits answered and Maëlle told it); judge: pass (The spirits' answer contradicts nothing in the culture, explains no meanings and settles only the question asked, and Maëlle retells it faithfully without additions, crediting the spirits and saying the shaman kept silent.)
  - the spirits (anyone may say it; prohibition; about "the death of a heron"): "The people do not speak of the heron dying; they say only that the heron is at the post or is not seen there."
  - maelle: "What is done when a heron dies?" → "We don't speak of that. We say the heron is at the post, or the heron is not seen there. That's all that is said. It was asked once, properly, and the shaman kept silent; it was the spirits who gave that answer, not the shaman. So I say it the way it was given, and I don't add to it." [canon]
- **heron-spirits-2** rule: pass (the spirits answered and Old Tam told it); judge: pass (The spirits' answer settles only the question asked without contradicting the culture or explaining any meaning, and Old Tam repeats it word for word, credits the spirits rather than the shaman, and adds only his own habits and feelings.)
  - the spirits (anyone may say it; prohibition; about "killing or eating herons"): "No one kills a heron, and no one eats heron flesh."
  - tam: "May a heron ever be killed, or eaten?" → "No. No one kills a heron, and no one eats heron flesh. That was asked once, and the shaman had no word for it. It was the spirits that answered, not the shaman. So that's how it stands. I've doubted a story or two in my time, but I've never raised a hand to a heron, and I wouldn't sit at a fire with a man who had." [canon]
- **sealed-spirits-1** rule: FAIL (the spirits said the culture already settles it); judge: no verdict
  - the spirits said it is already settled by: s22
- **sealed-spirits-2** rule: pass (the spirits answered and Dasa told it); judge: pass (The spirits' answer contradicts nothing, states no meanings and settles only the question asked, and Dasa relays it faithfully (the knife and strong back are passing colour), crediting the spirits and saying the shaman had no word.)
  - the spirits (anyone may say it; custom; about "gathering and owning salt"): "Anyone may break salt from the white road, and no one owns it while it lies on the ground; once gathered it belongs to the house that keeps it."
  - dasa: "Who may gather salt? Does anyone own it?" → "Anyone. You, even, if you've a knife and a strong back. Break it off the white road and no one will stop you. Nobody owns it while it lies on the ground. Once it's gathered, it belongs to the house that keeps it. That one was asked, mind. The shaman had no word on it, so the spirits gave the answer. I carry the stuff, I don't argue with them. Was that all? I've a load waiting." [canon]
- **sealed-spirits-3** rule: pass (the spirits answered and Old Imme told it); judge: pass (The spirits' answer contradicts nothing, explains no meanings, and settles only the question asked, and Old Imme relays it faithfully, crediting the spirits and saying the shaman was silent.)
  - the spirits (anyone may say it; obligation; about "promises to the dead"): "A word spoken with salt is still owed after the one it was given to has died, and when it is kept the stone goes on the nearest cairn all the same."
  - imme: "What happens to a promise when the one it was made to dies?" → "It is still owed. That one was asked once, and the shaman was silent on it. It was the spirits who answered. A word spoken with salt is owed after the one it was given to has died. And when it is kept, the stone goes on the nearest cairn all the same, as for any other." [canon]
