# Designs

Complete packs with their cards: the pictures, the frames and the words. The documentation site shows them and the playground offers them as starting points; both read them from here. They are not in the npm library, which holds only styles drawn in code.

| Design | Cards | Fonts to load |
|---|---|---|
| Relics | Tidekeeper, The Witness, Threshold, The Coil | Libre Caslon Condensed |
| Machines | Engine Zero, Quicksilver, Glass Garden, Still Point | Martian Mono |

`index.ts` exports them as `SETS`. `loadPictures` and `loadFonts` never fail: whatever has not arrived is left out of the print, so draw at once and print again when they settle.

In `pictures/`, `name.webp` is the art, `name-foil.webp` its mask (red metal, green holo, blue raised), and `name-shape.webp` the outline of the part that lies over the card's frame. They were modelled and rendered for foilpack in Blender and are under the same MIT licence as the code.
