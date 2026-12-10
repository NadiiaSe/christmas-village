# Christmas Village — Stage 4

This stage adds participant registration.

## Update
1. Keep your existing `.env` file in the project root.
2. Replace the old project files with the contents of this archive (do not delete `.env`).
3. In the project terminal run `npm run dev` (if it is already running, stop with Ctrl+C and start again).

## Test
1. Open your existing invitation URL with `?game=YOUR_GAME_ID`.
2. Click a free house.
3. Enter a Latin-letter name, a 4–6 digit PIN, select one unique door symbol, and optionally write a wish (up to 500 characters).
4. Click **Join the village**. The house should become occupied and show the selected symbol.
5. Try registering another participant with the same symbol: Supabase should reject the duplicate.

The PIN is sent to the SQL function and stored only as a salted hash. This stage does not yet include draw execution or opening the secret letter.

## Stage 5.1 bug fixes (duplicate letter and PIN lock message)
1. Run `supabase/migration-stage-5-fix.sql` in Supabase SQL Editor.
2. Replace the project files with the contents of the updated Stage 5.1 archive, keeping your local `.env` file.
3. Restart `npm run dev` and refresh the page.


## Stage 6 — visual update
Replace the project files with this archive, keeping your existing `.env` and `node_modules`. The 12 individual house illustrations are in `public/assets/houses/`. No database migration is needed for this visual update. Run `npm run dev` to preview.


## Stage 6.4 — village layout preview
After starting the local site, open `http://localhost:5173/?layout=3`, `?layout=6`, `?layout=7`, `?layout=20` or `?layout=50` to inspect responsive shelf layouts without using the database. The preview is visual only. Remove the `layout` query parameter to return to a real game link.


Stage 6.5 visual update: replace the project files from the archive, keep your local `.env` and `node_modules`, and restart `npm run dev`. No SQL migration is required.


### Replacing the shelf artwork

Replace `public/assets/shelf.png` with a transparent PNG shelf. The website slices the image in the browser into fixed-proportion left/right ends and a stretchable middle section, so the ends are not distorted. Adjust `shelfSurfaceY` in `public/config.json` to set the top standing surface as a percentage of the image height. The current shelf uses `1.5`.


### Visual assets (Stage 6.7)
Keep `.env` and `node_modules`. Replace the project files from this package. The replaceable images are under `public/assets/`: `bg/`, `trees/`, `houses-cropped/`, plus `shelf.png`. `public/config.json` controls background paths, shelf image path and `shelfSurfaceY`, tree paths, glow values, and desktop/mobile columns. No SQL migration is required for these visual changes. The page refreshes participant occupancy using Supabase Realtime and a 5-second polling fallback.


### Shelf depth and door-position calibration (Stage 6.8)
- `shelfSurfaceY` in `public/config.json` is the snow contact line as a percentage of the displayed shelf image height, measured from its top. Default: 40.
- `doorPositions` contains one `{ "doorX": %, "doorY": % }` entry per house artwork, measured from the top-left of the trimmed image.
- Add `?debug=1` to a village URL to show the shelf surface guide and draggable red door markers. Drag a marker onto the door; the browser console prints a ready-to-paste `doorPositions` entry.
- House and tree contact shadows are cool blue-grey ellipses placed on the snow.


### Ground line and responsive scaling (Stage 6.9)
- `groundOffsetPx` is the distance below the first opaque row at the top of `shelf.png`; default 16px at 1x scale.
- The shelf, houses, tree groups, and contact shadows use one row scale factor on narrow screens.
- `?debug=1` shows the red ground line.
- Layer order is shelf → tree groups/contact shadows → houses; the shelf cannot cover the house artwork.


### Stage 6.10 placement correction
House and tree bases are now positioned from the shelf image's top edge using `groundOffsetPx` and a shared `--ground-top` coordinate. This replaces bottom-offset positioning, which could be affected by the row/container height. The debug line marks the exact shared ground coordinate.
