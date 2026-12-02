# FPC Authentication & Workspace — Decisions, Disagreements and Risks

| Field | Value |
|---|---|
| Status | **Stage 1 approved for planning only — implementation NOT started** |
| Date | 2026-12-02 |
| Scope | Approved Stage 1 decisions; historical corrections; unresolved items |
| References | `FPC_Authentication_Workspace_Complete_Handover.md` · `FPC_Authentication_Workspace_Implementation_Checklist.md` |
| Paths | Frontend `D:\Manoj_Space\projects\FPC` · Backend `D:\Manoj_Space\projects\FPC Backend` |

> No code, migration, SQL, configuration, or database state has been changed. Every implementation described is a proposal.

---

## 1. The six approved Stage 1 decisions

| # | Decision | Approved choice |
|---|---|---|
| 1 | Refresh grace period | 15-second configurable **re-rotation** for legitimate concurrent refresh requests and lost responses |
| 2 | Legacy workspace adoption | Enabled behind a feature flag, only after validating workspace and membership |
| 3 | Logout | Revoke the entire current session family when logging out from the current device |
| 4 | Tenant middleware correction | Honour the validated JWT `active_fpc_id` claim for non-TSF users |
| 5 | Permission alignment | Return the resolved TSF permission set inside an FPC workspace without expanding or changing authorization |
| 6 | Testing evidence | Manually executed PostgreSQL concurrency and migration evidence is accepted until CI exists |

These apply **only** to Stage 1. They do not authorize Stage 2–4 work, CSRF or rate-limit changes, contract changes, or unrelated refactoring.

### 1.1 Decision 1 — 15-second re-rotation

**Reasoning:** concurrent refreshes are normal (multiple tabs, retries, lost responses). Strict reuse detection turns a benign race into a forced logout. A short, bounded window restores availability while retaining detection outside the window.

**Implementation consequences:**
- Applies **only** when the token was revoked by rotation (`ReplacedByTokenHash != null`), the session is not revoked, and the original `RevokedAtUtc` is within the window.
- The replay triggers a new rotation; the immediate child is revoked so exactly one live token remains.
- The original `RevokedAtUtc` is never moved, so repeated replay cannot extend the window indefinitely.
- Logout, password reset, admin revocation and reuse outside the window are never graced.
- `Auth:RefreshRotationGraceSeconds` default 15, `0` disables, validated ≤60.
- Each grace hit logs a warning with user/session ids only (no token material) for later metrics.

**Rejected alternative:** return 409 and retry once. Rejected because a lost rotation response leaves the browser holding the revoked token; the retry would hit 409 again and log the user out. The 409 path also adds client state and cannot guarantee recovery across tabs.

**Residual risk:** an attacker replaying within 15 seconds receives a valid short-lived session until the legitimate client's next rotation. Accepted and bounded; detectable via logs; reduce to 0 if the business prefers strictness over multi-tab tolerance.

### 1.2 Decision 2 — Legacy workspace adoption

**Reasoning:** backfill cannot recover the workspace from token rows; it exists only in the access-token claim. Adoption avoids forcing every active user to reselect an FPC immediately after deployment.

**Implementation consequences:**
- `Auth:LegacyWorkspaceAdoptionEnabled` defaults to **false**; enable only after migration and backfill verification.
- `/auth/me` receives the refresh cookie (path `/api/v1/auth`), hashes it, and finds the session in the same family.
- Adoption requires: session workspace NULL, claim non-null, session owned by the presented refresh token, FPC exists/not deleted/active, membership valid for non-TSF.
- On success, persist and log without secrets; otherwise leave NULL and let refresh resolve the default.
- Users inactive longer than the access-token lifetime before deployment still need one manual switch.

**Rejected alternative:** 401 on a stale claim to force a refresh. Rejected because it changes an existing API contract and risks redirect loops.

### 1.3 Decision 3 — Family-wide logout

**Reasoning:** tokens are rotated per tab; revoking only the presented token leaves sibling tabs authenticated after the user explicitly logged out.

