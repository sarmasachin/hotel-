# QorMenu Super Admin (`/admin`) — Architecture & Automation Plan

> Built to integrate cleanly with `QorMenu`'s existing data modules (`staff-credentials`, `staff-session-store`, `hotel-properties`, `restaurant-places`, `feature-store`, `hotel-owner-billing`, `hotel-audit`, `landing-contact`) while keeping every file under 400 lines.

---

## 1. RBAC (Role-Based Access Control)

| Role | Scope | Allowed Routes & Actions |
| --- | --- | --- |
| `super_admin` | Platform-wide (All Restaurants & Hotels) | `/admin`, `/api/admin/*` — verify/suspend venues, manage all users/sessions, edit plans & feature flags, view analytics, audit logs & leads |
| `owner` | Owned Restaurant or Hotel(s) | `/owner` or `/hotel-owner` — manage own venue, menu, rooms/tables, staff, bills |
| `reception` | Assigned Venue | `/reception` (Restaurant) or `/front-desk` (Hotel) |
| `kitchen` | Assigned Venue | `/kitchen` (Restaurant) or `/room-service` (Hotel) |
| `waiter` | Assigned Restaurant | `/waiter` |
| `housekeeping` | Assigned Hotel | `/housekeeping` |

### Security Rules
- `proxy.ts` gates `/admin` & `/api/admin/*` with `hasStaffCookie` + `Cache-Control: no-store`.
- Every `/api/admin/*` route enforces `readStaffSession` + `staffCanUseSuperAdmin(session)` + CSRF + same-origin.
- Non-`super_admin` users visiting `/admin` redirect immediately via `staffHomeForUser(...)`.

---

## 2. Plan Lifecycle & 7-Day Auto-Disable Automation

Every Restaurant and Hotel tracks: `planName`, `status` (`trial` | `active` | `grace` | `suspended`), `startsAt`, `expiresAt`, `graceEndsAt` (`expiresAt + 7 days`).

1. **Before Expiry (`T - 7`, `T - 3`, `T - 1` days):**
   - Renewal reminder banner on owner dashboard + automated email (`nodemailer`).
2. **At Expiry (`Day T` → `grace`):**
   - **7-day grace window starts automatically** (service stays live).
   - Owner dashboard shows prominent countdown banner: *"Plan expired — X days left before service pauses."*
3. **After 7 Days (`Day T + 7` → `suspended`):**
   - **Automatic Disable:**
     - Guest Table QR (`/slug`) and Hotel Room QR (`/slug/room`) pause with a clean notice.
     - Staff boards (`/kitchen`, `/reception`, `/front-desk`, `/housekeeping`, `/waiter`, `/room-service`) stop accepting new orders/actions.
     - Owner dashboard restricts to **Plan / Renewal** view.
     - **Zero data deletion:** menus, rooms, orders, bills, and GST records remain intact.
4. **Renewal / Admin Override:**
   - On payment or Super Admin **`Extend Plan (+7 / +30 / +365 days)`**, status flips to `active` and all QR/boards resume immediately.
5. **Reliable Enforcement:**
   - `evaluateVenueBillingStatus(slug, now)` runs server-side on API/board requests so the 7-day rule enforces accurately even across server restarts.

---

## 3. Additional Platform Automations
- **Auto Trial on Signup:** New restaurant/hotel signups receive an automatic trial (`startsAt`, `expiresAt`) + welcome email.
- **Auto Session Revocation:** Suspending a venue or disabling a user immediately deletes their active tokens in `staff-sessions.json` (auto-logout on next request).
- **Brute-Force Lockout Monitor:** Surface locked accounts from `staff-guard.ts` in `/admin` with 1-click **Unlock**.
- **Expiry Watchlist:** Auto-populated list of venues expiring in 7 days or currently in Grace Period.

---

## 4. Admin Navigation Menu (`/admin`)

1. **Dashboard** — Platform KPIs (Total Restaurants, Hotels, Active/Grace/Suspended venues, Total Users, Live Sessions, Today's Orders, QR Scans, GMV) + Expiring/Grace alerts + Quick queues.
2. **Restaurants** — Search/filter all restaurants (`Active`, `Grace`, `Suspended`, `Verified`, `Pending`), inspect tables/UPI/GST, Pause QR, Verify, Suspend/Activate, Extend Plan.
3. **Hotels** — Search/filter all hotels, inspect rooms/active stays/room-service status, Verify, Suspend/Activate, Extend Plan.
4. **Users & RBAC** — Unified searchable table of all owners & staff across restaurants & hotels: Enable/Disable, Force Logout (revoke sessions), Password Reset, Last Login IP/Device.
5. **Verifications & Leads** — Pending venue KYC checks (Owner, GSTIN, UPI ID approve/reject) + Landing `#contact` form leads (`New` → `Contacted` → `Converted`).
6. **Plans & Feature Flags** — Plan pricing/limits + per-venue feature toggles (`feature-store.ts` & `hotel-owner-billing.ts`) + manual payment/invoice records.
7. **Analytics** — Daily/Weekly/Monthly Revenue & Orders (Dining vs Room Service vs Stays), QR Scan → Order conversion %, Payment split (UPI/Cash/Folio), Top & Inactive venues, **CSV Export**.
8. **Audit & Security Logs** — Immutable log of all `super_admin` actions, active sessions, and failed-login lockouts.

---

## 5. Implementation Phases (Each File `< 400` Lines)
- **Phase 1:** `super_admin` role in `staff-credentials.ts` / `staff-auth.ts` / `staff-route-access.ts` + `proxy.ts` `/admin` gate + `lib/platform-billing.ts` (7-day grace engine).
- **Phase 2:** `/api/admin/*` routes (`summary`, `venues`, `users`, `billing`, `leads`, `audit`).
- **Phase 3:** `/admin` UI shell (`AdminDashboard`, `AdminVenuesPanel`, `AdminUsersPanel`, `AdminPlansPanel`, `AdminAnalyticsPanel`, `AdminAuditPanel`) matching QorMenu's design system.
