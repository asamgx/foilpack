# Changelog

What changed in each version of foilpack, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Until 1.0, a change in the middle number may change behaviour or looks; a change in the last number is a fix.

The playground is a package of its own with its own version; from here on its changes are in `playground/CHANGELOG.md`.

On npm as `@asamgx/foilpack` from 0.7.8. Versions before that were local builds and were never published. 0.8.0 and 0.9.0 were tagged but not published either: what they changed first reached npm in 0.9.1.

## 0.14.0 - 2027-01-02

### Added

- `toBlob` on a card of a stage: a PNG of its front with its foil and light, on a clear background, at any width from 64 to 4096. It adds 0.6 KB gzipped to a page that uses a stage and nothing to one with only a pack or a card.

### Documentation

- A recipe for saving or sharing a card as a picture.
- The tab icon of the site is the plain logo, black on a light browser and white on a dark one.

## 0.13.3 - 2027-01-01

### Fixed

- A stage card changed twice in quick succession could keep the first change and lose the second.
- React: swapping `design.art` or `design.artMask` for another canvas, image or bitmap prints the pack again. Only a changed address or SVG text did before.

### Documentation

- The front page and the plain-Markdown pages include two more ready-made designs: Longwave, concert tickets, and Orbit, a year in review.

0.13.2 was tagged but never published; this version replaces it.

## 0.13.1 - 2026-12-31

### Documentation

- The guides as plain Markdown for language models: `/llms.txt` lists them, `/llms-full.txt` holds them all, and every guide's address also works with `.md` at its end.
- The source and pictures of the four ready-made designs, as `/designs/relics.md` and so on.
- On the front page, Eleven opens with its own walkout: the best card's flag, position and crest show before it turns over.

## 0.13.0 - 2026-12-31

### Added

- `art` in what a pack's `draw` and `pattern` receive: the design's picture for the layer being drawn, once it has loaded. A pack drawn by a function can now use `design.art` and `design.artMask`.

### Documentation

- The front page shows all four ready-made designs, the same ones as the playground, with a link to each one's code. They share one folder, `designs/`.

## 0.12.0 - 2026-12-30

### Added

- `revealAll`: shows the cards of an opened pack one at a time. Common cards come quickly; rarer ones wait face down while light grows behind them, then turn over. Every rarity's timing and light can be changed, and it can be skipped.
- `onMoment` in `revealAll` says when a card lifts, waits, turns, shows and lands, for sound and vibration.
- `glow` in a card's pose, with `glowColor` on cards and themes: a soft coloured light behind a card.
- `rarity` on a stage's card.

### Fixed

- `cardWidth` and `cardResolution` on a stage, and `fit` and `resolution` on a card, are kept within a working range, with a warning. They were used as given.

### Documentation

- The packs on the front page open with `revealAll`.
- Recipes for making rare cards an event, and for sound and vibration.

## 0.11.0 - 2026-12-30

### Added

- `halftone`, a new built-in style: pictures that break up into printed dots, four bright inks, heavy lettering. It has a light look for light pages.
- `onTap` on a card of a stage makes the whole card a button: a tap, a click, Enter or Space, on the front or the back. `label` names it for screen readers. The recipe for turning a card over no longer needs a button of your own.
- `textureDepth` on cards and themes: how deep `texture` is pressed in, 0 to 3.

### Fixed

- `mountPack` and `mountStage`: changing `aspect` or `fit` with `update` resizes the area that can be dragged and clicked, the shadow and the glow. They stayed at the first size.
- Cards of one theme with a different `texture` or `holoPattern` of their own no longer share the back of whichever was drawn first.

### Documentation

- The playground runs on the site, at https://foilpack.andrewsam.xyz/playground/.
- The front page shows what the settings of a card and a pack do.

## 0.10.2 - 2026-12-30

### Fixed