**Implementation consequences:**
- Logout takes the advisory lock, marks the session revoked, and revokes every live token in the family.
- Other devices/sessions are unaffected (logout-all is Stage 2).
- The method name/signature is retained; only behaviour changes.

**Rejected alternative:** keep token-only logout. Rejected as a security defect and inconsistent with a session model.

### 1.4 Decision 4 — Middleware honours validated claims for non-TSF

**Reasoning:** the middleware currently resolves non-TSF tenants from the newest DB membership and ignores the claim, making per-session workspace switching impossible for multi-membership FPC admins.

**Implementation consequences:**
- The claim is honoured only after validating an active, non-deleted membership and an existing, non-deleted, active FPC.
- Invalid claims fall back to the first valid active membership; no request is routed to an arbitrary tenant.
- TSF rules are unchanged: route `fpcId` > `[AllowCrossTenant]` bypass > validated claim.
- `X-Active-Fpc-Id` remains untrusted and unused.
- Cache key includes the claimed FPC id; TTL target ≤60 s (proposed, not formally approved).

**Rejected alternative:** switch tenant context purely from the header. Rejected: client-controlled tenant selection.

### 1.5 Decision 5 — Permission alignment

**Reasoning:** `BuildProfileAsync` parses permissions from the membership role only, returning `[]` for a TSF inside an FPC while the JWT carries TSF permissions. Profile and token must agree.

**Implementation consequences:**
- Permissions and active role come from the same `WorkspaceResolution` used to mint the token.
- TSF keeps `TsfAdmin` and the TSF permission set inside an FPC; no FPC permissions are added.
- FPC admins get their role's permissions unchanged.
- No authorization rule, role assignment, or RLS policy changes.

**Rejected alternative:** keep the empty permission list. Rejected: UI/permission behavior would diverge from the token.

### 1.6 Decision 6 — Manual evidence until CI

**Reasoning:** the repository has no CI workflow directory, no Testcontainers, and no WebApplicationFactory. Blocking the fix on CI would delay a production defect.

**Implementation consequences:**
- Concurrency and migration tests must run against real PostgreSQL, with separate connections, unique data, invariants, and attached output.
- Evidence lives in `docs/evidence/stage1-auth-sessions/` using the template in the checklist.
- A missing artifact means the stage is not done, regardless of verbal assurance.
- No performance or concurrency “pass” may be claimed without results.

---

## 2. Disagreement log — which recommendation is current and why

Earlier reports evolved. The following conflicts exist; the **current** column is authoritative for Stage 1.

| Topic | Earlier position | Current position | Why changed |
|---|---|---|---|
| `/auth/me` on stale workspace | Return 401 to force a silent refresh | **Return 200 with a corrected profile**; middleware validates and falls back | Preserves the existing API contract and avoids redirect loops; approved constraint forbids contract changes |
| Refresh concurrency recovery | 409 + one client retry | **15 s re-rotation** | Lost responses cannot recover via retry; re-rotation preserves the session and one live token |
| Expiry columns | Add idle/absolute columns in Stage 1 to avoid a later migration | **Excluded from Stage 1**; Stage 2 adds them with enforcement | Avoid schemas with unused semantics; approved scope does not include expiry |
| Session limit | Revoke least-recently-used automatically | **No limit in Stage 1**; if later enabled, prefer reject-with-session-picker over silent eviction | Silent logout is a product decision, not an auth default |
| Token cleanup | Include minimal cleanup in Stage 1 | **Deferred by recommendation**; if required, only tokens expired >30 days | No new growth in Stage 1; deleted revoked tokens remove forensic evidence before Stage 2 audit |
| `refresh_tokens.family_id` FK | Optional phase-2 FK | **Not recommended**; consistency check instead | Legacy rows, lazy creation and rollback ordering make the FK fragile for no security gain |
| `active_fpc_id` FK | Phase-2 FK | **No FK in Stage 1**; resolver validates; optional hardening later | Avoid locking/retention coupling; validation already required |
| Performance target | “refresh p95 < 100 ms at target volume” | **Withdrawn**; use a measured baseline and ≤20% regression gate | No benchmark was ever run; the number was proposed, not proven |
| Middleware for non-TSF | Not identified as a defect in the first report | **Confirmed root cause; approved correction** | Code inspection showed the claim is ignored for non-TSF users |
| Profile permissions for TSF-in-FPC | Flagged as an inconsistency | **Approved fix (decision 5)** | Profile and JWT must agree; no privilege change |
| Legacy adoption | Not planned | **Approved behind a flag** | Avoids a forced workspace reset for recently active users |
| Rate limiting / CSRF | Noted as security findings | **Explicitly excluded from Stage 1** | Separate threat models, broad behavioural impact, separate approval |
| Audit infrastructure | Proposed platform audit table | **Deferred to Stage 2** | Out of approved scope; `audit_logs` cannot host platform events |
| `resetApiState()` before `setCredentials` | Initially suspected defect | **Not a defect** | RTK Query cache purge is correct |
| `switch` family preservation | Initially suspected lost family | **Family is already preserved** | Verified in code; the bug is workspace persistence/navigation |
| Default workspace on refresh | Suspected multiple causes | **`targetFpcId: null` in refresh** | Verified single call site |

