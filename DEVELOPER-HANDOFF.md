# Naviwealth Phase 2 — Developer Handoff

**Prepared for:** Next developer picking up the real implementation  
**Status of this repo:** Frontend-only concept demo — no server, no database, no real auth  
**Your job:** Build the production system from this demo as a reference

---

## What this repo is

This is a clickable prototype built in plain HTML + vanilla JS. Everything runs in the browser:

- All state lives in `localStorage` under the key `stage2_demo_state_v1`
- There is no backend, no auth tokens, no network calls
- "Login" just sets a role flag in memory — there is no password check
- "Real-time" stock ticks are a `setInterval` in the browser — not a live feed
- Player data is seeded on first load from `src/store.js` `defaultState`

Use this as a **UI and flow reference**, not as a code base to extend.

---

## User roles

| Role | Demo login | What they can do |
|------|-----------|-----------------|
| Core Admin | `coreadmin@demo.com` | Full platform: manage normal admins, credits, event sets, stock sets, all games |
| Normal Admin | `admin1@demo.com` | Create and run their own game sessions, manage packages |
| Facilitator | _(not yet in demo)_ | Observe live session, message players — see `PHASE2-DESIGN.md` |
| Player | Phone: `0100000001`–`0100000006` | Join via 6-digit code, view own financial snapshot, see events |

---

## Screens in the demo and what to build

### Admin side (`/admin/*`)

| Demo route | What it shows | Build notes |
|-----------|--------------|-------------|
| `/login` | Email + role selector | Replace with real email/password auth (JWT or session cookie) |
| `/admin` | Overview: game status, code, player count | Dashboard pulling live data from API |
| `/admin/setup` | 3-step game creation wizard: config → ready → start | POST to create session, generates 6-digit code server-side |
| `/admin/live` | Live room: player list, event triggers, stock chart, tabs | WebSocket subscription for player joins and stock updates |
| `/admin/rank` | Leaderboard sorted by total value, passive income, happiness | Query live player metrics from DB |
| `/admin/event?id=` | Full-screen event card shown on projector | Triggered by admin, pushed to all player screens via WebSocket |
| `/admin/stock?symbol=` | Single stock sparkline | Live price series from DB |
| `/admin/all-stocks` | All 10 stocks in a grid | Same |
| `/admin/games` | Session history list + per-game player detail | Read from `games` + `game_players` tables |
| `/admin/packages` | 20 packages each linked to an event set and stock set | CRUD on `packages` table |
| `/admin/events` | Event set editor: create/edit/delete events and their KPI rows | CRUD on `event_sets` and `events` tables |
| `/admin/stocks` | Stock set editor: per-symbol series and volatility | CRUD on `stock_sets` and `stocks` tables |
| `/admin/player` | Player settings (Core Admin only) | User management for player accounts |
| `/admin/player-management` | Grid of all players across all sessions | Aggregate query across `game_players` |
| `/credits` | Normal admin credit balance and top-up (Core Admin only) | Debit/credit ledger table |
| `/core` | Core console: create normal admins, assign credits | Admin API endpoints |

### Player portal (`/player/*`)

| Demo route | What it shows | Build notes |
|-----------|--------------|-------------|
| `/player/login` | Phone → OTP → name entry flow | Real SMS OTP via Twilio / Firebase Auth / local provider |
| `/player/home` | Financial snapshot: cash, passive income, happiness gauge, passive income ratio, event feed | WebSocket subscription to their player row in the session |
| `/player/assets` | Asset breakdown by category | Read from `player_assets` |
| `/player/invest` | Investment allocation tabs | Read from `player_investments` |
| `/player/stocks` | Stock chart + portfolio holdings | Live stock series + player holdings |
| `/player/profile` | Player profile and session history | Read from `players` and `game_players` |

### Facilitator view (not yet in demo — design spec in `PHASE2-DESIGN.md`)

