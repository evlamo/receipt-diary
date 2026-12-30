# Security

## Reporting a problem

Please report security problems privately, not in a public issue. Use GitHub's [private report form](https://github.com/evlamo/receipts/security/advisories/new) for this repository. It needs a GitHub account, and only the maintainer can see the report.

Say what you did, what happened, and which browser and version you used. Use a made up day. Never attach real receipts or a real backup.

There is one maintainer, no promised response time and no bounty.

## Which version is covered

Only the newest version gets fixes.

## What matters most

People may write very private things here. These would be serious:

- any way for an answer, receipt or backup to leave the browser without the person choosing it
- a backup file that runs code in the page
- a restore, or a second tab, that replaces or deletes a day without saying so
- anything still in the browser's database after **Delete everything**

## What it does and doesn't protect

There is no server that receives your days, so there is no copy to steal from one. The built page tells the browser to refuse every address but its own.

Days are not encrypted. Anyone who can use your browser profile can read them, and so can a browser extension you allow to read pages. Backups and pictures are ordinary files.

Browsers keep saved data per domain, not per folder. Any other page on the same domain as your copy of Receipts could read it. If you host it yourself, give it a domain of its own.

On a shared computer, save a backup and use **Delete everything** in **Settings** before you leave.

That button empties the page and its database, and nothing can be read in the page afterwards. **It does not wipe the disk.** The browser decides when its own files are cleaned, so traces of the old text may stay in them for a while, and somebody with access to the files and the right tools could read them. The page can't reach those files. If that matters to you, don't use a shared computer for this.
