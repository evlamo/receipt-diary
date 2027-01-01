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

`Editor` keeps the form's answers, the last saved copy and the receipt shown for editing separate. A reply to a save can update the saved copy. It cannot turn a check-in into Edit. If more words arrive while saving, the editor tries them next, except when the same answer changed underneath them or the saved copy is now a receipt the person hasn't seen. Then it keeps the words and asks after a pause. With nothing left to save the check-in can close.

`change` reads, compares and writes in one IndexedDB transaction. It combines independent fields on the same draft or the same receipt. A conflicting answer, deletion, or an edit meant for another printing stops the write. Moving the draft's `question` bookmark is not an answer. If two tabs just ask to print, the first print time stands.

A new print and each receipt added or replaced by restore get a random local `receiptId`. An ordinary edit keeps it. Older receipts without it still open and can be edited in place. The page compares both the ID and the local minute, so an older receipt differs from a new one even with the same time. Backups leave the ID out. The restore comparison ignores it, but the check for changes since a restore or wipe preview includes it.

Picking either preview keeps its answers and print time together. If this tab has a draft and the other has a receipt, the draft takes that receipt's time. Each choice rechecks storage. A moved bookmark doesn't require another choice. If the other tab now matches this one on the same draft or receipt, either button still means the words shown under it. A third version can require another choice. A wipe must not close a form holding unsaved words.

The transaction checks the completed record against the text limits. If another tab added an overlong answer to a draft, the result stays a draft. If a receipt already exists, a new overlong answer stays on screen instead. An old overlong answer can stay unchanged on its receipt, so edits elsewhere don't cost the person any words.

Where available, `BroadcastChannel` tells other tabs to read again. A tab also reads when it becomes visible or returns from the browser cache (`pageshow`). Opening a check-in address rechecks a cached receipt before redirecting. Otherwise the redirect can change the address before a reload has a chance to find a restored draft.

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

The rules and the store were written tests first. `tests/unit/interleave.test.ts` runs two or three editors against one diary. To repeat one schedule, set `DIARY_SEED` to its printed seed and `DIARY_RUNS` to `1` when running `npm test`. The browser tests fail on any console error, any uncaught error and any request outside the page's own folder. They check every screen with axe, in light and dark, and look for sideways scrolling and small buttons at 390 and 320 pixels.
