# FPC Authentication, Session Management & Workspace Persistence — Complete Handover

| Field | Value |
|---|---|
| Document status | **Planning complete — implementation NOT started** |
| Date | 2026-12-02 |
| Frontend repository | `D:\Manoj_Space\projects\FPC` |
| Backend repository | `D:\Manoj_Space\projects\FPC Backend` (`FpcBackend.slnx`) |
| Approved scope | **Stage 1 only** (six decisions approved; all other stages need separate approval) |
| Source of truth | This document plus the two companion documents |
| Companions | `FPC_Authentication_Workspace_Implementation_Checklist.md`, `FPC_Authentication_Workspace_Decisions_and_Risks.md` |
| Implementation state | No production code, migration, SQL, configuration, or database state has been changed for this project. |

> **Banner:** Everything described here as a change is a **proposal**. Nothing in the Target Architecture, Database Design, or Blueprints has been implemented. The only work performed so far is code inspection and planning. An earlier, interrupted attempt created two prototype files; they were removed and no migration was generated.

### Legend used throughout

| Tag | Meaning |
|---|---|
| **[V]** | Verified by reading the current repository |
| **[P]** | Confirmed problem / defect |
| **[A]** | Approved decision (Stage 1) |
| **[D]** | Proposed design or implementation |
| **[F]** | Future-stage requirement (not approved) |
| **[?]** | Unresolved / requires confirmation |
| **[X]** | Explicitly excluded from Stage 1 |

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Project background](#2-project-background)
3. [Original problem statement](#3-original-problem-statement)
4. [Verified investigation findings](#4-verified-investigation-findings)
5. [Current architecture](#5-current-architecture)
6. [Target architecture](#6-target-architecture)
7. [Database design](#7-database-design)
8. [Backend implementation blueprint (B1–B12)](#8-backend-implementation-blueprint-b1b12)
9. [Frontend implementation blueprint (F1–F7)](#9-frontend-implementation-blueprint-f1f7)
10. [Authentication and session lifecycle](#10-authentication-and-session-lifecycle)
11. [Workspace and tenant resolution](#11-workspace-and-tenant-resolution)
12. [Security architecture](#12-security-architecture)
13. [Approved decisions](#13-approved-decisions)
14. [Stage-by-stage roadmap](#14-stage-by-stage-roadmap)
15. [Testing strategy](#15-testing-strategy)
16. [Scalability and performance](#16-scalability-and-performance)
17. [Deployment and rollback](#17-deployment-and-rollback)
18. [Risks and dependencies](#18-risks-and-dependencies)
19. [Unresolved decisions and assumptions](#19-unresolved-decisions-and-assumptions)
20. [Complete implementation checklist](#20-complete-implementation-checklist)
21. [Next AI execution instructions](#21-next-ai-execution-instructions)

---

## 1. Executive summary

The FPC platform is a multi-tenant application with a React/Redux Toolkit/RTK Query SPA and an ASP.NET Core (.NET 10) API backed by PostgreSQL. Authentication uses a 15-minute JWT access token in an HttpOnly cookie and a 7-day opaque refresh token persisted as a SHA-256 hash in `refresh_tokens`, with rotation and family-based reuse detection.

The reported defect — “workspace switching succeeds but does not stick” — is not a single bug. Investigation established six independent causes:

1. The selected workspace exists only as a JWT claim; no server-side session record survives refresh-token rotation, so `/auth/refresh` re-derives access with `targetFpcId: null` and resets the workspace.
2. `TenantResolutionMiddleware` resolves non-TSF tenants from the newest database membership and **ignores the JWT workspace claim**, so FPC admins with multiple memberships cannot switch tenants at all.
3. The frontend switcher never navigates after a successful switch.
4. Landing routes are hardcoded role ternaries in four places.
5. Silent refresh never dispatches `setCredentials`, leaving Redux and the tenant header stale.
6. Refresh and switch are not transactional or locked, so concurrent refreshes can create duplicate active tokens and trigger false theft detection.

The approved Stage 1 design adds a platform-level **`auth_sessions` table keyed by the existing refresh-token `FamilyId`**, stores the workspace on that session, and makes a single pure `WorkspaceAccessResolver` the authority for default, switch, claim and fallback resolution. Refresh and switch become serialized by a PostgreSQL transaction-scoped advisory lock plus a guarded `UPDATE`. Logout revokes the whole family. Legacy tokens are backfilled and may adopt their still-valid JWT workspace claim behind a flag. The SPA gets one `workspaceRoutes` policy, a `WorkspaceGuard`, switch-time navigation, a workspace epoch to reject stale responses, and Redux synchronization after silent refresh.

Stage 1 does **not** implement idle/absolute expiry, logout-all, session listing, device management, audit infrastructure, CSRF or rate-limit changes, session limits, partitioning, or cleanup. Those are staged separately.

**Current state: planning only. No code, migration, SQL, or database change has been made.**

---

## 2. Project background

### 2.1 Stack

| Layer | Technology (verified) |
|---|---|
| Frontend | React + TypeScript, Redux Toolkit, RTK Query, React Router (`createBrowserRouter`), Vite, Vitest + MSW, Tailwind/CSS components |
| Backend | ASP.NET Core on .NET 10, EF Core 10 + Npgsql, FluentValidation, Serilog, Hangfire, Valkey (optional cache) |
| Database | PostgreSQL, snake_case naming convention, EF global query filters, PostgreSQL Row-Level Security on tenant tables |
| Auth transport | HttpOnly cookies: `__Host-fpc-access` (Path=/, 15 min), `__Secure-fpc-refresh` (Path=`/api/v1/auth`, 7 days), JS-readable `XSRF-TOKEN` |
| Tests | xUnit + FluentAssertions + Moq; live PostgreSQL tests use a local connection string and skip gracefully when Postgres is unavailable. No Testcontainers, no `WebApplicationFactory`, no CI workflow directory. |

### 2.2 Authentication primitives [V]

- Access token: JWT with `nameidentifier`, `email`, `role`, `permissions`, and `active_fpc_id` claims. 15 minutes (`JwtOptions.AccessTokenLifetimeMinutes`).
- Refresh token: cryptographically random opaque value, SHA-256 hash stored in `refresh_tokens`; plaintext never persisted.
- `refresh_tokens` row: `user_id`, `token_hash` (unique), `family_id`, `expires_at_utc`, `is_revoked`, `revoked_at_utc`, `replaced_by_token_hash`, `created_by_ip`, `created_at_utc`.
- Rotation: each refresh revokes the presented token and inserts a replacement in the same family with a new 7-day expiry.
- Reuse detection: presenting an already-revoked token revokes all non-revoked tokens in the family.
- Password reset revokes all active refresh tokens for the user; password change does not.
- No session entity, no device record, no session listing, no logout-all, no token cleanup job.

### 2.3 Tenant model [V]

- `users` are platform-level.
- `user_fpc_memberships` associate users with FPCs and roles (`FpcAdmin`, `TsfAdmin`, others).
- Tenant-owned tables implement `IMustHaveTenant` and are protected by EF filters and PostgreSQL RLS.
- `refresh_tokens`, `users`, `fpcs`, and the proposed `auth_sessions` are platform-level and are **not** RLS-protected.
- `TenantResolutionMiddleware` establishes the tenant context used by the RLS connection interceptor.

---

## 3. Original problem statement

| # | Symptom | Root cause [V] | Impact | Stage 1 resolution [D] |
|---|---|---|---|---|
| 1 | Workspace switch succeeds but UI sometimes stays on the previous workspace | Switcher never navigates; landing logic is elsewhere and role-only | User believes the switch failed; subsequent clicks operate on a different tenant than the URL implies | Navigate through a single `workspaceRoutes` resolver after switch |
| 2 | Workspace not reliably preserved after page refresh | No server-side workspace; `/auth/me` rebuilds from claims but refresh resets to default | Workspace reverts without warning | Persist workspace on `auth_sessions`; refresh restores it |
| 3 | Access-token renewal resets workspace | `RefreshTokenAsync` calls `ResolveActiveAccess(user, targetFpcId: null)` | Any 401-triggered refresh moves a TSF to root / an FPC admin to first membership | Refresh resolves from the session and reissues the same workspace |
| 4 | New tab / browser restart inconsistent | New tab shares cookies, but silent refresh leaves Redux stale; restart depends on `/auth/me` | Header/profile disagree with the issued token; tenant responses can 403 | Sync Redux after silent refresh; `/auth/me` returns corrected workspace |
| 5 | FPC Admin with multiple memberships cannot switch | Middleware ignores the claim for non-TSF users and picks newest membership, cached 5 min | Switcher appears to work but data still comes from the other FPC | Middleware validates and honours the claim (approved decision 4) |
| 6 | Middleware ignores validated `active_fpc_id` for non-TSF | `ResolveAssignedTenantAsync` reads the DB, not the claim | Tenant isolation appears correct but workspace feature is non-functional for multi-membership | Claim-first validation with DB fallback |
| 7 | Redux can hold stale user/workspace after silent refresh | `baseQueryWithReauth` calls refresh via raw fetch and never dispatches | UI, tenant header, and token disagree; permission UI stale | `setCredentials` after refresh, guarded by workspace epoch |
| 8 | Login/2FA routing duplicated | Role ternaries in four components | Future routing changes diverge; TSF-in-FPC lands in the wrong place | Single landing resolver |
| 9 | Switch does not navigate | `handleSelectWorkspace` only notifies/closes | URL and workspace disagree; deep links broken | Navigate on success |
| 10 | Refresh concurrency causes unexpected logout | No transaction/lock; two rotations create two live tokens; reuse detection later revokes family | Random logouts under multi-tab/network retry | Advisory lock + transaction + 15 s re-rotation grace + guarded update |
| 11 | Logout revokes only the presented token | `RevokeRefreshTokenAsync` updates one row | Sibling tokens from another tab stay valid | Revoke the whole family and mark session revoked |
| 12 | Switch does not validate target FPC | TSF branch never loads the FPC | TSF can mint a token scoped to a nonexistent/deleted/inactive tenant | Validate existence, deletion, active state, membership |
| 13 | Lifecycle/device management incomplete | No session entity, no APIs, no cleanup, no audit | Cannot list/revoke devices, enforce limits, investigate reuse | Stage 2/3 (out of scope now) |

---

## 4. Verified investigation findings

### 4.1 Backend [V]

| Area | Verified behaviour |
|---|---|
| Session creation | None. `GenerateSuccessfulLoginResultAsync` creates only a refresh token with a new family. |
| Login | `LoginAsync` verifies password; if 2FA enabled, creates an OTP challenge and returns without cookies. |
| 2FA | `VerifyTwoFactorAsync` marks the challenge used, then calls `GenerateSuccessfulLoginResultAsync`. |
| Refresh | Loads token + user + memberships + FPC + role; checks revoked/expired; rotates; **no transaction, no lock, no `user.IsActive` check**; resolves workspace with `targetFpcId: null`. |
| Reuse | Revoked token → revokes all non-revoked family tokens → 401. Concurrent requests can both pass the check. |
| Switch | TSF: target not loaded/validated; role stays `TsfAdmin`; TSF permission set. Non-TSF: requires active, non-deleted membership. Preserves family when a current token exists. No transaction/lock; revokes only the presented token. |
| Logout | Reads refresh cookie, revokes that one token, clears cookies. Method has exactly one caller. |
| `/auth/me` | Uses claim `active_fpc_id`; for non-TSF with a stale claim and no membership, profile workspace can become null while the token still claims the FPC. TSF with a nonexistent claimed id returns that id. No session validation. |
| Change password | Updates hash and calls `GenerateSuccessfulLoginResultAsync` → new family; old refresh tokens remain valid. |
| Password reset | RepeatableRead transaction, revokes all active refresh tokens; does not touch sessions (none exist). |
| Deactivation | No admin endpoint sets `User.IsActive = false`; refresh does not check it; login/switch/`/me` do. |
| Membership removal | No session revocation; tenant caches up to 5 minutes. |
| FPC deactivation/deletion | `FpcService` sets `IsActive = false` / soft-deletes memberships; no token/session revocation. |
| Tenant resolution | TSF: route `fpcId` > `[AllowCrossTenant]` bypass > claim. Non-TSF: newest active membership from DB (claim ignored), cached 5 min. `X-Active-Fpc-Id` header is never read. |
| Platform-admin verification | DB check of `RoleType.TsfAdmin`, active membership and user, cached 5 min. |
| Profile | Permissions parsed from the active membership role only; TSF-in-FPC gets `[]` while the JWT has TSF permissions. |
| Switch `isTsfAdmin` check | `m.Role.Code == "TsfAdmin" && m.IsActive` (does not filter `m.IsDeleted`; minor). |
| Audit | `audit_logs` requires `FpcId` and is FORCE-RLS; no platform-level auth event store. |
| Rate limiting | `[EnableRateLimiting("auth")]` on the whole `AuthController` → 10 requests/min/IP covering login, refresh, `/me`, switch, change-password. Email policy 5/15 min. |
| CSRF | `XSRF-TOKEN` issued and echoed by SPA; **no server-side validation of `X-XSRF-TOKEN`** found. SameSite=Lax access / Strict refresh are the practical control. |
| Cleanup | No refresh-token or session cleanup. Hangfire daily retention jobs exist for email/invitations. |
| Migrations | Auto-run only when `AllowStartupMigrations`; production migration is a deployment step. |
| EF conventions | snake_case naming is global; soft-delete filters applied globally to every `BaseEntity`; concurrency requires explicit `Property(...).IsRowVersion()` per entity. |

### 4.2 Frontend [V]

| Area | Verified behaviour |
|---|---|
| Switcher | `OrganizationSwitcher.handleSelectWorkspace` awaits `switchFpc`, notifies, closes. No `navigate`. TSF lists all FPCs; non-TSF lists active memberships. |
| `switchFpc` | `onQueryStarted` dispatches `resetApiState()` then `setCredentials`; invalidates `Auth`/`Tenant`. |
| Silent refresh | Single-flight promise, raw `fetchBaseQuery` to `/auth/refresh`, retry on success; no Redux dispatch. 403 never refreshes. |
| Workspace drift protection | Base query discards tenant responses if `activeFpcId` changed during the request. |
| Bootstrap | `AppInitGate` runs `useGetCurrentUserQuery`; success dispatches `setCredentials`, failure `loggedOut`. |
| Guards | `AuthGuard` waits for `isInitialized`; `RoleGuard` checks role only. `/admin` allows only `TsfAdmin`; `/fpc` allows `FpcAdmin` and `TsfAdmin` with no workspace check. |
| Login page | Role ternary → `/fpc/dashboard` or `/admin/onboard`; 2FA challenge path navigates to `/verify-2fa`. |
| 2FA page | Two role ternaries (success and authenticated redirect). |
| Router | `LoginRoute` and `TwoFactorRoute` each use role ternaries. |
| Store | `authSlice` holds `activeFpcId`, `activeRole`, `currentUser`, `availableMemberships`; no persistence (by design). |
| Routing helpers | No `src/shared/routing` directory; no centralized landing helper. |
| Tests | Vitest + jsdom + MSW; base-query tests configure a real store with `rootReducer`. |

### 4.3 Earlier hypotheses that were wrong (do not “fix” these)

- `resetApiState()` before `setCredentials` in `switchFpc` is **not** a defect.
- `switchFpc` already preserves `FamilyId`; the bug is not family replacement.
- RTK Query cache purge on switch is already correct.
- The `X-Active-Fpc-Id` header is sent but unused; the fix is **not** to start trusting it.

---

## 5. Current architecture

### 5.1 Request and tenant flow [V]

```
Browser
  ├─ __Host-fpc-access (JWT, 15m) ──┐
  ├─ __Secure-fpc-refresh (7d) ─────┤
  └─ XSRF-TOKEN (readable) ─────────┘
                │
                ▼
      JwtBearerEvents.OnMessageReceived  (reads access cookie)
                │  claims: sub, role, permissions, active_fpc_id
                ▼
      CurrentUserService (UserId, Role, ActiveFpcId)
                │
                ▼
      TenantResolutionMiddleware
        ├─ TSF verified in DB (5m cache):
        │     route fpcId > [AllowCrossTenant] bypass > claim
        └─ non-TSF:
              newest active DB membership (5m cache)   ← claim ignored
                │
                ▼
      ITenantContext (FpcId / IsTsfAdmin / bypass)
                │
                ▼
      EF tenant filters + PostgreSQL RLS GUC (app.current_fpc_id)
                │
                ▼
      Controllers
```

### 5.2 Refresh flow [V]

```
POST /auth/refresh (refresh cookie)
  → hash lookup
  → if revoked: revoke family, 401
  → if expired: 401
  → revoke presented token
  → insert replacement (same family, +7d)
  → ResolveActiveAccess(user, targetFpcId: null)   ← workspace reset
  → new access JWT
  → Set-Cookie access + refresh
```

### 5.3 Workspace authority today [V]

| Carrier | Authority? |
|---|---|
| JWT `active_fpc_id` | Yes for TSF (after validation); ignored for non-TSF |
| `X-Active-Fpc-Id` header | **No** — never read by the API |
| Redux `activeFpcId` | UI/header convenience only |
| Database membership | Yes for non-TSF (newest membership), not the selected one |
| Session record | Does not exist |

---

## 6. Target architecture

### 6.1 Core model

```
users 1 ───── n auth_sessions 1 ───── n refresh_tokens
                    │
                    └── active_fpc_id (NULL = platform root)
```

An **authentication session** represents one independent login lineage: one browser profile on one device, from login until logout/revocation/expiry. Its `Id` **is** the refresh-token `FamilyId`, so session identity and reuse-detection lineage are the same thing.

### 6.2 Why this model

| Decision | Reasoning |
|---|---|
| Session keyed by `FamilyId` | The family already survives every rotation; reusing it avoids a second identifier and keeps reuse revocation and session revocation atomic |
| Workspace on the session | A workspace choice is per login/device, not per user; two devices must be able to view different FPCs |
| No new session id | A new id would require mapping table/session lookup on every refresh and could drift from family revocation |
| Tabs share a session | Tabs share cookies, therefore share family/session; no per-tab records |
| Browser profiles/devices create sessions | Separate cookie jars create separate families, hence separate workspaces |
| Backend is authority | The client never chooses the tenant; the access-token claim is validated against membership/FPC state per request |

### 6.3 Target request path

```
JWT signature
  → claims (role, active_fpc_id)
  → TenantResolutionMiddleware:
       validate claim (FPC exists, !deleted, active; membership for non-TSF)
       invalid → safe fallback (root for TSF; first valid membership for FPC-only)
       cache key includes userId + claimedFpcId, TTL ≤ 60s
  → tenant context → RLS → controller
```

### 6.4 Target refresh path (transaction)

```
BEGIN
  load token + user
  ensure session exists for family (lazy legacy creation)
  pg_advisory_xact_lock(hash(sessionId))
  reload token + session
  reject if session revoked / token expired / user inactive
  if token revoked:
      if rotation-revoked && within grace && session alive:
          re-rotate, revoke immediate child, keep original revoked_at
      else:
          revoke session + family → 401
  resolve workspace from session (repair if invalid)
  guarded UPDATE session ... WHERE revoked_at IS NULL
  revoke presented token, insert replacement (same family)
COMMIT
```

### 6.5 Invariants that must always hold

1. At most one non-revoked, non-expired refresh token per session/family.
2. Every refresh token's `family_id` has exactly one session row.
3. No live token exists under a revoked or expired session.
4. A workspace id is used only after validation against FPC state and membership.
5. A TSF inside an FPC retains `TsfAdmin`; permissions do not expand.

---

## 7. Database design

### 7.1 Proposed `auth_sessions` (Stage 1, not executed)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `uuid` | no | PK; equals `refresh_tokens.family_id` |
| `user_id` | `uuid` | no | FK → `users(id)` ON DELETE CASCADE |
| `active_fpc_id` | `uuid` | yes | NULL = platform root; no FK in Stage 1 |
| `created_at_utc` | `timestamptz` | no | Session start (authoritative clock) |
| `last_rotated_at_utc` | `timestamptz` | yes | Last successful rotation/switch |
| `revoked_at_utc` | `timestamptz` | yes | NULL = active |
| `is_deleted` | `boolean` | no | `BaseEntity` soft delete; global filter applies automatically |
| `xmin` | `xid` | no | PostgreSQL system column mapped by EF `IsRowVersion()` |

Explicitly **not** in Stage 1 (Stage 2/3): device name/type/OS/browser/UA, last-seen IP, idle/absolute expiry, revoked reason/by.

Indexes: PK `(id)`; `(user_id)` for session lookups/limits. No other index until a measured query needs it.

### 7.2 Proposed entity

```csharp
// src/Fpc.Domain/Entities/AuthSession.cs  (PROPOSED — not created)
using Fpc.Domain.Common;

namespace Fpc.Domain.Entities;

public class AuthSession : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid? ActiveFpcId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? LastRotatedAtUtc { get; set; }
    public DateTime? RevokedAtUtc { get; set; }

    public bool IsActive => RevokedAtUtc is null;
}
```

### 7.3 Proposed EF configuration

```csharp
// src/Fpc.Infrastructure/Persistence/Configurations/AuthSessionConfiguration.cs  (PROPOSED)
using Fpc.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Fpc.Infrastructure.Persistence.Configurations;

public class AuthSessionConfiguration : IEntityTypeConfiguration<AuthSession>
{
    public void Configure(EntityTypeBuilder<AuthSession> builder)
    {
        builder.ToTable("auth_sessions");
        builder.HasKey(s => s.Id);

        // Required for PostgreSQL xmin mapping; every other entity config sets this.
        builder.Property(s => s.ConcurrencyToken).IsRowVersion();

        builder.HasOne(s => s.User)
            .WithMany()
            .HasForeignKey(s => s.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(s => s.UserId);

        // Do NOT add HasQueryFilter: FpcDbContext applies !IsDeleted globally.
    }
}
```

`FpcDbContext` adds `public DbSet<AuthSession> AuthSessions => Set<AuthSession>();`; `IFpcDbContext` adds `DbSet<AuthSession> AuthSessions { get; }`.

### 7.4 Key, FK and RLS rationale

| Choice | Rationale |
|---|---|
| No FK `active_fpc_id → fpcs` in Stage 1 | The resolver validates existence/active state; an FK adds FPC-table locking and retention coupling for no security gain. May be added in a later hardening migration. |
| **No FK `refresh_tokens.family_id → auth_sessions.id`** | Legacy tokens, lazy session creation, and rollback ordering make a hard FK fragile. Revocation logic already scopes by family. A nightly consistency check is preferred over a constraint. |
| Platform-level table | A session is tied to a user login, not tenant data. It must be readable while the workspace is changing and cannot be subject to RLS `FpcId`. Access is scoped by authenticated `user_id` in code. |
| No RLS | Adding RLS would block refresh (which runs before a tenant exists) and root sessions. Existing platform tables (`users`, `refresh_tokens`) follow the same pattern. |

### 7.5 Proposed migration shape

- `CreateTable("auth_sessions")` with the columns above (EF maps `xmin` as `rowVersion: true`).
- `CreateIndex` on `user_id`.
- No modifications to `refresh_tokens`, `users`, or `fpcs`.
- Migration name suggestion: `<timestamp>_AddAuthSessions`.
- Generated with `dotnet ef migrations add AddAuthSessions --project src/Fpc.Infrastructure --startup-project src/Fpc.Api` **only when implementation is authorized**. The migration is additive and must not be applied to production without a verified backup.

### 7.6 Legacy backfill (proposed SQL, NOT executed)

```sql
-- deploy/sql/<date>_backfill_auth_sessions.sql   (PROPOSED)
INSERT INTO auth_sessions (
  id, user_id, active_fpc_id, created_at_utc,
  last_rotated_at_utc, revoked_at_utc, is_deleted)
SELECT
  rt.family_id,
  min(rt.user_id),
  NULL,
  min(rt.created_at_utc),
  max(rt.created_at_utc),
  CASE
    WHEN bool_or(NOT rt.is_revoked AND rt.expires_at_utc > now()) THEN NULL
    ELSE coalesce(max(rt.revoked_at_utc), max(rt.expires_at_utc))
  END,
  false
FROM refresh_tokens rt
GROUP BY rt.family_id
ON CONFLICT (id) DO NOTHING;
```

Semantics:

| Family state | Result |
|---|---|
| At least one live token | Active session, workspace NULL |
| Fully revoked | Revoked session (cannot be resurrected by a stolen old token) |
| Expired | Revoked session |
| Partially active | Active session |
| Missing/inconsistent family | No session here; created lazily on first refresh |

Execution: batched (`LIMIT 10000` loops) outside one long transaction; rerunnable; verify counts with aggregate queries before/after. Rollback: delete rows inserted by the backfill (record run timestamp) or leave them inert.

### 7.7 Legacy workspace adoption

`active_fpc_id` cannot be recovered from token rows. The still-valid access token contains the claim for up to 15 minutes after deployment. When `Auth:LegacyWorkspaceAdoptionEnabled = true`:

1. `/auth/me` reads the refresh cookie (it is sent to `/api/v1/auth/*`), hashes it, finds the session.
2. If the session workspace is NULL and the JWT claim is non-null, the resolver validates the FPC (exists, not deleted, active) and membership (for non-TSF).
3. On success, persist the claim to the session and log an event without secrets.
4. Otherwise leave NULL; the next refresh resolves the default.

This is best-effort: users inactive for more than the access-token lifetime before deployment still need one manual switch. Feature flag remains **off by default** until the backfill is verified.

### 7.8 Retention and cleanup

Not implemented in Stage 1 (recommendation: defer). If later approved, the only safe Stage 1-era rule is deleting refresh tokens whose `expires_at_utc < now() - 30 days`; revoked tokens inside the rotation/reuse window must be retained until the Stage 2 audit trail exists.

---

## 8. Backend implementation blueprint (B1–B12)

> All items are **[D]** proposals. Paths are repository-relative under `D:\Manoj_Space\projects\FPC Backend`.

### B1 — `auth_sessions` schema and EF integration

- **Files:** `src/Fpc.Domain/Entities/AuthSession.cs` (new), `src/Fpc.Infrastructure/Persistence/Configurations/AuthSessionConfiguration.cs` (new), `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs`, `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs`, `src/Fpc.Infrastructure/Migrations/<ts>_AddAuthSessions.cs` + `.Designer.cs` + `FpcDbContextModelSnapshot.cs`.
- **Current [V]:** no session entity; workspace exists only in the JWT; `RefreshToken` has `FamilyId`; `BaseEntity` provides UUIDv7 `Id`, `IsDeleted`, `uint ConcurrencyToken`; soft-delete filters are global; `xmin` requires explicit `IsRowVersion()`.
- **Root cause:** no durable place to store per-login workspace or session revocation state.
- **Expected:** one row per refresh-token family, created at login and lazily for legacy families.
- **Changes:** entity/config/DbSet/interface as shown in §7; migration additive; no RLS policy changes.
- **Dependencies:** none.
- **DB impact:** new table + `user_id` index + FK to `users` (cascade); no existing table changes.
- **API impact:** none.
- **Security:** platform-level table (not `IMustHaveTenant`); all reads scoped by authenticated user/session in code; no tenant filter.
- **Tests:** migration up/down on a clean database; table/index/FK existence; a new login inserts exactly one row keyed by family.
- **Acceptance:** `dotnet build` passes; migration applies; down migration drops only `auth_sessions`.
- **Rollback:** `dotnet ef migrations remove` before deployment; after deployment, revert code and leave/drop the table.

### B2 — Legacy backfill

- **Files:** `deploy/sql/<date>_backfill_auth_sessions.sql` (new).
- **Current [V]:** existing families have no session rows.
- **Root cause:** feature is new; tokens predate the session concept.
- **Expected:** every family has a correctly active or revoked session before new backend traffic.
- **Changes:** the SQL in §7.6, batched and idempotent.
- **Dependencies:** B1.
- **DB impact:** insert-only; idempotent.
- **API impact:** none.
- **Security:** fully revoked/expired families must stay revoked.
- **Tests:** seeded active/partial/revoked/expired families; run twice; verify counts and revocation.
- **Acceptance:** rerun inserts zero; no active session without a live token; evidence SQL attached.
- **Rollback:** delete inserted rows; no application dependency.

### B3 — `WorkspaceAccessResolver`

- **Files:** `src/Fpc.Application/Common/Security/WorkspaceAccessResolver.cs` (new), `tests/Fpc.Tests/Security/WorkspaceAccessResolverTests.cs` (new).
- **Current [V]:** logic duplicated across `ResolveActiveAccess`, `SwitchActiveFpcAsync`, `GetUserProfileAsync`; TSF-in-FPC permissions empty.
- **Root cause:** no single authorization/workspace decision point.
- **Expected:** one pure resolver used by login, refresh, switch, `/me`, middleware; TSF keeps TSF authority inside FPC.
- **Changes:** `WorkspaceResolution` record and three methods:
  - `ResolveSession(User user, Guid? persistedFpcId, Fpc? targetFpc = null)` — tolerant; null → root (TSF) or first valid membership; invalid → safe fallback with `FellBack`; none → `ForbiddenException`.
  - `ResolveSwitchTarget(User user, Guid? requestedFpcId, Fpc? targetFpc = null)` — strict; null only for TSF; target must exist (`EntityNotFoundException`), not deleted/active (`ForbiddenException`); non-TSF needs active membership with enabled role.
  - `ResolveClaimedWorkspace(User user, Guid? claimFpcId, Fpc? targetFpc = null)` — for middleware; valid claim or fallback.
  - Permissions: TSF set (`tsf:all`, `tsf:cross_tenant_read`, `tsf:manage_fpc`, `shareholder:view`); non-TSF from role JSON.
  - Memberships filtered by `!IsDeleted && IsActive && Role is { IsDeleted: false }`; deterministic ordering (`AssignedAtUtc`, then `FpcId`).
- **Dependencies:** B1 entity types.
- **DB impact:** none (pure).
- **API impact:** none.
- **Security:** one decision point; no permission expansion; never trusts unvalidated FPC ids.
- **Tests:** matrix — TSF root/FPC with/without membership, FPC-only, multi-membership, inactive/deleted FPC, revoked membership, disabled role, null/empty GUID, fallback ordering, TSF permission set.
- **Acceptance:** all resolver tests pass; no call site duplicates role/workspace rules.
- **Rollback:** revert resolver and call sites.

### B4 — Authentication configuration

- **Files:** `src/Fpc.Infrastructure/Email/Configuration/EmailOptions.cs` (`AuthOptions`), `src/Fpc.Api/appsettings.json`, `appsettings.Development.json`.
- **Current [V]:** `AuthOptions` has only `RequireVerifiedEmail`.
- **Root cause:** no configurable grace or adoption flag.
- **Expected:** `Auth:RefreshRotationGraceSeconds` (default 15; 0 disables; validate ≤60) and `Auth:LegacyWorkspaceAdoptionEnabled` (default false).
- **Changes:** options properties + binding + validation.
- **Dependencies:** consumed by B6 and B9.
- **DB/API impact:** none.
- **Security:** bounded grace; adoption disabled until verified.
- **Tests:** options binding; grace 0 behaves strictly in live tests.
- **Acceptance:** misconfiguration fails fast; defaults documented.
- **Rollback:** restore defaults/flags off.

### B5 — Session creation on login and 2FA

- **Files:** `src/Fpc.Infrastructure/Security/AuthService.cs` (`GenerateSuccessfulLoginResultAsync`).
- **Current [V]:** creates a refresh token with a new family; no session; shared by login, 2FA verify, change-password.
- **Root cause:** no session aggregate.
- **Expected:** session inserted atomically with the token; workspace = `ResolveSession(user, null)`.
- **Changes:** resolve default; add `AuthSession { Id = refreshToken.FamilyId, UserId, ActiveFpcId, CreatedAtUtc, LastRotatedAtUtc }`; single `SaveChanges`.
- **Dependencies:** B1, B3.
- **DB impact:** one session insert per successful auth.
- **API impact:** none.
- **Security:** no pre-auth session (2FA creates none), so no fixation window.
- **Tests:** direct login, 2FA, password change each create one session/family with the expected workspace; no session on pending 2FA.
- **Acceptance:** exactly one session per family; workspace matches profile/JWT.
- **Rollback:** remove insert; tokens still function.

### B6 — Refresh rotation, locking, grace, workspace restore

- **Files:** `src/Fpc.Infrastructure/Security/AuthService.cs` (`RefreshTokenAsync`, private helper(s)).
- **Current [V]:** no transaction/lock; `targetFpcId: null`; no `user.IsActive`; reuse race.
- **Root cause:** refresh was built as a stateless token swap; concurrency and workspace were never modelled.
- **Expected:** one live token per family under all interleavings; workspace restored; deactivated users rejected.
- **Changes:**
  1. `CreateExecutionStrategy().ExecuteAsync` + `BeginTransactionAsync`.
  2. Load token + user graph; ensure `auth_sessions` row exists for `FamilyId` (lazy legacy).
  3. `SELECT pg_advisory_xact_lock(hashtextextended(@sessionId::text, 0))` via `ExecuteSqlInterpolatedAsync`.
  4. `Entry(token).ReloadAsync()` and reload session after lock.
  5. Reject revoked session, expired token, `!user.IsActive`.
  6. Reuse logic:
     - `IsRevoked && ReplacedByTokenHash != null && RevokedAtUtc >= now - grace && session.RevokedAtUtc == null` → re-rotate: revoke the immediate child (`ReplacedByTokenHash`), issue new token, overwrite `ReplacedByTokenHash`, **do not change original `RevokedAtUtc`**, log warning without secrets.
     - otherwise → revoke session + family, 401.
  7. Resolve with `ResolveSession(user, session.ActiveFpcId, targetFpcIfNeeded)`; persist repair/unvalidated → `ForbiddenException`/session revoke.
  8. Guarded `ExecuteUpdateAsync` on session (`WHERE id = @id AND revoked_at_utc IS NULL`), require 1 row.
  9. Insert replacement (same family), update `last_rotated_at_utc`, commit.
- **Dependencies:** B1, B3, B4.
- **DB impact:** token revoke/insert + session update per refresh; no schema change.
- **API impact:** same route/body; 401 for revoked/expired/inactive; no new 409.
- **Security:** advisory lock is transaction-scoped and cluster-wide (same DB); grace only for rotation-revoked tokens in a live session; never for logout/reset/admin revocation.
- **Tests:** live Postgres concurrency, grace inside/outside, expired, inactive user, workspace repair, lazy legacy session creation.
- **Acceptance:** invariant queries show one active token per family; zero 500s; deterministic outcomes.
- **Rollback:** revert method; sessions inert.

### B7 — Workspace switching

- **Files:** `src/Fpc.Infrastructure/Security/AuthService.cs` (`SwitchActiveFpcAsync`).
- **Current [V]:** TSF target unvalidated; no transaction/lock; only presented token revoked; family preserved when a token exists.
- **Root cause:** switch was treated as token minting, not a session state change.
- **Expected:** validated workspace change persisted to the session and atomically reflected in tokens.
- **Changes:** load target FPC (existence/deleted/active); `ResolveSwitchTarget`; transaction + advisory lock on the family; revoke all live family tokens; insert one replacement; set `session.ActiveFpcId` + `last_rotated_at`; issue token/profile from resolution. If no refresh cookie/token, create a new family/session for the target.
- **Dependencies:** B1, B3, B6 lock helper.
- **DB impact:** session update + token revoke/insert.
- **API impact:** same route/DTO; new 404/403 for invalid target (intended validation).
- **Security:** closes arbitrary-tenant minting; TSF authority unchanged; non-TSF membership enforced; no header trust.
- **Tests:** root↔FPC, nonexistent/deleted/inactive target, cross-tenant FPC admin, TSF membership/no-membership.
- **Acceptance:** switch response and subsequent refresh agree; old token rejected; one live token.
- **Rollback:** revert method.

### B8 — Family-wide logout

- **Files:** `src/Fpc.Infrastructure/Security/AuthService.cs` (`RevokeRefreshTokenAsync`), `src/Fpc.Api/Controllers/V1/AuthController.cs` (no signature change).
- **Current [V]:** revokes the presented token only; exactly one caller (logout).
- **Root cause:** no session concept.
- **Expected:** current device logout invalidates every token in the family and marks the session revoked.
- **Changes:** transaction + advisory lock; set `session.RevokedAtUtc`; revoke all live family tokens; keep method name/signature to avoid interface churn.
- **Dependencies:** B1, B6 lock helper.
- **DB impact:** one session update + multiple token updates.
- **API impact:** none.
- **Security:** sibling tabs cannot continue after logout.
- **Tests:** rotate, logout, all family tokens rejected; other session/user unaffected.
- **Acceptance:** zero live tokens in the family after logout.
- **Rollback:** revert to single-token revocation.

### B9 — `/auth/me` validation and legacy workspace adoption

- **Files:** `src/Fpc.Application/Features/Auth/IAuthService.cs`, `src/Fpc.Infrastructure/Security/AuthService.cs` (`GetUserProfileAsync`), `src/Fpc.Api/Controllers/V1/AuthController.cs` (`GetCurrentUser`).
- **Current [V]:** trusts claim; no session; can return a workspace with no membership; TSF can return a deleted FPC id.
- **Root cause:** profile is built from claims without revalidation.
- **Expected:** returned workspace is always valid; legacy claim can be adopted once.
- **Changes:** optional `string? rawRefreshToken` parameter (internal interface only); resolve from claim with `ResolveSession`; if adoption flag on, session workspace NULL, claim non-null/valid, and session belongs to the presented refresh token → persist claim; return corrected 200 profile. **No 401-on-stale change.**
- **Dependencies:** B1, B3, B4, B6.
- **DB impact:** one read; conditional update during adoption.
- **API impact:** none (route/response unchanged; corrected values already possible).
- **Security:** claim is server-issued and revalidated; session lookup bound to `user_id` + token hash; no cross-user adoption.
- **Tests:** adoption on/off, stale claim, no session, revoked session, TSF deleted FPC.
- **Acceptance:** no invalid workspace ever returned; flag off = current default behaviour.
- **Rollback:** remove parameter/adoption; flag off.

### B10 — `TenantResolutionMiddleware` claim correction

- **Files:** `src/Fpc.Api/Middleware/TenantResolutionMiddleware.cs`.
- **Current [V]:** non-TSF uses newest DB membership (claim ignored), 5-minute cache; claimed FPC not validated.
- **Root cause:** tenant resolution predates per-session workspaces and assumed a single membership.
- **Expected:** claim honoured when valid; safe fallback otherwise; TSF route precedence retained.
- **Changes:** for non-TSF, validate claim against active membership + active/non-deleted FPC; else first valid membership. For TSF, keep route `fpcId` > `[AllowCrossTenant]` bypass > validated claim. Cache key `auth:tenant:{userId}:{claimedFpcId}`, TTL ≤60s; never read `X-Active-Fpc-Id`.
- **Dependencies:** B3, B7.
- **DB impact:** read-only validation queries (cached).
- **API impact:** none.
- **Security:** invalid claim cannot select an arbitrary tenant; no RLS change; TSF authority unchanged; shorter TTL improves revocation propagation.
- **Tests:** resolver claim-validation unit tests; manual HTTP acceptance for middleware (no TestServer in repo); existing RLS suite.
- **Acceptance:** multi-membership FPC admin receives the selected tenant; invalid claim falls back; no cross-tenant data.
- **Rollback:** restore previous resolution.

### B11 — Live PostgreSQL and migration evidence

- **Files:** `tests/Fpc.Tests/Security/AuthSessionLiveTests.cs` (new); evidence under `docs/evidence/stage1-auth-sessions/`.
- **Current [V]:** `PostgresRlsLiveTests` pattern uses a local connection string and skips when Postgres is down; no Testcontainers/CI.
- **Root cause:** concurrency correctness cannot be proven with mocks.
- **Expected:** reproducible evidence of invariants under real contention and of migration/backfill correctness.
- **Changes:** real Postgres; unique users/sessions per test; separate connections; barrier + `pg_sleep`; `lock_timeout`/`statement_timeout`; 100 iterations; fault injection; evidence template.
- **Dependencies:** B1–B10.
- **DB impact:** test data only; no production access.
- **API impact:** none.
- **Security:** asserts no live token under revoked session, no second active token, no cross-user access.
- **Tests:** the 15-scenario matrix (§15).
- **Acceptance:** zero invariant violations, zero deadlocks/500s, attached evidence.
- **Rollback:** tests removed with feature.

### B12 — Token cleanup decision

- **Files:** none in Stage 1 by recommendation; optional `src/Fpc.Infrastructure/Email/Jobs/AuthSessionCleanupJob.cs` + registration in `src/Fpc.Api/Program.cs`.
- **Current [V]:** no cleanup; Hangfire daily retention jobs exist.
- **Root cause:** token history has never been pruned.
- **Expected:** decide whether Stage 1 needs pruning.
- **Recommendation:** **defer**. Stage 1 adds one session row per family and does not increase token churn; deleting revoked tokens removes the only forensic reuse evidence before Stage 2 audit exists. If required, only delete tokens with `expires_at_utc < now() - 30 days`.
- **Dependencies:** none.
- **DB impact:** deletes only, if enabled.
- **API impact:** none.
- **Security:** must never prune tokens inside the rotation/reuse window.
- **Tests:** if enabled, seeded expired vs recent rows.
- **Acceptance:** documented decision; no unbounded new growth.
- **Rollback:** remove job registration.

---

## 9. Frontend implementation blueprint (F1–F7)

> Repository root: `D:\Manoj_Space\projects\FPC`. All items are **[D]**.

### F1 — Central workspace routing

- **Files:** `src/shared/routing/workspaceRoutes.ts` (new), `src/shared/routing/workspaceRoutes.test.ts` (new).
- **Current [V]:** landing rules duplicated as role ternaries; no routing helper module.
- **Problem:** workspace is not part of the landing decision.
- **Expected:** one function, used by login, 2FA, router and switcher.
- **Changes:** `getWorkspaceLandingRoute({ activeFpcId, activeRoleCode })`:
  - FPC present → `/fpc/dashboard`
  - no FPC + `TsfAdmin` → `/admin/onboard`
  - FPC-only without workspace (invalid state) → `/fpc/dashboard` (backend rejects)
  - also export `isRootWorkspace(activeFpcId)`.
- **Redux/RTK:** none.
- **Routing:** pure return values; no navigation side effects.
- **Dependencies:** none.
- **Tests:** 4-state matrix + unknown role.
- **Acceptance:** no role-only ternary remains.
- **Rollback:** delete + revert call sites.

### F2 — `WorkspaceGuard`

- **Files:** `src/shared/guards/WorkspaceGuard.tsx` (new), `src/roles/fpc-admin/routing/index.tsx`.
- **Current [V]:** `/fpc` allows TSF with no active workspace; `RoleGuard` checks role only.
- **Problem:** root TSF can open an FPC route without a tenant.
- **Expected:** `/fpc` requires a non-root workspace; TSF at root is redirected to `/admin/onboard`.
- **Changes:** guard reads `isInitialized`, `activeRole`, `activeFpcId`; only redirects TSF-without-workspace; do not redirect FPC-only-without-workspace (would loop via `/login`); render children otherwise.
- **Redux/RTK:** read-only selectors.
- **Routing:** wrap `FpcAdminLayout` inside the existing `RoleGuard`.
- **Dependencies:** F1.
- **Tests:** guard component tests for TSF root/FPC, FpcAdmin, uninitialized.
- **Acceptance:** TSF root cannot render `/fpc/*`; no redirect loops.
- **Rollback:** unwrap.

### F3 — Switcher navigation

- **Files:** `src/shared/components/OrganizationSwitcher.tsx`, `src/shared/components/OrganizationSwitcher.test.tsx` (new).
- **Current [V]:** on success only notify + close.
- **Problem:** URL stays on the previous workspace.
- **Expected:** navigate to the landing route from the switch response.
- **Changes:** `useNavigate`; `const result = await switchFpc(...).unwrap()`; navigate using `result.data.activeFpcId`/`activeRoleCode` and `getWorkspaceLandingRoute`; keep notification, closing, search reset, error handling.
- **Redux/RTK:** `switchFpc.onQueryStarted` already resets api state and sets credentials; no change to cache semantics.
- **Routing:** navigation added only on success.
- **Dependencies:** F1, F5.
- **Tests:** selecting root/FPC navigates correctly; failure does not navigate; no duplicate notification.
- **Acceptance:** URL and Redux workspace always match after switch.
- **Rollback:** remove navigation.

### F4 — Login, 2FA, authenticated redirects

- **Files:** `src/pages/TsfAdminLoginPage.tsx`, `src/pages/TwoFactorVerificationPage.tsx`, `src/app/router/index.tsx`.
- **Current [V]:** four role ternaries.
- **Problem:** TSF inside an FPC is sent to `/admin/onboard`; rule drift.
- **Expected:** every entry uses the resolver.
- **Changes:** replace each ternary with `getWorkspaceLandingRoute(profile)`; keep 2FA challenge navigation and pending-state logic unchanged.
- **Redux/RTK:** none.
- **Routing:** `/login`, `/verify-2fa`, `/login/2fa`, root redirects.
- **Dependencies:** F1.
- **Tests:** existing auth/2FA tests; new expectations for TSF-in-FPC.
- **Acceptance:** no duplicated role landing rule.
- **Rollback:** revert ternaries.

### F5 — Workspace epoch

- **Files:** `src/features/auth/slices/authSlice.ts`, `src/features/auth/api/authApi.ts`.
- **Current [V]:** no way to distinguish a switch from a refresh when both mutate auth state.
- **Problem:** an in-flight refresh response can overwrite a newer switch.
- **Expected:** stale refresh payloads are discarded.
- **Changes:** add `workspaceEpoch: number`; new `workspaceSwitched` reducer increments it; dispatch in `switchFpc.onQueryStarted` before `setCredentials`; reset to 0 on `loggedOut`; `setCredentials` does not increment.
- **Redux/RTK:** new scalar field only; no persistence.
- **Routing:** none.
- **Dependencies:** none (can precede F3).
- **Tests:** reducer increments once; logout resets.
- **Acceptance:** epoch changes exactly on switch/login reset events as specified.
- **Rollback:** remove field/action.

### F6 — Silent refresh synchronization

- **Files:** `src/app/api/baseQueryWithReauth.ts`, `src/app/api/baseQueryWithReauth.test.ts`.
- **Current [V]:** single-flight refresh retries the request but never updates Redux.
- **Problem:** profile/workspace/tenant header remain stale after refresh.
- **Expected:** Redux matches the newly issued claim; stale responses discarded.
- **Changes:** capture `workspaceEpoch` before refresh; on success with a profile payload, dispatch `setCredentials` only if the epoch is unchanged; keep 403 handling, tenant-response discard, and single-flight behavior; no 409 path.
- **Redux/RTK:** dispatch existing `setCredentials`; do not dispatch on login/2FA/refresh endpoints.
- **Routing:** none.
- **Dependencies:** F5.
- **Tests:** MSW — refresh returns a new workspace → state updates; switch during refresh → stale payload skipped; concurrent 401s still single refresh; 403 still no logout.
- **Acceptance:** Redux `activeFpcId` always equals the latest issued workspace.
- **Rollback:** remove dispatch.

### F7 — Verification and evidence

- **Files:** `docs/evidence/stage1-auth-sessions/` (evidence).
- **Current [V]:** Vitest + MSW; no CI.
- **Problem:** no automated release gate.
- **Expected:** reproducible test output and manual acceptance record.
- **Changes:** run `npm test`, `npm run lint`, `npm run build`; record command output; execute the manual matrix in §15.
- **Dependencies:** F1–F6.
- **Tests:** full suite plus manual matrix.
- **Acceptance:** all checks pass; visual UI unchanged.
- **Rollback:** n/a.

---

## 10. Authentication and session lifecycle

Rows marked **[F]** are future stages and must not be implemented now.

| # | Scenario | Frontend | Backend / database | Tokens |
|---|---|---|---|---|
| 1 | Login | SPA posts credentials; on success dispatch credentials and navigate to landing | `LoginAsync` verifies password; if 2FA, no session/token; otherwise `GenerateSuccessfulLoginResultAsync` creates session + token | One refresh token; access JWT with workspace claim |
| 2 | Successful 2FA | Verifies code, dispatches credentials, navigates | Challenge marked used; session + token created | Both cookies set |
| 3 | Session creation | /me later hydrates | Session id = family id; workspace from resolver default | Refresh row linked by family |
| 4 | Access-token expiry | API 401 → single-flight refresh → retry | No DB write for access expiry | Access cookie replaced |
| 5 | Refresh rotation | Silent refresh syncs Redux (epoch-guarded) | Lock, revalidate, restore workspace, rotate, commit | Old revoked; new same family |
| 6 | Workspace switch | Calls switch, bumps epoch, navigates | Validate target; lock; revoke family; persist workspace | Access + refresh replaced; role unchanged |
| 7 | Browser refresh | `/auth/me` hydrates; AppInitGate spinner on protected routes | `/me` validates claim, resolves workspace, optional adoption | Access cookie read; refresh untouched |
| 8 | Browser restart | Same as 7 | Same | Same |
| 9 | New tab | Shares cookies; `/auth/me` | No new session | Same cookies |
| 10 | Multiple tabs refresh simultaneously | Each tab single-flight independently; cookie jar shared | Advisory lock serializes; grace handles the loser | One live token; last response wins |
| 11 | Two devices | Independent state | Independent sessions/families/workspaces | Independent tokens |
| 12 | Current-device logout | Calls logout, resets API state, clears Redux, navigates login | Lock, revoke family, mark session revoked | All family tokens dead |
| 13 | Logout all devices **[F]** | Future UI | Stage 2: revoke all user sessions | All dead |
| 14 | Password change | Existing modal flow | Stage 1: updates hash, creates a **new** family/session; old session untouched. Stage 2: revoke others | New token; old still valid in Stage 1 |
| 15 | Password reset | Existing flow | Revokes all active refresh tokens (existing); Stage 2 also revokes sessions | Old tokens dead; sessions inert |
| 16 | Account deactivation | Future admin UI | No endpoint today; Stage 1 refresh rejects `IsActive = false` | Access valid ≤15 min; no renewal |
| 17 | FPC deactivated/deleted | TSF/next request | Stage 1: middleware rejects claimed workspace and falls back; refresh repairs/revokes. No explicit token revocation until Stage 2 | Workspace may change on next refresh |
| 18 | Membership removed | UI unchanged | Stage 1: claim validation fails → safe fallback; cache ≤60s. Stage 2: proactive session revocation | Workspace repaired or session revoked |
| 19 | Session expiry | 401 → refresh fails → logout | Stage 1: effective expiry = refresh-token 7d; no idle/absolute. Stage 2 adds both | Refresh rejected at expiry |
| 20 | Refresh-token reuse | Silent refresh fails → logout | Within grace and rotation-revoked → re-rotate + log; otherwise revoke session/family → 401 | One live token preserved in grace |
| 21 | Logout while refresh runs | Last response may set cookies; next request 401s | Lock serializes; guarded update fails after revocation → 401 | Family dead |
| 22 | Switch while refresh runs | Epoch discards stale payload; last navigation wins | Lock serializes switch/refresh; persisted workspace is last commit | One live token; cookie last-write |

---

## 11. Workspace and tenant resolution

### 11.1 Routing matrix (frontend, approved behaviour)

| Role | Active FPC | Landing | `/fpc/*` | `/admin/*` |
|---|---|---|---|---|
| FpcAdmin | FPC | `/fpc/dashboard` | Allow | Redirect `/fpc/dashboard` (RoleGuard) |
| FpcAdmin | null (invalid) | `/fpc/dashboard` (backend rejects) | Allow | Redirect |
| TsfAdmin | null | `/admin/onboard` | Redirect `/admin/onboard` (WorkspaceGuard) | Allow |
| TsfAdmin | FPC | `/fpc/dashboard` | Allow | Allow (role unchanged) |

### 11.2 Backend resolution rules

- **Login/2FA default:** root for TSF; first valid membership for others (deterministic).
- **Refresh:** persisted session workspace; if invalid, repair with fallback and persist; if no valid access, revoke session → 401.
- **Switch:** strict target validation; no silent fallback to root except an explicit null request from TSF.
- **`/auth/me`:** validated claim; corrected 200; optional one-time legacy adoption.
- **Middleware:** validate claim; TSF route `fpcId` still wins; invalid claim → safe fallback; never header-derived.

### 11.3 Cache policy

| Key | TTL | Purpose |
|---|---|---|
| `auth:platform_admin_verified:{userId}` | existing 5 min (unchanged in Stage 1) | TSF authority |
| `auth:tenant:{userId}:{claimedFpcId}` | proposed ≤60 s | Claim/membership/tenant validation |

Shorter TTL improves revocation propagation but increases DB reads. The exact value is a Stage 1 implementation detail and must not be lower than needed to avoid a per-request query storm.

---

## 12. Security architecture

### 12.1 Stage 1 changes (approved)

| Control | Stage 1 position |
|---|---|
| JWT validation | Unchanged (signature, issuer, audience, lifetime, zero clock skew) |
| Workspace claim validation | Added/mandatory for TSF and non-TSF; invalid claims fall back safely |
| Role/permission separation | Preserved; TSF stays TSF inside FPC; permissions resolved from the same authority as the claim |
| Cross-tenant access | Non-TSF membership enforced on switch and request; TSF retains platform authority but cannot target invalid tenants |
| RLS | Untouched; no policy changes |
| Session ownership | Every session lookup scoped by `user_id`; `/me` adoption requires the refresh-token family |
| Refresh hashing | Unchanged (SHA-256, plaintext never stored) |
| Replay detection | Preserved; grace limited to rotation-revoked tokens in a live session |
| Locks/transactions | Advisory xact lock + guarded update + transaction |
| Logout | Family-wide revocation |
| Legacy claim | Validated FPC/membership; feature-flagged |
| Stale JWT | Accepted ≤15 min after revocation/switch; documented, not “fixed” with per-request checks |
| Secrets in logs | No tokens/cookies/passwords; grace warnings use ids only |

### 12.2 Deferred / not Stage 1 (require separate approval)

| Item | Current state | Risk note |
|---|---|---|
| CSRF server validation | XSRF cookie not validated | SameSite is the effective control; changing it affects all mutating clients |
| Auth rate limiting | 10/min/IP across the whole auth controller | NAT/office risk; `/refresh` and `/me` share the bucket |
| Idle/absolute expiry | Not implemented | Sessions live as long as refresh rotation continues (7-day sliding) |
| Logout-all / session list | Not implemented | No device management |
| Session limits/eviction | Not implemented | Unlimited families |
| Platform auth audit | Not implemented | `audit_logs` cannot store root events (RLS/FpcId) |
| Device metadata | Not implemented | No new-device alerts/diagnostics |
| Cleanup/retention | Not implemented | Token table grows with existing behaviour |
| Partitioning | Not implemented | Only justified after measured volume |

### 12.3 Multi-tenant notes

- `auth_sessions` is platform-level and must never be filtered by `FpcId`.
- All tenant-owned access remains governed by `ITenantContext` + RLS; the session table does not participate.
- TSF workspace switching scopes the tenant but does not grant FPC role permissions.
- FPC admins can only select memberships validated server-side.

---

## 13. Approved decisions

| # | Decision | Approved choice | Consequences |
|---|---|---|---|
| 1 | Refresh grace | 15-second configurable **re-rotation** | Lost responses and cross-tab races recover; reuse within the window is logged; window never extends; 0 disables |
| 2 | Legacy workspace adoption | Enabled behind a feature flag after validation | Preserves workspace for users active within 15 minutes of deploy; flag off by default until verified |
| 3 | Logout | Revoke the entire current session family | All tabs on the device are signed out; other devices unaffected |
| 4 | Middleware | Honour validated JWT workspace claims for non-TSF | Multi-membership FPC admins can switch; claim is validated, never trusted blindly |
| 5 | Permissions | Return resolved TSF permissions inside FPC | Profile matches JWT; no privilege expansion |
| 6 | Evidence | Manual PostgreSQL concurrency/migration evidence accepted | No CI; evidence package is the release gate |

Reasoning and rejected alternatives are detailed in the companion decisions document.

---

## 14. Stage-by-stage roadmap

### Stage 1 — Core authentication and workspace persistence (**approved for planning**)

- Scope: B1–B11, B12 decision, F1–F7.
- Exclusions: everything in §12.2 and the Stage 2–4 lists below.
- Expected outcome: workspace survives refresh/reload/new tab; multi-membership switching works; concurrency safe; logout family-wide.
- Acceptance: §15 matrix green; invariants proven on real PostgreSQL; frontend tests/lint/build pass; manual matrix attached.

### Stage 2 — Session lifecycle and security

- Idle and absolute expiry (definition: refresh-only activity), enforcement at refresh/`/me`/switch.
- Logout-all; password-change revocation of other sessions; password-reset session revocation.
- Session listing/revocation APIs (current-session identification derived from the refresh token).
- Platform auth audit event store (non-RLS; no secrets).
- Reuse/grace metrics and alerts.
- Session/token cleanup with retention.
- Exclusions: UI, limits, partitioning.
- Acceptance: lifecycle race tests, no orphaned live sessions, audit contains no secrets.

### Stage 3 — Device management

- Device metadata (server-parsed UA, optional label), privacy rules.
- Manage Active Sessions UI, individual revoke, logout others.
- Expiry warnings.
- Optional session limits (preferred policy: reject with session picker, not silent eviction).
- Acceptance: cross-device tests, accessible UI, approved limit policy.

### Stage 4 — Performance and operations

- Benchmark harness, baseline, capacity validation, staging soak.
- Monitoring/alerts, runbooks, deployment/rollback rehearsal.
- Retention/partitioning decision based on measurement.
- Acceptance: ≤20% p95 regression vs baseline on identical hardware/dataset; no invariant violations; no 5xx increase.

---

## 15. Testing strategy

### 15.1 Required scenarios (Stage 1)

| # | Scenario | Type | Expected result |
|---|---|---|---|
| 1 | Login creates session | Live + unit | One session/family, resolved workspace |
| 2 | Rotation | Live | One live token, same family and workspace |
| 3 | Page refresh persistence | Live + manual | Workspace unchanged |
| 4 | Browser restart/new tab | Manual | Workspace unchanged; no extra session |
| 5 | Independent devices | Live | Device B unaffected by A's switch |
| 6 | TSF root↔FPC | Unit + live + manual | Correct landing, role/permissions consistent |
| 7 | FPC admin multi-membership | Unit + live + manual | Selected FPC used by tenant resolution |
| 8 | Concurrent refreshes | Live (2/10) | One live token; no logout; no 500 |
| 9 | Switch + refresh race | Live | Serialized; no stale overwrite |
| 10 | Logout during refresh | Live | Session dead; refresh 401 |
| 11 | Replay detection | Live | Grace re-rotation inside window; revocation outside |
| 12 | Legacy adoption | Live | Persist only when valid/owned; flag on/off |
| 13 | Revoked/expired session | Live | 401; tokens unusable |
| 14 | RLS isolation | Existing live suite | Unchanged pass |
| 15 | Migration idempotency/rollback | DB copy | Second run no-op; down clean |

### 15.2 Additional required tests

Resolver matrix; login/2FA/password-change session creation; lazy legacy session creation; workspace repair; middleware claim validation (unit via resolver + manual HTTP); frontend routing matrix; guard redirects; epoch reducer; MSW refresh sync; stale-payload skip; single-flight; 403 no-logout; full `npm test`/`lint`/`build`; `dotnet test`.

### 15.3 Evidence recording

For every live run record: command, commit, Postgres version and host, dataset/setup, timestamp, result, invariant SQL output, and failure details. Evidence lives under `docs/evidence/stage1-auth-sessions/`. Do not claim a pass without the artifact. The absence of CI is a documented limitation, not a waiver of verification.

### 15.4 What is not proven yet

No live concurrency run, benchmark, or migration execution has occurred. Performance and concurrency are **requirements to verify**, not passed results.

---

## 16. Scalability and performance

### 16.1 Model assumptions (**estimates, not measured**)

- One session per device/browser profile; tabs share a session. Budget 1.2–2× devices for profiles.
- Refresh occurs lazily on access-token expiry while active (`~10/day` moderate, `~32/day` heavy).
- Token rows per session at steady state ≈ `1 + 7 days × refresh rate` (retention = token expiry).
- Estimates assume 1 session/device for the table below.

| Users | Sessions | Session rows | Token rows (moderate) | Approx. token storage |
|---|---|---|---|---|
| 10 | 50 | 50 | ~3.6k | <1 MB |
| 100 | 500 | 500 | ~36k | ~15 MB |
| 1,000 | 5,000 | 5,000 | ~355k | ~140 MB |
| 10,000 | 50,000 | 50,000 | ~3.6M | ~1.4 GB |
| 100,000 | 500,000 | 500,000 | ~36M | ~14 GB |

### 16.2 Indexing and operations

- PK session lookup and `user_id` index cover refresh, switch, logout and later session lists.
- No speculative indexes; no partitioning until measured (>~10M token rows is a candidate).
- Advisory locks are transaction-scoped and work across API instances sharing one PostgreSQL database.
- Valkey is optional; session rows are the source of truth. Caches only validation results, never authority.
- Connection pooling must account for two extra round trips per refresh (lock + guarded update) inside one transaction.

### 16.3 Benchmark method and gates

- Establish a **pre-change baseline** on identical hardware, dataset and Postgres settings.
- Use a separate harness (k6 or NBomber — no tool exists today) driving real HTTP cookies; seed sessions/tokens via SQL.
- Scenarios: refresh hot, refresh contention (10 workers/same token), switch, `/me`, mixed 80/15/5.
- Report p50/p95/p99, throughput, errors, DB CPU, lock waits, pool saturation.
- Gate: **≤20% p95 regression** for refresh and `/me`; no invariant violations; no 5xx increase. Absolute targets only after the first baseline.
- The earlier “p95 < 100 ms” figure is **withdrawn** and must not be used as a target.

---

## 17. Deployment and rollback

> Planning only. No production database operation is authorized by this document.

1. **Backup and verify restore** on a copy before touching production.
2. **Apply the additive migration** (create `auth_sessions` + index). It must not alter existing tables.
3. **Run the backfill** in batches; verify counts/states with SQL; rerun to prove idempotency.
4. **Deploy backend** (B1–B10). Legacy families get sessions lazily if missed.
5. **Smoke tests:** login, 2FA, refresh, switch, logout, `/me`, password reset, RLS spot check.
6. **Deploy frontend** (F1–F6).
7. **Enable the adoption flag** only after backfill and smoke tests pass; keep grace at the approved default.
8. **Verify workspace persistence** across reload, new tab, second device, TSF root↔FPC, FPC multi-membership.
9. **Monitor:** refresh error rate, reuse/grace logs, 401/403 on `/me`, switch failures, DB lock waits, 429s.
10. **Rollback:** disable flags → revert backend → revert frontend → restore backup only if data validation failed. Dropping `auth_sessions` is a last resort and loses workspace preferences.

Compatibility: the migration is additive; the previous backend ignores the table; the new backend creates sessions lazily for legacy families. No API route or DTO changes, so mixed-version clients remain compatible. Backend must deploy before frontend for the refresh-sync semantics to take effect.

---

## 18. Risks and dependencies

| Risk | Impact | Mitigation |
|---|---|---|
| Grace weakens theft detection for ≤15 s | Attacker replay window | Rotation-only, audited, alertable, configurable to 0 |
| Advisory lock under high contention | Refresh latency/lock waits | Short transactions, single lock, guarded update, benchmark before/after |
| `/auth/me` + middleware validation adds queries | Latency | Cache by `userId + claimedFpcId`, ≤60 s; measure |
| Legacy adoption trusts a claim briefly | Wrong workspace if validation missed | Full FPC/membership validation, session ownership, flag off by default |
| Backfill marks a dead family active | Security regression | `bool_or(live token)` semantics; verification SQL |
| Password reset leaves orphan active sessions | Stale session rows (no tokens) | Harmless for auth; Stage 2 revokes |
| Change password leaves old sessions valid | Security gap | Documented; Stage 2 |
| Cache TTL delays revocation | Up to 5 min (role) | Reduce tenant cache; Stage 2 proactive revocation |
| No CI | Regressions untracked | Evidence package; manual gates |
| Rate limit shared by `/refresh`/`/me` | NAT 429s | Out of Stage 1; separate approval |
| No benchmark tooling | Unproven performance | Stage 4 harness; relative gate |
| Rollout order | Stale SPA semantics | Backend first; compatible payloads |

Dependencies: B1 before all backend work; B3 before B5–B10; B6 lock helper reused by B7/B8; F1 before F2–F4; F5 before F3/F6; backend before frontend.

---

## 19. Unresolved decisions and assumptions

| Item | Status | Notes |
|---|---|---|
| B12 cleanup in/out of Stage 1 | **Requires confirmation** | Recommendation: defer; optional only for tokens expired >30 days |
| Exact HTTP status for invalid switch (404 vs 403) | **Requires confirmation** | Proposed mapping from existing exception middleware; verify mapping before implementing |
| Whether TSF may enter Draft/onboarding FPCs | **Requires confirmation** | Proposed rule: exists, not deleted, `IsActive` (Draft may be active); `Status == Approved` would block review workflows |
| Tenant cache TTL ≤60 s | **Proposed, not formally approved** | Security-positive; measure query load |
| Stage 2 expiry defaults (30 d absolute / 7 d idle) | **Unresolved** | Also define activity = refresh only; warnings |
| Session limit policy | **Unresolved** | Preferred: reject with session picker; no silent eviction |
| Audit event table design | **Unresolved** | Non-RLS platform table vs structured logs |
| Device metadata depth / UA parsing library | **Unresolved** | No fingerprinting |
| Load tool (k6 vs NBomber) | **Unresolved** | No harness exists |
| Postgres version / `hashtextextended` availability | **Assumption** | Assumed supported; verify on target |
| API replicas share one database | **Assumption** | Advisory locks depend on it |
| Refresh cookie reaches `/auth/me` | **Verified default** | Path `/api/v1/auth`; assumes cookie config unchanged |
| Deployment topology / rolling strategy | **Not verified** | No CI or manifest inspected |
| Production row counts | **Not verified** | No production metrics available |
| Rate limit effect on HTTP acceptance tests | **Known limitation** | 10/min/IP; live tests call the service directly |

---

## 20. Complete implementation checklist

Ordered, dependency-aware; full per-task fields are in §8/§9 and the companion checklist.

**Gate 0 — preparation**
- [ ] Re-read this package; inspect both repos; confirm paths/methods in §4 still match.
- [ ] Confirm unresolved items in §19 that affect Stage 1.

**Gate 1 — schema and pure logic**
- [ ] B1 entity/config/DbSet/interface + migration (not applied).
- [ ] B2 backfill script (not executed).
- [ ] B3 resolver + unit tests.
- [ ] B4 options/flags.
- [ ] Build + resolver tests green.

**Gate 2 — backend behaviour**
- [ ] B5 login/2FA session creation.
- [ ] B6 refresh lock/grace/restore.
- [ ] B7 switch validation/persistence.
- [ ] B8 family-wide logout.
- [ ] B9 `/me` validation + adoption.
- [ ] B10 middleware claim correction.
- [ ] B11 live PostgreSQL tests + evidence.
- [ ] B12 decision recorded.

**Gate 3 — frontend**
- [ ] F1 routing helper + tests.
- [ ] F2 guard + mount.
- [ ] F3 switcher navigation + test.
- [ ] F4 login/2FA/router.
- [ ] F5 epoch.
- [ ] F6 refresh sync + tests.
- [ ] F7 tests/lint/build + manual matrix.

**Gate 4 — release evidence**
- [ ] All 15 scenarios pass with artifacts.
- [ ] Migration up/down and backfill idempotency verified on a copy.
- [ ] No out-of-scope changes; CSRF/rate limits untouched.
- [ ] Rollback rehearsed.

---

## 21. Next AI execution instructions

1. Read all three handover documents fully before touching code.
2. Inspect the two repositories and verify every file/method/claim in §4; if code differs, stop and report the discrepancy rather than guessing.
3. Implement **only Stage 1** (B1–B11, F1–F7, plus the B12 decision). Do not implement Stage 2–4 items, CSRF, rate limiting, device UI, limits, expiry enforcement, audit infrastructure, or cleanup.
4. Work in the gate order in §20. Keep each change minimal and compile/test after each task.
5. Never trust the workspace header; validate the claim server-side.
6. Never weaken RLS, membership checks, role rules, or cookie security.
7. Run real PostgreSQL tests for concurrency; use mocks only for pure unit tests. Attach evidence; never claim a pass without output.
8. Do not run production migrations or database operations without explicit approval and a verified backup.
9. If a requirement is ambiguous or would expand scope, stop and ask.

### Starting prompt for a new conversation

```text
You are implementing Stage 1 of the FPC authentication/session/workspace project.
Repositories:
- Frontend: D:\Manoj_Space\projects\FPC
- Backend:  D:\Manoj_Space\projects\FPC Backend

First read these three documents in full:
1. D:\Manoj_Space\projects\FPC\docs\handover\FPC_Authentication_Workspace_Complete_Handover.md
2. D:\Manoj_Space\projects\FPC\docs\handover\FPC_Authentication_Workspace_Implementation_Checklist.md
3. D:\Manoj_Space\projects\FPC\docs\handover\FPC_Authentication_Workspace_Decisions_and_Risks.md

Then inspect both repositories and verify the current code against the handover
(especially AuthService, AuthController, TenantResolutionMiddleware, FpcDbContext,
authSlice, authApi, baseQueryWithReauth, OrganizationSwitcher, router and guards).
Report any mismatch before changing anything.

Implement ONLY the approved Stage 1 scope (B1–B11, F1–F7, B12 decision), in the
stated gate order. Do not implement Stage 2–4, CSRF changes, rate-limit changes,
device UI, session limits, expiry enforcement, audit infrastructure, or cleanup.
Do not change API routes/contracts, cookies, JWT format, RLS policies, or UI/UX.
Use real PostgreSQL for concurrency tests and attach evidence; there is no CI.
Stop and ask if a requirement is ambiguous or would expand scope.
Do not execute production database operations.
```
