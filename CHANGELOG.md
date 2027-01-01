# Changelog

What changed in Receipts, newest first.

## Not released yet

- Long answers hold 10,000 characters instead of 400. The box scrolls without cutting the text, and the page says how much is over the limit
- After a break of at least 30 minutes across 4:00, an empty check-in returns to **Today**. With answers, the page asks which day you mean. Reloading after the day changes does the same even after a shorter break
- **Print receipt** is now **Get receipt**
- **Restore a backup** opens the file picker right on the first screen
- **Save picture**, **Edit** and **Delete** stay at the foot of the window. The receipt fades out above them, so no line looks cut in half
- Every receipt now ends with "Nothing owed for this day". The old closing line was too close to one in another app. Saved days are not changed, and open with the new line
- The second half of a double click on a button does nothing, so it can't take back a number or skip a question
- The first screen says that this is a diary and that the total is always one day, and has "An example" above its receipt
- Stress is written in words on the receipt, such as "high, 4 / 5"
- **Why?** says when one reason stands for a whole list
- The screens say how far back a check-in can go, and that clearing the browser deletes the diary
- Two tabs can combine separate answers on the same draft or receipt. When they disagree, you can compare the two versions. The page checks again when you choose, without asking again just because you moved to another question or the answers and time now match
- On a page left open overnight, **Check in for yesterday** no longer starts the day before yesterday. If midnight passed and the day you meant is now too old to add, the page says so. Look at the dates it shows before you press again
- The question about which day you mean no longer takes the keys you are typing
- **Keep this tab's** keeps the answers and print time shown together. A draft picked over a receipt uses the receipt's time. If an answer needs shortening, you can do that before replacing the receipt
- If another tab makes a receipt, a check-in with nothing left to save closes. The page asks before putting different words into a new or replaced receipt, even one made in the same minute
- Just after midnight, an old address or the back button can't start a check-in for a day that is too old
- Settings says that it saves by itself, and **Week** counts personal things in days
- During a check-in the page tries to save the draft after two seconds of typing, not only after a pause
- Edit lets you correct an answer without shortening a different answer already on the receipt
- The menu and the week fit a phone at 200 percent zoom
- Week reaches receipts dated ahead, and the picture keeps right-to-left lines in order
- The build works with Windows folder names. It was never run on Windows
- Backups are now version 2. Files of version 1 still restore

## 1.0.0, December 30, 2026

The first version.

- Two first questions, both optional
- A check-in of four or five short screens, saved as you go
- The day printed like a store receipt, on the page and as a picture
- Past receipts that can be opened, edited and deleted
- A week view that repeats what the receipts say
- Backup, restore and delete everything
- Works with the internet off after the first visit
