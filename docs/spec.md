# Receipts: the first version

An evening diary, printed like a store receipt. Entries stay in your browser unless you choose to export them.

## The rules above all others

- Every receipt ends the same way, whatever the day was like.
- No streaks, count of missed days, advice or score for the day.
- Ask before deleting, replacing from a backup or resolving competing edits.
- Never claim a download arrived. Give the file name and ask the person to check.

## Screens

| Screen | What it shows | Main button |
|---|---|---|
| Welcome | Example, privacy, clearing data and the diary's limits | Start |
| First questions | Name and things to ask about | Skip or Next |
| Today | Date and yesterday's note until the receipt is ready | Check in, Continue or Save picture |
| Check-in | One question per screen | Skip, Next or Get receipt |
| Receipt | One day, with Edit and Delete | Save picture, or Continue if unfinished |
| Edit | The day's recorded answers | Save changes |
| Receipts | All recorded days by month, newest first | None |
| Week | Monday to Sunday | None |
| Settings | First answers, backup, restore and deletion | Save a backup |

## The first questions

Both can be skipped and changed later. The name takes up to 30 characters. Each of the three things takes up to 40. Repeated names for a thing give one question, ignoring spaces at the ends. Changing the name changes every receipt. Changing a thing doesn't rewrite old answers.

## The check-in

Everything is optional. A second tap on a button at the same spot within 350 milliseconds is ignored.

1. Mood, Energy, Focus and Stress each take a number from 1 to 5. For stress, 5 is the hardest. Press again to clear.
2. What went well? One thing per line, up to 10,000 characters.
3. What got missed? Same limit. One reason for the whole list, chosen from seven.
4. Personal things, if any: Yes, Partly or Not today.
5. One thing for tomorrow, up to 140 characters.

No box cuts a long answer. The page says how much is over the limit. Check-ins try to save it whole but won't print it. First questions and Settings wait for a shorter answer. Check the full result again where a receipt is written, including retries, combined answers and choices. Keep a new overlong answer in the draft or on screen, and name the question to shorten. An older or restored receipt can keep an unchanged overlong answer. Edit points it out but allows corrections to other answers. Changing the long answer itself requires bringing it within the limit. Continue returns to the saved question, with overlong answers first.

## Which day it is

The diary day starts at 4:00 local time. Before that, the main date is yesterday and the new day is offered if unfinished. After that, yesterday is offered only while neither day has a receipt. Older days can't be started. Existing drafts can be finished later.

Check in reads the clock when pressed. An open check-in keeps its date while in use. After a break of at least 30 minutes across 4:00, an empty form returns to Today. With answers, the page asks which day to continue. Reloading after the day changes does the same without the 30-minute wait. Earlier answers never move.

## The receipt

Show the full date, name and local print time, then the answers in order. Omit skipped parts. Name the print date if it differs. Spell out stress. With no answers say "Nothing written down". Finish with "Total: 1 day", "Nothing owed for this day" and a barcode of the date.

The picture is a 1080 pixel wide PNG, at most 14,000 pixels tall. If necessary shorten long answers in the picture only. Warn above Save picture and in the image. Offer the phone's share sheet when supported.

## Past receipts

The list shows a first line or "Not finished" for drafts. Edit waits for Save changes and keeps the print time. Leaving with unsaved changes asks first. Delete asks about the named date.

## The week

Count printed receipts only. Show recorded numbers, lines that went well or were missed, counts by reason and counts of each answer for each named thing. No averages, trends or guesses about causes.

## What is saved

IndexedDB holds first answers and days, including the print time or an optional unfinished question. The browser caches the page for offline use.

The readable JSON backup contains saved data only. Restore lists every differing date, adds missing days and replaces differences only on request. Reject a newer version, invalid answers, repeated dates or repeated things in a day before writing anything.

Delete everything names the count and offers a backup. Ask the person to open it before deleting. Check for changes since the warning or restore preview before writing. Browser files may retain traces the page can't reach.

## Two tabs, and the back button

- Read again after another tab signals a change or the browser brings the page back.
- Combine independent fields on the same draft or receipt. Ask before putting different words into a receipt the person hasn't seen in this tab. A save reply is not a viewing. A reprint or a replacement from backup counts as another receipt, even in the same minute.
- Show competing versions and keep the chosen answers and print time together. An unfinished version picked over a receipt uses that receipt's time. Check again when the person chooses. Skip a repeat question for a bookmark move or matching answers and time.
- A deletion stops an open day from saving until the person chooses. Keep unsaved words visible even after Delete everything.
- If a write fails, keep the text on screen and offer another try.

## Left out on purpose

No accounts, server, tracking, AI, sync, reminders, goals, lock, search, tags, photos or additional languages. No medical or mental health help.
