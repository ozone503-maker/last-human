# LASTHUMAN

Store for lasthuman.shop.

It looks like an old 1990s homepage on purpose: Times, gray background, blue underlined links, tables and rules. All the styling is in `public/store.css`.

Plain HTML and CSS on Vercel, Stripe Checkout, Printify print on demand. Built from Store Kit.

## Add your art

- Drop images in `public/art/`. No AI generated art and no Canva art.
- The top of the home page shows picked apparel with its real Printify photos, above the first line: `"featured"` under `page` in `store/config.json`, a list of `{ "id": product id }`, with an optional `"image"` to show one of its other photos (the red AI HATER CLUB cap uses its second). The old coming-soon slots and their code drawings were removed (Jessie, Dec 15).
- The 12 LASTHUMAN logos (A to L, transparent PNGs) are in `public/art/logos/`. The header on every page uses C, the wide black-framed one, from a smaller copy: `mon-afternoon-lasthuman-c-header.png`. To swap it, change the `<img>` in the header of each page and in `api/product.js`.
- Page titles and section headings (`h1`, `h2` and the shop shelf names) are drawn by `public/ransom.js` as square ransom tiles in worn typewriter ink, black, white and newsprint gray only, to match the logo. The words stay real text. The typewriter fonts are in `public/fonts/` with their licenses. News headlines stay plain.
- Point a product at a picture with `"image": "art/your-file.png"` in `store/catalog.json`.
- Extra clip art on the home page: add `"banner": "art/banner.png"` or `"clipart": ["art/a.png", "art/b.png"]` under `page` in `store/config.json`.
- Your words on the home page go in `store/config.json` under `page`:
  - `"words": [...]` are your lines, shown exactly as written in black strips down the home page: the first above the first pair of gear, the second between the gear, the rest just above the news. The shelves are spread down the page in `SHELVES` order: the first two shelves, then the next four (Bumper Stickers sits right after Stickers & Pins and stays hidden until it has products), then the rest under the news. `/store` is an exact copy of the home page (a test checks this). While `words` is empty the page shows "[Your words here]".
  - `"notice"` is an optional bold line under the title (none now).
  - Optional: `"headline"` replaces the LASTHUMAN title, `"news_title"` renames the News heading, `"footer"` replaces the bottom line.

## News

The home page and /news/ show real headlines about AI going wrong, pulled from public news feeds about every half hour. Only the headline, the source, the date and the story's own photo are shown. The photo comes from the feed, or from the article page's own preview image when the feed has none. Stories with no photo go in a plain list at the bottom, and each one links to the original story. Nothing is written or rewritten by us.

Topic pages live at /news/<topic>, like /news/job-loss, listed as plain links on every page: DEEP FAKES, SCAMS, JOB LOSS, KIDS AND AI, PRIVACY, SURVEILLANCE, ART THEFT, FAKE NEWS, BIG TECH, DATA CENTERS, ENERGY AND WATER, LEGISLATION and ACT NOW. Each topic has its own search phrases and words under `topics` in `store/news.json`. Add a topic there and it shows up in the list. ACT NOW shows the legislation headlines under a short list that links to the official USA.gov elected officials lookup.

Change what the main news list pulls in `store/news.json`: `searches` (search phrases, run through Bing News so each story comes with its photo), `feeds` (any RSS or Atom feed), `ai_words` and `fear_words` (a headline needs one of each to show), and `block_words` (headlines to skip).

## Products

Every product in `store/catalog.json` starts as "Coming soon". To make one sellable:

1. Make the product in Printify: `node tools/merch-factory.js` (needs PRINTIFY_TOKEN and PRINTIFY_SHOP_ID). It writes `printify_product_id` and `printify_variant_id` into the catalog.
2. Remove `"coming_soon": true` and set each variant to `"active": true`.
3. Set your prices.
4. Run `node tools/check-store.js` and `npm test`.

Human gear only: hoodies, sweatsuits, jackets, hats, jerseys.

## Vercel env vars

Set these in Vercel. Never commit them.

- STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
- PRINTIFY_TOKEN, PRINTIFY_SHOP_ID, PRINTIFY_WEBHOOK_SECRET
- KV_REST_API_URL, KV_REST_API_TOKEN (Upstash Redis, add the Upstash integration)
- ADMIN_TOKEN, UNSUBSCRIBE_SECRET
- RESEND_API_KEY, ORDER_EMAIL_FROM, ORDER_EMAIL_REPLY_TO, ORDER_EMAILS_ENABLED
- STORE_PUBLIC_BASE (https://lasthuman.shop)
- Optional: ORDER_PREFIX (default LH), STORE_KEY_PREFIX (default lh:)

Stripe webhook: `https://lasthuman.shop/api/stripe-webhook`

Printify orders are made as drafts. Nothing goes to production until you send it.

## Rules

- Never commit or paste a secret.
- Don't finish a checkout to test. Stripe is live.
- DNS for lasthuman.shop is pointed at Vercel only when Jessie says so.
