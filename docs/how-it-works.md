# How it works inside

For developers. Receipts is a small TypeScript and React page that builds to static files.

| Folder | What is in it |
|---|---|
| `src/rules` | Days, questions, the receipt, the week and the barcode. Plain functions, no browser |
| `src/store` | The browser database, the editor that holds one record while it is changed, and backups |
| `src/slip` | The receipt on the page and as a picture |
| `src/ui` | Addresses, shared parts, state and style |
| `src/screens` | One file for each group of screens |
| `scripts` | Writes the service worker, and serves the build for tests |
| `tests` | `unit` runs in Node, `e2e` in Chromium |

## Days

A day is a plain `YYYY-MM-DD` string, made from the device's local clock. No time zone is stored, so travel can't move a receipt. `choices` in `src/rules/day.ts` holds the 4:00 rule: it gives the day a check-in belongs to and the other one on offer. An open check-in takes its day from the address, not from the clock. The browser's history entry remembers which day it was when the check-in was opened, and `useWhichDay` in `src/screens/checkin.tsx` compares that with the clock to know when to ask.

## Texts that are too long

The limits are in `LIMITS` in `src/rules/record.ts`. No box has a `maxlength`, because browsers drop the rest without a word. `Field` in `src/ui/bits.tsx` says how much is too much and marks the box as invalid, and `stopAtLong` keeps a screen from going on. Check-ins try to save even overlong answers. `readBackup` accepts a day's texts at any length within the file limit.

## One record, several tabs

`Editor` in `src/store/editor.ts` holds two versions of a record: the one on the screen, and the one this tab last knew to be saved. `change` in `src/store/db.ts` gets both. In one database transaction it reads what is stored and writes only the fields that differ.

If another tab gave one of those same fields a different value since, nothing is written. The person sees both versions and picks. The one picked is kept whole, as shown, with its print time, and the other goes away. If only the other version is a receipt, the one picked becomes a receipt with that time. If the stored one changed after it was shown, in any answer, nothing is written and the person is asked again. If only different fields changed, nobody is asked and both changes are kept. The exception is a receipt this tab has not seen: one made, or made again, in another tab. No answer goes into it until the person picks. An open check-in with nothing unsaved closes when its receipt appears. Deletion blocks writes until the person chooses. A wipe must not unmount the editor while it holds unsaved text.

Restore and Delete everything compare the whole preview snapshot inside the write transaction. The optional `question` in an unfinished day is a bookmark, not an answer.

Tabs tell each other about a save over a `BroadcastChannel`. A tab that missed the message reads the records again when it is shown, or when the back button brings it back (`pageshow`).

## The receipt

`receiptOf` and `rowsOf` supply both the page and the PNG. `picture.ts` measures wrapped lines before enabling export. If the slip is too tall, it reserves space for short answers and the total, shares the rest between long answers and marks the picture as shortened.

## Addresses

Screens live after the `#`, such as `#/receipt/2026-12-29`, so any file host works. `src/ui/router.ts` remembers where a check-in was opened. After the receipt, the back button skips its questions. A screen with unsaved changes can stop the page from moving on.

## Double clicks

`src/ui/twice.ts` drops the second of two presses at one spot within 350 milliseconds. Without it, a double click would take back the number just picked or skip the next question. Links, text boxes and the keyboard are left alone.

## Offline, and what the page may load

`scripts/build-sw.ts` lists the built files and names the cache after a hash of them. A new version waits until the person presses **Reload**. It turns Windows folder names into web addresses. `tests/unit/build.test.ts` checks that with made-up names, and nobody has run it on Windows.

The built page has a Content Security Policy that allows its own files and nothing else, with no inline scripts or styles. `vite.config.ts` holds it. The dev server runs without it, so check a new feature in the build too.

## Tests

The rules and the store were written tests first. The browser tests fail on any console error, any uncaught error and any request outside the page's own folder. They check every screen with axe, in light and dark, and look for sideways scrolling and small buttons at 390 and 320 pixels.
