# FPC Authentication & Workspace — Stage 1 Implementation Checklist

| Field | Value |
|---|---|
| Status | **Approved for planning only — implementation NOT started** |
| Date | 2026-12-02 |
| Scope | Stage 1 only (approved six decisions) |
| Primary reference | `FPC_Authentication_Workspace_Complete_Handover.md` |
| Companion | `FPC_Authentication_Workspace_Decisions_and_Risks.md` |
| Paths | Frontend `D:\Manoj_Space\projects\FPC` · Backend `D:\Manoj_Space\projects\FPC Backend` |

> Every item below is a **proposal**. No code, migration, SQL, configuration, or database state has been changed. Do not apply migrations or run backfills without explicit approval and a verified backup.

**Tag legend:** **[V]** verified · **[P]** confirmed problem · **[A]** approved · **[D]** proposed · **[F]** future · **[?]** requires confirmation.

---

## 0. Preconditions and revalidation

Before the first edit:

- [ ] Read the full handover document, this checklist, and the decisions/risks document.
- [ ] Re-verify the current code against Handover §4 (file paths, method signatures, line-level behaviour).
- [ ] Confirm the Stage 1 unresolved items that affect implementation:
  - [ ] B12 cleanup decision (recommendation: defer).
  - [ ] Invalid-switch HTTP status mapping (404 vs 403) as produced by `GlobalExceptionMiddleware`.
  - [ ] Whether TSF may switch into Draft/onboarding FPCs: proposed rule `exists && !IsDeleted && IsActive`.
- [ ] Confirm no uncommitted work in either repo will be overwritten. Record `git status` for both repositories in the evidence folder.
- [ ] Do **not** generate the migration until B1 is implemented and reviewed.

---

## 1. Execution order and gates

```
Gate 0  revalidation
Gate 1  B1 → B2 → B3 → B4            (schema + pure logic; build green)
Gate 2  B5 → B6 → B7 → B8 → B9 → B10 → B11 → B12   (behaviour + evidence)
Gate 3  F1 → F2 → F4 → F5 → F3 → F6 → F7           (frontend)
Gate 4  acceptance matrix + release evidence
```

Rules:

- One task at a time; build/test after each.
- Backend before frontend for deploy, but frontend implementation may run in parallel once B6–B10 semantics are fixed.
- If a task requires a file or contract not listed here, stop and report before changing it.
- Never run production SQL. Never claim a test passed without captured output.

---

## 2. Backend tasks

### B1 — `auth_sessions` schema and EF integration

| Field | Detail |
|---|---|
| Files | `src/Fpc.Domain/Entities/AuthSession.cs` (new) · `src/Fpc.Infrastructure/Persistence/Configurations/AuthSessionConfiguration.cs` (new) · `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs` · `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs` · generated migration + snapshot |
| Current [V] | No session entity; workspace only in JWT; `RefreshToken.FamilyId` is lineage; global soft-delete filters; `xmin` needs explicit `IsRowVersion()` |
| Problem [P] | No durable per-login workspace or session revocation |
| Expected [D] | One row per family; `Id = FamilyId`; workspace nullable |
| Changes [D] | Entity/config/DbSet/interface exactly as Handover §7.2–7.4; additive migration; no query filter in config (global filter exists) |
| Dependencies | none |
| DB impact | New table, `user_id` index, FK `user_id → users` cascade; no other table changes |
| API impact | none |
| Security | Platform table, not `IMustHaveTenant`; no RLS; all access scoped by user/session in code |
| Tests | Migration up/down on clean DB; login inserts one session keyed by family |
| Acceptance | `dotnet build` green; migration only creates `auth_sessions`; down drops it |
| Rollback | Remove migration before deploy; after deploy revert code and leave/drop table |

### B2 — Legacy backfill

| Field | Detail |
|---|---|
| Files | `deploy/sql/<date>_backfill_auth_sessions.sql` (new) |
| Current [V] | No session rows for existing families |
| Problem [P] | Session lookup would be empty for legacy logins |
| Expected [D] | Correctly active/revoked session per family; idempotent |
| Changes [D] | SQL from Handover §7.6; batched, `ON CONFLICT DO NOTHING` |
| Dependencies | B1 |
| DB impact | Inserts only; rerun inserts zero |
| API impact | none |
| Security | Revoked/expired families must not become active |
| Tests | Seed active/partial/revoked/expired families; run twice; count/state verification |
| Acceptance | Evidence SQL attached; idempotency proven |
| Rollback | Delete inserted rows; record run timestamp |

