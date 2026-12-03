# Sunny's Advent in New York

A small static website with a wide welcome door for Dec 6 and 8 advent doors, one per day from Dec 7 to Dec 14, 2026.
Each door opens on its day or the day after (New York time).

## Files
- `index.html`, `style.css`, `app.js`: the website.
- `content.json`: the readable door texts. **Stays on your computer only** (in `.gitignore`).
- `doors.js`: the scrambled door texts that the website reads. Generated, do not edit by hand.
- `tools/encode.py`: turns `content.json` into `doors.js`.

## Edit a door
1. Change the text in `content.json`. Each door can have `title`, `text`, and optionally
   `image` (e.g. `images/day09.jpg`), `imageAlt`, `link`, and `linkText`.
   A door can also show a voucher card instead of text, see day 8 in `content.json`:
   `"voucher": {"kicker", "number", "icon", "title", "body", "meta": [["Label", "Value"], ...], "stubs": [{"label", "value"}, ...]}`.
2. Run `python tools/encode.py`.
3. Commit and push `doors.js` (and any images).

## Preview a date
Add `?date=2026-12-09` to the address to see the calendar as it looks on that day.
Opened doors are remembered in the browser. To close them all again on your device, add `?reset`
to the address (e.g. `?reset&date=2026-12-09`). It clears the remembered doors and then removes itself from the address.
