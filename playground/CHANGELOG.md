# Changelog

What changed in each version of the foilpack playground, newest first. The playground has its own version number. Each entry says which version of foilpack it draws with.

## Unreleased

Draws with foilpack 0.10.0.

### Changed

- On a wide screen the stage fills the window's height, with the controls beside it, and the pack is shown at the library's own size. A card you tap comes forward large enough to read, on phones too.
- Styles are picked from small pictures of their packs.
- Layout, foil, tear, shape, motion, light, moves and the code examples are together under Fine control, which starts closed and says how many of its settings are changed.
- The cardAspect control goes from 0.5 to 2.4, so cards can be wider than they are tall.
- Messages say what happened in plain words instead of naming callbacks.

### Fixed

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
