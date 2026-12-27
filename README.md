# HT7 Pay

The site at https://ht7pay.com. A free tool that plans a month of bills, finds the tight spot, and lets people practice agentic payments with play money. Nothing is paid until the person taps yes.

- `say.js` understands what people type. `engine.js` does the money math. `app.js` runs the page.
- `api/plan.js` is the live AI. It runs for everyone when `ANTHROPIC_API_KEY` is set in Vercel. Remove the key and the page goes back to the simple rules.
- `api/mcp.js` is the practice connector for Claude, ChatGPT, Grok and Gemini. `api/oauth.js` is its sign-in, and needs `HT7PAY_SECRET` (32+ random characters) in the host's private settings. `lib/card.js` is the card it shows. `lib/invites.js` says who can use it.
- No tracking, no build step. Pushing to `main` updates the site.