- `mountPack` and `mountStage`: a pack mounted in an element where an opened pack had been destroyed starts sealed. It used to start already open, so nothing was shown.

### Documentation

- The front page of the site opens two packs in turn, Relics and Machines, each with four cards.

## 0.10.1 - 2026-12-30

### Fixed

- The shape of a card has a range, as every other number does: `cardAspect` on a stage and `aspect` on a `Card` are kept between 0.5 and 2.4, and a value outside that is reported once in the console. Before, 0, a negative number or something that is not a number was used as it was. Below 1 a card is wider than it is tall, which works on both.
- `fan` keeps the outer cards of a wide hand inside the stage. It worked out the width of the hand as if every card stood upright, so the corners of the tilted ones could be cut off. This makes a hand that has to shrink to fit slightly smaller. `card.room` also gives the height of a card now, as `tall`.
- The built-in frames fit the shape of the card. They placed things by the card's height but sized them by its width, so on cards shorter than about 1.3 the lower words were cut off or ran into each other. Type and margins now follow whichever is tighter, and the picture and the lines of text use the full width. Cards at the default 1.4, or taller, are drawn exactly as before.

### Documentation

- A documentation site: https://foilpack.andrewsam.xyz. New guides for each framework and for troubleshooting.
- The recipe for turning a card over works both ways. A tap on a card that showed its back did nothing.

## 0.10.0 - 2026-12-30

### Added

- `shape.teethDepth`: how deep the teeth along the sealed ends cut, as a multiple of the usual depth. 0 to 2.5, default 1; 0 is a straight edge.

### Fixed

- HTML on a card no longer shows through a card lying over it. Every card's HTML sits above the canvas, so a label on a card underneath used to be drawn on top of the card covering it. The stage now cuts each card's HTML to the part no other card covers, from the cards' positions, turned and tilted cards included, and clicks follow the cut. It sets `clip-path` on the card's overlay element to do it.

  Measured with the processor slowed four times and twelve cards: no cost when only the top card carries HTML (29.5 ms of main thread a second before, 29.8 after); with HTML on all twelve, 31 before and 41 after while they sway, and 57 before and about 100 after while all twelve fly without pause, which is the worst case. The cut is redone at most fifteen times a second.

  It adds 1.5 KB gzipped to a page that uses the stage. The size budgets for the whole library are raised to match, from 38 to 39.5 KB without React and from 40 to 41.5 KB with it. A page that uses only a pack or only a card is no larger.

### Changed

- Pleats show. `creases.pleats` did almost nothing: the pleats were a fraction as strong as the creases, and the calm band under the seal flattened what was left. At the default they are now short ridges running out of each sealed end, and at 2 they are plain to see. This changes the default look of every pack that is not on the film finish, slightly, just under the top seal and above the bottom one. Measured as the average difference between neighbouring pixels in a band under the top seal: 0.30 with pleats off, and at the default 0.46 before and 5.8 now. Set `creases.pleats` to 0 for the old look.
- Fewer teeth are cut deeper and more teeth shallower, as a zigzag cut is on a real pack. Before, every count was cut to one depth, so 8 teeth made a shallow wave and 50 made needles. A pack with the default count looks as it did (26, or 17 on the film finish). Measured as a share of the pack's height: 8 teeth cut 0.011 deep before and 0.023 now; 50 teeth 0.011 before and 0.005 now.

## 0.9.1 - 2026-12-30

### Added

- The playground is on npm as a package of its own, `@asamgx/foilpack-playground`. `npx @asamgx/foilpack-playground` opens it in your browser, with nothing to clone and nothing added to your project. It is served to your own computer only. `--port` picks the port (default 5177, or a free one if that is taken) and `--no-open` leaves the browser alone. It shows the built-in styles; the two other projects' looks stay in the repository. Its version is always the version of foilpack it draws with.

0.9.0 was tagged with the playground inside this package, which doubled the download. It was never published; this version replaces it. This package has no command and no playground in it.

