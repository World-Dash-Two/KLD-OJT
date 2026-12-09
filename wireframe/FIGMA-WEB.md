# Getting the wireframes into Figma — browser only

You use Figma in the browser, so this is the only route that works. It takes
about a minute per screen and needs nothing installed.

## Why not the plugin

Importing a development plugin from `manifest.json` is **desktop-only**. Figma
staff: *"The developer plugin mode is not available in the browser. You won't see
the Plugins > Development options when using Figma in the browser."* The REST API
is read-only, so no outside tool — including this one — can create layers in your
file either. SVG is the interchange format Figma's web app *does* import.

`figma-plugin/` is still in the repo for anyone who later opens the desktop app.
It is not needed for you.

## The steps

1. Open your file: `figma.com/design/cmJrWj8CY9neuBUoBnT2jg/Untitled`
2. Press **Shift + Ctrl + K** (Windows). The file browser opens. *(Or drag the
   `.svg` straight onto the canvas.)*
3. Pick `wireframe/svg/01-login.svg` → **Open**.
4. The frame is attached to your cursor. **Click once** to drop it, press **Esc**.
5. Repeat 2–4 for the remaining seven files in `wireframe/svg/`:

   ```
   01-login.svg
   02-coordinator-overview.svg
   03-institutional-documents.svg
   04-student-requirements.svg
   05-verification-queue.svg
   06-review-drawer.svg
   07-company-selection.svg
   08-deployment-tracker.svg
   ```

Each lands as a 1440×900 frame. Drag them side by side, or leave them overlapping
— they're separate frames, so it doesn't matter.

## What you get

- **One frame per screen**, each containing a group per named layer:
  `Navigation rail`, `KPI card 1`, `req card 4`, `demo student`.
- **Editable text.** Not outlines, not a picture — select and retype.
- **Editable rectangles** with the real fills and strokes from the app.
- Layer names are carried in both `id` and `title`, so they survive Figma's
  importer.

## If something looks wrong

| Symptom | Fix |
| --- | --- |
| Fonts look like Inter, not Manrope | Expected — Figma substitutes a missing font. Install Manrope from Google Fonts, or leave it; layout is unaffected. |
| The import came in as one flat image with no layers | Some Figma builds flatten `Place image`. Use **Ctrl + C** on the file and **Ctrl + V** onto the canvas instead, or **Menu → File → Place image**. |
| Text is one long line | Widen the text box, or set *Text → Auto height*. The SVG carries no wrapping boxes. |
| Colours look flat | The wireframes use the app's real tokens; there are no gradients or shadows in the SVGs beyond the paper-shadow rectangles. |

## Prefer one big file?

`kld-wireframe-all.svg` has all eight screens on a single 3040×2900 canvas. Place
that one instead, four rows of two. It is a single group though, so you'll want to
ungroup to work on individual screens.
