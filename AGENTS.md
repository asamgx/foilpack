# AGENTS.md

How to work in this repository. Written for coding agents; it is also the shortest orientation for a person. `CONTRIBUTING.md` says the same in prose.

## What this is

foilpack is a browser library: a foil card pack people tear open, and the cards that come out. On npm it is `@asamgx/foilpack`, because npm does not accept the plain name. TypeScript, WebGL 2, no runtime dependencies. `src/core/` is the library, `src/react/` wraps it in components.

## Commands

```sh
npm install                               # also builds dist/
npx playwright install chromium webkit    # once, for the browser tests
npm run typecheck
npm run build                             # dist/ and playground/site/
npm test                                  # everything
npm run test:unit                         # no browser, a few seconds
npm run dev                               # demo pages on http://localhost:5199
npm run playground                        # the customization demo, from source
npm ci --prefix site && npm run site      # the documentation site
node playground/bin/foilpack-playground.mjs   # the playground as its package ships it
```

Before you say something is done: `npm run typecheck && npm run build && npm test`.

## Things that will trip you

- **Build before testing sizes.** The browser tests load the source, but `tests/unit/size.spec.ts` reads `dist/` and `tests/unit/playground.spec.ts` reads `playground/site/`. A stale build gives wrong results.
- **The browser tests need the demo server on port 5199.** Playwright starts it, or reuses one that is already running, whatever folder it was started from. So two checkouts on one machine must not share a port: put a number in a file named `.port` in the second one (ignored by git), and its server, its tests and `npm run dev` all use that instead. `FOILPACK_PORT` does the same for one command.
- **Tests do not judge looks.** After a change to anything drawn, open the page and look. `demo/test.html` puts the library on `window.F` for quick experiments.
- **The library's version is in three places:** `package.json`, `package-lock.json` and `VERSION` in `src/core/index.ts`. `npm install --package-lock-only` brings the lock file into line. The playground has its own version, in `playground/package.json` and the newest entry of `playground/CHANGELOG.md`, which must also name the library's version. Tests check all of it.
- **Shader text** is written as ``const NAME = () => /* glsl */ `...`;``. The build shrinks what it finds in that exact form, and the function keeps unused shaders out of other people's bundles.
- **No function call or object spread at the top of a module to build an export.** Bundlers cannot drop it. `tests/unit/size.spec.ts` catches this.
- **`reference/site-look/` is private and ignored by git.** Never commit it. The demo works without it.
- **Nothing under `reference/` may reach npm.** The playground is published as its own package, so anything that imports from `reference/` belongs in `demo/extra-looks.ts`, which the packaged build swaps for an empty file. `tests/unit/playground.spec.ts` checks the result.

## Rules

Each of these is enforced by a test where one is named.

1. **Comments: almost none.** Allowed: a doc comment on anything exported and on its options; tool directives; a one-line `// why:` for a constraint no test can catch; anything in `demo/examples/`. When you learn something the hard way, write a test, not a comment. Enforced by `tests/unit/comments.spec.ts`.
2. **Everything exported is documented.** A doc comment says what the thing is, its unit, its range and its default. Same test.
3. **Every number a caller can set has a range.** It goes through `within()` in `src/core/limits.ts`, gets a row in the table in `docs/designing.md`, and a control in `demo/customize.tsx`. No setting may stop the pack being readable, tearable or smooth.
4. **No runtime dependencies, and no growth by accident.** Budgets are in `tests/unit/size.spec.ts`. Raise one only on purpose and say so in the changelog.
5. **Nothing new in the per-frame path without a measurement.** Say what you measured and how.
6. **A bug fix comes with a test that fails without it.**
7. **Code in the documentation compiles.** Any fenced block in `README.md` or `docs/` that starts with an `import` line is type-checked by `tests/unit/docs.spec.ts`.
8. **Documentation states what is true and measured, in plain words.** If something has not been tested, say so. No claims without a number or a test behind them.
9. **Accessibility is not optional.** The pack is a button with a name, opens by keyboard, honours reduced motion, and still opens without WebGL. Tests cover each; keep them passing.

## Workflow

1. Branch from `main`. Do not commit to `main` directly.
2. Keep a change to one topic.
3. Add a line to `CHANGELOG.md` for anything a user of the library would notice.
4. Open a pull request. The check must pass. It runs the Node tests and the Chromium tests on Linux, where WebGL is drawn in software at a few frames a second, so a test must wait for frames or for the thing itself and never for a fixed time.

Commit messages: a subject in the imperative, under 72 characters, then a body that says what changed for a user of the library and why.