### Changed

- The playground greys out a setting the chosen style does not use, and says why: the style prints the whole pack itself, the piece is removed, there is no picture yet. It finds out by redrawing the pack's printing with the setting changed, so it is right for a printing of your own as well.
- The playground keeps the design in the page address. Copy the address, or press Copy link, and it opens the same design: style, page, example and every changed setting. A picture chosen from your device is left out.
- `npm run build` also builds the playground's package into `playground/site/`.

## 0.8.0 - 2026-12-29

Not published by itself. These changes are in 0.9.1.

### Changed

- Holo no longer hides what is printed under it. The rainbow is now light added on top of the print: it shows where the lamp catches the surface, dark ink blocks it, and foil shows all of it. Before, it replaced the print, so a picture under `finish: "holo"` turned into stripes and patches. Measured on a card seen straight on: a white part of a picture came out at 138 of 255 before and comes out at 225 now, against 227 with no holo.
- `finish: "holo"` on a card now means print with rainbow over it (`metal` 0.15). On a pack it is still a sheet of rainbow foil (`metal` 0.9), and looks as it did.
- `holo` given as a number no longer raises `metal` with it; it shows by itself now. This undoes a change from 0.7.5.
- The ribs on a pack's sealed ends fade into a smooth band when they would be less than about nine pixels apart, and return when there is room. On an ordinary-density screen they used to break up into irregular dashes that read as noise. Measured as the average difference between neighbouring pixels along the sealed end of a 100-pixel-wide pack: 2.3 before, 0.06 now. A large pack keeps its ribs. This applies to the film finish too.

If you set `holo` on cards and liked the old look, raise `metal` alongside it.

### Fixed

- A pack or stage never came to rest. Since 0.5.0 it re-applied its foil settings every frame in a way that marked the picture as changed, so it kept drawing about thirty times a second even with `idle` and `hint` off, or after its wrapper had dropped away. It now stops asking for frames when nothing is moving. Measured with the processor slowed four times: a still pack went from 26 ms of the main thread each second to 0.1.
- A card with no HTML on it restyled its HTML layer on every frame of its idle sway. It no longer does. A swaying card at rest went from about 35 ms of the main thread each second to about 17, in two separate measurements.

## 0.7.9 - 2026-12-29

### Fixed

- React and React DOM are optional peers. Before, installing the package for use without React, through `@asamgx/foilpack/core`, could pull React in. Reported by the WTFSIW integration.

### Added

- `docs/themes.md`: writing a theme, in seven steps from a recolour to your own card faces.
- `docs/performance.md`: what the library costs, what you control, and how to measure it on your own page.

### Changed

- GitHub checks every push and pull request in Chromium on Linux. The full run on macOS, WebKit included, is weekly and on demand, because GitHub often has no Mac free and a cancelled job marked good commits as failed.

## 0.7.8 - 2026-12-29

The first version on npm.

### Changed

- The package is `@asamgx/foilpack`: `npm install @asamgx/foilpack`, and imports come from `@asamgx/foilpack` and `@asamgx/foilpack/core`. npm does not accept the plain name `foilpack`, because it is too close to an existing package. The library, the repository and the messages it logs are still called foilpack.

### Added

- The checks also run on Linux, with WebGL drawn in software, because GitHub's macOS machines were not always available.

### Fixed

- Tests that waited a fixed time now wait for frames or for the thing itself, so they pass on a machine that draws only a few frames a second.

## 0.7.7 - 2026-12-29

Tagged, but never published: npm refused the name `foilpack` as too similar to an existing package. Nothing in the library's behaviour changed since 0.7.6; this version is documentation and repository work.

### Added

