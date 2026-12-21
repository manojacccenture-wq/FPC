# Home Tour / Feature Tour — Repeated `/api/v1/auth/me` Requests & HTTP 429 Root Cause and Fix Report

**Date:** 2026-12-19  
**Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
**Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
**Status:** Fixed, regression-tested, and built (Release backend + production frontend). Live browser verification pending user restart of Visual Studio `Fpc.Api` Debug session.

---

## 1. Original Issue

After integrating the centralized Home Tour / Feature Tour system (with route-based `DEMO MODE`), selecting the **Organisation** option (`feat-organization`) from the tour caused the frontend to continuously send `GET /api/v1/auth/me` requests in a loop. Most initial requests returned `HTTP 200 OK`, after which the backend responded with `HTTP 429 Too Many Requests`.

The browser Network tab's Initiator column pointed to `src/app/api/baseQueryWithReauth.ts:150` (`rawBaseQuery(args, api, mergedExtra)`).

---

## 2. Reproduction Steps

1. Open the FPC application and log in.
2. Open **Help** in the application header.
3. Start the Home Tour or Feature Tour menu.
4. Select **Organisation** (`feat-organization`, a route-based demo tour where `tourDefinition.kind === 'feature'` and `isRouteDemo === true`).
5. Observe the Network tab: `GET /api/v1/auth/me` fires repeatedly back-to-back until the backend returns `HTTP 429 Too Many Requests`.

---

## 3. Frontend Analysis

### 3.1 Demo Mode & Tour Activation
- `src/features/home-tour/demo/demoMode.ts` holds a module-level `useSyncExternalStore` flag (`snapshot: { active, tourId }`) controlling route-based `DEMO MODE`.
- `src/app/api/baseQueryWithReauth.ts` (lines 123–134) intercepts all business API requests when `isDemoModeActive()` is `true`, while intentionally leaving `/auth/`, `/user-tours`, and `/email-verification/` requests untouched so session and tour telemetry remain real.
- `src/features/home-tour/components/HomeTourController.tsx` (lines 115–120) sets `isRouteDemo = true` whenever an open tour has `kind === 'feature' || kind === 'inner'` (excluding the dedicated `flow03-supplier-procurement` workspace).

### 3.2 Cache Reset Side Effect & Remount Loop
- Before the fix, `HomeTourController`'s `useLayoutEffect` (which activates and tears down route-based demo mode) called `dispatch(baseApi.util.resetApiState())` in both its setup and cleanup paths, and depended on `activeTourId`.
- `baseApi.util.resetApiState()` clears the **entire** RTK Query cache, including the `getCurrentUser` (`/api/v1/auth/me`) and `getUserTourStatus` (`/api/v1/user-tours/...`) cache entries.
- `src/app/router/AppInitGate.tsx` subscribes to `useGetCurrentUserQuery()` unconditionally and previously blocked the entire authenticated tree with:
  ```tsx
  if (isLoading && !isPublic) {
    return <div>...Verifying secure session...</div>;
  }
  ```
- Whenever `resetApiState()` wiped `getCurrentUser`, `useGetCurrentUserQuery()` immediately entered `isLoading = true` and dispatched a new `GET /api/v1/auth/me` request through `baseQueryWithReauth.ts:150`.
- Because `AppInitGate` did not check `state.auth.isInitialized`, it **unmounted** `<AppLayout />` and `<HomeTourController />` during the refetch, which ran `HomeTourController`'s cleanup and fired `resetApiState()` a second time. When `/me` completed (`isLoading = false`), `<HomeTourController />` remounted with `state.homeTour.isOpen === true` and `isRouteDemo === true`, restarting the cycle indefinitely.

### 3.3 Why Existing Tour Tests Missed the Loop
- Existing unit tests such as `NestedInnerTours.test.tsx` mounted `<HomeTourController />` directly without wrapping it inside `<AppInitGate />`, so clearing `getCurrentUser` never triggered tree unmounting or repeated `/me` refetches during tests.

---

## 4. Backend Analysis

- `src/Fpc.Api/Controllers/V1/AuthController.cs` (line 17) applies `[EnableRateLimiting("auth")]` at the **controller class level**.
- `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` (lines 377–386) defines the `"auth"` policy as a strict fixed-window limiter:
  - `PermitLimit = 10`
  - `Window = 1 minute`
  - `QueueLimit = 0`
  - Partition key: client IP address (`RemoteIpAddress`)
