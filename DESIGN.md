# Design: «السماء»

One living sky sits behind every screen. Its color follows the day's real prayer times (night, dawn, day, dusk) and the moon shows the phase of the Hijri day.

- The sky (`js/sky.js`) and moon are painted on canvas on the device. The time of day sets the light, not the iPhone's appearance setting.
- Home is the bare sky: Hijri date and moon at the top, the next occasion large above the horizon, prayer times on the sea. Scrolling brings a night veil down over the lists.
- Other screens use the same sky under a navy veil so white text stays readable at noon.
- No cards around lists. Glass (`--glass` + `--edge`) is only for things you press: tab bar, round buttons, tiles, sheets.
- Type: Readex Pro (UI, light weights at large sizes, 500 for occasion names), Amiri for dua texts.
- Color comes from the sky. The only accents are occasion dots (green joy, rose grief, gold Eid) and the peach switch.
- Calendar: every day is its own moon. Tasbih: the moon fills as you count. Qibla: a star marks the Kaaba.