- `docs/getting-started.md`: from nothing to a pack that hands over its cards, in React and without it.
- `docs/recipes.md`: ten short answers to common needs, such as a grid that fits any screen, HTML on a card, a long deck on a phone, and what to do without WebGL.
- `AGENTS.md`, with `CLAUDE.md` pointing to it: the commands, the rules and the traps, for people working with a coding agent.
- A test that type-checks every complete example in the README and the guides. It found seven examples in the reference and the design guide that did not compile; they do now.
- The tests run on GitHub for every push to `main` and every pull request.

### Fixed

- The design guide still showed the old second colour of the default design.

## 0.7.6 - 2026-12-29

No change in behaviour. This version is about the repository being ready to be read by others.

### Added

- Doc comments on every exported name and every option that had none (114 of them), so each shows its meaning, unit and default in an editor.
- `docs/reference.md`: every component, option and behaviour, moved out of the README.
- `ROADMAP.md` and `CONTRIBUTING.md`.
- `npm install github:asamgx/foilpack` works: the package builds itself when installed from git.

### Changed

- The README is now a short front page: what it is, how to install and use it, what has and has not been tested.
- Comments in the code follow one rule: public documentation, tool directives, and a few `// why:` lines for constraints no test can catch. 418 other comments were removed. A test enforces the rule.

## 0.7.5 - 2026-12-29

Every control in the customization demo was flipped by a script, in three states (sealed, half torn, opened), and the picture compared before and after. These are what that found.

### Fixed

- The ground patterns `band`, `split` and `stripe` could not be told apart from `plain` on the default design and the Flagship style, because their second colour was almost the same as the first. The second colour is now `#39364a` (was `#1f1d28`), so the patterns show as dark graphite on black.
- `holo` given as a number did nothing visible unless `metal` was raised too. Rainbow is a kind of foil, so it now brings some metal with it.
- Changing `cardResolution` or `cardAspect` on a stage did not paint the cards again, so they stayed at the old resolution or were stretched.

### Changed

- When a whole deck is painted again (a new theme, a light or dark switch, a new resolution), each card keeps its old face on show until the new one is ready.

### Added

- `npm run playground` opens the customization demo.
- In the demo, touching a setting brings the stage to where it can be seen: tear, glow and lip-light settings hold the pack half torn, card settings open it, pack settings seal it again. Notes say where a setting cannot show, such as shadows on a dark page.

## 0.7.4 - 2026-12-29

### Added

- The customization demo (`demo/customize.html`, replacing `demo/all.html`): a control for every setting the library exposes, on one page made for a phone, with a frame-rate readout and your current settings written out as code. Five worked examples, shown running with their source, cover what needs code of your own: a ground, whole-pack printing, a card theme, card faces, and a move.

### Changed

- Changing a stage card's thickness, bend, shadow, finish, edge or corner no longer paints the card again; only what is printed on it does. While a card is painted again its old face stays on show, where before it dropped back to the card back.

### Fixed

- React: `<Stage>` did not pass on later changes to `openThreshold`, `dropOnOpen` and `label`, and `<StageCard>` did not pass on changes to `shadow`, `thickness`, `bend` and `lazy`.

## 0.7.3 - 2026-12-29

### Fixed

- On some phones (seen on a Galaxy S25 Ultra in Chrome) straight horizontal and vertical lines ran across the foil in a regular grid. The noise behind the creases took the fraction of a large product, and those chips round that differently for a cell and for "the cell next to that one", so neighbouring cells did not meet. The noise now takes its cell values from whole-number arithmetic, which is the same everywhere. The big folds stay where they were for a given seed; the fine texture between them is new. The "ice" pattern on cards is fixed the same way. A test draws the noise as such a chip would and checks for cliffs. Found and diagnosed by the WTFSIW integration.
- A fan of cards left to its own sizes is now made smaller until it fits across the stage, so a phone shows the whole hand. Sizes you give are used as they are.

### Added

- `card.room`: how much the stage shows, in the units poses use, and the width of a card. For fitting your own lay-outs.
- `StageCardHandle`: the type of a card on a stage, under a name that does not clash with the React component `StageCard`.

