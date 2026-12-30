# Reference

## Screens

| Screen | What you can do there |
|---|---|
| Welcome | **Start**, or **Restore a backup**. Shown until you have answered or skipped the first questions |
| Today | **Check in**, **Continue** an unfinished check-in, or see today's receipt. Shows what you wrote the night before for today |
| Receipts | Every day, newest first, by month, with the first thing you wrote that day. Unfinished ones say "Not finished" |
| Week | Monday to Sunday. **Earlier** shows while there are older receipts, **Later** until the current week |
| Settings | Your name, your things, backup, restore, delete everything, licenses |

## Questions and limits

| Question | Answer |
|---|---|
| What name goes on the receipt? | Up to 30 characters |
| What should it ask you about each night? | Up to 3 things, 40 characters each |
| How was the day? | Mood, Energy, Focus, Stress: 1 (low) to 5 (high) |
| What went well? | Up to 400 characters, one thing per line |
| What got missed? | Up to 400 characters, one thing per line |
| Why? | Forgot, Tired, Put it off, Interrupted, Too much on, Chose not to, Something else |
| Did you get to these? | Yes, Partly, Not today |
| One thing for tomorrow | Up to 140 characters |

All of them can be skipped. **Why?** appears once something is written as missed.

## Which day a check-in belongs to

| When you open the page | Main button | Also offered |
|---|---|---|
| Midnight to 3:59 | The day before | The new day, if it has no receipt yet |
| 4:00 to 23:59 | Today | Yesterday, if it has no receipt and today's isn't printed yet |

It goes by your device's clock and time zone. A check-in that is already open keeps its day. A receipt never moves when you travel.

## On the receipt

The date, your name and the time it was printed, your numbers, what went well, what got missed and why, your own things, one thing for tomorrow, the total and the thanks. What you skipped is left out. The total is always 1 day.

If you printed on another date than the day itself, that date stands beside the time. Editing doesn't change the time.

The barcode holds the date in the Code 39 form, such as `20261229`.

Changing your name in **Settings** changes it on every receipt. Changing your things does not change old receipts.

## Save picture

A PNG, 1080 pixels wide. A receipt with hundreds of lines is drawn smaller to stay under 14,000 pixels tall, and is never cut. The file is named like `receipt-2026-12-29.png`.

## Backup and restore

**Save a backup** makes one JSON file, named like `receipts-backup-2026-12-29.json`. It holds everything, in plain readable text.

**Restore a backup** reads the file and says what it found before it changes anything:

| A day in the file | What happens |
|---|---|
| Not here yet | Added |
| Here, and the same | Left alone |
| Here, but different | You choose: **Keep what is here** or **Replace with the backup** |

**Keep what is here** still adds the days that are missing. The name and things to ask about work the same way. A restore never deletes a day. If something changed in another tab while you were deciding, nothing is replaced and you are asked again.

A file with any part that doesn't fit is refused whole. The limit is 50 MB.

```json
{
  "app": "receipts",
  "version": 1,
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

`printed` is `null` for an unfinished check-in. Both times are local, with no time zone.

## Deleting

**Delete** on a receipt asks first and names the day. If the day was changed in another tab since you opened it, it is not deleted, and you are told.

**Delete everything** says how many days will go, and offers a backup first. It removes your days and settings. The app's own files stay, so the page still opens offline.

Neither can be undone. Files you saved earlier are not touched.

## Keyboard

| Key | What it does |
|---|---|
| Tab, Shift Tab | Moves between questions and buttons |
| Arrow keys | Move between the answers of one question |
| Space | Picks an answer, or takes back the picked one |
| Ctrl Enter, or Command Enter | Next question, from anywhere in the check-in |
| Enter | Next line in the two long boxes. In a one-line box, goes on |
| Escape | Closes a question box without changing anything |

When two tabs disagree, Escape does nothing, because you have to pick one.

## Messages

| Message | What it means |
|---|---|
| Not saved. | The browser refused to save. Your words are still on the screen. Copy them, then press **Try again** |
| This browser won't let Receipts save. | Storage is off, often because of a private window |
| This was changed in another tab | The same answer was changed in two tabs. You see both and pick one |
| This was deleted in another tab | You can save it again or leave it deleted |
| Leave without saving? | You changed something in **Edit** and haven't pressed **Save changes** |
| A new version is ready. | Press **Reload** when it suits you. Your receipts stay |

[Troubleshooting](troubleshooting.md) covers the backup messages.

## What is stored

In the browser's database (IndexedDB), under the name `receipts`: one record for each day, and one for your name and things. The page's own files are kept in the browser's cache, so it opens offline. There are no cookies.
