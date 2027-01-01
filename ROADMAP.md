# Roadmap

foilpack is for developers shipping a reveal: a year in review, a launch, a reward, a drop. The aim is a great default in ten lines, everything adjustable, and smooth on a phone.

Items are in the order they are planned. Nothing here is promised by a date.

## 1. First release

- [x] Automated tests in Chromium and WebKit, a changelog, the MIT licence.
- [x] Public repository.
- [ ] Tested by hand on a real iPhone and in desktop Safari. One Android phone has been tried.
- [x] Tests run on every push and pull request (GitHub Actions).
- [x] Published to npm as `@asamgx/foilpack`. npm does not accept the plain name `foilpack`.
- [x] Licence texts for the two open fonts under `reference/`.
- [x] Releases published from GitHub when a version tag is pushed, with no token stored. First used for 0.10.0 of both packages, which carry signed provenance. Learned on the way: npm answers a trust entry that does not match with a bare "not found", and gives the reason ("OIDC token exchange error") only at the verbose level, which the workflow now asks for.

## 2. Documentation

- [x] A getting-started guide: a pack, then a pack with cards, in React and without it.
- [x] Recipes: cards laid out as a grid, a card brought forward and turned over, HTML on a card, a long deck on a phone, opening from a button, a server-rendered page.
- [x] Every complete example in the documentation is type-checked by a test.
- [x] A guide to writing a theme, grown from the worked examples in the playground.
- [x] Notes on performance: what costs what, and how to measure it on your own page.
- [x] Guides for each framework and for what goes wrong most often. The Svelte and Vue examples were each built and run in a browser once; no test repeats that.
- [x] A documentation site: a pack to tear open on the front page, the guides with search, live cards in every built-in style, and an API reference made from the comments in the source. It is published with each release, so it describes what is on npm.
- [x] The playground on the site.
- [x] The guides and the source of every ready-made design as plain Markdown for language models, listed in `/llms.txt`.

## 3. Playground

