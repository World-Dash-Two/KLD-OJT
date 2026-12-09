# KLD Intern Portal — wireframes

Eight screens of the running application, drawn as named, positioned layers so
they can be opened and edited in Figma.

| Screen | What it shows |
| --- | --- |
| 01 · Login | Centred access card over the campus photograph: institutional email, password, demo Student / Coordinator buttons |
| 02 · Coordinator overview | Four KPI cards from `/api/stats`, action centre, placement by field, recent activity |
| 03 · Institutional documents | The four KLD templates with the MoA preview, draft download and issue-and-file actions |
| 04 · Student requirements | Seven pre-deployment items as record cards, with verified / rejected / not-submitted states |
| 05 · Verification queue | Submitted scans awaiting a decision, with the status filter |
| 06 · Review drawer | The scan, student details, approve-and-verify, and rejection remarks |
| 07 · Company selection | Five accredited HTEs with slot meters and the reserve action |
| 08 · Deployment tracker | Placement, pre-deployment compliance, practicum hours and status |

## Files

```
build-wireframe.mjs        generator — the single source of truth
build-svg.mjs              JSON → SVG converter
build-plugin.mjs           JSON → figma-plugin/code.js
kld-wireframe.fig.json     all eight screens, 1440x900, named layers
figma-plugin/              run inside Figma to build every frame
svg/*.svg                  one SVG per screen (fallback import route)
kld-wireframe-all.svg      every screen on one canvas (for viewing)
preview/*.png              1440x900 raster previews
```

Rebuild:

```bash
node wireframe/build-wireframe.mjs   # rewrites the JSON
node wireframe/build-svg.mjs         # rewrites svg/ and the combined SVG
node wireframe/build-plugin.mjs      # rewrites figma-plugin/code.js
```

## Where the content comes from

Nothing here is invented. Each value is read from the application:

| Wireframe content | Source |
| --- | --- |
| Layout, colours, type sizes, the 86px rail | `src/index.css` (the later "campus registry" layer that overrides the original left-sidebar rules) |
| Navigation labels | `src/data/mockData.ts` (`ADMIN_NAV`, `STUDENT_NAV`) |
| Page titles, subtitles, button copy | `src/admin/*.tsx`, `src/student/*.tsx`, `src/components/DocumentsGeneratorPage.tsx`, `src/portals/LoginPage.tsx` |
| KPI labels and values | `server/src/routes/activity.js` and the seed data |
| Companies, quotas, occupied slots | `server/src/seed.js` |
| Student roster, hours, placements | `server/src/seed.js` |
| Requirement checklist names | `server/src/checklist.js` |
| The four document titles | `server/src/documents/templates.js` |

## Importing into Figma

Figma's **File → Import** only opens a real `.fig` file, and `.fig` is an
undocumented binary that only Figma's own servers produce — so the JSON cannot
be dragged in directly. Two supported routes:

**A. The plugin in `figma-plugin/` (best result).** Import it once from
*Plugins → Development → Import plugin from manifest*, then run it. It builds a
new **Wireframes** page with all eight frames as named, editable layers — no
manual placing. See `figma-plugin/README.md`.

**B. SVG.** In the Figma file, *File → Place image* (or copy the
SVG and paste). Each screen arrives as one frame whose layer names match the
JSON: `Navigation rail`, `KPI card 1`, `req card 4`, and so on. Text becomes
editable text layers, shapes become editable rectangles.

**C. JSON via a hand-written plugin.** With a development plugin,
`figma.createNodeFromSvg` or a short script that maps the JSON node types
(`FRAME`, `RECTANGLE`, `TEXT`) onto the corresponding Figma nodes reproduces the
file exactly, including the page structure. `kld-wireframe.fig.json` is plain,
documented JSON — no `figma-squircle` or other proprietary encoding — so a
converter only needs the three node types above.

## A note on fidelity

These are layout wireframes at real 1440px desktop width, drawn against the
application's real design language (green `#123C2B`, gold rule `#C79B36`,
Manrope, paper-shadowed cards). They show structure, hierarchy and copy — not
every hover state, empty state, modal or error condition. The app also has a
mobile layout below 800px that these frames do not cover.