- That strict limit is appropriate for credential/brute-force endpoints (`login`, `verify-2fa`, `refresh`, etc.), but authenticated read-only `GET /api/v1/auth/me` inherited it from the controller class attribute.
- `src/Fpc.Infrastructure/Features/Auth/AuthService.Queries.cs` (`GetUserProfileAsync`, lines 13–40, and `BuildProfileAsync`, lines 74–100) was inspected and confirmed clean: it performs a single user/membership query and a targeted `.AsNoTracking()` query for `CompanyLogo` documents with no internal loop or duplicate calls.

---

## 5. Complete `/me` Call Chain (Before Fix)

```text
User selects Organisation (feat-organization)
  -> tourSlice sets isOpen = true, tourId = 'feat-organization'
  -> HomeTourController computes isRouteDemo = true
  -> useLayoutEffect setup runs:
       setDemoModeActive('feat-organization')
       dispatch(baseApi.util.resetApiState())       // wipes Auth & UserTour cache
  -> AppInitGate (useGetCurrentUserQuery) sees wiped cache:
       fires GET /api/v1/auth/me via baseQueryWithReauth.ts:150
       sets isLoading = true
  -> AppInitGate evaluates (isLoading && !isPublic) === true:
       renders "Verifying secure session..."
       UNMOUNTS <AppLayout /> and <HomeTourController />
  -> HomeTourController useLayoutEffect cleanup runs:
       clearDemoMode()
       dispatch(baseApi.util.resetApiState())       // wipes cache AGAIN
  -> GET /api/v1/auth/me returns 200 OK -> isLoading = false
  -> AppInitGate REMOUNTS <AppLayout /> and <HomeTourController />
  -> HomeTourController still sees state.homeTour.isOpen === true, isRouteDemo === true
  -> Loop repeats from useLayoutEffect setup
  -> After 10 requests in 1 minute from the same IP:
       ASP.NET Core RateLimiter ("auth") returns HTTP 429 Too Many Requests
```

---

## 6. Exact Root Cause

1. **Primary Root Cause (Frontend Infinite Loop):** `HomeTourController.tsx` called `baseApi.util.resetApiState()` on route-based demo entry/exit (and across `activeTourId` transitions), wiping the `getCurrentUser` cache entry. Combined with `AppInitGate.tsx` checking `isLoading && !isPublic` without checking `state.auth.isInitialized`, every `/me` refetch unmounted and remounted `<HomeTourController />`, causing an infinite loop.
2. **Secondary Amplifier (Backend Rate-Limit Policy Coupling):** `GET /api/v1/auth/me` inherited the controller-level `[EnableRateLimiting("auth")]` policy (`10 permits / 1 min / IP`), designed for brute-force protection on login/2FA/refresh endpoints, instead of using a dedicated per-user read-only session policy.

---

## 7. Files and Methods Responsible

| Layer | File | Symbol / Lines | Role in Bug |
| --- | --- | --- | --- |
| Frontend | `src/features/home-tour/components/HomeTourController.tsx` | Demo-mode `useLayoutEffect` (now lines 239–257) | Called `baseApi.util.resetApiState()` on setup and cleanup, wiping `Auth` and `UserTour` cache entries |
| Frontend | `src/app/router/AppInitGate.tsx` | `AppInitGate` (now lines 25–36) | Unmounted authenticated tree whenever `useGetCurrentUserQuery()` reported `isLoading`, even after `state.auth.isInitialized === true` |
| Frontend | `src/app/api/baseQueryWithReauth.ts` | `rawBaseQuery(...)` (line 150) | Network Initiator site executing the refetched `GET /api/v1/auth/me` requests (not itself buggy) |
| Backend | `src/Fpc.Api/Controllers/V1/AuthController.cs` | `AuthController` (line 17) / `GetCurrentUser` (lines 161–164) | Inherited class-level `[EnableRateLimiting("auth")]` onto read-only `GET /api/v1/auth/me` |
| Backend | `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` | `AddRateLimiter` (lines 374–418) | Defined only `"auth"` (`10/min/IP`) and `"email"` (`5/15min/IP`); no dedicated authenticated session-read policy |

---

## 8. Why Repeated Requests Occurred

Because `resetApiState()` deleted the `getCurrentUser` cache entry and `AppInitGate` unmounted `<HomeTourController />` during the resulting refetch, the cleanup handler of `HomeTourController` fired `resetApiState()` again while Redux state (`state.homeTour.isOpen = true`, `tourId = 'feat-organization'`) survived outside the unmounted subtree. When `/me` resolved, `HomeTourController` remounted and immediately re-triggered the same `useLayoutEffect`.

---

## 9. Why HTTP 429 Was Returned

