# Naviwealth — Phase 2 Design

**Status:** Draft — pending designer review
**Prepared by:** Office Hours session, 2026-03-25
**Handoff:** Pass to designer for UI/UX confirmation, then to programmer for implementation

---

## Overview

Phase 1 is live and running. Phase 2 is a full upgrade that adds:

1. **Real-time scale** — support up to 1,000 concurrent players per session
2. **Facilitator / Agent mode** — a coach role that observes and guides players live
3. **Player login portal** — a separate website where players have persistent accounts and session history

Phase 1 stays live as-is. Phase 2 is a new build.

---

## User Roles

| Role | Description | Access |
|------|-------------|--------|
| **Core Admin** | Platform operator (agency / education platform team) | Full platform access — all accounts, credits, billing |
| **Normal Admin** | Client (event organiser, trainer, school) | Create and manage their own game sessions |
| **Facilitator / Agent** | Financial coach or educator | Observe live sessions, send guidance to players — no config or billing access |
| **Player** | Participant (student, workshop attendee) | Join sessions via game code, view own game history |

---

## Feature 1: Real-Time Scale (1,000 Players)

**What changes from Phase 1:**
- Game state moves from the browser to a server — all players see the same live data
- Stock price ticks, events, and scores update in real-time for every connected player
- Admin dashboard updates live as players join and their scores change

**Admin experience:**
- Create a session → system generates a 6-digit game code
- Share code with up to 1,000 participants
- Watch all players join in real-time on the admin dashboard
- Trigger events, tick stocks, end game — all updates push instantly to every player

**Player experience:**
- Open the player portal website
- Enter the 6-digit game code
- See live updates: their own cash, assets, passive income, happiness index
- See events as they are triggered by the admin

---

## Feature 2: Facilitator / Agent Mode

**What it is:**
A new role for a financial coach or educator to join a live session as an observer and guide. They do not control the game — they support the players.

**How facilitators are added:**
- Normal Admin invites a facilitator to a session (by email or shared link)
- Facilitator logs in and joins the session

**Facilitator dashboard (separate view):**
- Live grid of all players showing: name, cash, passive income, assets, happiness index
- See which events have been triggered and when
- Sort/filter players by any metric (e.g., lowest happiness, highest passive income)

**Facilitator actions:**
- Send a private tip or message to an individual player
- Broadcast a message to all players in the session
- View the event feed (same as admin, read-only)

**Facilitator does NOT have access to:**
- Game configuration (event sets, stock sets, max players)
- Credit balance or billing
- Creating or ending sessions

---

## Feature 3: Player Login Portal

**What it is:**
A separate website (separate URL from the admin dashboard) where players create accounts, join sessions, and track their history.

**Pages / Screens:**

### Landing Page
- Headline introducing Naviwealth
- Two CTAs: "Join a Game" and "Log In / Sign Up"

### Sign Up / Login
- Register with phone number (OTP) or email
- Returning players log in to see their history

### Player Dashboard (after login)
- Summary: total sessions played, best passive income achieved, average happiness score
- List of past sessions with date, game code, and final score
- "Join a new session" button

### Join Session
- Enter 6-digit game code
- Confirm name → enter live game

### Live Game View (during a session)
- My financial snapshot: Cash, Assets, Passive Income, Happiness Index
- Passive Income Ratio gauge
- Event feed: see events as they are triggered
- Stock prices: live chart of current stock values
- Facilitator messages: tips from the coach appear here

### Post-Game Summary (after session ends)
- How my numbers changed from start to finish
- Comparison: my final score vs. other players (ranked)
- Shareable summary card (for social media)

---

## Admin Dashboard Upgrades (Phase 2)

The existing admin dashboard stays but gains these new capabilities:

### Session Management
- Session history: list of all past sessions with player counts and dates
- Export session results (CSV) for reporting to clients

### Facilitator Management
- Invite a facilitator to a specific session
- View which facilitators are currently active in a session

### Player Management (in live session)
- See all players' live financial state
- Manually adjust a player's values if needed (admin override)
- Remove a player from a session

### Package / Event Set Management (improvement from Phase 1)
- Visual editor for event sets (instead of hardcoded data)
- Visual editor for stock sets

---

## Screen List (for Designer)

### Admin Dashboard
1. Login page
2. Overview / Home
3. Create session (game setup)
4. Live session room (player list + event controls + stock chart)
5. Invite facilitator flow
6. Session history list
7. Session detail (past session results)
8. Package / event set editor
9. Normal admin management (Core Admin only)
10. Credits / billing (Core Admin only)

### Player Portal (new website)
1. Landing page
2. Sign up page
3. Login page
4. Player dashboard (home after login)
5. Join session (enter game code)
6. Live game view (during session)
7. Post-game summary

### Facilitator View (new)
1. Login page
2. Live session observer dashboard (player grid + metrics)
3. Message / broadcast panel

---

## Open Questions for Designer

1. **Branding:** Is the player portal branded as "Naviwealth" or under the education platform partner's brand?
2. **Language:** Does the player portal need bilingual support (English / Bahasa Malaysia / Chinese)?
3. **Mobile:** Should the player live game view be mobile-first? (Players may join on phones)
4. **Facilitator messages:** Should these appear as a popup/toast to the player, or as a feed on the side?
5. **Post-game summary:** Should this be shareable to WhatsApp/social media?

---

## Open Questions for Programmer

1. **Phase 1 player data:** Do existing Phase 1 players need accounts migrated, or do they start fresh?
2. **Credits system:** Does the existing credit/billing model carry forward to Phase 2?
3. **Real-time technology:** Programmer to decide best approach for 1,000 concurrent players (WebSocket, SSE, BaaS, etc.)
4. **Hosting:** Programmer to decide infrastructure — the design assumes two separate web apps (admin + player portal)

---

## Success Criteria

- [ ] 1,000 players can join and play a single session simultaneously without lag
- [ ] Facilitator can see all players' live metrics, updated in real-time
- [ ] Players can sign up, log in, join a session, and see their history in under 2 minutes
- [ ] Admin can create, run, and end a session without technical knowledge
- [ ] Post-game summary is clear enough for a player to share and feel proud of

---

## What is NOT in Phase 2

To keep scope clear:

- No native mobile app (web only)
- No AI-generated financial advice or automated coaching
- No payment gateway for players (admin billing only)
- No white-label customisation per client (Phase 3 consideration)
