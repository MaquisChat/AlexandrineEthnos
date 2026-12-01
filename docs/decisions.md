# Decisions

Choices that change what a player experiences, or that a later builder would otherwise have to rediscover. Newest last.

## 2026-11-23: Scene cross-reference rules live in the parser, not in the JSON Schema

The published `scene.schema.json` checks the shape of a scene. It cannot express rules that link one part of a scene to another (unique ids within a list; walk edges, `walk.start` and hotspot `walkNode` naming existing nodes; `fog.near` less than `fog.far`). Those rules are enforced by `parseScene` in `@fieldwork/contracts` and are listed in the schema's description. A client in another engine must implement them itself.

## 2026-11-23: The login provider switches the command line's tools off

`LoginProvider` runs `claude -p --output-format json --system-prompt <ours> --tools "" --strict-mcp-config`, from a neutral directory. Measured on this date: with only `--system-prompt`, one call carried about 39,800 tokens of built-in instructions; with tools and connectors off, about 2,800. The requested model is not passed, so the login serves its own model (`claude-fable-5-2` in the test) and the response reports which. `maxTokens` cannot be set through the command line and is ignored by this provider. The provider is for development only and draws on the owner's Claude plan.

## 2026-11-23: The scene sits in a fixed 16:9 frame, and text is sized from the frame

The scene is drawn in a 16:9 frame as large as the window allows, on a dark surround, like looking into a lit model-theatre box. Interface text is sized as a share of the frame's width (CSS `cqi` units, with a pixel floor) and multiplied by the player's text-size setting, so the picture is composed the same at every window size. At a 1280-pixel frame the spoken line is 25.6px.

Two side effects. Browser zoom and the browser's own default font size barely change the text, so the in-game A−/A+ control is the way to change text size. On a portrait phone the game is a narrow band across the screen with small text; nothing is cut off, but the game is designed for a desktop window.

## 2026-11-23: Two bundled typefaces

Speech is set in Noto Serif and controls and labels in Noto Sans, both shipped with the game in the Latin, Latin Extended, Cyrillic and Cyrillic Extended subsets. This covers English, French, Russian and Kazakh, and makes the game look the same on every machine, which the screenshot comparison depends on. Both are under the SIL Open Font License.

## 2026-11-23: The interface wears the scene's palette

The dialogue strip and controls take their colours from the scene's palette through CSS variables (`--c-structure`, `--c-mark`, `--c-accent`), so a culture's palette colours its interface as well as its village.

## 2026-11-23: Figures are jointed, rigid parts with their own flat shadow

A figure is rigid parts on the fixed joints in `FIGURE_NODES`, animated by turning the joints, with no skinning. Each figure file carries a flat round shadow under its feet. Fixed shadows of the set (the post) are part of the set file.

## 2026-11-23: First composition of "the water's edge"

After looking at renders: the walking path runs from x = -4.6 to 4.8 so the figure stays inside the frame; the camera looks slightly down (look-at height 0.95 m) so feet stand clear of the dialogue strip; the ground extends towards the viewer so the lower third is dark behind the text.

## 2026-11-23: The owner approved the look

Shown `docs/look/waters-edge@2x.png` and `docs/look/waters-edge-kazakh@2x.png` and asked "is this the look?", the owner answered: "yes that's the look". This is the reference for later scenes: flat unlit colour, fog-stepped ranks of cut-outs, jointed silhouette figures with one accent band, the mark as the only texture, and speech set large in a dark strip across the lower third.

## 2026-11-24: A scene that cannot be fully loaded is not shown at all

If the scene file, a model or a mark cannot be loaded, the player sees one message naming the file ("Could not load content/marks/heron.svg."), and nothing of the scene stays running behind it. For a scene file that is not valid the message also lists what is wrong. Marks are treated like models, not as optional decoration, because they carry the culture's symbols and a scene missing one would mislead. The full error is written to the browser console.

## 2026-11-24: Playwright is pinned to the cloud container's browser

`@playwright/test` is pinned to exactly 1.63.0, the release whose Chromium (build 1243) is installed in the Claude Code cloud container. The screenshot baselines are made with that browser, and CI installs the same build, so the comparison is between like and like. When the container's browser changes, move the pin and regenerate the baselines together.

## 2026-11-24: How a villager's reply is decided (M1a)

A villager's reply is shown only after two checks: one by rule against the culture file, one by a faster model. A reply that fails is discarded and one of that villager's fixed lines is shown. If the failure is telling something guarded (an earned entry, a hidden meaning), the withholding line is shown, even if the reply also invented something, because the culture does hold an answer. A redirect must name what to ask about and someone who knows it.