### B3 — `WorkspaceAccessResolver`

| Field | Detail |
|---|---|
| Files | `src/Fpc.Application/Common/Security/WorkspaceAccessResolver.cs` (new) · `tests/Fpc.Tests/Security/WorkspaceAccessResolverTests.cs` (new) |
| Current [V] | Duplicated logic; TSF-in-FPC profile permissions `[]` |
| Problem [P] | Inconsistent workspace/role/permission decisions |
| Expected [D] | Single pure resolver for session, switch, claim; TSF authority preserved |
| Changes [D] | `WorkspaceResolution` + `ResolveSession`, `ResolveSwitchTarget`, `ResolveClaimedWorkspace` per Handover §8.B3; deterministic membership ordering |
| Dependencies | B1 entity types |
| DB impact | none |
| API impact | none |
| Security | No permission expansion; validates FPC/membership; no unvalidated ids |
| Tests | Full matrix: TSF root/FPC ±membership, FPC-only, multi-membership, deleted/inactive FPC, revoked membership, disabled role, null/empty GUID, fallback order |
| Acceptance | Tests green; no duplicate rules in call sites |
| Rollback | Revert resolver and call sites |

### B4 — Configuration

| Field | Detail |
|---|---|
| Files | `src/Fpc.Infrastructure/Email/Configuration/EmailOptions.cs` (`AuthOptions`) · `src/Fpc.Api/appsettings.json` · `src/Fpc.Api/appsettings.Development.json` |
| Current [V] | `AuthOptions` only has `RequireVerifiedEmail` |
| Problem [P] | Grace and adoption are not configurable |
| Expected [D] | `RefreshRotationGraceSeconds` default 15 (0 disables, ≤60) · `LegacyWorkspaceAdoptionEnabled` default false |
| Changes [D] | Options + binding + validation |
| Dependencies | none (consumed by B6/B9) |
| DB/API impact | none |
| Security | Bounded grace; adoption off until verified |
| Tests | Binding and validation; grace 0 strict behaviour in live tests |
| Acceptance | Invalid config fails fast |
| Rollback | Defaults/off |

### B5 — Session creation on login and 2FA

| Field | Detail |
|---|---|
| Files | `src/Fpc.Infrastructure/Security/AuthService.cs` (`GenerateSuccessfulLoginResultAsync`) |
| Current [V] | Creates a refresh token only; shared by login, 2FA, change-password |
| Problem [P] | No session row |
| Expected [D] | Session inserted atomically with token; default workspace resolved |
| Changes [D] | `AuthSession { Id = refreshToken.FamilyId, UserId, ActiveFpcId, CreatedAtUtc, LastRotatedAtUtc }`; one `SaveChanges` |
| Dependencies | B1, B3 |
| DB impact | One insert per successful auth |
| API impact | none |
| Security | No pre-auth session; no fixation window |
| Tests | Direct login, 2FA, change-password; pending 2FA creates none |
| Acceptance | Exactly one session per family; workspace matches profile/JWT |
| Rollback | Remove insert |

### B6 — Refresh rotation, locking, grace, restore

| Field | Detail |
|---|---|
| Files | `src/Fpc.Infrastructure/Security/AuthService.cs` (`RefreshTokenAsync`, private lock helper) |
| Current [V] | No transaction/lock; workspace reset; no `user.IsActive`; reuse race |
| Problem [P] | Random logouts; workspace loss |
| Expected [D] | One live token per family; workspace restored; inactive users rejected |
| Changes [D] | Transaction + `pg_advisory_xact_lock(hashtextextended(sessionId,0))`; lazy session creation; reload after lock; grace re-rotation (rotation-revoked only, revoke immediate child, never extend `RevokedAtUtc`); resolve/persist workspace; guarded `UPDATE … WHERE revoked_at_utc IS NULL`; insert replacement |
| Dependencies | B1, B3, B4 |
| DB impact | Token revoke/insert + session update per refresh |
| API impact | Same route/body; 401 for dead/inactive; no 409 |
| Security | Advisory lock cluster-wide; grace excludes logout/reset/admin revocation |
| Tests | Live concurrency (2/10), grace in/out, lazy legacy, inactive user, repair |
| Acceptance | Invariant queries show one live token; zero 500s/deadlocks |
| Rollback | Revert method |

