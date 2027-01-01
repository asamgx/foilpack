# Changelog

What changed in each version of the foilpack playground, newest first. The playground has its own version number. Each entry says which version of foilpack it draws with.

## 0.17.1 - 2027-01-02

Draws with foilpack 0.14.0. Nothing else changed.

## 0.17.0 - 2027-01-02

Draws with foilpack 0.13.3.

### Added

- Your own logo on the pack, from an SVG file. It is read on your device and kept with a saved design; a link does not carry it.
- Your own pictures can be moved and zoomed, on the pack and on each card. The code names a file for each picture, to be saved from the playground and put beside it.

## 0.16.1 - 2027-01-01

Draws with foilpack 0.13.3.

### Added

- Longwave, a fifth ready-made design: upright concert tickets with a stub, a barcode and wave patterns drawn in code. The rarity picks the inks, from plain paper to rainbow foil.
- Orbit, a sixth ready-made design: a year in review in five cards. Each is one number with a round chart drawn from the facts on the card, so your own numbers change the picture. The numbers that come with it are made up.
- A card's number and its facts can be typed in, for every style whose words can be changed.
- Ways out of the playground: the logo leads to foilpack's site, with links to the docs and the repository beside it. On a phone the symbol is at the top left and the links are at the end of the bottom bar.

### Fixed

- On a short phone screen the buttons covered the bottom of the cards in a fan, a wide fan or a grid. The cards now stay above them.

0.16.0 was prepared but never published; this version replaces it.

## 0.15.0 - 2026-12-31

Draws with foilpack 0.13.1.

### Added

- An opening for Eleven: common cards come quickly, a gold one waits with light behind it, and for the special edition the flag, the position and the crest show one after another before the card turns over. A tap skips it, and "Get the code" writes it out.
- "When the pack opens", under Motion: fan the cards out, show them one at a time with the library's `revealAll`, or play the design's own opening. "Play the opening" seals the pack and opens it again.
- "Copy for an AI", next to "Copy the code": the code with what an AI assistant needs to know to use it, the pictures and font it needs, and where the guides are.

## 0.14.0 - 2026-12-31

Draws with foilpack 0.13.0.

### Added

- Relics and Machines, the packs from foilpack's front page, as ready-made designs. "Get the code" gives their whole source and links to their pictures.

### Changed

- The package holds the pictures of all four designs and one more font, Martian Mono, with its open licence. It is 960 KB to download, up from 430 KB. The page loads a design's card pictures when you pick it.

## 0.13.0 - 2026-12-30

Draws with foilpack 0.12.0.

### Added

- Ready-made designs, starting with Tidehorn: one creature in four printings, with its own pack. A card's rarity picks its printing, its words and pictures can be changed, and the code comes with the source of its card frames and links to its two pictures.
- Eleven, a second ready-made design: football cards with a rating, a position and six stats. The rarity picks bronze, silver, gold or the special edition, and the card's text picks one of four clubs.

### Changed

- A first visit opens on Tidehorn instead of Flagship. Links and saved designs made before open as they did.
- The playground carries foilpack's logo.
- The package holds one more font, Saira Condensed, with its open licence.

## 0.12.2 - 2026-12-30

Draws with foilpack 0.11.0.

## 0.12.1 - 2026-12-30

Draws with foilpack 0.10.2.

## 0.12.0 - 2026-12-30

Draws with foilpack 0.10.1.

### Added

- The code runs as copied, for React or as plain JavaScript: with its imports, every card with its words and picture, what happens when the pack opens and a card is tapped, and the source of any example it uses. A picture chosen from your device is written as a path for you to fill in.
- A design can be saved as a file and opened again, or copied and pasted.
- Undo and redo, with buttons and with the usual keys. One drag of a slider or one burst of typing is one step. The last 200 steps are kept until the page is closed.
- Designs can be saved by name, with pictures chosen from your device. They are kept in your browser for the playground's address, port included, so `--port` with another number shows another list.

### Fixed

- A card that shows its back can be tapped to turn it again. Before, only its front could be tapped.

## 0.11.0 - 2026-12-30

Draws with foilpack 0.10.1.

### Added

- Every card can be edited by itself: its name, the line above it, its text, its rarity and its picture. The cards are listed with small pictures of them.
- The flat print is shown beside the words of the pack, and a click on a word goes to its field. Styles that print the whole pack themselves have no words to click.
- A line under the pack goes through the opening: sealed, torn as far as you drag it, cards out, one card.
- Five colours to put behind the pack: slate blue, clay rose, moss, white and black.

### Changed

- A new layout. The parts of the design are listed on the left, the pack is in the middle, and the settings of the chosen part are on the right. On a narrow screen the settings are under the pack and the parts are a row at the bottom. Less common settings are folded away inside the part they belong to.
- The playground opens on slate blue instead of a dark page. Links made before still open: a light page becomes white, a dark one slate blue, and the words of the first card stay on the first card.
- The pack is shown at the library's own size, and a card you tap comes forward large enough to read, on phones too.
- Styles are picked from small pictures of their packs, and materials from samples.
- The interface is set in Instrument Sans, which comes with the package (29 KB, SIL Open Font License, text included).
- The cardAspect control goes from 0.5 to 2.4, so cards can be wider than they are tall.
- Messages say what happened in plain words instead of naming callbacks.

### Fixed

- The code no longer holds the `open` value the playground uses to show the tear.
- The first keyboard edit under Cards or Tear was lost when it also moved the stage.
- Fan, Wide fan, Pile, Grid and Turn all open a sealed pack first, instead of laying the cards out in front of it.

## 0.10.0 - 2026-12-30

Draws with foilpack 0.10.0.

### Added

- A control for `shape.teethDepth`, and a note beside the teeth controls that a dark pack on a dark page hides its teeth.

### Changed

- The playground has its own version number from here on. Up to 0.9.1 it carried foilpack's.

## 0.9.1 - 2026-12-30

Draws with foilpack 0.9.1.

First release as a package of its own, run with `npx @asamgx/foilpack-playground`.

- A control for every setting of the pack, the cards and the moves, with the built-in styles.
- A setting the chosen style does not use is greyed out, with the reason.
- The page address holds the design, so a copied link opens it again.
- Your settings written out as code to copy.
