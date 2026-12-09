# Figma plugin — KLD Intern Portal Wireframes

> **Desktop app only.** Figma's *Plugins → Development* menu does not exist in the
> browser. If you use Figma in a browser, use `../FIGMA-WEB.md` instead — the SVGs
> in `../svg/` import in one click and need no plugin.

Figma's REST API is read-only, so nothing outside Figma can write layers into
your file. A plugin runs **inside** Figma, so this is the one route that puts the
wireframes in directly, as real editable layers.

## How to run it

Point the plugin at this folder — `manifest.json` and `code.js` must stay
together.

**Figma desktop app**

1. Open the app and open your file (`Untitled`).
2. Menu → **Plugins → Development → Import plugin from manifest…**
3. Pick `wireframe/figma-plugin/manifest.json`.
4. Menu → **Plugins → Development → KLD Intern Portal Wireframes**.

**Figma in the browser**

Same four steps, from the **Resources** panel (the shift‑icon on the left rail)
→ **Plugins** tab → the `+` next to *Development* → **Import plugin from manifest…**

## What it does

- Creates a new page called **Wireframes** (your existing page is untouched).
- Builds eight 1440×900 frames, laid out two per row, exactly as in
  `kld-wireframe.fig.json`.
- Names every layer — `Navigation rail`, `KPI card 1`, `req card 4`,
  `demo student` — so the layer list is navigable rather than a wall of
  `<Rectangle>`.
- Uses **Manrope** where it's available in your Figma, and falls back to Inter,
  then Roboto, so the import never fails on a missing font. If you want exact
  typography, install Manrope from Google Fonts first.
- Text stays editable text, rectangles stay editable rectangles. Nothing is a
  flattened image.

A notification counts the frames as they import — eight total — then the plugin
closes itself.

## Rebuilding

If `kld-wireframe.fig.json` changes, regenerate `code.js`:

```bash
node wireframe/build-wireframe.mjs
node wireframe/build-plugin.mjs
```

`code.js` embeds the whole document, so it is ~350 KB. That is normal for a
plugin carrying its own data, and well inside Figma's limit.
