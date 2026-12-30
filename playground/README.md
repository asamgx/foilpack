# foilpack playground

A page for designing a [foilpack](https://github.com/asamgx/foilpack) pack and its cards: a control for every setting, the result drawn live, and your settings written out as code to copy.

```sh
npx @asamgx/foilpack-playground
```

It opens in your browser. Nothing needs installing in your project; add it as a dev dependency only if you want a fixed version.

| Option | What it does |
|---|---|
| `--port <number>` | Port to serve on. Default 5177; if that is taken, a free one is used. |
| `--no-open` | Does not open a browser. |

What you get:

- Every built-in style, and every setting of the pack, the cards and the moves.
- A setting the chosen style does not use is greyed out, with the reason.
- The page address holds the design, so a copied link opens it again. A picture chosen from your device is not part of a link.
- The frame rate and the slowest frame, measured on your machine.

The command serves files from this package to your own computer only (127.0.0.1) and sends nothing anywhere. It has no dependencies.

The playground has its own version number. The page shows at the bottom which version of foilpack it draws with, and each entry in `CHANGELOG.md` says so too.

MIT licence.
