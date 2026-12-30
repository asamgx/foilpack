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
- [ ] A documentation site with the playground as its front page.

## 3. Playground

The customization demo (`npm run playground`), grown into the way people design a pack.

- [x] A control for every setting, each checked by a script to change the picture.
- [x] Touching a setting brings the stage to where it shows: half torn for tear settings, opened for card settings.
- [x] The current settings written out as code.
- [x] Settings the current style ignores are greyed out, with the reason. For everything printed on the pack this is tested, not listed: the playground redraws the printing with the setting changed and greys it out if nothing differs, so it holds for your own printing too. Motion settings that cancel each other are greyed out by rule. Not covered: words on a card that a card frame does not print.
- [x] Settings kept in the page address, so a design can be sent as a link. The link holds the style, the page, the example and every changed setting. A picture chosen from the device is not in it.
- [ ] The result written out for React, for plain JavaScript and as JSON, and read back in.
- [ ] Ready-made starting points: complete designs to open and change, each a pack with its cards.
  - A creature-collecting card game, in a few rarities: plain, holo, full art.
  - Football player cards with a rating, in tiers: bronze, silver, gold, a special edition.
  - Tickets: a concert ticket, a cinema ticket, a boarding pass.
  - A year in review.
  - Film-night packs, as WTFSIW makes them. WTFSIW's own artwork is in the repository only; whether it goes into the published playground is its owner's call.
  - Lighter ones: a sticker pack, a birthday pack, a lucky draw.

  These are our own designs in the manner of each kind. None copies a real product's frames, names, logos or artwork.
- [ ] Controls for motion checked the way the others were. They only show while the pack is touched, so the script that compared pictures could not cover them.
- [x] Started with one command, `npx @asamgx/foilpack-playground`. It is a package of its own, so the library carries no playground and no command. It serves a built copy with the built-in styles only. Built matters: under the development server (`npm run playground`) each slider move blocks the page for about 85 ms, and in the built pages for none that could be measured.

## 4. Known weak spots

- [x] The `holo` finish over a picture is too loud and hides the picture.
- [x] On ordinary-density screens the crimped ends of the pack look noisy.
- [x] Pleats and teeth change so little at phone size that their settings seem to do nothing. Pleats were nearly invisible at any size: their strength was a fraction of the creases', and the calm band that keeps the small words readable sat on top of them. Teeth were always cut to one depth, so few teeth made a shallow wave. Still true: teeth are the pack's outline, so a dark pack on a dark page hides them.
- [x] A card at rest uses more of the main thread than it needs to. It now costs about half, and nothing at all with `idle` off. What is left is the cost of drawing thirty frames a second.
- [x] HTML placed on a card shows through a card lying over it, so visible HTML is best kept to the top card. Each card's HTML is now cut to the part no other card covers. Known limits: the cut lags by up to 66 ms while cards fly, is straight across a covering card's round corners, and is not redone when HTML is added to a card that is already lying still under another.
- [ ] `design.note` is only printed by the ticket theme.
- [ ] In one app, moving from 0.2 to 0.7 added 2.3 KB to a pack-only bundle where our own measurement predicted less. The difference is not explained yet.
- [ ] One test run hung once for several minutes and could not be reproduced in 36 repeats. The cause is unknown.

## 5. More reveal moments

- [ ] Drag and flick cards on the stage.
- [ ] Reveals that differ by rarity.
- [ ] Hooks for sound and for haptics.
- [ ] PNG export for a card on a stage.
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