## 0.7.2 - 2026-12-29

All of these come from the personal site being tried on a real phone.

### Fixed

- The outline of a card flashed bright for a frame or two as the card began to turn. The light on a card's cut edge is now part of the lacquer: it uses the same bowed normal, so a lamp runs round the outline instead of lighting all of it at once, it is added as light with the same roll-off, and it scales with `coat`. With `coat: 0` there is none.
- A card that was on screen before its picture was ready showed the shared back and then popped to its face. The face now fades in over 220 ms.
- A finger moving over a card on a stage made it lean, as a mouse does, so cards tilted and caught the light during a swipe. Touch no longer makes cards lean.
- After `reset()`, the HTML of cards that had been laid out stayed where it was, over the sealed pack, and took the touches meant for tearing it. A card that is not drawn now has its HTML hidden and lets pointers through.

### Changed

- Cards on a stage are painted one at a time with a pause between them, and each card's work is split over two frames. Before, two were painted at once, back to back. Cards that are on screen go first.
- Cards are painted ahead of time in quiet moments while the pack is still sealed, so opening it finds them ready. Before, a card was painted when it was first seen. `lazy` cards still wait for `load()`.
- Pictures given as addresses start downloading as soon as a card is queued, side by side.

### Documented

- `to()` applies `order` when the move starts, which is after `delay`.

## 0.7.1 - 2026-12-29

### Fixed

- A page that imports only the pack no longer carries the card's shaders and the ticket styles, and the other way round. From the built file, a pack-only page went from 20.8 to 16.8 KB gzipped and a card-only page from 15.6 to 10.2 KB. Reported by the WTFSIW integration.

## 0.7.0 - 2026-12-29

### Added

- The look follows the page. On a light page the default pack is pearl with dark ink, and the Flagship theme's cards are light too; on a dark page they are the dark foil as before. `scheme: "dark"` or `"light"` fixes it. The page is read from the background behind the pack, or from the text colour if there is none, and read again when the page switches theme.
- A theme can carry a `light` part: what changes on a light page. Themes without one look the same everywhere.
- `pageIsLight` and `themeFor` are exported.
- An MIT licence.

### Changed

- With `theme: flagship` and no colours of your own, a pack and its cards on a light page are now light. Colours you set are never swapped, and a theme made with `defineTheme` and its own colours keeps them. Set `scheme: "dark"` for the old look.

### Fixed

- A pack or stage that React hid and showed again (`<Activity>`, which Next.js uses for a page you navigated away from) came back torn and without its button. It now comes back as it was, opened or sealed, and does not call `onOpen` a second time.
- A pack destroyed a moment after it was made, as React's StrictMode does, could make Chrome log warnings about shader programs.
- Shaders are freed once their program is built. Before, each rebuild on a kept canvas left a few behind.

## 0.6.0 - 2026-12-29

### Added

- Automated tests, run with `npm test`. Plain functions are tested in Node; everything else runs in Chromium, WebKit and an iPhone profile: opening by drag, key and call, springing shut, reduced motion, no WebGL, a lost graphics context, settings outside their limits, every built-in style, the stage's moves, PNG export, exact printed colour, and the demo pages. Size budgets for the built files are checked too.
- A card given `content` or `art` but no theme now says so once in the console. Before, they were silently not drawn.

### Changed

- `reset()` now reports `onTear(0)`, like every other way of arriving at zero. Before, a page that followed the tear through `onTear` was left at 1 after a reset.
- Lacquer on cards and packs is added as light, worked out in linear light with a roll-off. A little `coat` now gives a little sheen on any colour, where before even a low value could grey a whole dark face.
- On cards the lacquer reflects as if the card were bowed a little more than it is drawn, so a lamp crosses the face as a soft band when the card turns. Before, the whole face lit up at once, which showed as a white flash during a flip. The foil underneath is unchanged, and `bend: 0` still gives a perfectly flat reflection.

