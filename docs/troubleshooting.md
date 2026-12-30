# Troubleshooting

What goes wrong most often, and why. The library reports its own problems in the browser console, once each, so look there first.

## Nothing shows, or the pack is tiny

The element has no size. The pack fills the element it is given, which keeps a shape of 4 to 5 unless you set a height. In a flex row, or inside something that shrinks to fit, that element has no width either. Give it a width or a height in CSS.

## A picture does not appear

It comes from another domain that does not allow its use. A picture drawn through WebGL must be served with an `Access-Control-Allow-Origin` header that names your site or `*`. The console says that the art failed to load. Serve the picture from your own domain, or add the header where it is hosted.

## The words or the picture of a card are not drawn

`content` and `art` are laid out by a theme's frame. Pass a `theme` to the card or to its stage, such as `flagship`, or draw the whole face yourself with `front`. The console says this too.

A frame may also leave out a field. `playful`, for example, does not print `text`. The [table of styles](#which-style-prints-what) below lists them.

### Which style prints what

| Style | `kicker` | `number` | `rarity` | `facts` | `text` | `logo` on the front |
|---|---|---|---|---|---|---|
| `flagship` | yes | yes | word | yes | yes | no |
| `classic` | yes | yes | word and marks | yes | yes | yes |
| `chrome` | yes | yes | word | yes | no | yes |
| `arcade` | yes | yes | marks | yes | no | yes |
| `paper` | yes | yes | word | yes | yes | yes |
| `playful` | yes | yes | marks | yes | no | yes |
| `halftone` | yes | yes | marks | yes | yes | yes |
| `ticket` | yes | yes | marks | yes | yes | no |

Every style prints `title`.

## "Too many active WebGL contexts"

Each `Pack` and each `Card` has a canvas of its own, and a browser allows a limited number of them on a page (Chromium warns past 16) before it takes the oldest away. To show many cards, put them on one `Stage`: it draws the pack and all its cards in one canvas.

## A number I set has no effect past some value

Every number has a range, and a value outside it is pulled back in. The console names the setting and the range. The ranges are in [Designing](designing.md#8-fine-control).

## The colours do not match my page

A theme with a light look uses it on a light page. The page counts as light or dark by the first solid background colour at or above the pack. If your background is a picture or a gradient, there is no colour to read, so say which look you want with `scheme="light"` or `scheme="dark"`.

## It does not move, or cannot be dragged

The system asks for reduced motion. Then the pack is still, and a click or a key fades it open. To see the full motion while you develop, set `reducedMotion={false}`. Leave it on `"auto"` for your visitors.

## The cards are not there without WebGL

They are drawn with it. The pack falls back to its flat artwork and still opens, but cards do not. Show your own list then: see [When there is no WebGL](recipes.md#when-there-is-no-webgl).

## Next.js says functions cannot be passed to client components

Put `"use client"` at the top of the file that passes `onOpen` or another function. See [Next.js](recipes.md#nextjs).

## Something else

[Open an issue](https://github.com/asamgx/foilpack/issues) with the version, the browser, and the smallest piece of code that shows the problem.
