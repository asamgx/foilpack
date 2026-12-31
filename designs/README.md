# Designs

Complete packs with their cards: the pictures, the frames and the words. The website's front page and the playground show every design listed here. They are not in the npm library, which holds only styles drawn in code.

| Design | Cards | Pictures |
|---|---|---|
| Tidehorn | One creature in four printings | One, with its foil mask |
| Relics | Tidekeeper, The Witness, Threshold, The Coil | Four, with their foil masks |
| Machines | Engine Zero, Quicksilver, Glass Garden, Still Point | Four, with their foil masks |
| Eleven | Four football players from four invented clubs | None; it is drawn in code |
| Longwave | Four concert tickets for an invented band | None; it is drawn in code |
| Orbit | A year in five numbers, each with a chart drawn from its facts | None; it is drawn in code |

To use one, open it in the [playground](https://foilpack.andrewsam.xyz/playground/) and press "Get the code". That gives you everything here as one file, with links to its pictures.

## What is in a design

- `theme.ts` draws the pack and the front and back of a card. It imports only from `@asamgx/foilpack`, so that it can be copied out whole. It exports one theme, named after its folder, and may export an opening for its pack, such as `walkout` in Eleven.
- `index.ts` holds the words, the cards and the list of pictures.
- `name.webp` is a picture, and `name-foil.webp` is its mask: red metal, green holo, blue raised.
- `fonts/` has the web fonts the designs use and their licences.

## Adding one

Make a folder with those files and add it to the list in `index.ts`. The website and the playground pick it up from there.

The pictures were modelled and rendered for foilpack in Blender and are under the same MIT licence as the code. The fonts are under the SIL Open Font License.