Build as a separate section, e.g. `/facilitator/*`:
- Login (shared auth, facilitator role)
- Live grid: all players with sortable columns (cash, passive income, assets, happiness)
- Private tip to one player (push message to that player's screen)
- Broadcast to all players in session

---

## Data model (what to build)

The demo's `store.js` `defaultState` implies this schema. Build it properly:

```
users
  id, email, phone, name, role (core|normal|facilitator|player),
  created_at

normal_admins           ← extends users
  id, credits, owner_user_id

sessions (games)
  id, code (6-char unique), name, status (setup|ready|running|ended),
  max_players, started_at, ended_at,
  event_set_id, stock_set_id,
  created_by (user_id), admin_id (normal_admin id)

session_facilitators
  session_id, user_id, invited_at

game_players
  id, session_id, user_id (nullable — guest players have no account),
  name, phone,
  cash, passive_income, passive_income_ratio,
  happiness_index, assets_value, total_value,
  joined_at, last_updated_at

event_sets
  id, name, created_by

events
  id, event_set_id, title, description, countdown_seconds,
  kpi_active_income, kpi_roi_pct, kpi_passive_income, kpi_cash_flow,
  kpi_expense, kpi_payment, kpi_asset_value, kpi_liability_loan, kpi_happiness

stock_sets
  id, name, created_by

stocks
  id, stock_set_id, symbol, name, currency, volatility_pct,
  price_min, price_max, initial_price

stock_ticks
  id, stock_id, session_id, price, ticked_at

packages
  id, name, event_set_id, stock_set_id, created_by, is_active

credit_ledger
  id, normal_admin_id, delta, reason, created_by, created_at

facilitator_messages
  id, session_id, sender_id, target_player_id (null = broadcast),
  body, sent_at

triggered_events
  id, session_id, event_id, triggered_at, triggered_by
```

---

## Real-time approach

The demo uses `setInterval` to fake live updates. For production with up to 1,000 concurrent players, choose one:

**Option A — WebSocket server (recommended for full control)**
- Use Node.js + `ws` or `socket.io`, or Go + Gorilla WebSocket
- One room per session identified by game code
- Admin triggers events/stock ticks → server broadcasts to all sockets in that room
- Player connects → server sends current session state + subscribes to updates
- Scales to 1,000 with a single server; add Redis pub/sub if you need multiple nodes

**Option B — Supabase Realtime (fastest to ship)**
- Postgres + Supabase Realtime (WebSocket built in)
- Admin writes to `triggered_events` or `stock_ticks` → all subscribed clients get the change via Realtime channels
- Built-in auth, row-level security, and REST API
- Zero WebSocket server to maintain
- Recommended if the team is small and wants to move fast

**Option C — Server-Sent Events (SSE)**
- Simpler than WebSocket, read-only push from server to client
- Fine for player screens (they only receive); admin still needs REST calls to trigger things
- Harder to scale past a single server without an event broker

---

## Authentication

| Role | Method |
|------|--------|
| Core Admin / Normal Admin | Email + password, JWT with short expiry + refresh token |
| Facilitator | Email + password (same system, different role) |
| Player | Phone number → SMS OTP → session token |

Suggested providers: Supabase Auth (handles all of the above), or Firebase Auth for phone OTP + custom JWT for admin roles.

---

## Two separate web apps (as designed)

`PHASE2-DESIGN.md` calls for two separate URLs:

1. **Admin dashboard** — `app.naviwealth.com` (or similar) — React / Next.js / SvelteKit
2. **Player portal** — `play.naviwealth.com` — same stack, mobile-first, optimised for phones

They share the same API and database. The facilitator view can live under either URL behind a role check, or be a third subdomain.

---

## What to reuse from this demo

| What | File | How to use |
|------|------|-----------|
| All screen layouts and flows | `src/app.js` | Copy the HTML templates as your UI reference; rebuild in your component framework |
| State shape | `src/store.js` `defaultState` | Use as your database seed and API response shape reference |
| Stock tick logic | `src/store.js` `tickStocks()` | Port the jitter + clamp logic to the server tick job |
| KPI field names | `src/store.js` player objects | Use these exact field names in your DB schema for consistency |
| Game code generator | `src/store.js` `generateGameCode()` | Port to server — generate on `POST /sessions` |
| Event KPI rows | `src/store.js` `defaultState.admin.events` | Use as seed data for your `event_sets` table |

---

## What NOT to carry forward

- The `localStorage` persistence layer — replace with a real database
- The single-file `app.js` structure — split into proper components
- The role switcher on the login page — in production, role comes from the auth token
- Hard-coded demo phones (`0100000001`–`0100000006`) — delete after testing
- The `items` / generic CRUD scaffold in `store.js` — leftover boilerplate, not needed

---

## Suggested tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | Next.js (React) or SvelteKit | Good for both SSR landing pages and SPA game views |
| UI | Tailwind CSS | Already used in the demo; copy styles directly |
| Charts | Recharts (React) or Chart.js | For stock sparklines and the passive income gauge |
| Realtime | Supabase Realtime | Fastest path to 1,000 concurrent players with no WebSocket server |
| Database | Postgres (via Supabase or Railway) | Structured data, row-level security, good JSON support |
| Auth | Supabase Auth | Handles email/password + phone OTP in one service |
| SMS OTP | Twilio (via Supabase Auth Twilio integration) | If SMS is required; WhatsApp OTP is also viable in Malaysia |
| Hosting | Vercel (frontend) + Supabase (backend) | Fast deploys, free tier for prototyping |

---

## Open questions to resolve before building

These are unresolved in the design spec:

1. **Player accounts** — Do players create a persistent account (email/phone), or are they always guests who join by code only? The demo supports both but the spec leans toward phone-based accounts.
2. **Bilingual support** — The demo has Chinese strings in event cards. Does the player portal need full BM/English/Chinese support? This affects the translation strategy from day one.
3. **Mobile-first player view** — Players likely join on phones. The player portal should be built mobile-first. Confirm before starting frontend work.
4. **Facilitator messages** — Should messages appear as a toast/popup on the player screen, or as a persistent feed? The demo has a feed; check with the product owner.
5. **Phase 1 data migration** — Are there existing player records to carry over, or does Phase 2 start fresh?
6. **Credit model** — Does the credit/billing system in the demo match the real pricing model? Confirm before building the ledger.
7. **Post-game summary sharing** — WhatsApp share card was listed as a goal. Confirm if this is in Phase 2 scope.

---

## Getting started checklist

- [ ] Read `PHASE2-DESIGN.md` fully — it has the product spec and screen list
- [ ] Open `index.html` locally and click through every role: Core Admin, Normal Admin, Player
- [ ] Decide on tech stack (see suggestions above)
- [ ] Resolve the open questions with the product owner
- [ ] Set up Supabase project (or chosen backend) and apply the schema above
- [ ] Build auth first (all three flows: admin email, player phone OTP, facilitator email)
- [ ] Build the session creation + game code flow
- [ ] Wire up real-time using the chosen approach
- [ ] Build player live view last — it depends on everything above