### B7 — Workspace switching

| Field | Detail |
|---|---|
| Files | `src/Fpc.Infrastructure/Security/AuthService.cs` (`SwitchActiveFpcAsync`) |
| Current [V] | TSF target unvalidated; only presented token revoked; no transaction |
| Problem [P] | Arbitrary-tenant minting; token desync |
| Expected [D] | Validate target; persist workspace; single live token |
| Changes [D] | Load FPC (exists, !deleted, active); `ResolveSwitchTarget`; lock family; revoke all live family tokens; insert replacement; set session workspace; issue token/profile |
| Dependencies | B1, B3, B6 helper |
| DB impact | Session update + token revoke/insert |
| API impact | Same route/DTO; 404/403 for invalid targets |
| Security | Closes arbitrary tenant; TSF authority unchanged; non-TSF membership enforced |
| Tests | Root↔FPC, invalid/deleted/inactive target, cross-tenant FPC admin, TSF ±membership |
| Acceptance | Switch + subsequent refresh agree; old token dead |
| Rollback | Revert method |

### B8 — Family-wide logout

| Field | Detail |
|---|---|
| Files | `src/Fpc.Infrastructure/Security/AuthService.cs` (`RevokeRefreshTokenAsync`) |
| Current [V] | Revokes one token; only caller is logout |
| Problem [P] | Sibling tokens survive logout |
| Expected [D] | Revoke all family tokens + mark session revoked |
| Changes [D] | Transaction + lock; `RevokedAtUtc`; revoke all live family tokens; keep method signature |
| Dependencies | B1, B6 helper |
| DB impact | One session update + token updates |
| API impact | none |
| Security | Current-device logout complete |
| Tests | Rotate twice, logout, all family tokens invalid; other sessions valid |
| Acceptance | Zero live tokens in family |
| Rollback | Revert to single-token revocation |

### B9 — `/auth/me` validation and adoption

| Field | Detail |
|---|---|
| Files | `src/Fpc.Application/Features/Auth/IAuthService.cs` · `src/Fpc.Infrastructure/Security/AuthService.cs` (`GetUserProfileAsync`) · `src/Fpc.Api/Controllers/V1/AuthController.cs` |
| Current [V] | Claim trusted; stale/missing workspace possible; no adoption |
| Problem [P] | Inconsistent profile vs token |
| Expected [D] | Always-valid workspace; one-time legacy adoption behind flag; **200, not 401** |
| Changes [D] | Optional `rawRefreshToken`; resolve; if flag on + session workspace NULL + valid claim + session owned by token → persist; return corrected profile |
| Dependencies | B1, B3, B4, B6 |
| DB impact | Read + conditional update |
| API impact | none (same route/fields) |
| Security | Claim revalidated; ownership check; no cross-user adoption |
| Tests | Adoption on/off, stale claim, deleted FPC, no session |
| Acceptance | No invalid workspace returned; flag off = current behaviour |
| Rollback | Remove parameter/adoption |

### B10 — Middleware claim correction

| Field | Detail |
|---|---|
| Files | `src/Fpc.Api/Middleware/TenantResolutionMiddleware.cs` |
| Current [V] | Non-TSF uses newest DB membership, ignores claim; 5-min cache; no claim validation |
| Problem [P] | Multi-membership switching non-functional |
| Expected [D] | Validated claim honoured; safe fallback; TSF route precedence kept |
| Changes [D] | Validate claim (membership + FPC); fallback first valid membership; cache `auth:tenant:{userId}:{fpcId}` ≤60 s; never read `X-Active-Fpc-Id` |
| Dependencies | B3, B7 |
| DB impact | Read-only validation queries (cached) |
| API impact | none |
| Security | No arbitrary tenant; no RLS change |
| Tests | Resolver claim tests + manual HTTP matrix + RLS suite |
| Acceptance | Selected tenant used; invalid claim falls back; no leakage |
| Rollback | Restore previous logic |

### B11 — Live PostgreSQL evidence

| Field | Detail |
|---|---|
| Files | `tests/Fpc.Tests/Security/AuthSessionLiveTests.cs` (new) · `docs/evidence/stage1-auth-sessions/` |
| Current [V] | Local-Postgres test pattern exists; no CI/Testcontainers |
| Problem [P] | Concurrency cannot be proven with mocks |
| Expected [D] | Real-DB invariant evidence |
| Changes [D] | Separate connections, unique users/sessions, barrier + `pg_sleep`, `lock_timeout`, 100 iterations, fault injection |
| Dependencies | B1–B10 |
| DB impact | Test data only |
| API impact | none |
| Security | Asserts session/token invariants and isolation |
| Tests | All 15 scenarios (Handover §15) |
| Acceptance | Zero violations/deadlocks/500s; artifacts attached |
| Rollback | Remove tests |

