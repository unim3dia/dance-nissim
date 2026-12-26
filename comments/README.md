# Comments service

A small Cloudflare Worker with a D1 database that keeps the site's comments. Anyone can comment without signing in. The owner deletes comments or switches the whole feature off at `/manage`.

- Limits: 500 characters, no links, 3 comments a minute and 30 a day per person. Internet addresses are never stored, only a keyed fingerprint.
- `npx cf dev` runs it at http://localhost:8139 (open the site locally with `?comments` to use it), with `ADMIN_KEY=local-test-key` in a local `.env` file. `npm test` checks it, and empties the local comments.
- `npx cf deploy` publishes it. The first time, also apply `migrations/` to the new database and set the owner key with `npx wrangler secret put ADMIN_KEY --name dance-nissim-comments`.
- Then put the service address in `PUBLISHED` at the top of `../talk.js`. While that is empty, the comment button stays hidden on the public site.
