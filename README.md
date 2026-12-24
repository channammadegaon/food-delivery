# Tindi · Food delivery across India

[Live app](https://tindi-bengaluru.pages.dev/) · [PowerPoint](docs/Tindi-Professor-Demo.pptx) · [Demo accounts](#demo-accounts) · [Three-minute demo](#three-minute-presentation) · [Professor Q&A](#questions-a-professor-might-ask) · [Run locally](#run-locally)

Tindi lets a customer and a restaurant follow the same food order from checkout to delivery. The customer places an order and tracks it. Restaurant staff control its progress. Both accounts see the saved result.

## Professor demo kit

**Start with the [five-slide PowerPoint](docs/Tindi-Professor-Demo.pptx).** On GitHub, choose **Download raw file** and open it in PowerPoint. Use Presenter View to see the speaking cues. The live demo runs in a browser without a local installation.

| Resource | When to use it |
| --- | --- |
| [PowerPoint with speaker notes](https://github.com/channammadegaon/food-delivery/raw/refs/heads/main/docs/Tindi-Professor-Demo.pptx) | Introduce Tindi and the ₹170 Dosa Club order. Slide 5 links to the live app. |
| [Customer profile](https://tindi-bengaluru.pages.dev/#profile) and [restaurant dashboard](https://tindi-bengaluru.pages.dev/#kitchen) | Open in separate signed-in browser profiles for the live walkthrough. |
| [Architecture](docs/architecture.svg) and [order flow](docs/order-flow.svg) | Open the diagrams individually for a closer look at slides 3 and 4. |
| [Both diagrams in one PDF](docs/Tindi-diagrams.pdf) | Project or print a two-page reference. |
| [Questions and answers](#questions-a-professor-might-ask) | Review permissions, price validation, update timing and demo limits. |

**Access before the demo** — Ask the project owner for repository access and the two demo passwords privately. Presenters only need Tindi logins to run the website. Keep personal credentials and admin dashboards private.

**Demo scope** — All locations share 16 fictional restaurants and 136 menu entries. Prices are in rupees. Location checks cover format only. No payment, courier dispatch, GPS tracking or physical delivery takes place. Use fictional addresses.

## Demo accounts

Open [Tindi Profile](https://tindi-bengaluru.pages.dev/#profile) in two separate browser profiles or one regular window and one private window. Two tabs in the same profile can share a login. Choose **Sign in** in each window before screen sharing.

| Window | Tindi email | What to check |
| --- | --- | --- |
| Customer | `customer@tindi.example` | Check the email in Profile. Start with an empty cart. This account has order history and no restaurant dashboard. |
| Restaurant | `dosa-club@tindi.example` | Open **Profile → Restaurant dashboard**. Check that **Dosa Club** is selected and keep the order list visible. |

Use only fictional addresses. Demo accounts retain saved details and previous orders between presentations. Staff can see all Dosa Club orders, so match the newest order by time, total and add-on. Sign out of both windows after the demo.

**Account setup for the project owner** — Create each missing user in Supabase under **Authentication → Users → Add user → Create new user**. Set different passwords and keep **Auto confirm user** checked. These demo addresses have no inbox for password resets. Keep passwords out of GitHub and the slides. Leave the customer out of `public.staff`. Only the restaurant login needs a Dosa Club assignment.

## Three-minute presentation

**Opening line** — “What stops a customer from changing an order price or marking their own meal as delivered? I'll show one order from both sides, then explain the database checks behind it.”

| Time | Slide or window | What to show |
| --- | --- | --- |
| 0:00–0:25 | Slides 1–2 | Introduce the Dosa Club order. At the original prices, a ₹120 masala dosa, ₹20 extra ghee and ₹30 delivery add up to **₹170**. |
| 0:25–0:50 | Slide 3 · Architecture | Both accounts use the same web app. Supabase verifies each login. PostgreSQL checks permissions and recalculates the total. |
| 0:50–1:10 | Slide 4 · Order flow | Follow the first row from left to right. Then trace each staff action back to the status the customer sees. |
| 1:10–1:55 | Slide 5, then customer window | Choose **Jaipur** or **302001** in the header and click **Use location**. Search for **Dosa Club**. Add a **Masala Dosa** with **Extra ghee**. Enter “Flat 4, Demo Apartments” in the cart and click **Place demo order**. |
| 1:55–2:40 | Restaurant window | Find the newest **Order placed** entry by time, total and add-on. Click **Accept order**, **Send for delivery**, then **Mark delivered**. Pause after each click so the customer screen can update. |
| 2:40–3:00 | Customer window | Open **Profile → Order history**, reload and reopen the receipt. Point out that the order still says **Delivered** and that the customer has no staff controls. |

**Verified example** — The two demo accounts completed a ₹170 Jaipur order with extra ghee. Each status appeared automatically, the cart cleared and the customer could reopen the delivered receipt after reloading. For the next presentation, look for a new **Order placed** entry even if an older receipt has the same total.

**If the order is missing**, check that the customer signed in before ordering and that the staff account is assigned to the same restaurant. Guest orders stay on the device and progress automatically in about 30 seconds. Signed-in orders require staff action. The restaurant checks every 8 seconds and the customer every 10 seconds while their pages are visible.

## Architecture

![Cloudflare serves two browser sessions. Supabase Auth identifies the user, and database policies control access through the Data API.](docs/architecture.svg)

Cloudflare Pages serves one React application. The browser uses the Supabase JavaScript client for email sign-in and database requests. PostgreSQL checks each write, so changing what the screen displays cannot change the accepted price or grant staff access.

| Table | Purpose | Access |
| --- | --- | --- |
| `restaurants` | Restaurant details, sample times and delivery fees | Public read |
| `menu_items` | Dishes, prices, add-ons and availability | Public read. Assigned staff can update price and availability. |
| `customer_state` | Cart, saved addresses and revision number | Owner only. The app checks the revision when saving. |
| `staff` | Links a user to one or more restaurants | Users read their own assignments. The project owner grants access. |
| `orders` | Receipt, destination, total and status | Customers read their own orders. Staff read and advance orders for assigned restaurants. |

## Order flow

![The customer submits a cart, PostgreSQL validates it and staff advance the order from placed to delivered. Rejection is possible only at the start.](docs/order-flow.svg)

The checkout trigger compares the submitted items with the saved cart, checks the location format, quantities, availability and add-ons, then recalculates the total. A successful transaction stores the receipt, saves the address and clears the cart together. If validation fails, the changes roll back.

### Questions a professor might ask

- **Can someone change the total in the browser?** PostgreSQL compares the order with the saved cart and calculates the bill from menu prices, add-ons and delivery fees. It rejects a mismatched total.
- **Why use polling?** The two visible screens make simple periodic queries. This keeps the demo easy to follow but introduces a delay and repeated requests. A larger deployment could subscribe to order changes.
- **Can a customer skip straight to Delivered?** Row-level security restricts status updates to assigned staff. A database trigger also prevents staff from skipping steps. Staff can reject only a newly placed order.
- **How does India-wide selection work?** The app accepts a city name or a six-digit PIN starting with 1–9. It saves one address per location. It does not resolve PINs to cities, so the two labels are separate. Delivery times are illustrative. Real coverage would require a verified service area per restaurant.
- **What is actually live?** Email authentication, menus, saved carts, orders and staff changes use Supabase. Payments and logistics are simulated. The project uses free hosting and database tiers, subject to usage limits.

## Run locally

Use Node.js 24, npm and Chrome for browser tests. From the repository root run the following commands.

```sh
npm ci
npm run dev
```

Without environment variables, the app runs in guest mode. For the two-account demo, use the deployed website or configure a connected build.

### Connect a fresh Supabase project

1. Apply the SQL files in [supabase/migrations](supabase/migrations) in filename order, then run [supabase/seed.sql](supabase/seed.sql). The existing live project is already configured.
2. Create an untracked `.env.local` at the repository root with the project's public values. Restart Vite after changes. Never expose a service-role key, password or database connection string in the browser.
3. In Supabase Auth, set the Site URL and allow the exact app redirect URL. Create two confirmed demo users or configure confirmation email. Google login is optional and disabled by default.
4. In the Supabase table editor, add a row to `public.staff` with the restaurant user's UUID in `member` and the desired restaurant's numeric ID in `shop`. Leave the customer unassigned. Reload the restaurant profile after granting access.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
```

### Test and deploy

| Command | Purpose |
| --- | --- |
| `npm test` | Build and test checkout, profiles, responsive layouts, city and PIN entry, and the shared menu. Run in a clean guest-mode checkout. |
| `npm run test:backend` | Check PostgreSQL rules locally with PGlite and exercise both roles with mocked network responses in Chrome. |
| `npm run build` | Type-check and create a single-file build in `dist/index.html`. Supply the public variables at build time for a connected deployment. |

The current Cloudflare Pages project uses manual uploads. Publish only the contents of `dist`. A GitHub push alone does not update the website. Never upload `.env.local`, `test-dist` or test screenshots.

### Code map

- [main.tsx](main.tsx) and [style.css](style.css) — customer screens, location entry and responsive layout.
- [cloud.tsx](cloud.tsx) — Supabase client, sessions, catalogue loading and restaurant dashboard.
- [data.ts](data.ts) and [seed.mjs](seed.mjs) — fictional catalogue and SQL seed generator. Preserve restaurant and dish positions when editing. Saved orders and the WebP photo sheets use these IDs.
- [Database tests](db-test.mjs) and [two-role browser tests](cloud-test.mjs) — reproducible checks for access, checkout and progression.
