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
- `open-calls/` — the open calls page, with a folder per call holding its
  application form. `js/apply.js` posts to the Google Apps Script in
  `apps-script/open-call.gs`, which saves to Google Sheets and Drive.
- `shows/room-01-static-bloom/` — not currently on show (unlinked, `noindex`): a room of procedurally generated
  "paintings."

## Adding a new show

1. Duplicate `shows/room-01-static-bloom/` as `shows/room-0N-<name>/`.
2. Build whatever interactive room you want inside its `room.js` — it only
   needs to render into its own `#roomCanvas` and reuse the shared chrome
   classes in `css/style.css` (`.room-*`) if you want the same overlay /
   inspect / joystick UI for free.
3. In `index.html`, replace the "nothing on the walls" text in `#shows` with a
   card for it:

   ```html
   <div class="show-grid">
     <a class="show-card" style="--card-color: var(--lime);" href="shows/room-0N-name/">
       <div class="show-index">Show 00N</div>
       <div>
         <h3 class="show-name">Name</h3>
         <p class="show-desc">Description.</p>
       </div>
       <span class="show-cta">Walk in →</span>
     </a>
   </div>
   ```

4. Update the title, description, canonical and `og:` tags in its `index.html`,
   remove its `noindex` tag, and add its URL to `sitemap.xml`.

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