### B12 — Cleanup decision

| Field | Detail |
|---|---|
| Files | None by recommendation; optional `AuthSessionCleanupJob` + `Program.cs` registration |
| Current [V] | No cleanup; Hangfire daily jobs exist |
| Problem [P] | Unbounded historical token growth |
| Expected [D] | Explicit decision |
| Recommendation | **Defer** (no Stage 1 growth beyond one session row/family; preserves forensic evidence) |
| Changes if enabled | Delete only tokens with `expires_at_utc < now() - 30 days`, batched, `[DisableConcurrentExecution]` |
| Dependencies | none |
| DB impact | Deletes only |
| API impact | none |
| Security | Never prune inside rotation/reuse window |
| Tests | Seeded expired vs recent rows |
| Acceptance | Decision recorded; no unsafe pruning |
| Rollback | Remove recurring job |

---

## 3. Frontend tasks

### F1 — `workspaceRoutes.ts`

| Field | Detail |
|---|---|
| Files | `src/shared/routing/workspaceRoutes.ts` (new) · `src/shared/routing/workspaceRoutes.test.ts` (new) |
| Current [V] | No helper; four duplicated role ternaries |
| Problem [P] | Workspace not part of landing policy |
| Expected [D] | Single `getWorkspaceLandingRoute({ activeFpcId, activeRoleCode })` |
| Changes [D] | FPC → `/fpc/dashboard`; TSF root → `/admin/onboard`; FPC-only null → `/fpc/dashboard`; export `isRootWorkspace` |
| Dependencies | none |
| Tests | 4-state matrix + unknown role |
| Acceptance | No duplicate landing rule remains |
| Rollback | Delete + revert imports |

### F2 — `WorkspaceGuard`

| Field | Detail |
|---|---|
| Files | `src/shared/guards/WorkspaceGuard.tsx` (new) · `src/roles/fpc-admin/routing/index.tsx` |
| Current [V] | `/fpc` allows TSF root |
| Problem [P] | FPC route without tenant |
| Expected [D] | TSF root redirected to `/admin/onboard`; no FPC-only redirect loop |
| Changes [D] | Wrap `FpcAdminLayout` inside existing `RoleGuard`; check `isInitialized` first |
| Dependencies | F1 |
| Tests | Guard tests for all roles + uninitialized |
| Acceptance | No root TSF on `/fpc/*`; no loops |
| Rollback | Unwrap layout |

### F3 — Switcher navigation

| Field | Detail |
|---|---|
| Files | `src/shared/components/OrganizationSwitcher.tsx` · `OrganizationSwitcher.test.tsx` (new) |
| Current [V] | No navigation after switch |
| Problem [P] | URL/workspace mismatch |
| Expected [D] | Navigate to resolver route from switch response |
| Changes [D] | `useNavigate`; use `unwrap()` profile; keep notify/close/error behaviour |
| Dependencies | F1, F5 |
| Tests | Root/FPC navigation; failure no navigation |
| Acceptance | URL always matches active workspace |
| Rollback | Remove navigation |

### F4 — Login/2FA/router

| Field | Detail |
|---|---|
| Files | `src/pages/TsfAdminLoginPage.tsx` · `src/pages/TwoFactorVerificationPage.tsx` · `src/app/router/index.tsx` |
| Current [V] | Four role ternaries |
| Problem [P] | TSF-in-FPC misrouted; rule drift |
| Expected [D] | Resolver everywhere |
| Changes [D] | Replace ternaries only |
| Dependencies | F1 |
| Tests | Existing auth/2FA tests + TSF-in-FPC expectations |
| Acceptance | No role-only landing left |
| Rollback | Revert ternaries |

### F5 — `workspaceEpoch`

