# Third-party software and fonts

Receipts' own code is under the MIT license in `LICENSE`. What follows is not ours and is used unmodified.

## In the page

These end up in what `npm run build` writes. The build puts their full license texts in `licenses.txt`, which **Settings** links to.

| Package | Version | License | Source |
|---|---|---|---|
| React, React DOM | 19.3.1 | MIT | https://github.com/facebook/react |
| Scheduler | 0.28.0 | MIT | https://github.com/facebook/react |
| idb | 8.0.4 | ISC | https://github.com/jakearchibald/idb |
| Share Tech Mono, from Fontsource | 5.3.1 | SIL Open Font License 1.1 | https://github.com/fontsource/font-files |

The font's license allows bundling it and using it in pictures of any kind. It does not allow selling the font file by itself, and a changed version may not use the reserved name "Share".

The receipt, its barcode and the icon are drawn by Receipts' own code.

## Only for development

None of these are in the page.

| License | Packages |
|---|---|
| MIT | Vite, Vitest, oxlint, the React plugin for Vite, the type packages |
| Apache 2.0 | TypeScript, Playwright, fake-indexeddb |
| MPL 2.0 | axe-core and its Playwright package, and Lightning CSS, which Vite uses |

`package-lock.json` lists every package with its exact version and license.
