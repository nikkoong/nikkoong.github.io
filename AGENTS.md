# AGENTS.md

Static personal site: a macOS-style desktop portfolio in vanilla HTML/CSS/JS. No build
step, no package.json, no tests, no lint. GitHub Pages serves the repo directly from
`main` — committing/pushing to `main` is the deploy.

## Layout

- `index.html` — entire app shell: all window markup, inline `<symbol>` SVG icon defs, keyboard-shortcut hints. There is no template layer; this file is the app.
- `styles.css` — base tokens, window chrome, dock, résumé content; dark by default, light via `:root[data-appearance="light"]`.
- `desktop.css` — everything the "OS" adds: Control Center, Spotlight, Launchpad, widgets, app interiors, phone layout.
- Scripts are plain (no modules) and **load in this order**; each one uses what earlier ones put on `window.OS`:
  1. `app.js` — creates `window.OS` (event bus, safe storage) and owns windows, dock, menus, résumé/feed content, appearance, wallpaper, boot.
  2. `scene.js` — the live NYC canvas wallpaper, sun/moon astronomy, Open-Meteo weather.
  3. `os.js` — sound, secrets, notifications, Control Center, Spotlight, Launchpad, Mission Control, context menus, lock/saver/power, the Do Not Open swarm.
  4. `apps.js` — Finder, Terminal, Notes, Safari, Calendar, Music, Mail, Calculator, Activity Monitor, System Settings.
  5. `widgets.js` — the Solar widget (the only one).
  6. `phone.js` — phone behaviour: one app at a time, home bar, back gesture, on-screen keyboard.
- `assets/catalog.js`, `assets/feed.js`, `assets/notes.js`, `assets/desktop.js` — content data only ("Data only, no logic"). Edit résumé roles/essays/notes here, not in HTML. `desktop.js` holds the playful content (processes, help text, the one note, the one tune, secrets).
- `assets/og.png` — 1200×630 social card, a screenshot of the desktop. Retake it if the look changes a lot.
- `wallpapers/*.svg` — wallpaper files; must also be registered in the `WALLPAPERS` array in `app.js`.
- `substack_articles/` — gitignored local source exports; never commit it.
- Subpages are self-contained single-file HTML at repo root, opened with `target="_blank"` (e.g. `bagpipe-explainer.html`, linked from the Music app). Each has its own inline CSS/JS, opens with a `.top` bar whose brand and "Back to portfolio" links point to `/`, and is expected to stay usable at phone widths (its own `@media(max-width:560px)` rules). No `?v=` bump is needed when only a subpage's own inline code changes. In the explainer, `makePipes()` is the instrument: it is sent to the audio thread as source text, so it must not use anything outside itself; the same function runs silently on the page to drive the drawings. Its claims are sourced in the list at the foot of the page, so keep the two in step. It shares light/dark with the desktop through the same `no-appearance` key: CSS variables in the head for the page, `THEMES` in its script for the canvases, so change colours in both. The tune is written out twice, as `GRACE` there and `TUNE` in `apps.js`.

## Non-obvious conventions

- **Manual cache busting.** Every local CSS, JS and icon reference in `index.html` carries the same `?v=YYYYMMDD` query (14 references). After editing any of those files, bump all of them together (`grep -o '?v=[0-9]*' index.html | sort | uniq -c` should print one line) or browsers keep serving stale copies.
- **Windows auto-register** from `<section class="window" id="win-<id>">`; the registry key is derived from the id. Résumé windows also have a dock button with `data-win="<id>"`; ⌘1–⌘6 order comes from `CMD_IDS`, spawn positions from `anchors` in `placeWindow()`. Apps are listed in the registry at the top of `os.js`, which feeds Launchpad, Spotlight, the phone home screen and the menu bar. `/#<id>` deep-links to a window.
- **`window.OS`** is the only shared global. Modules talk through `OS.on/emit` (`open`, `close`, `focus`, `appearance`, `wallpaper`, `scene`, `weather`, `music`, `secret`, `ready` …) and store state with `OS.load/save` (keys start `no-`). Don't call `localStorage` directly; it can throw.
- **Actions:** any element with `data-act="name"` runs `OS.act.name`. Add behaviour there, not with inline handlers.
- **Time:** use `OS.now()`, not `Date.now()`, for anything that should follow the draggable sun (Solar widget).
- **Secrets** are declared in `assets/desktop.js` and awarded with `OS.unlock("<id>")`; both sides must match.
- **Live wallpaper** (`nyc`) is the default for visitors with no saved choice. `#scene` is repainted once a minute, `#sceneFx` animates; keep per-frame work out of the first and batch fills (one path per colour).
- **External requests:** the shell makes only one, Open-Meteo weather (no key; it falls back to monthly normals). Safari embeds only the sites in `EMBED` (`apps.js`); others open in a new tab.
- **Phones** (`OS.isPhone()`: under 740px, or a touch screen under 500px tall) get a home screen, full-screen apps and a home bar instead of floating windows and a permanent Dock. That media query is written out in `app.js`, `styles.css` and `desktop.css`; keep the copies identical. While an app is open `body.in-app` is set and `OS.covered` is true, and the wallpaper and widgets stop animating.
- **On phones the wallpaper canvases are `position:fixed`,** so anything drawn over them on the home screen needs its own `position:relative`.
- **Touch:** controls need about 40px of tappable height and text fields 16px text (iOS zooms in on anything smaller); see the `(pointer:coarse)` block in `desktop.css`.
- **Icons** are inline `<symbol>`s in `index.html`, 48×48, built on one shared squircle (`#sq`, clipped with `#sq-clip`, edge light `#sq-edge`). They carry their own corners, so never add `border-radius` to them. Project icons are `i-p-*`. Company tiles in Experience are cropped from the full logo by `mark` in `catalog.js`, or use `icon` if the role has a square image (`OS.roleIcon`).
- **Sidebar windows** (`.has-side`) draw a full-height sidebar behind the traffic lights; the width is `--sw`.
- **Bees** appear only after "Do Not Open" → Open Anyway, and in the one note. Keep them out of everything else.
- **Content markup:** catalog notes support `*metric*` → bold via `rich()`; feed items are escaped with `esc()` so they must be plain text.
- **Theming:** appearance is applied pre-paint by an inline `<head>` script; the two keys it reads are `no-appearance` and `no-wallpaper`. Keep both light/dark token sets in sync when adding colors.
- **Motion:** honor `prefers-reduced-motion` (the `reduce` flag); hide surfaces with `hideElement()` so the exit animation contract holds.
- **Fallbacks:** the `sr-only` h1, `noscript` block, and meta/OG descriptions duplicate résumé facts — update them together with About/catalog changes.
- Root files `CNAME`-free SEO/serving assets (`.nojekyll`, `google*.html`, `sitemap.xml`, `site.webmanifest`) must keep their exact names and paths.

## Verifying changes

No automated checks exist. Serve statically and exercise the UI manually:

```
python3 -m http.server 8000
```

Open http://localhost:8000/ and check: dock open/minimize/close, ⌘1–⌘6, Escape, window drag/zoom/resize/edge-snap, experience search, Finder folders, Music play/pause, appearance toggle, wallpaper picker (System Settings), email copy (clipboard needs localhost/https — `file://` falls back to `execCommand`), Spotlight (⌘K or `/`), Launchpad (F4), Mission Control (F3), Control Center, dragging the sun in the Solar widget, a few Terminal commands (`help`), and the whole thing again at phone width, in light mode, and with reduced motion. The boot screen shows once per tab session; clear `no-booted` from sessionStorage to see it again.