| Field | Detail |
|---|---|
| Files | `src/features/auth/slices/authSlice.ts` · `src/features/auth/api/authApi.ts` |
| Current [V] | No switch/refresh ordering signal |
| Problem [P] | Stale refresh can overwrite switch |
| Expected [D] | Monotonic epoch; increment on switch; reset on logout |
| Changes [D] | New field + reducer; dispatch in `switchFpc.onQueryStarted` before `setCredentials` |
| Dependencies | none |
| Tests | Reducer increments once; resets on logout |
| Acceptance | Epoch semantics verified |
| Rollback | Remove field/action |

### F6 — Silent refresh sync

| Field | Detail |
|---|---|
| Files | `src/app/api/baseQueryWithReauth.ts` · `baseQueryWithReauth.test.ts` |
| Current [V] | Refresh retried but not dispatched |
| Problem [P] | Stale Redux/tenant header |
| Expected [D] | Apply refresh profile if epoch unchanged |
| Changes [D] | Capture epoch; dispatch `setCredentials` conditionally; keep single-flight/403/drift guard |
| Dependencies | F5 |
| Tests | MSW: workspace change applied; switch-during-refresh skipped; one refresh; 403 no logout |
| Acceptance | Redux workspace equals latest token |
| Rollback | Remove dispatch |

### F7 — Verification

| Field | Detail |
|---|---|
| Files | `docs/evidence/stage1-auth-sessions/` |
| Commands | `npm test` · `npm run lint` · `npm run build` · backend `dotnet build` · `dotnet test tests/Fpc.Tests/Fpc.Tests.csproj` |
| Expected [D] | All green + manual acceptance matrix |
| Acceptance | No out-of-scope changes; UI/UX unchanged |
| Rollback | n/a |

---

## 4. Manual acceptance matrix (execute only after implementation)

| # | Check | Pass condition |
|---|---|---|
| 1 | Login (no 2FA) | Lands per workspace; session row exists |
| 2 | 2FA login | No session before verification; correct landing after |
| 3 | TSF root → FPC | URL `/fpc/dashboard`; refresh keeps FPC |
| 4 | TSF FPC → root | URL `/admin/onboard`; refresh keeps root |
| 5 | FPC admin multi-membership | Switch changes data tenant; refresh keeps selection |
| 6 | Reload on FPC | Workspace unchanged |
| 7 | New tab | Workspace unchanged; no new session |
| 8 | Browser restart | Workspace unchanged |
| 9 | Second browser/device | Independent workspace; switching one does not affect the other |
| 10 | Logout | All tabs signed out; refresh 401 |
| 11 | Password reset | All refresh tokens rejected |
| 12 | Expired/invalid FPC | Session repaired or rejected, no cross-tenant data |
| 13 | Reuse >15 s | Session revoked; login required |
| 14 | Reuse <15 s | Recovers without logout; warning logged |
| 15 | RLS spot check | No cross-tenant rows with a foreign FPC id |

Note: HTTP acceptance tests hit the controller-level 10/min/IP auth limit; use a dedicated environment or account for 429 retries. Do not change the limit.

---

## 5. Evidence template

For each run record:

```
Task:            B6 / scenario 8
Command:         dotnet test tests/Fpc.Tests/Fpc.Tests.csproj --filter "FullyQualifiedName~AuthSession"
Environment:     Windows 11, .NET 10.0.404, PostgreSQL <version>, local DB <name>
Dataset:         <seeded users/sessions/families>
Iterations:      100
Started/ended:   <UTC timestamps>
Result:          PASS / FAIL
Invariant query: <SQL + output>  (expect: 0 rows for each violation)
Failures:        <details or none>
Artifact:        docs/evidence/stage1-auth-sessions/<file>
```

Release gate: all 15 scenarios green, migration/backfill rehearsed on a copy, no out-of-scope diff, rollback checked. Absence of CI is a limitation; it does not lower the gate.

---

## 6. Definition of done (Stage 1)

- [ ] B1–B11 implemented; B12 decision documented.
- [ ] F1–F7 implemented.
- [ ] `dotnet build` and `dotnet test` pass.
- [ ] `npm test`, `npm run lint`, `npm run build` pass.
- [ ] All resolver/unit/integration/live tests pass with artifacts.
- [ ] Workspace survives refresh, reload, new tab, restart.
- [ ] Multi-membership FPC admin switching works end-to-end.
- [ ] Logout revokes the family; replay/grace behaves as specified.
- [ ] Migration/backfill idempotency and rollback verified on a copy.
- [ ] No API route/DTO/cookie/JWT-format/RLS change.
- [ ] No CSRF, rate-limit, device, expiry, limit, audit, or cleanup work included.