## 2026-11-24: Wording tuned against real replies (M1a)

Two rounds, each after a run through the Claude login.

1. The checker flagged villagers for mentioning the shaman and for naming one another. It is now told who lives in the village and that saying "that is for the shaman" is always allowed. Each villager gained a pronoun, because villagers were guessing one another's.
2. A villager settled an open question by reasoning from a saying. The answer rules now say a saying or custom tells you what it says and no more, and the checker counts a conclusion the sources do not state as unsupported. The checker is also given each cited entry's topic, after it rejected a correct reply for a detail that came from the topic. The judge used in the checks is told the same always-allowed things.

Two test questions were replaced because the culture file itself answered them (where salt comes from; who mends the cairns).

## 2026-11-24: Changes after the independent review (M1a)

- Everything the model writes that a player could come to see is checked, not only the reply: the question for the shaman and anything newly improvised about the villager's own life. A new personal fact is no longer treated as a source for itself.
- A verdict from the checker that is missing a list is unreadable, and a finding that is not plain text still counts as a finding. The check must never read as clean by accident.
- A guarded statement repeated word for word is caught by rule, with no model involved.
- Villagers are told neither to confirm nor to deny a visitor's guess about a meaning. The checker sees the last two exchanges so it can tell what a bare "yes" agrees to, and the visitor's line and the reply reach it as marked data.
- Both cultures were repaired so that telling a story cannot tell what an entry marks as earned or never said. In the heron people, the story of the knot no longer glosses the debt or describes what is done at a death; that Ket's mother stood in the water is now told openly, and what stays earned is that the eldest living would have to do the same. In the sealed culture, what Sefa did is told openly, and the story of the brothers no longer ends by saying what a kept grievance is.
- The trial page never writes over saved conversations it could not read, and nothing can be sent until loading has finished.

## 2026-11-24: Colour is allowed (M1a, third tuning round)

After the review's fixes the checker discarded five good replies in fifty for harmless phrasing: that a custom "has always been done", that something stood "before I was born", "that is all there is to it", and the name of a story. A discarded reply is replaced by a refusal, so an elder was refusing ordinary questions. The checker is now told that such colour is always allowed and that only something new about the people (a practice, belief, rule, person, event or meaning) is unsupported. It is also given the names of the stories a reply drew on.

## 2026-12-01: Questions to the shaman and the spirits (M1b)

When a villager refuses to invent an answer, the question can now be answered. On the trial page the owner hands it to the spirits or, in the open culture, answers it as the shaman.

- An answer joins the culture, marked as the shaman's or the spirits'. Only the villager who asked knows it. The others know what it is about and send a visitor to that villager.
- The spirits never settle what something means. Asked for a meaning, they give no answer. They never mark an answer "never said".
- The spirits may say that the people disagree, or that a matter is not spoken of. Either is recorded like any other answer.
- If the culture already answers the question, the spirits say so and add nothing. The page names who can be asked.
- A spirit answer is kept only after a rule check and a second model's check. If either fails, the spirits are silent, nothing is added, and nothing is tried again by itself.
- The words "The shaman was silent. The spirits spoke." are the page's, not a model's. The villager is also told to say who gave the answer, and a reply that credits the shaman with the spirits' answer is caught by the check.
- Hearing an answer is the visitor's own question asked again, as an ordinary checked turn. A villager coming back on a later morning is left for field days.
- On the bench an answer can be withdrawn. That simply removes it; nobody takes it back in character.

Changed after the first run through the Claude login: an answer may itself be kept from strangers, and such an answer may build on other things kept from strangers. Before, the check turned down an answer about what is done when a house dies out because it touched the death custom, which is not for a stranger. A visitor is then told only that the answer is not for them yet. On the trial page there is no way to earn it; in the sealed culture it can be read only after the reveal.

## 2026-12-01: Changes after the independent review (M1b)

- The few words that say what a spirit answer is about are told to every villager, so they are now checked like the answer itself, by rule and by the second model, and may repeat nothing guarded whoever may say the answer. They are shown wherever an added entry can be read.
- If the spirits say who may say an answer, or what kind of entry it is, in words the record does not use, the answer is turned down. Before, it was saved as something anyone may say.
- Nothing decided about a question is thrown away. A silence that is followed by an answer, and an answer that is withdrawn, stay in the saved record.
- A later answer to a question is a new entry under a new id, so an old reply never appears to have drawn on it.
- A saved outcome is read against the culture as it stands: a withdrawn answer, or a "settled" whose entries are gone, leaves the question open. A question the spirits call settled can be put to them again, in both cultures.
- When the owner answers as the shaman, the form no longer suggests the visitor's own words as what the answer is about.