---

## 3. Rejected alternatives (architecture)

| Alternative | Why rejected |
|---|---|
| Workspace on `refresh_tokens` | Must be copied on every rotation; concurrency can split families; no device metadata home |
| Global workspace per user | Breaks per-device independence (user decision) |
| New session id separate from `FamilyId` | Duplicate lineage; mapping table; drift from reuse detection |
| Client localStorage as authority | Violates backend authority and tenant isolation |
| Trust `X-Active-Fpc-Id` | Client-controlled tenant selection |
| RLS on `auth_sessions` | Refresh and root sessions run without a tenant; would block legitimate access |
| Per-request session DB check for every access token | Cost; 15-minute stale-token window accepted and documented |
| Automatic oldest-session eviction | Unexpected logouts; product decision required |
| 409 refresh retry | Cannot recover a lost rotation response |
| Storing raw refresh tokens | Secret exposure; hashes are sufficient |
| Fingerprinting devices | Unreliable, privacy-invasive |

---

## 4. Unresolved decisions

| Item | Current proposal | Decision needed | Impact if wrong |
|---|---|---|---|
| B12 token cleanup in Stage 1 | Defer; optional >30-day expiry cleanup | Include or defer | Unsafe pruning could destroy reuse evidence |
| Invalid switch status code | 404 for missing, 403 for inactive/unauthorized | Confirm against `GlobalExceptionMiddleware` | Client error handling/UX |
| TSF entry into Draft/onboarding FPCs | Require exists, not deleted, `IsActive`; do not require `Approved` | Product confirmation | Could block onboarding review or allow unwanted access |
| Tenant cache TTL | ≤60 s | Approve exact value | Revocation latency vs DB load |
| Stage 2 expiry | 30 d absolute / 7 d idle; activity = successful refresh only | Approve with UX | Forced re-login frequency |
| Session limit policy | Unlimited until Stage 2; prefer reject + picker | Product decision | Silent logouts vs friction |
| Audit event store | New non-RLS platform table vs structured logs | Stage 2 design approval | Investigatory capability, compliance |
| Device metadata depth | UA parse + optional label; no fingerprinting | Stage 3 approval | Privacy/complexity |
| Load tool | k6 or NBomber | Stage 4 choice | Benchmark reproducibility |
| CSRF validation | Out of scope | Separate approval | Cross-site request risk |
| Auth rate-limit partition | Out of scope | Separate approval | NAT 429s / brute-force posture |

---

## 5. Assumptions requiring verification