## Two agents, two packages

The library and the playground may be worked on by different agents at the same time. Then:

- **Each works in its own checkout** (a git worktree is enough), with its own `.port`. Two agents switching branches in one folder undo each other's work.
- **The playground's agent owns** `demo/` (except `demo/test.html` and `demo/test.ts`, which the library's tests load), `playground/`, `tests/browser/demos.spec.ts`, `tests/unit/address.spec.ts` and `tests/unit/playground.spec.ts`. It releases the playground with `playground-vA.B.C` tags.
- **The library's agent owns** `src/`, `docs/`, the other tests, `CHANGELOG.md`, `ROADMAP.md`, the workflows and this file. It releases the library with `vX.Y.Z` tags.
- **Neither edits the other's files.** When the playground needs something from the library, or the library gains a setting that needs a control, say so to the other agent and let it make the change. The one exception is below.
- **A library release also releases the playground**, in the same commit, because the playground carries a copy of the library. The library's agent makes that commit: it raises the playground's version and adds its changelog entry (`Draws with foilpack X.Y.Z.`), then tells the playground's agent, which pulls `main` before going on.
- **Both rebase or merge `main` often.** The pull request check is the same for both.

## Releasing

Maintainers only. There are two packages with their own version numbers: the library, and the playground in `playground/`.

**The library.** In one commit:

1. Set the version in `package.json` and `src/core/index.ts`, then run `npm install --package-lock-only`.
2. Move the entries in `CHANGELOG.md` under a heading for that version, with the date.
3. Release the playground in the same commit (below): it carries a copy of the library, so a new library means a new playground.
4. Tick what is done in `ROADMAP.md` and add what was learned.
5. `npm run typecheck && npm run build && npm test` on a Mac. GitHub checks every push in Chromium on Linux only; the WebKit and iPhone-profile tests are yours to run before a release.

After it is merged, tag it `vX.Y.Z` and push the tag.

**The playground.** Set the version in `playground/package.json`, and give `playground/CHANGELOG.md` a dated entry for it whose first line is `Draws with foilpack X.Y.Z.` When only the playground changed, tag that commit `playground-vA.B.C` and push the tag. When the library is released too, the library's tag publishes both.

**The site.** A library tag also publishes the documentation site, through `.github/workflows/site.yml`, so it always describes what is on npm. For a correction between releases, run that workflow by hand from `main`, if nothing unreleased is described there yet.

**What a tag does.** It starts `.github/workflows/publish.yml`, which runs the checks again and publishes to npm: `vX.Y.Z` the library and then the playground, `playground-vA.B.C` the playground alone. It holds no token: npm trusts this repository's workflow by name, so do not rename the file. It refuses a tag that does not match the version it is for, a tag not on `main`, and a library tag while the playground's changelog has no entry for its version. Run again after a failure, it skips a package that is already published.

## Where things are

| Path | What |
|---|---|
| `src/core/renderer.ts` | Draws the pack |
| `src/core/card.ts` | Draws cards; the standalone card |
| `src/core/stage.ts` | A pack and cards in one canvas; card moves |
| `src/core/cover.ts` | Works out which part of a card's HTML other cards cover |
| `src/core/pack.ts` | Input, animation and state of the pack |
| `src/core/glsl.ts` | Lighting and noise shared by pack and cards |
| `src/core/art.ts` | The built-in pack artwork |
| `src/core/theme*.ts` | The built-in themes |
| `src/core/scheme.ts` | Light and dark looks |
| `src/core/limits.ts` | Keeps settings in range |
| `src/core/types.ts` | Every pack option, documented |
| `src/react/` | `Pack`, `Card`, `Stage`, `StageCard` |
| `demo/customize.tsx` | The playground |
| `demo/examples/` | Worked examples shown in the playground |
| `demo/extra-looks.ts` | Other projects' looks, left out of the packaged playground |
| `playground/` | The package `@asamgx/foilpack-playground`: a command that serves the built playground |
| `tests/unit/` | Run in Node |
| `tests/browser/` | Drive the library in Chromium and WebKit |
| `docs/` | Guides and the reference |
| `designs/` | Complete packs with their cards, pictures and fonts, in one list that the site and the playground both show. Not in the library's package |
| `site/` | The documentation site (VitePress), a private package of its own. `prepare.mjs` copies `docs/`, the changelog and the roadmap into it and makes the API pages from doc comments, so edit those, never `site/content/` |
| `reference/` | Another project's artwork, used by two demo pages |
