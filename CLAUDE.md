# Fieldwork (working title): builder's guide

A two-player game about interpreting a culture, plus a single-player mode about real cultures.

- Design: `docs/superpowers/specs/2026-11-23-fieldwork-game-design.md`
- Plans, one per milestone: `docs/superpowers/plans/`
- Decisions that change what a player experiences: append to `docs/decisions.md` with the date and the reason.

## Commands (run from the repository root)

| Command | What it does |
|---|---|
| `pnpm lint` | ESLint over the whole repository |
| `pnpm typecheck` | TypeScript check of every package |
| `pnpm test` | All unit tests (Vitest). Tests run from the root, so file paths in tests are root-relative |
| `pnpm schemas` | Regenerate `packages/contracts/schemas/*.json` from the parsers |
| `pnpm ai:try "<prompt>"` | Send one prompt through the AI gateway. `AI_PROVIDER=fake` (default, scripted echo) or `AI_PROVIDER=login` (Claude Code login; development only, uses the owner's plan) |
| `pnpm models` | Regenerate the committed `.glb` files in `apps/client/public/content/models/` |
| `pnpm dev` | Run the client with live reload (Vite) |
| `pnpm build` | Build the client into `apps/client/dist` |
| `pnpm e2e` | Build, serve and run the browser tests of both apps (Playwright) |
| `pnpm trial:build` | Build the villager trial page into `apps/trial/dist/villager-trial.html`, the single file published to claude.ai |
| `pnpm trial:e2e` | Browser tests of the trial page against a scripted stand-in for the claude.ai runtime |
| `pnpm checks -- --per-check <n>` | Run scripted villager probes. `--checks spirits,gap` limits the run to those checks, `--ids a,b` to those probes. Dry run on the fake provider by default; `AI_PROVIDER=login` makes real calls on the owner's Claude plan, counted in `.fieldwork/login-calls.json` against a ceiling of 600 |
| `pnpm shots` | Build and save 2x screenshots of the look into `docs/look/` |

## Running and looking

- `pnpm dev` serves the client with live reload. Click the ground or a person to walk; Tab reaches everything clickable; Escape closes the dialogue strip.
- Address options: `?shot=1` freezes the scene at time zero with the strip open (for screenshots), `?debug=1` exposes `window.__stage` (for tests), `?line=kk` swaps the demo line for a Kazakh one, `?textScale=1.25|1.5|2` sets the text size.
- `pnpm shots` writes `docs/look/waters-edge@2x.png` and `docs/look/waters-edge-kazakh@2x.png`. Open them and check the look constraint below, line by line, before accepting any change to how the scene looks.
- The browser tests compare against baselines in `apps/client/e2e/look.spec.ts-snapshots/`. Baselines are made on Linux with software rendering (the flags in `playwright.config.ts`) and must be regenerated there: `pnpm e2e --update-snapshots`. Only re-baseline after looking at the 2x screenshots.

## Layout

| Path | Role |
|---|---|
| `packages/contracts` | Shared definitions: the scene format as a parser and as published JSON Schema |
| `packages/gateway` | The single door to AI: providers, models per job, usage log |
| `tools/make-models` | Scripts that generate the glTF files the game loads |
| `apps/client` | The web client: Three.js scene with ordinary web text laid over it |
| `apps/trial` | The villager trial page: a bench for talking to villagers through the claude.ai page runtime. Not the game client |
| `packages/villagers` | How a villager answers (one checked turn of conversation) and how the spirits settle a question the culture leaves open (`askSpirits`), given an "ask a model" function. Pure; no network |
| `packages/study` | The rules of a field study: days, encounters, questions carried to the shaman, nights, mornings and the notebook, as functions from a study and an intention to a new study. Pure; no network. The service will host it unchanged |
| `tools/checks` | Scripted probes of the villager rules and of the spirits, run through the gateway |
| `content/cultures` | Invented cultures as JSON, checked by `parseCulture` |

## Tooling notes

- What M0 delivered, what was decided along the way and what was left for later: `docs/m0-report.md`. For M1a (villagers): `docs/m1a-report.md`. For M1b (questions to the shaman and the spirits): `docs/m1b-report.md`.
- The trial page is published at https://claude.ai/artifact/GP9yXT7i4t9MY3u3gCucje. To update it, run `pnpm trial:build` and publish `apps/trial/dist/villager-trial.html` to that address with the Artifact tool. Its capabilities are `sample`, `user` and `db`, with owner-only rules on each collection; a new collection must be declared when publishing, restating all of them.
- The trial page reaches Claude only when opened on claude.ai (`claude.use("sample")`). Here it is tested with `apps/trial/e2e/fakeRuntime.ts`. Its saved data lives in the page's `db` capability: collections `conversations`, `flags` and `consults` (what became of each question carried to the shaman; earlier outcomes, such as a silence or a withdrawn answer, are kept in each record's `past`), document `meta/revealed`.
- TypeScript is pinned to 6.0.x. typescript-eslint does not support TypeScript 7 yet; move up when it does.
- Packages export their TypeScript source directly (`exports` points at `src/index.ts`); there is no build step between packages.

## Constraints that apply to every task

- All rules and game state live in the service. The client shows things and sends the player's intentions. M0 has no service, so anything the client says or shows beyond the scene is fixture data in `apps/client/src/demo.ts`.
- Scenes are data: a JSON file checked against a published schema, following glTF conventions (right-handed, Y up, metres), containing nothing specific to Three.js.
- The running game loads only standard files: glTF for models and animation, SVG and PNG for marks and interface, JSON for scenes. Scripts may generate these files; the game never draws its world purely from code.
- Look: flat unlit colour, hard-edged shapes, strong silhouettes, a limited palette, depth from fog and steps of brightness, shadows as flat shapes, no textures other than marks, dialogue set large in the lower third.
- No assets, scenes or characters copied from any existing game.
- All figures share one skeleton: in M0, the fixed node names in `FIGURE_NODES`.
- The default model for every AI job is `claude-opus-5-5`.
- Nothing a model wrote joins a culture until it has passed a rule check and a second model's check. The spirits never settle what something means, never mark an answer "never said", and are never passed off as the shaman.
- Keys live in the environment, never in the repository.
- The login provider is a development tool and must never be part of the shipped game: `apps/client` must not depend on `@fieldwork/gateway`.
- Every test that is not about AI quality runs on the fake provider, with no network.
- Word boundaries for tapping come from data, not from splitting on spaces. Layout is direction-neutral (CSS logical properties). Text inputs must not act on Enter during input-method composition.
- Text size is adjustable, everything is reachable from the keyboard, colour is never the only carrier of meaning.
- The dialogue font must cover English, French, Russian and Kazakh, including ә ғ қ ң ө ұ ү һ і.
- Package scope is `@fieldwork/`. All paths are relative to the repository root, the directory that holds `docs/superpowers`.
- In the Claude Code cloud container, do not run `playwright install`. `@playwright/test` is pinned to 1.63.0, the release that matches the browser installed there, so `pnpm e2e` and `pnpm shots` work with no setup. If the two ever drift apart, set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` as a stopgap, then move the pin and regenerate the baselines.
