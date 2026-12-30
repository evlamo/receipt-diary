# Contributing

Bug reports and small fixes are welcome. The most useful thing right now is a report from a browser or phone that isn't tested yet: Safari, Firefox, or any real phone. Nobody has built it on Windows yet either.

## Reporting a problem

[Open an issue](https://github.com/evlamo/receipts/issues) with the browser and version, what you pressed, and the exact message. Issues can be read by others, so never attach your own receipts or backup. Make up a day that shows the same thing.

For a security problem, follow [SECURITY.md](SECURITY.md) instead.

## Setting up

You need [Node.js](https://nodejs.org/) 22.18 or newer.

```sh
npm ci
npx playwright install chromium
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the page with live reload |
| `npm start` | Builds it and serves the build |
| `npm run build` | Writes the static page to `dist/` |
| `npm test` | Unit tests |
| `npm run e2e` | Builds, then runs the browser tests |
| `npm run check` | Types, lint, unit tests, build and browser tests. Run it before a pull request |
| `npm run pictures` | Takes the pictures in `docs/images` again |

[How it works inside](docs/how-it-works.md) explains the folders. [The spec](docs/spec.md) says what the first version does. If a change makes the two disagree, change both.

## Rules worth knowing before a change

- **Nothing leaves the browser** unless the person saves a picture or a backup.
- **Nothing saved is replaced or deleted without telling the person.** That goes for other tabs and for restores too.
- **Every day ends the same way.** No points, streaks, grades or counts of missed days.
- **It repeats, and never advises.** No guesses about causes, and nothing about drinking, drugs, money or health.
- **A day is the person's own day.** Use the functions in `src/rules/day.ts`, never `toISOString`.
- **Old backups must keep opening.** If the format changes, raise its version and read the old one.
- One main button per screen, and few words.
- It works at 320 pixels wide, with a keyboard, and in light and dark.

## Pull requests

Keep each one to a single change, with a test that fails without it. A package you add needs a license that allows sharing, and a line in [THIRD_PARTY.md](THIRD_PARTY.md).

Plain words and no em dashes. Don't write that something was tested unless it was.

By contributing you agree that your work is released under the MIT license.
