# Reference

## Screens

| Screen | What you can do there |
|---|---|
| Welcome | Start or restore a backup |
| Today | Check in, continue or see the receipt. Shows yesterday's note until the receipt is ready |
| Receipts | Open a day to continue, edit or delete it. Newest first by month |
| Week | Monday to Sunday. Earlier and Later move between weeks with the current week and any future receipts in reach |
| Settings | Change the first answers, save or restore a backup, delete everything, read licenses |

## Questions and limits

| Question | Answer |
|---|---|
| Name on the receipt | 30 characters |
| Things to ask about | Up to 3, 40 characters each. Exact repeats after trimming spaces give one question |
| How was the day? | Mood, Energy, Focus, Stress: 1 (low) to 5 (high). For stress, 5 is the hardest |
| What went well? | 10,000 characters, one thing per line |
| What got missed? | 10,000 characters, one thing per line |
| Why? | Forgot, Tired, Put it off, Interrupted, Too much on, Chose not to, Something else. One reason for the whole list |
| Did you get to these? | Yes, Partly, Not today |
| One thing for tomorrow | 140 characters |

All can be skipped. Press a chosen answer again to clear it. **Why?** appears when you write a missed item or have a reason selected.

Long text stays in the box. An emoji can count as several characters. Check-ins try to save overlong text but won't print it. First questions and Settings wait for a shorter answer. In Edit, an overlong answer already on the receipt can stay as it is while you change something else. If you change that answer too, shorten it before saving. **Continue** returns to the last saved question, with overlong answers first. Older drafts without a bookmark usually open after the last answer.

## Which day a check-in belongs to

| Local time | Main date | Also offered |
|---|---|---|
| Midnight to 3:59 | Yesterday | Today, if it has no receipt |
| 4:00 to 23:59 | Today | Yesterday, if neither day has a receipt |

Check the date above the question. The date stays put while you write. After a break of at least 30 minutes across 4:00, an empty check-in returns to **Today**. If you answered anything, the page asks whether to continue that date or open the new day. Reloading after the day changes does the same, however short the break. Earlier answers stay on their original date.

You can't start older days but can finish them from **Receipts**. Travel doesn't move an entry.

## Two tabs

Changes to separate answers on the same draft or receipt can go together. If you both change one answer differently, or your words would change a receipt you haven't seen in this tab, compare the two versions. Pick the whole one you want, not just the line that changed. If you pick your draft over a saved receipt, it keeps that receipt's print time. If the stored answers change again, you may be asked again.

## On the receipt

Date, name, print time, recorded answers, **Total: 1 day**, closing line and barcode. Stress also appears in words. The barcode holds the date in Code 39, such as `20261229`.

Editing keeps the print time. A different print date appears beside it. Changing the name in Settings affects every receipt. Changing your things doesn't rewrite old answers.

## Save picture

A PNG named like `receipt-2026-12-29.png`, 1080 pixels wide. To stay within 14,000 pixels in height, the picture may shorten long answers. A notice appears above the button and in the image. The diary stays whole.

## Backup and restore

**Save a backup** requests a readable JSON file like `receipts-backup-2026-12-29.json`. Only saved data goes in it. Check downloads and open the file yourself. The page can't confirm delivery.

**Restore a backup** opens a file picker on Welcome or in Settings. It lists every date that differs, not what changed within it.

| A day in the file | What happens |
|---|---|
| Not here yet | Added even with **Keep what is here** |
| Already identical | Left alone |
| Different | Kept unless you choose **Replace with the backup** |

The first answers work similarly. Empty settings can be filled in. Restore never deletes a day. If the stored diary differs from the preview at confirmation, nothing is written. Review the new comparison. There is no undo for replacements.

The restore limit is 50 MiB. A repeated day, two answers for the same thing on one day, an invalid rating or an unsupported version stops the entire restore. Extra fields may be ignored. Passing these checks does not prove the file is complete.

```json
{
  "app": "receipts",
  "version": 2,
  "saved": "2026-12-29T21:50",
  "me": { "key": "me", "name": "Sam", "things": ["Guitar", "", ""] },
  "days": [
    {
      "day": "2026-12-29",
      "mood": 4, "energy": 2, "focus": null, "stress": null,
      "well": "Long walk before work\nSoup came out right",
      "missed": "Expense report",
      "why": "put-off",
      "things": [{ "label": "Guitar", "answer": "partly" }],
      "tomorrow": "Expense report before ten",
      "printed": "2026-12-29T21:41"
    }
  ]
}
```

Version 1 files still restore. Both times are local. An unfinished day has `printed: null` and may have `question` set to `numbers`, `well`, `missed`, `things` or `tomorrow`.

## Deleting

**Delete** names the day. **Delete everything** counts days and offers a backup. If the records to delete have changed since the question, look again. Neither action has an undo. Downloads and the page's offline files aren't removed. Browser files may retain [traces](../SECURITY.md).

## Keyboard

| Key | Action |
|---|---|
| Tab, Shift Tab | Move between controls |
| Arrows | Move within an answer group |
| Space | Choose or clear |
| Ctrl Enter or Command Enter | Next check-in question |
| Enter | New line in long answers, go on in a one-line check-in box |
| Escape | Cancel a dialog, except a tab conflict or day choice |

## Common messages

| Message | What to do |
|---|---|
| Not saved | Copy your words, then try again |
| Couldn't read this diary | Check browser storage settings |
| This was changed in another tab | Compare both versions and pick one |
| Two versions of this receipt | You typed while the receipt was being saved. Choose your latest words or the saved receipt |
| This was deleted in another tab | Save it again or leave it deleted. Overlong edits need shortening first |
| Leave without saving? | Stay to keep editing or leave to discard |
| Asked your browser to save | Look in downloads. Open the file before deleting anything |
| A new version is ready | Finish saving before reloading |

See [Troubleshooting](troubleshooting.md) for backup errors.

## What is stored

While you fill in a draft, check-ins request a save after a 0.4 second pause, after two seconds of typing, and when you leave the box or hide the page. After a failed print use **Try again**. If you pick a version that is too long for a receipt, shorten the answer named on screen and press **Get receipt** or **Save changes**. Closing or crashing can interrupt a write. Edit waits for **Save changes**.

IndexedDB (`receipts`) holds one record per day and one for the name and things. The page's files use the browser cache. No cookies.
