# PlotWeigh

![plotweigh](docs/screenshot.png)

## Problem

Rubber and other smallholder cooperatives weigh deliveries from thousands of farmers into one mixed batch, recorded on paper slips. Once mixed, a batch cannot be traced back to the specific plots that supplied it. When a buyer runs EUDR-style due diligence and asks "which plots fed this consignment, and are any of them deforestation risk?", the cooperative has no answer, and the buyer discounts or rejects the whole batch.

## Approach

PlotWeigh is a weighbridge-side capture tool, not a full traceability platform. It assumes farmers and their plot polygons are already on file (captured once, during registration) and focuses on making every weigh-in fast enough to use under real weighbridge pressure while still stamping the ticket with a farmer ID and a plot geometry.

Four screens:

- **Weigh** (`/weigh`) — look up a farmer by ID/name in under a second, pick the plot the delivery came from, enter the weight, confirm. Target: under 20 seconds per ticket.
- **Plot check** (`/weigh/plot/[plotId]`) — shows the plot polygon on a map before the ticket is confirmed, so the weighbridge clerk can catch a wrong plot pick before it's committed.
- **Tickets** (`/tickets`) — the daily log: every ticket issued, filterable by day and buyer, exportable as CSV for buyers who want to run their own checks.
- **Registry** (`/registry`) — office admin screen for creating/editing farmers and drawing or editing their plot polygons. This is the only screen where polygon editing happens; the weighbridge screens only read plots, never edit them.

The database enforces the one invariant that actually matters: a ticket's plot must belong to the ticket's farmer. That's a trigger (`tickets_plot_farmer_match`) rather than a plain foreign key, because a foreign key alone can't express "this plot belongs to this farmer." If that check were only in application code, a bug in one API route could silently produce a ticket that points at someone else's plot.

## Stack

- Next.js (App Router) + TypeScript
- PostgreSQL + PostGIS for plot polygons and area/validity checks
- Leaflet for map rendering and polygon drawing
- Vitest for unit tests

## Running it

1. Copy `.env.example` to `.env` and point `DATABASE_URL` at a Postgres instance with the `postgis` and `pgcrypto` extensions available (a local Postgres with `CREATE EXTENSION` privileges is enough; the schema creates both extensions itself).
2. Install dependencies:
   ```
   npm install
   ```
3. Load the schema and seed data:
   ```
   psql "$DATABASE_URL" -f db/schema.sql
   psql "$DATABASE_URL" -f db/seed.sql
   ```
4. Start the dev server:
   ```
   npm run dev
   ```
5. Run tests:
   ```
   npm test
   ```

## Design tokens

UI uses a fixed token set (warm paper background, dark brown accent, IBM Plex Sans/Mono, 2px radius) defined once in `src/app/globals.css` and referenced by the components — no ad hoc colors in component code.
