# Design: «الورقة»

The app is a tear-off wall calendar (روزنامة), printed in two colors like the Hawza al-Huda monthly table.

## Principles
- No boxes, cards or shadows. Structure comes from printed rules: 2px ink under titles, 1px ink around tables, 1px light rules between rows.
- Two print colors: ink and Hawza green (`--spot`). Occasion colors follow the Hawza table: joy and Eid in green, grief in heavy ink, everything else gray.
- One focal number per screen: the Hijri day on the leaf (44vw, weight 800), the day column in the month table, the count in the tasbih.
- Words, not icons: the tab bar, segment controls and filters are printed words with a green 3px marker.

## Tokens (css/app.css)
- Light: ground `#e4e4e1`, paper `#fdfdfb`, ink `#141414`, spot `#0c7a3c`.
- Dark (follows iPhone): ground `#000`, paper `#121211`, ink `#ecece7`, spot `#4cc37e`.
- Type: Vazirmatn (UI, tabular figures), Amiri (dua texts). Scale 12.5 / 14 / 16.5 / 21 / 30 / 34 / display.
- Gutter 20px.

## Signature
- Today is a leaf with a perforated top edge and the pad's page edges underneath. Swipe right for the next day and left for the previous one; the leaf tears off.
- Green binding strip at the top of Today carries the app name, city and source.
- The month is a ruled day-by-day table like the Hawza PDF; the month header stays pinned.