| Assumption | Why it matters | How to verify |
|---|---|---|
| API replicas share one PostgreSQL database | Advisory locks only serialize within one database cluster | Deployment topology review |
| PostgreSQL supports `hashtextextended(text, bigint)` | Lock-key derivation | `SELECT hashtextextended('x',0)` on target |
| Refresh cookie path reaches `/auth/me` | Legacy adoption depends on reading it there | Confirm `Auth:Cookies` config unchanged; controller cookie options |
| Migration can run without long locks | Additive table only; index on new table | Review generated SQL |
| No production metric contradicts capacity estimates | Sizing/partitioning decisions | Obtain row counts/refresh rates |
| Legacy access tokens remain valid during deployment window | Adoption usefulness | Confirm access lifetime (15 min) and deploy timing |
| Rate limit does not block acceptance testing | 10/min/IP on auth controller | Use dedicated test environment |
| Current exception middleware maps not-found/forbidden as expected | Switch error semantics | Code inspection before B7 |

---

## 6. Risk register

| ID | Risk | Likelihood | Impact | Mitigation / trigger |
|---|---|---|---|---|
| R1 | Grace window permits brief replay | Medium | Medium | Rotation-only, ≤15 s, logged, configurable to 0; alert on rate |
| R2 | Concurrent refresh latency due to lock | Medium | Medium | Short transaction; benchmark; investigate p95 > +20% |
| R3 | Backfill marks dead family active | Low | High | `bool_or(live)` logic; verification SQL; rollback |
| R4 | Legacy adoption persists a wrong workspace | Low | Medium | Full validation + ownership + flag off until verified |
| R5 | Middleware fallback routes to wrong FPC | Low | High | Resolver unit matrix; RLS regression; manual HTTP tests |
| R6 | Stale access token after switch/logout | High (inherent) | Low/Medium | 15-min lifetime; document; no per-request check |
| R7 | Migration lock/rollback issue | Low | High | Rehearse on copy; backup; additive-only migration |
| R8 | No CI regression | Medium | Medium | Evidence package + manual gate |
| R9 | Password change leaves old sessions (Stage 1) | High | Medium | Documented; Stage 2 priority |
| R10 | Password reset leaves orphan session rows | High | Low | No tokens remain; Stage 2 cleanup |
| R11 | Cache delays membership/role revocation | Medium | Medium | ≤60 s tenant cache; Stage 2 proactive revocation |
| R12 | 10/min/IP rate limit causes 429 in offices | Medium | Medium | Out of scope; separate approval; load evidence |
| R13 | Unproven performance claims | High | Medium | Benchmark before/after; withdraw numbers |
| R14 | Frontend epoch logic regresses switch | Low | Medium | Reducer + MSW tests; manual matrix |
| R15 | Scope creep into Stage 2–4 | Medium | High | Change-control rule below |

---

## 7. Scope boundary (change control)

**In Stage 1:** `auth_sessions` + backfill, resolver, login/2FA session creation, refresh lock/grace/restore, switch validation/persistence, family logout, `/me` validation + flagged adoption, middleware claim correction, frontend routing/guard/navigation/epoch/refresh-sync, tests and evidence, B12 decision.

**Out of Stage 1:** idle/absolute expiry; logout-all; password-change/reset session enhancements beyond existing; session list/revoke APIs; device metadata/UI; session limits/eviction; platform audit table; CSRF changes; auth rate-limit changes; partitioning; cleanup job; any unrelated refactor; any API route/DTO/cookie/JWT-format change; any RLS change.

If implementation appears to require any excluded item, **stop and request approval** rather than implementing it silently.

---

## 8. Evidence and honesty rules

1. Never state that code, tests, migration, backfill, or benchmarks are complete without artifacts.
2. Label estimates as estimates; label proposals as proposals.
3. Record exact commands, environment, dataset, iteration counts, and invariant query output.
4. Failures and skipped tests must be reported, not hidden.
5. Do not present the withdrawn 100 ms p95 figure as a target.
6. Do not describe the earlier prototype/migration attempt as implemented; it was reverted and no migration was created.
