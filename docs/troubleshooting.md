# Troubleshooting

Never clear your browser's data to fix a problem. That deletes your receipts. If the page still opens, save a backup in **Settings** first.

## My receipts are gone

They belong to one browser, one profile and one address. Check these first:

- Are you in the same browser, and not in a private window?
- Is the address exactly the same? `http://localhost:4395` and `http://localhost:4397` are two different places to a browser.
- Was the browser's data cleared, by you or by a cleaning tool?
- Was it a long time since you last opened the page? Some browsers, Safari among them, clear a page's data after a while without a visit.

If you have a backup, press **Restore a backup** on the first screen or in **Settings**. The page can't recover cleared records by itself.

## It says "Not saved"

The write failed. Space or browser settings may be the reason.

1. Copy what you wrote and paste it somewhere safe.
2. Free some space on the device.
3. Press **Try again**.

## It says "Couldn't read this diary"

Often this is a private window, or a setting that blocks site data. Open the page in a normal window, or allow site data for its address.

## It says there are characters too many

Nothing was cut. All of your text is still in the box. Move the last part to another question or another app, or shorten it, until the line goes away.

## My backup won't restore

Nothing is changed when a file is refused.

| Message | What to do |
|---|---|
| "This copy won't restore" | Keep the original diary. Choose the downloaded file in **Restore a backup** to see what failed. A refused file changes nothing. For a bad thing name, see below. |
| "Too large to restore here" | Keep the original diary and the readable file. Restore takes up to 50 MiB per file. Try a smaller backup or see below. |
| "This isn't a Receipts backup, or part of it is missing" | The file may be incomplete or from another app. Check the name and date or try an older copy |
| "This backup needs a newer version" | Check for an update before trying again |
| "This backup is damaged", with a day | Something in that day doesn't fit, often because the file was edited by hand. Use an older copy, or fix that day with the [file format](reference.md#backup-and-restore) beside you |

## A thing has no name, or appears twice on one day

Spaces at either end don't make two names different. Changing **Settings** or picking a different answer won't rename an old entry.

- To keep every answer, work on a **copy** of the downloaded file in a plain text editor on your device. Find the date under `days`, then `things` for that day. Change only the empty or repeated `label` to a distinct name of up to 40 characters, such as `Clay 2`. Leave `answer` alone. Blank slots under `me` are fine.
- If you don't need that answer, open the receipt, press **Edit**, then press the selected answer again to clear it. For a duplicate, clear just the one you don't want. If the two names are exactly equal, this clears both answers, so use the first way to keep one. Press **Save changes** and make another backup.

Try the new file with **Restore a backup**. Check the preview. **Cancel** leaves the diary alone. To put a corrected file back over the original, check every date and the settings first. **Replace with the backup** replaces all differences, not just that name.

## My file is over 50 MiB

If you know [the file format](reference.md#backup-and-restore), make separate copies on your device. Keep the same settings in each and split the `days` list between them. Keep each whole day in just one file. Restore the smaller files one at a time and check the dates. If one day alone is too large, splitting by day won't work. Keep the original file to read as text.

## The day is wrong

The page uses your device's clock and time zone, and until 4:00 it still means the evening before. Check the clock. A receipt can't be moved to another day.

If the page asks **Which day is this check-in for?**, the unfinished date can be earlier or later than the main date. Between midnight and 4:00 on Wednesday, for example, **Go on with Wednesday** keeps that check-in open. **Start Tuesday** opens the evening before. After 4:00 you might instead go on with Tuesday or start Wednesday. Neither choice moves or deletes your answers.

## Save picture does nothing

Your browser may block downloads from the page. Look for a sign in the address bar. A screenshot of the receipt works too.

## It doesn't open without the internet

It has to load fully once with the internet on, at an `https://` address or on `localhost`. A private window won't keep it.

If you run it with `npm run dev`, it does not work offline. Use `npm start`.

## Something else

See [CONTRIBUTING.md](../CONTRIBUTING.md) for how to report it. Don't send your own receipts or backup. A made up day that shows the same problem is best.
