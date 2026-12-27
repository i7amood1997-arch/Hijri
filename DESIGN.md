# Design: «السماء»

One living 3D world sits behind every screen. Screens are camera positions in it, and moving between them is a camera move.

- `js/world.js`: WebGL2 renderer. Simulated atmosphere, clouds, sea, stars and the real Moon (`img/`, see `img/CREDITS.md`).
- `js/scene.js`: camera positions (`CAM`), time of day, render loop, automatic quality. `js/sky.js` is the painted fallback without WebGL2 and draws the small moons in the month grid.
- Light follows the real sun height for the city and prayer times, not the iPhone's appearance setting. Colour by time of day is the `AM`/`PM` tables in `js/world.js` (rose dawn, golden morning, deep blue noon, golden late afternoon, orange sunset, violet dusk).
- The sun is always on the home screen from sunrise to sunset. Its position is a composed path (`PATH` in `js/scene.js`), not its true height: it rises over the sea, sits in the empty left column at midday and sets on the Maghrib side. Occasion titles are capped at 62-66vw to keep that column free. No sun on the Qibla screen, where only the gold Qibla light may guide the eye.
- Home moon (`MOON` in `js/scene.js`): a faint trace by day, brightening gradually from sunset to full night. Month and tasbih keep it bright, it is the content there.
- Clouds move with the hour, so dragging the prayer line plays like a time-lapse; time slows near each prayer.
- Pacing: 60fps while in use, 30 after 25s untouched. Quality drops only when that really helps (not in Low Power Mode).
- Home: drag the prayer line to move through the day; scrolling tilts the camera to the water. Month: the Moon up close, days on a ruler. Tasbih: the Moon fills with light. Qibla: a star on the horizon.
- Lists, duas and settings use the same world, dimmed by `#veil`, so white text stays readable at noon.
- No cards around lists. Glass is only for things you press.
- Type: Readex Pro (UI), Amiri (dua texts). Accents: occasion dots (green joy, rose grief, gold Eid) and the peach switch.
- Every layer is `position: absolute` with height `--H`; do not use `position: fixed` (it is shorter than the screen in an iPhone Home Screen app).
- Readability: `ZONES` in `js/scene.js` marks the bands where text sits; the shader softly compresses bright tones there (and shifts day tones to blue). Aim for 4.5:1 on small text and 3:1 on large, at every hour.
- Motion: tab change fades the old screen out in 0.18s while the camera moves 1.15s; pushed screens slide. Remove `tab-in` when it ends, it overrides later fades.
