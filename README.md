# mia-ks.github.io

Plain HTML, CSS and JS in `site/`. No framework, no build, no dependencies. Pushing to `main` deploys it.

Preview: `python3 -m http.server -d site`

## Add a project

1. Copy an `<article class="proj">` block in `site/index.html` and change the slug, name, drawing and text.
   Drawings are 240×240 SVGs that only use `var(--ink)` and `var(--paper)`.
2. Add a function for it in `scripts/draw-project-demos.py`, list it in `DEMOS`, and run the script (needs Pillow).
   It writes `site/demos/<slug>-light.gif` and `-dark.gif`; the slug has to match `data-demo`.

Gravel is the exception: its poster and GIFs are traced from the game's demo video by `scripts/trace-gravel.py`.

Only link repos that are public. Rows hold four projects.

## Rules of the look

The page uses two colors that can swap. Type is Literata and IBM Plex Mono.

`site/contributions.json` is refreshed on every deploy and once a day by the GitHub workflow.

`site/sky.js` draws the wheat field at the top and the outback in the footer, in a worker. `site/field.js` connects it to the page.
