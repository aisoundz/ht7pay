# HT7 Pay

The site at https://ht7pay.com. A free tool that plans a month of bills, finds the tight spot, and lets people practice agentic payments with play money. Nothing is paid until the person taps yes.

- `say.js` understands what people type. `engine.js` does the money math. `app.js` runs the page.
- `api/plan.js` is the live AI. It runs for everyone when `ANTHROPIC_API_KEY` is set in Vercel. Remove the key and the page goes back to the simple rules.
- `api/mcp.js` is the practice connector for Claude, ChatGPT, Grok and Gemini. `api/oauth.js` is its sign-in, and needs `HT7PAY_SECRET` (32+ random characters) in the host's private settings. `lib/card.js` is the card it shows. `lib/invites.js` says who can use it.
- `lib/builds.js` is the AnisBuilds connector at `https://connect.anisbuilds.com/mcp` (same Vercel project; the host decides which connector answers, see `atBuilds` in `lib/auth.js`; `/anisbuilds` on the old address still works): the lessons from anisbuilds.com and the teleprompter, plus every HT7 Pay practice tool. Same sign-in and account as `/mcp`. Test: `node test/builds.js`.
- `lib/city.js` counts the lights in the city at anisbuilds.com/city: one per account for each building, only after real use. `api/city.js` shares the three totals. `lib/citycard.js` draws the city inside the chat (tool `my_city`). Test: `node test/city.js`.
- `lib/store.js` and `lib/ledger.js` keep saved records and enforce one yes per purchase, the off switch and the daily limit. They need an Upstash Redis store connected in Vercel. `api/controls.js` and `lib/dash.js` are the person's dashboard at `/dashboard` (`/controls` still works): answer what's waiting, receipts, agents, daily limit, off switch. `dash.js` keeps it fresh.
- Practice only. There is no real-money sign-in, wallet or payment code. Regular and Link were taken out on Dec 30, 2026 and are in the history before that (commit 79dc12b).
- `lib/rank.js` ranks what an agent found (Practice only, tool `show_choices`): full total first, then returns, seller, condition and delivery. The agent can't rank and nobody can pay to move up. Test: `node test/choices.js`.
- Every search only finds new things, unless the person asks for used (`wantsUsed` in `lib/find.js`).
- `bills.js` is the bill side of the conversation: the plan, safe to spend, and calendar reminders. `engine.js` does the math and `api/plan.js` reads what they said. `money.html` only sends old links home.
- `ears.js` and `ears/` are our own listening for iPhones: a small English speech model that runs on the phone. About 43 MB, downloaded once and kept. Add `?ears` to use it in any browser, `?debug` to see each step.
- `voice/ht7-sting.mp3`, `ht7-work.mp3` and `ht7-found.mp3` are the HT7 sound. It plays while the wave is on the screen, only when talking.
- `icon-180.png`, `icon-192.png`, `icon-512.png` and `site.webmanifest` are the Home Screen icon and name. Phones keep the old icon until the page is added again.
- `lib/guests.js` is one-tap connecting: Connect makes a practice account that's only a random number, with daily limits and a 60-day life. `HT7PAY_GUESTS=off` closes it. The owner's dashboard shows how many connected and how many paid once. Test: `node test/guests.js`.
- `learn.html` teaches agentic payments and connectors in four steps. Move Gemini and ChatGPT from Coming next to Ready only after a real run in each. Recheck each app's steps when they change.
- `privacy.html` says what is collected. Update it whenever that changes.
- `lib/away.js` handles tickets, flights, restaurants and rides: it fills in a search at Ticketmaster, Google Flights, Google Maps or Uber. `lib/tickets.js` shows real events instead once `TICKETMASTER_KEY` is in Vercel. HT7 Pay never books or pays for these. Test: `node test/away.js`.
- `api/early.js`, `early.js` and `lib/early.js` are the early access list: an email on the home page, and Let in or Remove on the owner's dashboard (`owner: true` in `lib/invites.js`). Letting someone in only marks them. `lib/note.js` emails the owner when someone new signs up, through a small script in the HT7 Pay Gmail account (`tools/note.gs`), once `NOTE_URL` is set. Test: `node test/early.js`.
- Tests: `node test/practice.js`, `node test/sign-in.js`, and with redis-server: `node test/safety.js`, `node test/dashboard.js`, `node test/practice-only.js`.
- No tracking, no build step. Pushing to `main` updates the site.
