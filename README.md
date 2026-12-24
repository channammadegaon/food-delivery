# Tindi · Food delivery across India

[Open Tindi](https://tindi-bengaluru.pages.dev/) · [Architecture](docs/architecture.svg) · [Order flow](docs/order-flow.svg) · [Run locally](#run-locally)

Tindi is a college project that demonstrates how a customer and a restaurant coordinate an order. A customer chooses a city or PIN, customises a dish and checks out. Restaurant staff update the order from a separate account. The customer sees the changes and can reopen the receipt after signing in again.

**Demo scope** — All locations share 16 fictional restaurants and 136 menu entries. Prices are in rupees. Location checks cover format only. No payment, courier dispatch, GPS tracking or physical delivery takes place. Use fictional addresses.

## Three-minute presentation

**Before presenting**, open the [profile page](https://tindi-bengaluru.pages.dev/#profile) in two separate browser profiles or in a regular window and a private window. Two tabs in one profile can share a login. Sign in before screen sharing. Keep both windows visible side by side.

- **Customer window** — Sign in with the customer account. Start with an empty cart.
- **Restaurant window** — Sign in with the staff account. Open **Profile → Restaurant dashboard** and check that **Dosa Club** is selected. Keep the order list in view.

**Opening line** — “What stops a customer from changing an order price or marking their own meal as delivered? I'll show one order from both sides, then explain the database checks behind it.”

| Time | What to show | What to explain |
| --- | --- | --- |
| 0:00–0:30 | Click the location in the header. Enter Jaipur or 302001, choose **Use location**, then search for Dosa Club. | Any city name or six-digit PIN can select a demo location. The menu is shared across India. |
| 0:30–1:00 | Add a Masala Dosa with extra ghee. Open the cart, enter a fictional street such as “Flat 4, Demo Apartments” and place the demo order. | At the original menu prices, ₹120 + ₹20 + ₹30 delivery = **₹170**. The database recalculates the total. |
| 1:00–1:40 | Find the newest **Order placed** entry by time, total and add-on. Click **Accept order**, **Send for delivery**, then **Mark delivered**. Wait for the customer screen to update after each click. | Both accounts read the same order. Staff control progress. Each browser checks for changes periodically. |
| 1:40–2:05 | Open **Profile → Order history** as the customer, reload and reopen the receipt. | The order persists in PostgreSQL. The customer has no restaurant controls. |
| 2:05–3:00 | Show the diagrams below. Trace one order from the browser to PostgreSQL and back. | Explain who can read the record, how the price is checked and why updates take a few seconds. |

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
