# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (installable PWA, used mostly on iPhone from the Home Screen, iOS 16.4+)

## Users

Shia Muslims in Bahrain, starting with the owner. They open it several times a day: to know which religious occasion is coming and how far away it is, to check Ja'fari prayer times, to read a dua or ziyara, to find the qibla, and to use the tasbih. Use happens at home, at the mosque and at night; Arabic (Gulf) speakers.

## Product Purpose

«تقويم الهادي»: a Shia Hijri calendar that follows the published monthly calendar of Hawza al-Huda (حوزة الهدى، السنابس) exactly, so the user never has to open the Hawza site to compare. Success: the user trusts it completely and it feels like a real, well-made app, not a web dashboard.

## Positioning

Month starts and occasions are taken from the Hawza's own PDFs and checked automatically every day (only the black and green rows of the Hawza tables count; gray rows are ignored). Notifications (adhan on time, occasion reminders with a chosen lead time) come from the app itself through Web Push.

## Capabilities

- Today: next occasion with countdown, prayer times (Ja'fari; Hawza or general profile), moon phase, suggested dua, notes, «الأيام الصالحة».
- Calendar: Hijri month grid with Gregorian dates, occasions list, day details.
- Duas and ziyarat (45 texts from hmomen.com), reader with adjustable font.
- Qibla compass, tasbih (Zahra and free), notifications settings, app settings, about.
- iPhone widget (Scriptable) and lock-screen widgets.

## Constraints

- Arabic UI, right-to-left; Latin digits (123), not Arabic-Indic.
- Static files on GitHub Pages, vanilla JS, no build step; works offline.
- The look follows the time of day (prayer times), not the iPhone light/dark setting (owner decision).
- Every current feature stays.

## Brand Commitments

- Name: تقويم الهادي. App icon: a simple moon phase, part lit and part in shadow, on night blue (`design/icon-simple/3.svg`, chosen by the owner, who prefers simple icons).
- Fonts already used: Readex Pro (UI), Vazirmatn (widget), Amiri (dua texts).
- Occasion types: birth/joy, martyrdom/grief, Eid, other.

## Open Decisions

- None. The visual direction is «السماء» (see DESIGN.md); show pictures before changing the look.