`AuthController` applies `[EnableRateLimiting("auth")]` to the entire controller, which enforces a fixed window of `10` requests per `1` minute per client IP (`QueueLimit = 0`, `RejectionStatusCode = 429`). Once the loop sent more than 10 `GET /api/v1/auth/me` requests within a minute, ASP.NET Core rejected subsequent requests with `HTTP 429 Too Many Requests`.

---

## 10. Files Modified and Added

### Modified Frontend Files
1. [HomeTourController.tsx](file:///D:/Manoj_Space/projects/FPC/src/features/home-tour/components/HomeTourController.tsx)
   - Imported `ALL_TAG_TYPES` and `TAG_TYPES` from [tagTypes.ts](file:///D:/Manoj_Space/projects/FPC/src/app/api/tagTypes.ts).
   - Added `BUSINESS_CACHE_TAGS = ALL_TAG_TYPES.filter((tag) => tag !== TAG_TYPES.Auth && tag !== TAG_TYPES.UserTour)` (lines 29–31).
   - Replaced `dispatch(baseApi.util.resetApiState())` in both setup and cleanup of the route-based demo `useLayoutEffect` with `dispatch(baseApi.util.invalidateTags(BUSINESS_CACHE_TAGS))` (lines 239–251).
   - Keyed the setup/cleanup effect on `[isRouteDemo, dispatch]` using `activeTourIdRef` so drilling between parent and child demo tours does not tear down/reset demo mode.
   - Added a focused `useLayoutEffect` on `[isRouteDemo, activeTourId]` (lines 253–257) to update `setDemoModeActive(activeTourId)` during parent ↔ child tour transitions.
2. [AppInitGate.tsx](file:///D:/Manoj_Space/projects/FPC/src/app/router/AppInitGate.tsx)
   - Selected `isInitialized = useAppSelector((state) => state.auth.isInitialized)` (line 26).
   - Updated the loading gate from `if (isLoading && !isPublic)` to `if (isLoading && !isInitialized && !isPublic)` (line 36).
   - Kept `useGetCurrentUserQuery()` unskipped so legitimate `Auth` tag invalidations (such as password change) still refetch `/me` cleanly in the background.

### Added Frontend Test File
3. [HomeTourMeLoopRegression.test.tsx](file:///D:/Manoj_Space/projects/FPC/src/features/home-tour/HomeTourMeLoopRegression.test.tsx)
   - Mounts `<AppInitGate>` wrapping `<HomeTourController />` (matching the real app tree).
   - Verifies `/auth/me` is called exactly `1` time during bootstrap and `0` extra times when entering `feat-organization`, drilling into `inner-organization-wizard`, returning to `feat-organization`, and finishing/exiting demo mode.

### Modified Backend Files
4. [ServiceCollectionExtensions.cs](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs)
   - Preserved `"auth"` rate limiter unchanged (`10 permits / 1 min / IP`).
   - Added dedicated `"session-read"` fixed-window policy (lines 390–406): `60 permits / 1 min`, partitioned by `user:{NameIdentifier}` when authenticated (fallback `ip:{RemoteIpAddress}`), `QueueLimit = 0`, `AutoReplenishment = true`.
5. [AuthController.cs](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Api/Controllers/V1/AuthController.cs)
   - Applied `[EnableRateLimiting("session-read")]` explicitly on `GetCurrentUser` (`[HttpGet("me")]`, line 163).

---

## 11. Centralized Architectural Changes

- **Scoped Cache Invalidation Helper (`BUSINESS_CACHE_TAGS`):** Derives business-only RTK Query tags centrally from `ALL_TAG_TYPES` (in `tagTypes.ts`), excluding `TAG_TYPES.Auth` and `TAG_TYPES.UserTour`. Demo mode toggles refresh only business data without wiping authentication or tour state.
- **Session Bootstrap Gate Hardening (`AppInitGate`):** Distinguishes initial uninitialized bootstrap (`!isInitialized`) from background revalidation, preventing full-tree unmounts during legitimate cache resets or invalidations (e.g., workspace switch or password change).
- **Separated Rate-Limiting Intent (`"auth"` vs `"session-read"`):** Keeps strict IP-based brute-force protection on credential endpoints while giving authenticated read-only session reads a dedicated per-user budget.

No rate limits were disabled, no auth/authorization checks were weakened, no errors were suppressed, and no arbitrary delays or extra `useEffect` polling were introduced.

---

## 12. Auth & Security Behavior Preserved

- `"auth"` policy remains `10 permits / 1 min / IP` for `login`, `verify-2fa`, `refresh`, `switch-fpc`, `logout`, `change-password`, and all other non-overridden endpoints on `AuthController`.
- `"email"` policy remains `5 permits / 15 min / IP`.
- `"session-read"` still strictly enforces rate limiting (`60 permits / 1 min` per authenticated user ID, `QueueLimit = 0`, HTTP `429`).
- `GET /api/v1/auth/me` still requires `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`.
- `useGetCurrentUserQuery()` in `AppInitGate` remains unskipped, preserving background refresh when `Auth` cache is genuinely invalidated (e.g., `changePassword`).
- `baseQueryWithReauth.ts` continues to leave `/auth/`, `/user-tours`, and `/email-verification/` real during route-based demo mode while isolating all business endpoints to `demoApiBackend.ts`.

---

## 13. Tour Behavior Verified

- Initial Home Tour bootstrap loads user session and tour status cleanly without extra `/me` calls.
- Entering **Organisation** (`feat-organization`) activates route-based `DEMO MODE` (`isDemoModeActive() === true`).
- Drilling from parent (`feat-organization`) into nested inner tour (`inner-organization-wizard`) keeps `DEMO MODE` active without tearing down and resetting the cache.
- Returning to parent (`feat-organization`) and clicking **Finish Tour** closes the tour and clears `DEMO MODE` (`isDemoModeActive() === false`) cleanly.
- `AppInitGate` never flashes `"Verifying secure session..."` or unmounts `<HomeTourController />` during any of these transitions.

---

## 14. Before / After `/me` Request Counts

| Scenario | Before Fix | After Fix |
| --- | --- | --- |
| Initial authenticated app bootstrap | 1 request | 1 request |
| Select **Organisation** (`feat-organization`) | Repeated infinite loop → HTTP 429 after 10 requests/min | **0** extra requests (total: 1) |
| Drill into nested inner tour (`inner-organization-wizard`) | Repeated teardown/reset loop | **0** extra requests (total: 1) |
| Return to parent & click **Finish Tour** | Cleanup triggered extra `resetApiState()` → `/me` refetch | **0** extra requests (total: 1) |

*(After-fix counts verified automatically by `HomeTourMeLoopRegression.test.tsx`.)*

---

## 15. Build and Test Results

| Check | Command / Scope | Result |
| --- | --- | --- |
| Frontend Vitest (Home Tour suite) | `HomeTourMeLoopRegression`, `HomeTour`, `ArrowTour`, `NestedInnerTours`, `Flow03Demo` | **5/5 test files, 20/20 tests passed** (8.21s) |
| Frontend ESLint | `AppInitGate.tsx`, `HomeTourController.tsx`, `HomeTourMeLoopRegression.test.tsx` | **0 errors, 0 warnings** |
| Frontend Production Build | `npm run build` (`tsc -b && vite build --mode production`) | **Passed** (1.22s) |
| Backend Release Build | `dotnet build FpcBackend.slnx -c Release --nologo -v:q` | **Build succeeded — 0 errors, 1 pre-existing warning** (`MSB3277` version conflict in `Fpc.Tests.csproj` for `Microsoft.EntityFrameworkCore.Relational` `10.0.4` vs `10.0.14`) |
| Backend Auth / Tour / Audit Tests | `dotnet test tests/Fpc.Tests/Fpc.Tests.csproj -c Release --no-build --filter "FullyQualifiedName~UserTour\|FullyQualifiedName~AuthorizationIntentAudit\|FullyQualifiedName~Auth" --nologo` | **Passed — 52 passed, 0 failed, 0 skipped** (1s) |

---

## 16. Remaining Risks & Follow-Up Notes

- **Restart Required for Running Backend Debug Session:** A Visual Studio debug instance of `Fpc.Api` was previously running and locking `src/Fpc.Api/bin/Debug/net10.0/*.dll`, so backend builds and tests were verified using `-c Release`. Stop and restart the Visual Studio `Fpc.Api` Debug session to activate the new `"session-read"` rate-limiting policy on the running local API.
- **Live Browser Network Tab Verification:** Automated Vitest regression testing verified the exact `<AppInitGate>` + `<HomeTourController>` interaction, but manual click-through in a live authenticated browser session was **not** executed in this session because login credentials were not provided. After restarting the backend, confirm once in Chrome DevTools Network tab that selecting `Help → Feature Tours → Organisation` emits no extra `/me` requests.
- **Pre-existing Unrelated Changes Preserved:** Uncommitted edits in both repositories (including Flow 03 batch reorganization work and the route-based demo backend files) were intentionally left untouched.
