# Reference

## Screens

| Screen | What you can do there |
|---|---|
| Welcome | **Start**, or **Restore a backup**. Shown until you have answered or skipped the first questions |
| Today | **Check in**, **Continue** an unfinished check-in, or see today's receipt. Shows what you wrote the night before for today |
| Receipts | Every day, newest first, by month, with the first thing you wrote that day. Unfinished ones say "Not finished" |
| Week | Monday to Sunday. **Earlier** shows while there are older receipts, **Later** until the current week, or the last receipt if one is dated ahead |
| Settings | Your name, your things, backup, restore, delete everything, licenses |

## Questions and limits

| Question | Answer |
|---|---|
| What name goes on the receipt? | Up to 30 characters |
| What should it ask you about each night? | Up to 3 things, 40 characters each |
| How was the day? | Mood, Energy, Focus, Stress: 1 (low) to 5 (high). For stress, 5 is the hardest |
| What went well? | Up to 10,000 characters, one thing per line |
| What got missed? | Up to 10,000 characters, one thing per line |
| Why? | Forgot, Tired, Put it off, Interrupted, Too much on, Chose not to, Something else |
| Did you get to these? | Yes, Partly, Not today |
| One thing for tomorrow | Up to 140 characters |

All of them can be skipped. **Why?** appears once something is written as missed. It is one reason for the whole list.

No box cuts a text. If one is too long, all of it stays in the box, and a line under it says how many characters are too many.

| Where | What happens to a text that is too long |
|---|---|
| Check-in | It is saved whole, but you can't go on or get the receipt until it is shorter |
| First questions, Settings, Edit | It is not saved until it is shorter, and leaving asks first |

Characters are counted the way browsers do it, so an emoji counts as two or more.

## Which day a check-in belongs to

| When you open the page | Main button | Also offered |
|---|---|---|
| Midnight to 3:59 | The day before | The new day, if it has no receipt yet |
| 4:00 to 23:59 | Today | Yesterday, if it has no receipt and today has none yet |

It goes by your device's clock and time zone. A check-in that is already open keeps its day while you are busy with it. If you come back after half an hour or more, and it is a later day by then, it asks **Which day is this check-in for?** before you can add anything. Pick the old day to go on with it, or today to start today's. What you wrote stays with the old day either way, and you find it in **Receipts**. If nothing was answered yet, it goes to the front page instead.

Older days can't be added. An unfinished check-in can be finished at any time.

A receipt never moves when you travel.

## On the receipt

The date, your name and the time you got it, your numbers (stress also in words, from very low to very high), what went well, what got missed and why, your own things, one thing for tomorrow, the total and the closing line. What you skipped is left out. The total is always 1 day.

If you got it on another date than the day itself, that date stands beside the time. Editing doesn't change the time.

The barcode holds the date in the Code 39 form, such as `20261229`.

Changing your name in **Settings** changes it on every receipt. Changing your things does not change old receipts.

## Save picture

A PNG, 1080 pixels wide. A receipt with hundreds of lines is drawn smaller to stay under 14,000 pixels tall, and is never cut. The file is named like `receipt-2026-12-29.png`.

## Backup and restore

On the first screen, **Restore a backup** opens the file picker at once. Later both buttons are in **Settings**.

**Save a backup** makes one JSON file, named like `receipts-backup-2026-12-29.json`. It holds everything, in plain readable text.

**Restore a backup** reads the file and says what it found before it changes anything:

| A day in the file | What happens |
|---|---|
| Not here yet | Added |
| Here, and the same | Left alone |
| Here, but different | You choose: **Keep what is here** or **Replace with the backup** |

**Keep what is here** still adds the days that are missing. The name and things to ask about work the same way. A restore never deletes a day. If something changed in another tab while you were deciding, nothing is replaced and you are asked again.

It names the days that differ, but not what differs in them. A day you replace can't be brought back, so save a backup of what is here first if you are not sure.

A file with any part that doesn't fit is refused whole. The limit is 50 MB.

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

A file of version 1 is the same, with long answers of at most 400 characters. It still restores. A page from before version 2 refuses the new files as newer.

`printed` is the time of the receipt, and `null` for an unfinished check-in. Both times are local, with no time zone. An unfinished check-in can hold a text that is too long, and it comes back whole.

## Deleting

**Delete** on a receipt asks first and names the day. If the day was changed in another tab since you opened it, it is not deleted, and you are told.

**Delete everything** says how many days will go, and offers a backup first. It removes your days and settings. The app's own files stay, so the page still opens offline.

Neither can be undone. Files you saved earlier are not touched.

The browser may leave traces of deleted text in its own files on disk for a while. The page can't reach those. [SECURITY.md](../SECURITY.md) says more.

## Keyboard

| Key | What it does |
|---|---|
| Tab, Shift Tab | Moves between questions and buttons |
| Arrow keys | Move between the answers of one question |
| Space | Picks an answer, or takes back the picked one |
| Ctrl Enter, or Command Enter | Next question, from anywhere in the check-in |
| Enter | Next line in the two long boxes. In a one-line box, goes on |
| Escape | Closes a question box without changing anything |

When two tabs disagree, or when it asks which day you mean, Escape does nothing, because you have to pick one.

## Messages

| Message | What it means |
|---|---|
| Not saved. | The browser refused to save. Your words are still on the screen. Copy them, then press **Try again** |
| This browser won't let Receipts save. | Storage is off, often because of a private window |
| This was changed in another tab | The same answer was changed in two tabs. You see both and pick one |
| This was deleted in another tab | You can save it again or leave it deleted |
| … characters too many. | The text is longer than fits. Nothing was cut. Make it shorter |
| Which day is this check-in for? | You came back to an open check-in on a later day. Pick the day you mean |
| Leave without saving? | You changed something in **Edit** and haven't pressed **Save changes**, or a text in **Settings** is too long to be saved |
| A new version is ready. | Press **Reload** when it suits you. Your receipts stay |

[Troubleshooting](troubleshooting.md) covers the backup messages.

## What is stored

While you write in a check-in, the page saves after a pause of 0.4 seconds, and every two seconds if you don't pause. It also saves when you leave the box or the page. A crash can lose at most what you wrote since the last save.

In the browser's database (IndexedDB), under the name `receipts`: one record for each day, and one for your name and things. The page's own files are kept in the browser's cache, so it opens offline. There are no cookies.
