# Ticket Portal (Ticket Command) - Phase 1

Dashboard only. Dummy data in src/main.js (DUMMY), Excel upload works in the browser.

## Run locally
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # outputs dist/

## Deploy
- Vercel: import the GitHub repo. Framework Vite, build `npm run build`, output `dist`.
- Cloudflare Pages: build `npm run build`, output directory `dist`.

## Code map (src/main.js)
CONFIG -> DataSource (swap to Supabase later) -> selectors -> renderers -> wiring.
