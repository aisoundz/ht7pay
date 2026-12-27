# HT7 Pay

The site at https://ht7pay.com. A free tool that plans a month of bills, finds the tight spot, and lets people practice agentic payments with play money. Nothing is paid until the person taps yes.

- `say.js` understands what people type. `engine.js` does the money math. `app.js` runs the page.
- `api/plan.js` is the live AI. It runs for everyone when `ANTHROPIC_API_KEY` is set in Vercel. Remove the key and the page goes back to the simple rules.
- `api/mcp.js` is the practice connector for Claude, ChatGPT, Grok and Gemini. `api/oauth.js` is its sign-in, and needs `HT7PAY_SECRET` (32+ random characters) in the host's private settings. `lib/card.js` is the card it shows. `lib/invites.js` says who can use it.
- `lib/store.js` and `lib/ledger.js` keep saved records and enforce one yes per purchase, the off switch and the daily limit. They need an Upstash Redis store connected in Vercel. `api/controls.js` is the person's own page at `/controls`.
- `lib/link.js` and `api/wallet.js` connect a Link wallet. Draft, test mode only, and off unless `HT7PAY_WALLET` is `test`. There is no real-money setting.
- `wallet/buy.mjs` runs on the owner's own computer for a first small purchase with Link ($25 at most).
- Tests: `node test/wallet.js`, `node test/sign-in.js` and `node test/safety.js` (needs redis-server).
- No tracking, no build step. Pushing to `main` updates the site.
