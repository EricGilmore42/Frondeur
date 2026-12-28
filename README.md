# Frondeur

*fron·deur* (n.) — one who stirs things up.

An online art gallery that refuses to be the same room twice. Every show
gets its own purpose-built interactive space — walk in, look around, click
on things.

## Structure

- `index.html`, `css/style.css`, `js/main.js` — the landing page / show index.
- `shows/<show-slug>/` — each gallery show lives in its own folder with its
  own `index.html` and script. Rooms currently use [Three.js](https://threejs.org/)
  for a first-person walkthrough (WASD + mouse, or touch joystick + drag-to-look
  on mobile), loaded from a CDN via an import map — no build step.
- `shows/room-01-static-bloom/` — Show 001, a room of procedurally generated
  "paintings."

## Adding a new show

1. Duplicate `shows/room-01-static-bloom/` as `shows/room-0N-<name>/`.
2. Build whatever interactive room you want inside its `room.js` — it only
   needs to render into its own `#roomCanvas` and reuse the shared chrome
   classes in `css/style.css` (`.room-*`) if you want the same overlay /
   inspect / joystick UI for free.
3. Add a card for it to the `.show-grid` in `index.html`.
4. Update the title, description, canonical and `og:` tags in its `index.html`,
   and add its URL to `sitemap.xml`.

## Running locally

No build step — just serve the folder statically, e.g.:

```
npx serve .
```

Opening `index.html` via `file://` will not work because of the ES module
imports in the room scripts; it needs to be served over http.

## Deploying

Static site, deployed via GitHub Pages from this branch to
https://frondeurgallery.com (`CNAME` sets the domain).
