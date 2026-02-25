# BuildExchange Pro

Full-stack construction marketplace connecting buyers and sellers of materials/products.

## Core Features

- Buyer catalog with search and category filtering
- Seller inventory management and product publishing
- Cart management with quantity controls
- Multiple fulfillment methods:
  - Delivery
  - Pickup
  - Site drop-off
  - Express delivery
- Multiple payment methods:
  - Card
  - Bank transfer
  - Cash on delivery
  - Credit line
- Order tracking dashboard
- Seeded demo accounts and catalog

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- Local JSON data store (`data/marketplace.json`) for persistence in this environment

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build Check

```bash
npm run build
```

## Demo Usage

- Use the top-right account switcher to switch between buyer/seller personas.
- Go to `Buy` for procurement and checkout.
- Go to `Sell` to publish products as the seller account.
- Go to `Orders` to view placed orders for the selected account.

## Important Paths

- `src/app/catalog/page.tsx` buyer interface
- `src/app/seller/page.tsx` seller interface
- `src/app/orders/page.tsx` order timeline
- `src/app/api/*` backend endpoints
- `src/lib/store.ts` persistent local datastore and seed bootstrap