### Fixed

- Destroying a pack, card or stage whose graphics context the browser had already taken away logged an error in Safari's engine.
- A destroyed canvas now gives its drawing memory back at once instead of when the browser next collects garbage.
- The fine-control demo page had no room for the pack on a phone-width screen.

## 0.5.1 - 2026-12-29

### Fixed

- A card lying flat on another card no longer casts its own shadow, so a stack of twelve has one shadow and not twelve laid over each other. Fanned and lifted cards keep theirs.

## 0.5.0 - 2026-12-29

### Added

- Fine control for packs: `creases` (amount, size, pleats, ribs), `tear` (at, ragged, curl, seconds), `motion` (tilt, sway, float, spring), `light` (angle, exposure, lip), and `design.finish` as four numbers.
- Fine control for cards: `thickness`, `bend`, `shadow` as a strength, `tiltRange`, `light`. On a stage, the stage's `light` lights the pack and every card.
- Safe limits. Every number has a documented range; a value outside it is pulled back in and reported once. No setting can stop a pack being readable, tearable or smooth, and none adds work per frame.
- The `ticket` style, with `ticketLime` and `ticketViolet`: printed film like a cinema ticket, with poster lettering, a stub, and matching cards.
- `design.note`, a second line of small print.
- Custom `draw` functions receive the rest of the design and the seed.
- A demo page with a slider for every setting (`demo/tune.html`).

### Changed

- Creases and crimp ribs are read more softly the smaller a pack is drawn, which removes sparkle on small packs on ordinary-density screens. Full size is unchanged.

## 0.4.1 - 2026-12-29

### Fixed

- Printed colours are shown as printed. The tone curve used to bend hues, so a warm yellow came out lemon. Ink now keeps its own colour and only darkens in creases.
- A picture that fails to load was fetched again on every frame. It is now reported once and the card is drawn without it; `load()` and `update()` try again.
- Lacquer highlights no longer have hard, jagged edges on ordinary-density screens.

## 0.4.0 - 2026-12-29

### Added

- Artwork from a picture (`art`, `artMask`), a ground function (`pattern`), eight layout pieces that can each be moved or removed (`layout`), `stamp` and `lot` options, and public drawing helpers.
- Four more styles: `chrome`, `arcade`, `paper`, `playful`.
- A design guide, `docs/designing.md`.

### Changed

- New default design: one flat ink colour, one piece of stamped metal, quiet sentence-case type, and a printer's colour strip with a lot number. The Flagship card frame and back follow it.
- The opening light is one soft swell.

### Removed

- The turning light rays behind an opening pack, the radial-line artwork, the `rays` option and the "rays" holo pattern.

## 0.3.0 - 2026-12-29

### Added

- The stage: a pack and any number of cards in one canvas and one graphics context. Cards have a pose and a stacking order, move on springs, and come with ready-made moves: `stack`, `rise`, `fan`, `deal`, `pile`, `present`, `reveal`, `flip`.
- Card art loads when a card can first be seen, cards of one theme share a back, and `lazy` cards stand in as a back until loaded.
- React: `Stage` and `StageCard`. Core: `mountStage` and `createStage`.

### Changed

- The opened wrapper drops away inside the canvas instead of by moving the canvas with CSS.
- Idle sway stays at the idle frame rate when cards are present.

## 0.2.0 - 2026-12-29

First version kept in git. It already had the tearable pack, cards, themes (`flagship`, `classic`), the film finish, free rotation and shape settings, the no-WebGL fallback, reduced motion and recovery from a lost graphics context.

### Changed

- Renamed from packui to foilpack. The old name already reads as "package UI" elsewhere.

### Fixed

- A tear that was held and then released early settled on zero without a final `onTear(0)`.
- `onTear(0)` was called once on mount.
- A canvas kept by React across a remount (StrictMode) came back blank, because `destroy()` gave up its graphics context.
