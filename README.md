# Christmas Village

Free white-label Secret Santa village using Vite, vanilla JavaScript and Supabase.

**Current status:** Stage 6.4 — responsive village, participant registration, unique door symbols, PIN hashing via the Supabase SQL function, optional wish to Santa. One-time draw and PIN-protected secret letters are implemented.

See [SETUP.md](./SETUP.md) for update instructions.

MIT License — see [LICENSE](./LICENSE).


### Artwork (Stage 6)
The village uses 12 separate WebP house illustrations in `public/assets/houses/`. The shelves, snowy edges, shadows and winter atmosphere are rendered by CSS. Replace the house files with your own transparent WebP/PNG artwork using the same filenames to customize the village.


Visual update: Stage 6.5 improves the front-facing snowy shelf, grounds house artwork to a shared baseline, removes visible house captions, and renders seeded decorative fir trees as SVG. Game registration, PIN and draw logic are unchanged.


## Replaceable shelf artwork (white-label)

The village shelf is supplied as `public/assets/shelf.png`. Replace that file with another transparent PNG shelf. The app slices it in the browser into left cap, stretchable middle and right cap; the end caps keep their proportions and the middle expands to fit each row. No generated slice files need to be maintained.

Set `shelfSurfaceY` in `public/config.json` to the standing surface position as a percentage of the shelf image height (0–100). The current artwork uses `1.5`, measured from the top of the cropped shelf image.


## Visual assets (Stage 6.7)

Replaceable white-label assets live in `public/assets/`:
- `bg/bg-wide.webp` and `bg/bg-tall.webp` are responsive fixed backgrounds. PNG copies are kept as fallbacks.
- `shelf.png` is sliced into left cap, repeatable middle and right cap at runtime.
- `trees/cluster1.webp` through `cluster3.webp` are transparent decorative tree groups.
- `houses-cropped/` contains transparent-trimmed display copies; originals remain in `houses/`.

Tune `shelfSurfaceY` in `public/config.json` to move the shared standing baseline relative to the shelf image height. Lighting, responsive columns, and asset paths are also configurable there. This package includes three tree-cluster images because three were supplied for this iteration; add cluster4/cluster5 and append their paths to `trees` in config when available.


Visual update: Stage 6.7 responsive background, shelf image slicing, transparent-trimmed houses, supplied tree-cluster decorations, house glow, snow and occupancy refresh.


Stage 6.8 adds snow-depth placement calibration (`shelfSurfaceY`), per-artwork door medallion coordinates (`doorPositions`), and a `?debug=1` mode with a shelf guide and draggable door markers. Dragging a marker logs a config entry to the browser console.


Stage 6.9 corrects village stacking: shelf image below tree groups and houses, houses above all trees, and contact shadows on the snow. The ground line is measured from the first opaque row at the top of `shelf.png`; `groundOffsetPx` defaults to 16px at 1x scene scale. On narrow screens the shelf and house artwork scale together from one row-width basis. Add `?debug=1` to display the red ground guide.


Stage 6.10: House and tree bases are anchored by an explicit top coordinate measured from the shelf image's top edge (`groundOffsetPx`). This avoids relying on the shelf row's bottom positioning. The debug guide is drawn on that exact baseline.
