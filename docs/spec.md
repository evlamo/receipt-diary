# Receipts: the first version

What this version does, written before the code. If the code and this page disagree, one of them is a bug.

Receipts is a page for the end of the day. You answer a few short questions, and you get the day printed like a store receipt. Everything stays in your browser.

## The rules above all others

1. Showing up is what counts. Every receipt ends with the same total and the same line, whatever the day was like.
2. No streaks, and no count of missed days. When yesterday has no receipt, the Today screen offers it as a plain choice, and says nothing about missing it.
3. The page repeats what you wrote. It gives no advice, no score for the day and no reason you didn't pick yourself.
4. Nothing saved is replaced or deleted without telling you first.
5. Nothing leaves the browser unless you save a picture or a backup yourself.

## Screens

Each screen has one main button.

| Screen | What it is for | Main button |
|---|---|---|
| Welcome | Says that this is a diary, that the total is always one day, who can read it, that clearing the browser deletes it, and that it is a diary and not health help. Shows a receipt with "An example" above it. Seen until the first questions are answered or skipped. | Start |
| First questions | Two questions, one per screen | Skip, or Next once something is typed |
| Today | The day, and what you wrote yesterday for today. Once there is a receipt, it is shown here. | Check in, or Continue |
| Check-in | One question per screen, four or five in all | Skip or Next, and Get receipt on the last one |
| Receipt | One day, printed like a store receipt. Edit and delete are here too. An unfinished day shows Continue instead. | Save picture |
| Edit | All of a day's answers on one page | Save changes |
| Receipts | Every day you have, newest first, by month | none, the rows open |
| Week | Monday to Sunday, only what the receipts say | none |
| Settings | Your two first answers, backup, restore, delete everything | Save a backup |

## The first questions

Both can be skipped and changed later in Settings.

No box in Receipts ever cuts a text. A text over its limit stays whole on the screen, the page says by how many characters, and it does not go on until the text is shorter.

1. **What name goes on the receipt?** One line, up to 30 characters.
2. **What should it ask you about each night?** Up to three things, up to 40 characters each. Each becomes a line in the check-in.

There are only two because nothing is asked that isn't used.

## The check-in

Every question can be skipped. Every answer is saved as it is given. The second press of a double click on a button does nothing, so it can't take back a number or skip a question.

1. **How was the day?** Mood, Energy, Focus and Stress, each from 1 (low) to 5 (high). The screen says that for stress 5 is the hardest. Pressing the chosen number again clears it.
2. **What went well?** One thing per line, up to 10,000 characters.
3. **What got missed?** One thing per line, up to 10,000 characters. Once something is written, **Why?**, one of: Forgot, Tired, Put it off, Interrupted, Too much on, Chose not to, Something else. With several things written, it says that the one reason is for the whole list.
4. **Did you get to these?** Your own things from the first questions: Yes, Partly or Not today. Left out when there are none.
5. **One thing for tomorrow.** Up to 140 characters.

## Which day it is

- The day is the calendar day where the person is, by the clock of their device. It is kept as a plain date, so traveling never moves a receipt.
- From midnight until 4:00 in the morning, a check-in belongs to the day before. The Today screen names the day and offers the new day instead.
- At any other time it belongs to today, and the Today screen offers yesterday if yesterday has no receipt. Once today's receipt is printed, yesterday is not brought up again.
- An open check-in keeps its day while somebody is busy with it, even when midnight or 4:00 passes. After half an hour away, on a later day, it asks which day it is for before anything is added. Nothing written is ever moved to another day.
- A new check-in can be for today or yesterday, not further back. An unfinished one can be finished at any time. The Today and Receipts screens say so.

## The receipt

Printed in this order. A part with nothing in it is left out.

1. The word Receipt, the full date with its year, the name, and the time it was printed. If it was printed on another date, that date is shown beside the time.
2. The numbers that were given, each out of 5. Stress is written in words as well, because there 5 is not a good score.
3. What went well, in the person's own words, one line each.
4. What got missed, the same way, and why. One reason under several things says that it is for all.
5. Their own things, with the answer. The words are kept as they were that night, even if Settings change later.
6. One thing for tomorrow.
7. **Total: 1 day**, then **Nothing owed for this day**. Always the same.
8. A barcode of the date, and nothing but the date.

If every question was skipped it says "Nothing written down", and ends the same way.

**Save picture** makes a PNG, 1080 pixels wide, with everything on the receipt. A receipt with hundreds of lines is drawn smaller, because phones refuse very tall pictures. It is never cut. **Save picture**, **Edit** and **Delete** stay at the foot of the window, however long the receipt is. On a phone that supports it, the phone's own share sheet opens so the picture can go to the photos.

## Past receipts

- Listed by day, newest first, each with the first thing written that day. Unfinished check-ins are listed as "Not finished".
- **Edit** shows every answer. The receipt changes only when **Save changes** is pressed. Leaving with unsaved changes asks first.
- **Delete** asks first and names the day.

## The week

- Monday to Sunday, so a weekend stays together. **Earlier** and **Later** move by a week, as far as there are receipts.
- It shows how many receipts there are, the four numbers for each day, what went well, what got missed and why, and how often each of the person's own things was a yes, partly or not today.
- It has no averages, trends, comparisons or causes. A few days can't support them.
- Unfinished check-ins are not counted.

## What is saved

In the browser's own database (IndexedDB), and nowhere else:

- the name and up to three things to ask about
- for each day: the answers, and the date and time the receipt was printed

The app's own files are kept too, so it opens with the internet off.

**Backup** is one readable JSON file. **Restore** first says what is in the file and what it will do. Days that are missing here are added. Days that differ are only replaced if the person chooses that. Restore never deletes a day. A damaged file, or one from a newer version, is refused whole and changes nothing.

**Delete everything** asks first, says how many days go, and offers a backup. It can't reach traces that the browser may leave in its own files on disk, and the docs say so.

## Two tabs, and the back button

- A change in one tab shows up in the others.
- Each save says what it thinks it is replacing. If another tab changed that same answer in the meantime, nothing is written, and the person sees both versions and picks one. After that the page says that it is saved.
- If the day was deleted in another tab, the person is asked before it is saved again.
- A page the browser brings back with the back button reads its records again and works out the day again.
- If the browser can't save, the page says so and keeps the text on the screen.

## Left out on purpose

- Accounts, a server, sync, tracking, AI
- Points, levels, streaks and badges. A total that goes up and down grades the day, so every day comes to the same total.
- Reminders. A static page can't send one reliably.
- Goals, habits and emotions as pages of their own
- Questions about drinking, drugs, money or health. People can still write what they want.
- Averages, trends and "patterns"
- A lock or a password. The page says who can read it instead of pretending.
- Search, tags, photos, other languages
