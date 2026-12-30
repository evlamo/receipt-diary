# Troubleshooting

Never clear your browser's data to fix a problem. That deletes your receipts. If the page still opens, save a backup in **Settings** first.

## My receipts are gone

They belong to one browser, one profile and one address. Check these first:

- Are you in the same browser, and not in a private window?
- Is the address exactly the same? `http://localhost:4395` and `http://localhost:4397` are two different places to a browser.
- Was the browser's data cleared, by you or by a cleaning tool?
- Was it a long time since you last opened the page? Some browsers, Safari among them, clear a page's data after a while without a visit.

If you have a backup, press **Restore a backup** on the first screen or in **Settings**. Without one, they can't be brought back. No copy exists anywhere else.

## It says "Not saved"

The browser refused to write. Usually the disk is full.

1. Copy what you wrote and paste it somewhere safe.
2. Free some space on the device.
3. Press **Try again**.

## It says this browser won't let Receipts save

Often this is a private window, or a setting that blocks site data. Open the page in a normal window, or allow site data for its address.

## It says there are characters too many

Nothing was cut. All of your text is still in the box. Move the last part to another question or another app, or shorten it, until the line goes away.

## My backup won't restore

Nothing is changed when a file is refused.

| Message | What to do |
|---|---|
| "This isn't a Receipts backup, or part of it is missing" | Pick the file named `receipts-backup-` and a date. If that is the one, it was cut off. Use an older copy |
| "This backup was made by a newer version" | Reload the page to get the newest version, then try again |
| "This backup is damaged", with a day | Something in that day doesn't fit, often because the file was edited by hand. Use an older copy, or fix that day with the [file format](reference.md#backup-and-restore) beside you |

## The day is wrong

The page uses your device's clock and time zone, and until 4:00 it still means the evening before. Check the clock. A receipt can't be moved to another day.

If it asks **Which day is this check-in for?**, you came back to a check-in that you left open on an earlier day. Nothing is moved or deleted, whichever day you pick.

## Save picture does nothing

Your browser may block downloads from the page. Look for a sign in the address bar. A screenshot of the receipt works too.

## It doesn't open without the internet

It has to load fully once with the internet on, at an `https://` address or on `localhost`. A private window won't keep it.

If you run it with `npm run dev`, it does not work offline. Use `npm start`.

## Something else

See [CONTRIBUTING.md](../CONTRIBUTING.md) for how to report it. Don't send your own receipts or backup. A made up day that shows the same problem is best.
