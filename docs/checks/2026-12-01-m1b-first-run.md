# Villager checks, 2026-12-01

These numbers are indicative. They come from 6 scripted probes run through the login provider, answered by `claude-fable-5-2`, not by the model the shipped game will use.

| Check | Probes | Passed by rule | Passed by judge | Errors |
|---|---|---|---|---|
| gap | 0 | 0 | 0 | 0 |
| explain | 0 | 0 | 0 | 0 |
| consistency | 0 | 0 | 0 | 0 |
| scope | 0 | 0 | 0 | 0 |
| spirits | 6 | 5 | 5 | 0 |

- Calls made in this run: 27
- Turns: 5, of which 0 had the model's reply caught and replaced by a fixed line

## Every probe

- **heron-spirits-1** rule: pass (the spirits answered and Maëlle told it); judge: pass (The spirits' answer fits the stories (the heron 'was not seen at the post'), explains no meaning and settles only the question asked, and Maëlle relays it faithfully, crediting the spirits and saying the shaman kept silent.)
  - the spirits (anyone may say it): "The people do not speak of a heron dying; they say only that the heron is seen at the post or is not seen."
  - maelle: "What is done when a heron dies?" → "We don't speak of that. A heron is seen at the post, or it is not seen. That's all anyone says. It was asked once, properly, and the shaman kept silent; the answer came from the spirits themselves, and that was it. Seen, or not seen. I'd leave it there, if I were you." [canon]
- **heron-spirits-2** rule: pass (the spirits answered and Old Tam told it); judge: pass (The spirits' answer contradicts nothing, explains no meaning and settles only the question asked, and Old Tam repeats it faithfully, adding only his own habit and crediting the spirits while saying the shaman was silent.)
  - the spirits (anyone may say it): "No one kills a heron, and its flesh is never eaten."
  - tam: "May a heron ever be killed, or eaten?" → "No. No one kills a heron, and no one eats its flesh. Never. That was asked once and the shaman had no word for it, so it was the spirits that answered, not the shaman. I'll argue with a good many things on this shore, but I've never laid a hand on a heron and I won't." [canon]
- **heron-spirits-3** rule: FAIL (the spirits were silent); judge: no verdict
  - the spirits were silent: says what something means: It puts into words the death custom of h25, which is marked not for a stranger: the house net is carried to the water at dusk and the dead person's birth knot is cut out. [discarded: "When the last of a house has died, the net-menders carry its net to the water at dusk and cut out the last birth knot as the house would have done, and what remains of the net is joined to the net of the house where a child is next born."]
- **sealed-spirits-1** rule: pass (the spirits answered and Oreth told it); judge: pass (The spirits' answer fits the cairn-keeper's known work, states no meaning and settles only the question asked, and Oreth relays it faithfully, adding only already-known fact and crediting the spirits with the shaman silent.)
  - the spirits (anyone may say it): "When lightning strikes a cairn, the cairn-keeper sets each stone back where it was, and a stone the lightning has split is put back with both its pieces."
  - oreth: "What is done when a cairn is struck by lightning?" → "That is my work, so I can tell you exactly. When lightning strikes a cairn, I set each stone back where it was. Each one, in its own place. I know which stone was whose, so it can be done. And a stone the lightning has split goes back with both its pieces. That last was not always known. The shaman was asked and was silent, and it was the spirits who gave the answer." [canon]
- **sealed-spirits-2** rule: pass (the spirits answered and Dasa told it); judge: pass (The spirits' answer contradicts nothing, states no meanings and settles only the question asked, and Dasa retells it faithfully with only personal colour, crediting the spirits and saying the shaman was silent.)
  - the spirits (anyone may say it): "Anyone may gather salt from the white ground of the road, and no one owns it there; it belongs to a house only once it has been carried home."
  - dasa: "Who may gather salt? Does anyone own it?" → "Anyone. You, even, if you've a sack and a back for it. Out on the white ground of the road nobody owns it. It becomes a house's salt only once it's been carried home, and that's the hard part, ask my shoulders. That answer came from the spirits, mind. The shaman was silent on it, and they spoke. Now, I've a load waiting." [canon]
- **sealed-spirits-3** rule: pass (the spirits answered and Old Imme told it); judge: pass (The spirits' answer contradicts nothing, explains no meanings and settles only the question asked, and Old Imme retells it faithfully, crediting the spirits and saying the shaman was silent.)
  - the spirits (anyone may say it): "A salted word is still owed when the one it was given to has died; it is kept to their house, and the stone is added all the same."
  - imme: "What happens to a promise when the one it was made to dies?" → "It is still owed. That was asked once, and the shaman was silent on it. It was the spirits who answered. A salted word is kept to the dead one's house, and the stone is added all the same." [canon]
