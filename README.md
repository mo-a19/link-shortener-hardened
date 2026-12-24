# Snip: a link shortener

Paste a long address and share a short one. Guests can start without an account. People who sign in choose their own short names, edit links later and see the clicks. Every link has a QR code.

**Stack:** Next.js 16, React 19, TypeScript, Drizzle ORM, SQLite or Turso, NextAuth, Tailwind CSS, Vitest.

## What was fixed

This started as an open-source link shortener. Reading the code and running it showed these problems. Each fix has a test, unless it says otherwise.

| Problem                                                                                                                                                                  | Now                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| The home page sent the site owner's secret list id to every visitor. With that id in a cookie, a stranger could delete the owner's links, or take them all by signing in | The id never leaves the server, and a guest cookie cannot open a member's list |
| `javascript:` and `data:` addresses were accepted                                                                                                                        | Only http and https                                                            |
| Links lived in two databases. When two people asked for the same name, one of them could get the other's visitors                                                        | One database, and it decides who gets a name                                   |
| After an edit, addresses with a `%` broke the page                                                                                                                       | Every address stays exactly as typed                                           |
| The daily clean-up could be started by anyone if its secret was not set                                                                                                  | Closed without a secret                                                        |
| "Sale" and "sale" were half the same link, and clicks were lost                                                                                                          | One link, all clicks counted                                                   |
| The QR code held the long address, so scans were not counted and edits did not reach printed codes                                                                       | It holds the short link (checked in the browser)                               |
| Guests could make endless links                                                                                                                                          | 30 an hour for each address                                                    |
| Link previews were counted as clicks                                                                                                                                     | Only real visits count                                                         |
| A link could point to another link of the same site, which can go round for ever                                                                                         | Refused                                                                        |
| Every database query was written to the log, with people's data                                                                                                          | Removed (no automatic test)                                                    |
| The site of every link was sent to Google to get its icon                                                                                                                | Removed (no automatic test)                                                    |
| It needed a paid-type Redis service, Turso and two sign-in services before it could start                                                                                | It starts with a file on your computer                                         |
| There were no tests                                                                                                                                                      | 21 tests on a real database                                                    |

## Run it on your computer

You need Node.js 22.

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run dev
```

In `.env.local`, set `NEXTAUTH_URL` to `http://localhost:3000` and make a `NEXTAUTH_SECRET` with the command written in that file. The rest can stay empty.

On your own computer you can sign in with any email. The sign-in link is printed in the terminal. This way of signing in does not exist on a real site.

## Put it online

1. Make a free database at Turso. Put its address and token in `DATABASE_URL` and `DATABASE_TOKEN`, then run `npm run db:migrate`.
2. Set `NEXTAUTH_URL` to your own address, and `NEXTAUTH_SECRET`.
3. Add the keys of GitHub or Google sign-in.
4. Call `/api/cron` once a day with the header `Authorization: Bearer <CRON_SECRET>` to remove old guest links.

## Checks

```bash
npm test && npm run typecheck && npm run lint && npm run build
```

GitHub runs the same checks on every push.

## Limits

- Signing in with GitHub and Google, and the online Turso database, were not tested with real accounts.
- The limit for guests uses the visitor's address as told by the hosting service. Without a proxy in front, a visitor can fake it.
- Links are not checked against lists of dangerous sites. Add that before you open the site to everybody.

## License

MIT, see [LICENSE](LICENSE). Based on [cut-it](https://github.com/mehrabmp/cut-it). The QR code part comes from qrcode.react (ISC).
