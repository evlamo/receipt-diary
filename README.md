# Receipts

A few short questions at the end of the day, printed like a store receipt. Entries stay in your browser unless you export them.

**[Try it in your browser](https://evlamo.github.io/receipt-diary/)**. There is nothing to install and no account.

<p align="center"><img src="docs/images/receipt.png" width="380" alt="A store receipt with torn edges. Tuesday, December 29, 2026. Mood 4 out of 5, energy 2, focus 3, stress 2. Went well: long walk before work, soup came out right. Missed: expense report, why: put it off. Guitar: partly. A walk: yes. For tomorrow: expense report before ten. Total: 1 day. Nothing owed for this day. A barcode."></p>

It is for people who want to end the day by looking at it for a minute, and don't want an account, a streak or a chart.

**No real users have tried it yet.** It has only been tested by software and by its makers. **It is a diary, not medical or mental health help.**

## What it does

1. **Asks two things once.** A name for the receipt, and up to three things of your own to ask about each night, such as "Guitar". You can skip both.
2. **Checks in with you in the evening.** Four or five short screens. Skip any question. The page tries to save as you go. Copy your words if a save fails.
3. **Gives you the receipt.** It repeats what you wrote, in your words. You can save it as a picture.
4. **Keeps past receipts.** Open, edit or delete any of them.
5. **Shows the week.** What the receipts say, side by side. No averages, trends or guesses about causes.
6. **Backs up, restores and deletes everything.**

Every receipt ends the same way: total, 1 day, and nothing owed. No streaks, and no count of missed days.

## Quick start

You can use the hosted copy above, or run it on your own computer. You need [Node.js](https://nodejs.org/) 22.18 or newer. In the folder with these files:

```sh
npm ci
npm start
```

Open the address it prints and press **Start**. The [walk-through](docs/walkthrough.md) goes through one evening.

These steps have been run on a Mac only. The build is written to work with Windows folder names too, but **it was never run on Windows**.

`npm run build` writes plain files to `dist/`. Any static file host can serve them, from any folder. Use an address that starts with `https://`, because browsers only keep a page for offline use there or on `localhost`.

## How it fits a normal day

Open it when the day is done. A check-in should take under two minutes, though nobody has been timed. **Continue** returns to the last saved question. Older check-ins may open one question ahead. Use **Back** to see the last answer.

The diary day starts at 4:00 local time. Check the date above the question. If your break spans 4:00 and lasts at least 30 minutes, an empty check-in returns to **Today**. If you answered anything, the page asks which day you mean. Reloading after the day changes does the same, even after a shorter break.

## Privacy

- There is no server, account, tracking or AI. The built page tells the browser to refuse every address but its own.
- Your days are kept in this browser, on this device, and **anyone who uses this browser can read them**. There is no lock.
- **A backup is a readable file.** So is a saved picture. Keep them where you would keep a diary.
- **Delete everything** clears stored days and settings. Check other tabs for open drafts. Downloads and traces in browser files may remain.
- You can check this: load the page once, turn off the internet, and use it. It works the same.

## Limits

- One browser on one device. Nothing is synced, so a lost device or cleared browser data means lost receipts. Make a backup now and then.
- Some browsers, Safari among them, clear what a page has saved if you don't visit it for a while.
- It can't remind you. A page without a server has no reliable way to.
- A new check-in can be for today or yesterday, not further back.
- One answer can hold 10,000 characters, about ten minutes of talking. A longer one stays on the screen, and the page asks you to shorten it before you get the receipt.
- Restore lists every date it could replace, not the differences. There is no undo.
- Check downloads and open your backup before deleting anything. The page can't tell if a download arrived.
- Very long answers may be shortened in pictures only. The page warns you first.
- English only, with dates written the American way.

## What is not tested

The tests run in Chromium only, at phone and computer sizes. These are **not tested**:

- Safari, Firefox, and any real phone or tablet
- the share sheet that **Save picture** opens on a phone
- listening to it with a real screen reader (automatic accessibility checks find no faults)
- the browser's own freeze and return of a page with the back button. The tests send the page the same signal instead.
- installing or building it on Windows. One test gives the build script made-up Windows folder names
- years of use, or a device whose storage is truly full (the tests fake that error)

## Similar tools

Printing a day as a receipt is not a new idea. These do it too. What follows is from their own pages, read on December 30, 2026. Apps change, so check before you choose.

- [Tapeday](https://allthingsn.com/apps/receiptd/web/), called Receiptd before, runs in the browser and on the iPhone. It is free, without an account, and keeps receipts on the device. It has four kinds of receipt. The iPhone app can also fill in steps, sleep and calendar plans, and makes week, month and year receipts.
- [Daily Receipt](https://yuzool.com/daily-receipt/) runs in the browser. It is free, without an account, and works offline. You type in the day's numbers, such as steps and sleep, and a cashier comments on them. It has a weekly receipt too.
- [DaySlip](https://apps.apple.com/us/app/dayslip-daily-receipt-maker/id6760953122) is an iPhone app. You list what you did, or close the day with three short reflections. It can print a photo in dots. More designs cost a one-time payment.
- [PrintDiary](https://apps.apple.com/us/app/printdiary/id6755822053) is an iPhone app that prints each note you write as its own slip, on a timeline of the day. It has a one-time purchase.

They do more than this one. Receipts is for you if you want the same few questions each evening, one note handed to the next day, an ending that never changes, and code you can read.

## Who should use something else

- If you want reminders, sync between devices, a lock, photos or search, a diary app from your app store does more.
- If you want to find patterns in your mood, use a tracker made for that. This one refuses to guess.
- If you are looking for treatment or support, this is not that, and it never gives advice.

## Questions

**Why is the total always 1 day?** A total that goes up and down would grade your day. Turning up is the only thing counted.

**Can I change a receipt?** Yes. Open it and press **Edit**. It keeps the time it was first printed.

**What happens with two tabs?** Separate answers can be saved together on the same draft or receipt. If the answers compete, or new words would change a receipt this tab hasn't shown you, the page asks which whole version to keep. [How the choice works](docs/reference.md#two-tabs).

**What is in the barcode?** The date, and nothing else.

**Can I use it on my phone?** It is laid out for a phone first, but it has not been tried on a real one.

## Documentation

- [Walk-through](docs/walkthrough.md): one evening, step by step
- [Reference](docs/reference.md): screens, limits, common messages and the backup file
- [Troubleshooting](docs/troubleshooting.md): when it won't save, open or restore
- [How it works inside](docs/how-it-works.md): for developers
- [What the first version does](docs/spec.md), and what was left out on purpose
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changes](CHANGELOG.md) and [other people's work in it](THIRD_PARTY.md)

## License

MIT, Copyright (c) 2026 Evan LaMontagne. The lettering on the receipt is Share Tech Mono, under the SIL Open Font License 1.1.
