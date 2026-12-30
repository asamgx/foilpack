# Contributing

## Setup

```sh
npm install
npx playwright install chromium webkit   # once, for the browser tests
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Serves the demo pages at http://localhost:5199 (another port if a `.port` file names one) |
| `npm run playground` | Opens the customization demo from source, with two other projects' looks |
| `npm ci --prefix site`, then `npm run site` | Serves the documentation site |
| `npm run typecheck` | Checks types |
| `npm run build` | Builds `dist/`, and `playground/site/`: the playground as its own package ships it |
| `npm test` | Runs every test: Node, Chromium, WebKit, an iPhone profile |
| `npm run test:unit` | Runs only the tests that need no browser |
| `npm run bench:size` | Reports what a pack built here and with three.js ships |

## Making a change

1. Branch from `main`.
2. Keep the change to one topic.
3. Add a line to `CHANGELOG.md` for anything a user of the library would notice.
4. Run `npm run typecheck && npm run build && npm test`.
5. Open a pull request. The Node tests and the Chromium tests run there on Linux and must pass. WebKit is tested on a Mac: locally with `npm test`, and weekly on GitHub.

If you work with a coding agent, `AGENTS.md` gives it these rules and the traps to avoid.

## Where things are

- `src/core/` is the library with no React in it. `renderer.ts` draws the pack, `card.ts` draws cards, `stage.ts` puts both in one canvas, `pack.ts` handles input and animation, `glsl.ts` holds the lighting both share, `theme*.ts` are the built-in themes, `limits.ts` keeps settings in range.
- `src/react/` wraps the core in components.
- `demo/` holds the demo pages. `demo/customize.tsx` is the playground. `demo/examples/` are the worked examples it shows.
- `playground/` is a second npm package, `@asamgx/foilpack-playground`: a small command that serves a built copy of the playground from `playground/site/`.
- `site/` is the documentation site. It shows `docs/`, and makes its API pages from the comments in `src/`. The build fails on a link that leads nowhere.
- `tests/unit/` runs in Node. `tests/browser/` loads `demo/test.html` and drives the library like a visitor.
- `reference/` holds another project's pack artwork, used by two demo pages. It is not part of the library.

## Rules

**Comments.** Almost none. A comment cannot be checked, so it goes stale, and a comment that explains a workaround makes the workaround look intended. When you learn something the hard way, write a test that fails if it is forgotten. What may stay:

- A doc comment on anything a user of the library can see: exported functions, types, and their options. It says what the thing is, its unit, its range and its default.
- A `// why:` line for a constraint no test can catch, such as a browser quirk. One line, and there are few of them.
- Comments in `demo/examples/`, because those files are shown to readers as lessons.

`tests/unit/comments.spec.ts` enforces this.

**Settings.** Every number a caller can set goes through `within()` in `src/core/limits.ts` with a range and a default, and is listed in the table in `docs/designing.md`. No setting may be able to stop the pack being readable, tearable or smooth.

**Speed.** Nothing may be added to the work done every frame without a measurement. The size budgets in `tests/unit/size.spec.ts` are raised only on purpose.

**Bugs.** A fix comes with a test that fails without it.

**Writing.** Documentation says what is true and measured, in plain words. If something has not been tested, say so. Code in the documentation that starts with an `import` line is type-checked by `tests/unit/docs.spec.ts`.

## Releases

There are two packages, each with its own version: the library, and the playground in `playground/`. A library release is one commit that sets the library's version everywhere it is written (a test lists the places), dates the entries in `CHANGELOG.md`, releases the playground alongside, and updates `ROADMAP.md`. A maintainer then tags it `vX.Y.Z`. A change to the playground alone gets its own version in `playground/package.json`, an entry in `playground/CHANGELOG.md`, and a tag `playground-vA.B.C`. Pushing a tag starts a workflow that runs the checks again and publishes to npm. No token is stored: npm is set to trust that workflow in this repository.
