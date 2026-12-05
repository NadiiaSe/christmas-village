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