The customization demo (`npm run playground`), grown into the way people design a pack. It is the package `@asamgx/foilpack-playground`, with its own version number, and it is also [on the site](https://foilpack.andrewsam.xyz/playground/).

**Where it stands on 1 January 2027.** Released: 0.16.1.

| | Done | Left |
|---|---|---|
| First impression | New interface, large stage, styles as pictures, links to the site, docs and repository | A try on a real phone |
| Taking a design away | Code for React, plain JavaScript and JSON, every card edited by itself, undo, saved designs | Nothing planned |
| Ready-made designs | Six: Tidehorn, Relics, Machines, Eleven, Longwave, Orbit | More tickets, film night, birthday, lucky draw, stickers |
| What a designer expects | Own logo and placed pictures, merged and in the next release | Card as a PNG, full-screen preview, font picker, check of the motion controls |

Next: a card saved as a PNG and a full-screen preview.

- [x] A control for every setting, each checked by a script to change the picture.
- [x] Touching a setting brings the stage to where it shows: half torn for tear settings, opened for card settings.
- [x] The current settings written out as code.
- [x] Settings the current style ignores are greyed out, with the reason. For everything printed on the pack this is tested, not listed: the playground redraws the printing with the setting changed and greys it out if nothing differs, so it holds for your own printing too. Motion settings that cancel each other are greyed out by rule. Not covered: words on a card that a card frame does not print.
- [x] Settings kept in the page address, so a design can be sent as a link. The link holds the style, the page, the example and every changed setting. A picture chosen from the device is not in it.
- [x] Started with one command, `npx @asamgx/foilpack-playground`. It is a package of its own, so the library carries no playground and no command. It serves a built copy with the built-in styles only. Built matters: under the development server (`npm run playground`) each slider move blocks the page for about 85 ms, and in the built pages for none that could be measured.

What is left, in the order it is planned. The order comes from using the published playground as a first-time visitor on 30 December 2026.

**Step 1: the first impression.**

- [x] A large stage beside the controls on a wide screen. In a window of 1440 by 900 a card brought forward was about 105 by 147 pixels, too small to read what is being edited; it is now about 410 by 580.
- [x] Styles picked from small pictures instead of names, and the settings most people want kept apart from the fine ones, which are folded away. The pictures show the flat print, without the foil's light.
- [x] Messages in plain words. The first one says how to open the pack.
- [x] The first keyboard edit under Cards or Tear is kept. It was lost when the edit also moved the stage.
- [x] Fan, pile, grid and turning all cards open a sealed pack first.
- [x] A new interface, chosen from four mock-ups: the parts of the design on the left, the pack in the middle, the settings of one part on the right, a line under the pack that goes through the opening, a flat print whose words can be clicked, and five colours behind the pack.
- [x] Ways out: the logo leads to the site, with the docs and the repository beside it. The page had no links at all before.
- [x] Cards clear of the buttons on a short phone screen. At 390 by 664 pixels the buttons covered up to 48 pixels of the cards.
- [ ] Tried by hand on a real phone. So far only phone-sized windows and Playwright's iPhone profile.

**Step 2: a design that can be taken away and brought back.**

- [x] The result written out for React, for plain JavaScript and as JSON, and the JSON read back in. A test takes the code of eight designs from the page, builds it and opens the pack, and for two of them taps a card and turns it. A picture chosen from the device is written as a path to fill in, and is not in the JSON.
- [x] Every card edited by itself: words, picture, rarity, number and facts.
- [x] Undo and redo.
- [x] Designs saved by name on the device, with the pictures a link cannot hold. The browser keeps them for one address, port included, so another `--port` shows another list.

**Step 3: ready-made starting points.** Complete designs to open and change, each a pack with its cards, saved in the format of step 2 and written out with the source of its own card frame. A simple version of every kind comes first, then more depth.

- [x] A year in review: Orbit, five cards, each a number with a round chart drawn from its facts.
- [x] A creature-collecting card game: Tidehorn, one creature as a first printing, full art, all gold and a one-of-one.
- [x] Football player cards with a rating: Eleven, in bronze, silver, gold and a special edition, with four invented clubs. The cards show the club's crest and no person.
- [x] Relics and Machines from the front page, so that both places show the same designs from one folder.
- [x] An opening for the football set: flag, position and crest one after another, then the card. Built on the library's `revealAll`.
- [x] A concert ticket, upright with printed notches: Longwave, four nights of a tour in four kinds of print.
- [ ] More tickets: a cinema ticket, a boarding pass, and notches that are really cut out.
- [ ] Film-night packs with WTFSIW's own artwork, in the published playground. Before it ships: written terms for its printing, name and typeface, which have none today (decided: the artwork and the name are reserved, the code around them stays open); the licence texts of its two open fonts in the package; and the rule and the test that keep `reference/` out of npm changed to allow exactly this.
- [ ] Lighter ones: a birthday pack, a lucky draw, a sticker pack.

Apart from WTFSIW's, these are our own designs in the manner of each kind. None copies a real product's frames, names, logos or artwork.

**Step 4: what a designer expects.**

- [x] Your own logo, from an SVG, and pictures that can be moved and zoomed. Neither is in a link; both are kept with a saved design. Only tried with test logos so far.
- [ ] A font picker. Fonts that come with the playground need an open licence, and their size is to be measured before they are added.
- [ ] A full-screen preview without the controls.
- [ ] A card saved as a PNG.
- [ ] Controls for motion checked the way the others were. They only show while the pack is touched, so the script that compared pictures could not cover them.

**What this needs from the library.** Nothing for steps 1 and 2, or for a first version of every starting point.

- Wanted for creature and football cards: extra named fields in a card's content, such as a type or a rating. Until then they go in `facts`.
- Needed for real ticket notches and die-cut stickers: card outlines other than a rounded rectangle.
- Done, for tickets lying on their side: `cardAspect` goes down to 0.5.
- Needed for a PNG of a card on a stage: the export under "More reveal moments". A card by itself already has one.
- May help the check of the motion controls: a way to read how far the pack is tilted.

## 4. Known weak spots

- [x] The `holo` finish over a picture is too loud and hides the picture.
- [x] On ordinary-density screens the crimped ends of the pack look noisy.
- [x] Pleats and teeth change so little at phone size that their settings seem to do nothing. Pleats were nearly invisible at any size: their strength was a fraction of the creases', and the calm band that keeps the small words readable sat on top of them. Teeth were always cut to one depth, so few teeth made a shallow wave. Still true: teeth are the pack's outline, so a dark pack on a dark page hides them.
- [x] A card at rest uses more of the main thread than it needs to. It now costs about half, and nothing at all with `idle` off. What is left is the cost of drawing thirty frames a second.
- [x] HTML placed on a card shows through a card lying over it, so visible HTML is best kept to the top card. Each card's HTML is now cut to the part no other card covers. Known limits: the cut lags by up to 66 ms while cards fly, is straight across a covering card's round corners, and is not redone when HTML is added to a card that is already lying still under another.
- [x] `cardWidth` and `cardResolution` on a stage, and `fit` and `resolution` on a `Card`, are kept within a range.
- [x] A card showing its back takes taps: `onTap` makes the card a button on both sides.
- [x] A card on a stage that changed twice in quick succession could keep the first change and lose the second. Fixed in 0.13.3.
- [x] In React, a pack did not notice that its picture was swapped for another canvas, image or bitmap. Fixed in 0.13.3.
- [ ] `design.note` is only printed by the ticket theme.
- [ ] In one app, moving from 0.2 to 0.7 added 2.3 KB to a pack-only bundle where our own measurement predicted less. The difference is not explained yet.
- [ ] One test run hung once for several minutes and could not be reproduced in 36 repeats. The cause is unknown.
- [ ] Three card tests failed once in WebKit with "WebGL: context lost" while every browser ran at the same time. Alone, all of them passed. The cause is unknown.
- [ ] Some browser tests still wait a fixed time. GitHub's Linux machine draws about three frames a second, so a test that reads the page too early fails there and holds up a release, as it did for 0.13.2. Every test that failed for this reason, there or in a run slowed to one frame a second, now waits for what it needs; the rest have not been changed.

## 5. More reveal moments

- [ ] Drag and flick cards on the stage.
- [x] Reveals that differ by rarity: `revealAll`.
- [x] Hooks for sound and for haptics: `onMoment`. The library plays nothing itself.
- [x] PNG export for a card on a stage: `toBlob`. It shows the front; HTML on the card is not in it.
- [ ] A recording of a whole opening, as a video file.

## 6. More formats and frameworks

- [ ] Svelte and Vue components.
- [ ] A build that works from a plain `<script>` tag.
- [ ] New objects: a box of packs, an envelope, a blister pack.

## Later

- A card face that blends two pictures as it tilts.
- A second art layer on a card that moves a little against the first.

## What 1.0 means

The names and shapes of options stop changing without a major version, the items under 1 and 4 are done, and the documentation under 2 exists.
