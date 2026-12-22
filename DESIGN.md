# Design: «السماء»

One living 3D world sits behind every screen. Screens are camera positions in it, and moving between them is a camera move.

- `js/world.js`: WebGL2 renderer. Simulated atmosphere, clouds, sea, stars and the real Moon (`img/`, see `img/CREDITS.md`).
- `js/scene.js`: camera positions (`CAM`), time of day, render loop, automatic quality. `js/sky.js` is the painted fallback without WebGL2 and draws the small moons in the month grid.
- Light follows the real sun height for the city and prayer times, not the iPhone's appearance setting.
- Home: drag the prayer line to move through the day; scrolling tilts the camera to the water. Month: the Moon up close, days on a ruler. Tasbih: the Moon fills with light. Qibla: a star on the horizon.
- Lists, duas and settings use the same world, dimmed by `#veil`, so white text stays readable at noon.
- No cards around lists. Glass is only for things you press.
- Type: Readex Pro (UI), Amiri (dua texts). Accents: occasion dots (green joy, rose grief, gold Eid) and the peach switch.
- Every layer is `position: absolute` with height `--H`; do not use `position: fixed` (it is shorter than the screen in an iPhone Home Screen app).
- Readability: `ZONES` in `js/scene.js` marks the bands where text sits; the shader softly compresses bright tones there (and shifts day tones to blue). Aim for 4.5:1 on small text and 3:1 on large, at every hour.
- Motion: tab change fades the old screen out in 0.18s while the camera moves 1.15s; pushed screens slide. Remove `tab-in` when it ends, it overrides later fades.
