# Production Email Delivery Investigation and Fix Report

Date: 2026-12-17
Scope: Frontend `D:\Manoj_Space\projects\FPC`, Backend `D:\Manoj_Space\projects\FPC Backend`, production backend `https://fpc.runasp.net`, production database `fpc_management_prd` (Neon PostgreSQL).

## 1. Executive summary

Emails are **not blocked at the email provider or SMTP layer**. The production database proves that the production backend already sent 70 emails successfully, the latest on 2026-12-12. The provider accepted those messages and returned provider message IDs.

The current production failures are **template rendering failures** on the `Invitation` workflow. The production outbox shows `Invitation` emails failing with `ScriptRuntimeException` since 2026-12-16. The failure happens **before any SMTP connection is made**, so the provider is never contacted for these emails.

Evidence points to the deployed backend being **older than the current backend source**. Commit `375ffcd` (2026-12-11) removed `RegistrationUrl` from the invitation template contract. Commit `300fea0` (2026-12-15) removed the remaining `{{ RegistrationUrl }}` reference from `Invitation.html` / `Invitation.txt`. A build deployed between these two commits sends invitation data without `RegistrationUrl` while the embedded template still requires it. With Scriban `StrictVariables = true`, rendering throws `ScriptRuntimeException`. The current repository code renders the same production data correctly (verified by a new test).

Code fix applied: `ScribanEmailTemplateRenderer` now converts Scriban render errors into `EmailTemplateException`. That lets the outbox processor mark template defects as permanently failed with code `TEMPLATE_RENDER_FAILED` immediately, instead of retrying for hours under code `UNKNOWN`. The main production action is to **redeploy the backend from current `main`/HEAD**.

## 2. Complete email delivery architecture

Flow:

1. Frontend calls the API through `/api/v1` (Vercel rewrite in `vercel.json` sends `/api/*` to `https://fpc.runasp.net/api/*`).
2. Controller accepts the request (e.g. `FpcInvitationsController`, `AuthController`, `EmailVerificationController`).
3. Application/infrastructure service builds an `EmailRequest` and calls the centralized `IEmailService.SendAsync` (`src/Fpc.Infrastructure/Email/EmailService.cs`).
4. `EmailService` validates the request and template data, applies the environment safety guard (`Email:Safety`), encrypts sensitive data with Data Protection, writes a row to `email_outbox` (status `Pending`), then enqueues a Hangfire job carrying only the outbox ID. Row status becomes `Queued`.
5. Hangfire queue `email`, processed by the dedicated `EmailJobServerHostedService` worker pool (`src/Fpc.Api/BackgroundJobs/EmailJobServerHostedService.cs`) and the general server (`critical/default/outbox`).
6. `SendEmailJob` calls `EmailOutboxProcessor.ProcessAsync` (`src/Fpc.Infrastructure/Email/Processing/EmailOutboxProcessor.cs`). It claims the row, renders templates and sends through `IEmailTransport`.
7. `MailKitSmtpTransport` (`src/Fpc.Infrastructure/Email/Smtp/MailKitSmtpTransport.cs`) connects to the configured SMTP server with MailKit, authenticates if configured, sends the MIME message, and returns the generated `Message-ID`.
8. Result is saved to `email_outbox` and `email_delivery_attempts` (status `Sent`, or retry/permanent fail with SMTP status and error code). Retries use Hangfire scheduling with delays `[60, 300, 900, 3600, 21600]` seconds, max 5 attempts.
9. `EmailOutboxRecoveryJob` runs every 2 minutes to recover pending, retry-due, stuck-processing, and stale-queued rows.

API success only means the outbox row was saved and queued. Actual delivery result is in `email_outbox.status`, `provider_message_id`, `last_error_code`, and `email_delivery_attempts`.

## 3. Email workflows identified

| Workflow | Frontend | Controller endpoint | Service / method | Template |
|---|---|---|---|---|
| FPC invitation / onboarding | `src/features/onboarding/api/fpcInvitationApi.ts` | `POST api/v1/fpc-invitations` (`FpcInvitationsController.Create`) | `FpcInvitationService.CreateInvitationAsync` | `Invitation` |
| Email verification send | `src/shared/api/endpoints/auth.endpoints.ts` | `POST api/v1/email-verification/send` (`EmailVerificationController`) | `EmailVerificationService.SendVerificationAsync` | `EmailVerification` |
| Login 2FA OTP / resend | auth API | `POST api/v1/auth/login`, `POST api/v1/auth/2fa/resend` (`AuthController`) | `AuthService.Workflows` → `SendTwoFactorOtpEmailAsync` | `TwoFactorOtp` |
| Password reset | auth API | `POST api/v1/auth/forgot-password` (`AuthController`) | `AuthService.Workflows` → forgot-password flow | `PasswordReset` |
| Account / system notifications | — | internal service calls | `EmailTemplateCatalog` entries `AccountNotification`, `SystemNotification` | `AccountNotification`, `SystemNotification` |

Purchase order email notifications: not found as an email workflow in the backend source (no `IEmailService` call in procurement code).

## 4. Development versus production configuration comparison

Committed configuration only (secrets not shown). Production secrets and overrides live in the hosting environment (MonsterASP.NET / Plesk environment variables) and cannot be read from this workspace.

| Configuration | Development (`appsettings.Development.json`) | Production committed (`appsettings.Production.json`) | Finding |
|---|---|---|---|
| Email provider | Local SMTP catch service | SMTP via MailKit (real provider configured through hosting env vars; provider name not in repo) | Working in production: 70 messages accepted with provider IDs |
| Sender address | `noreply@fpc.local` | `no-reply@example.org` in committed file | Real value is supplied by hosting env override (`Email__Smtp__FromAddress`); env value not visible here |
| SMTP host/port | `localhost:1025` | `smtp.provider.example:587` in committed file | Real value supplied by hosting env override; messages succeeded, so host/port are valid in production |
| TLS/encryption | `None` | `StartTls` | Production accepted messages, so TLS works |
| Credentials availability | Not required | `UseAuthentication: true`; username/password must be env vars | Validator would fail startup if missing; service is healthy ⇒ present |
| Background worker | General + email Hangfire servers | `fpc-general-prd` + `fpc-email-prd` (1 email worker) | Running: attempts recorded 2026-12-17 04:07 UTC |
| DNS authentication (SPF/DKIM/DMARC) | N/A | Not verifiable from repo | Provider accepted messages with sender address; DNS records still to confirm in provider/DNS console |
| Provider account status | N/A | Not verifiable from repo | Accepted messages through 2026-12-12; no auth/limit errors recorded |

The difference that explains the failure is **not configuration**. It is the **deployed application build** compared to the current source: production renders `Invitation` with a template that still needs `RegistrationUrl`, while the current service/catalog no longer supplies it.

## 5. Provider and sender-domain verification

- Provider account and sending permissions: evidence of successful sends (46 `TwoFactorOtp`, 16 `Invitation`, 8 `PasswordReset`) with provider message IDs. Latest accepted message: 2026-12-12T05:12:34Z.
- SMTP authentication, TLS, sender acceptance: no `SMTP_AUTH_FAILED`, `SMTP_TLS_FAILED`, `SMTP_MESSAGE_REJECTED`, or timeout errors in production outbox/attempts.
- Sender domain verification, SPF, DKIM, DMARC: **not checked** because the real production sender address and provider are only in the hosting environment, which is not reachable from this workspace. Evidence needed: hosting environment value of `Email__Smtp__FromAddress` (domain only) and DNS lookups for that domain, plus the provider dashboard sender/domain verification page.
- One old `TwoFactorOtp` permanent failure from 2026-11-10 predates the working SMTP setup; not related to the current issue.

## 6. Production log analysis (from production database)

Source: `email_outbox` and `email_delivery_attempts` in `fpc_management_prd` (the production log stream of record for delivery).

Status counts:

| Status | Count |
|---|---|
| RetryScheduled (3) | 1 |
| Sent (4) | 70 |
| PermanentlyFailed (5) | 2 |

By template:

| Template | Status | Count | Last created (UTC) | Last sent (UTC) |
|---|---|---|---|---|
| Invitation | Sent | 16 | 2026-12-03T11:28:29Z | 2026-12-03T11:28:37Z |
| Invitation | PermanentlyFailed | 1 | 2026-12-16T10:46:25Z | — |
| Invitation | RetryScheduled | 1 | 2026-12-17T04:00:30Z | — |
| PasswordReset | Sent | 8 | 2026-12-02T05:14:04Z | 2026-12-02T05:14:10Z |
| TwoFactorOtp | Sent | 46 | 2026-12-12T05:12:23Z | 2026-12-12T05:12:34Z |
| TwoFactorOtp | PermanentlyFailed | 1 | 2026-11-10T09:19:01Z | — |

Failed rows (recipients masked):

| Outbox ID | Workflow | Created (UTC) | Attempts | Error code | SMTP status | Failure stage |
|---|---|---|---|---|---|---|
| `01a27e75-…-e6ef86423586` | Invitation | 2026-12-16T10:46:25Z | 1–5, last 2026-12-17T03:56:50Z | `UNKNOWN` | null | Template render (`ScriptRuntimeException`) |
| `01a28228-…-a7df3c85ebec` | Invitation | 2026-12-17T04:00:30Z | 3, last 2026-12-17T04:07:06Z | `UNKNOWN` | null | Template render (`ScriptRuntimeException`) |

Error message recorded: `Unexpected email processing error (ScriptRuntimeException).`
Failure stage: before SMTP connection. `smtp_status_code` is null and `provider_message_id` is null for both rows.

## 7. Background worker and queue analysis

- Sending is asynchronous through the Hangfire `email` queue.
- Hangfire storage is PostgreSQL schema `hangfire`.
- Attempts on 2026-12-17 at 04:00:38, 04:01:56, 04:07:06 UTC prove the `email` worker is running and processing jobs.
- Recovery recurring job is registered in `Program.cs` (`email-outbox-recovery`, every 2 minutes). Recovery cannot fix a template defect; it only re-enqueues work.
- The API returns success after the outbox row is saved and queued. This is by design and is not proof of delivery.

## 8. Exact root cause

1. Commit `375ffcd` (2026-12-11) removed `RegistrationUrl` from the `Invitation` template required/sensitive data in `EmailTemplateCatalog.cs` and `FpcInvitationService.cs`.
2. Commit `300fea0` (2026-12-15) removed `{{ RegistrationUrl }}` from `Invitation.html` and `Invitation.txt`.
3. The production backend is running a build that has change 1 but not change 2. Its embedded `Invitation` template still references `RegistrationUrl`, while the invitation data no longer has it.
4. Scriban renders with `StrictVariables = true`, so the missing variable throws `ScriptRuntimeException`.
5. `EmailOutboxProcessor` only catches `EmailTemplateException`, so `ScriptRuntimeException` fell into the generic `Exception` handler and was treated as a transient `UNKNOWN` error. Result: 5 retries over hours (`UNKNOWN`), then permanent failure, with no SMTP attempt.
6. Other templates (`TwoFactorOtp`, `PasswordReset`) do not use `RegistrationUrl`, so they were not affected by this build mismatch. No new sends of those templates appear after 2026-12-12, which is why the issue was noticed on invitations.

## 9. Files modified

| File | Change |
|---|---|
| `D:\Manoj_Space\projects\FPC Backend\src\Fpc.Infrastructure\Email\Templates\ScribanEmailTemplateRenderer.cs` | Parse-error check; catch `ScriptRuntimeException` in resource and subject rendering and throw `EmailTemplateException`, so template defects are marked `TEMPLATE_RENDER_FAILED` (permanent) with a clear message instead of transient `UNKNOWN` retries. |
| `D:\Manoj_Space\projects\FPC Backend\tests\Fpc.Tests\Features\EmailTemplateRendererTests.cs` | New focused tests: `Invitation` renders with the current production data shape; `TwoFactorOtp` renders. |

No frontend files changed. No existing email workflows removed. No duplicate email service added. No secrets added.

## 10. Configuration changes required

No configuration change is required for the email provider. The issue is the deployed build.

Required manual steps:

1. **Redeploy the backend** from current HEAD (includes commits `375ffcd`, `300fea0`, and the renderer fix) to `https://fpc.runasp.net` (MonsterASP.NET site106688).
   - From `D:\Manoj_Space\projects\FPC Backend`:
     - `dotnet publish src/Fpc.Api/Fpc.Api.csproj -c Release -o artifacts/publish`
     - Publish `artifacts/publish` with Visual Studio "Publish" using the existing `site106688-WebDeploy` profile, or with MSDeploy.
   - Keep all hosting environment variables unchanged.
2. Confirm the deployment time and that the new build is live.
3. Re-drive the failed invitation emails after redeploy (do not resend to real users without their authorization):
   - Option A: create the invitation again through the admin UI for the affected FPCs (the existing idempotency key is per invitation ID, so new invitations send a new email).
   - Option B: requeue the rows in the production database (only for authorized test mailboxes first). Example SQL (updates only the two failed/retry rows; run in a transaction and check the selected rows first):
     ```sql
     -- select first
     SELECT id, template_key, status, attempt_count, last_error_code
     FROM email_outbox
     WHERE template_key = 'Invitation' AND status IN (3, 5);

     -- requeue so EmailOutboxRecoveryJob picks them up as stale-queued
     UPDATE email_outbox
     SET status = 1,
         queued_at_utc = now() - interval '11 minutes',
         attempt_count = 0,
         next_attempt_at_utc = null,
         failed_at_utc = null,
         last_error_code = null,
         last_error_message = null,
         lock_token = null,
         locked_until_utc = null
     WHERE template_key = 'Invitation' AND status IN (3, 5);
     ```
     The recovery job runs every 2 minutes and enqueues stale-queued rows.
   - Note: the protected payload was cleared on permanent failure (`ProtectedPayload = null`). Requeued permanently failed rows will fail with `PAYLOAD_UNPROTECT_FAILED` / missing sensitive data. **Use Option A (create a new invitation) for real recipients**; do not requeue the permanently failed row.
4. Verify DNS in the email provider/DNS console (not possible from this workspace): SPF, DKIM, DMARC for the real sender domain from `Email__Smtp__FromAddress`.

## 11. Security considerations

- No SMTP passwords, API keys, tokens, or secrets were printed in this report or terminal output.
- Database and SMTP credentials were not committed or hardcoded.
- Recipient addresses in this report are masked or omitted.
- TLS and certificate validation were not disabled.
- Email exceptions are no longer swallowed as generic transient errors for template failures.
- Existing Git changes in both repositories were preserved. Temporary query helper folder `.tmp-email-check` in the backend was removed after use.

## 12. Testing performed and actual results

| Check | Result |
|---|---|
| Production DB email outbox inspection | 70 Sent, 2 PermanentlyFailed, 1 RetryScheduled; 2 recent Invitation failures with `ScriptRuntimeException`, null SMTP status, null provider message ID |
| Production health `GET https://fpc.runasp.net/health` | HTTP 200, `status: Healthy`, `databaseStatus: Connected` |
| `GET https://fpc.runasp.net/health/ready` | HTTP 200 |
| `GET https://fpc.runasp.net/admin/hangfire` | HTTP 401 (protected, expected) |
| `dotnet test --filter EmailTemplateRendererTests` | Passed 2/2; `Invitation` renders with exact production data shape |
| `dotnet build src/Fpc.Api/Fpc.Api.csproj` | Build succeeded, 0 warnings, 0 errors |
| Test email sent to recipient mailbox | **Not performed** (no authorized test mailbox, no admin credentials, and production currently runs the stale build; also no deploy access) |

## 13. Provider delivery evidence

From `email_outbox` in `fpc_management_prd`:

| Workflow | Count Sent | Latest sent (UTC) | Provider message ID example (latest OTP) |
|---|---|---|---|
| Invitation | 16 | 2026-12-03T11:28:37Z | `0W6YE0FNZUU4.XE5H5W2DLYWU@w17` |
| TwoFactorOtp | 46 | 2026-12-12T05:12:34Z | `72ROLLRB2VU4.RMYYFH7ADMBF1@w17` |
| PasswordReset | 8 | 2026-12-02T05:14:10Z | `CH69QVI9ZUU4.QCXRS2ESOFSV@w17` |

This is proof that the production app connects to the provider, authenticates, and the provider accepts messages. Recipient mailbox delivery for the new build is not yet proven.

## 14. Remaining manual steps

1. Deploy current backend HEAD to MonsterASP.NET (`site106688`).
2. Create a test invitation to a designated test mailbox and confirm:
   - `email_outbox` row reaches status 4 (Sent) with a `provider_message_id`.
   - The test mailbox receives the email.
   - The email shows the correct sender, subject, login URL, and temporary password block.
3. Confirm SPF/DKIM/DMARC for the production sender domain.
4. Inform affected users (the 2026-12-16 and 2026-12-17 invitations) that they need a new invitation, or recreate their invitations.
5. After smoke test, confirm the `email` Hangfire worker is processing and the recovery job is running.

## 15. Recommendations for monitoring email delivery

- Alert when `email_outbox` has `PermanentlyFailed` rows (any increase).
- Alert when `last_error_code` is `SMTP_AUTH_FAILED`, `SMTP_TLS_FAILED`, `SMTP_CONNECT_FAILED`, or `SMTP_TIMEOUT`.
- Alert when `Pending`/`RetryScheduled` rows are older than 15 minutes.
- Add an admin-view email delivery status (template, status, error code, masked recipient, provider message ID) and a safe resend action that creates a new outbox row with a new idempotency key.
- Keep Hangfire dashboard behind admin auth (already configured).
- Add deployment verification: log the app assembly version/build SHA at startup and compare with the latest commit.

## Final questions

1. **Why are production emails not being received?** Invitation emails fail during template rendering (`ScriptRuntimeException`) because the deployed backend build has an `Invitation` template that references `RegistrationUrl`, which the code no longer supplies. No SMTP send is attempted for these emails.
2. **Does the application successfully connect to the provider?** Yes. 70 messages were accepted between 2026-12-01 and 2026-12-12, with provider message IDs.
3. **Does the provider accept outgoing messages?** Yes, for the templates that render successfully.
4. **Is the sender domain verified?** Not verifiable from this workspace; the real sender domain is in hosting environment variables. Provider acceptance suggests the sender is allowed. Confirm in provider/DNS console.
5. **Are SPF, DKIM and DMARC configured correctly?** Not checked; DNS/provider dashboard access is required.
6. **Are background email workers running?** Yes. Retry attempts on 2026-12-17 prove the email worker is processing jobs.
7. **Are emails failing before provider submission or after provider acceptance?** The current Invitation failures happen before provider submission (render stage, `smtp_status_code` null, no provider message ID). Earlier sent emails were accepted by the provider.
8. **Is the issue configuration-related, code-related, provider-related, or DNS-related?** Code/deployment-related: stale backend build with a template that does not match the current template contract. Not provider or SMTP configuration.
9. **What exact files were modified?**
   - `D:\Manoj_Space\projects\FPC Backend\src\Fpc.Infrastructure\Email\Templates\ScribanEmailTemplateRenderer.cs`
   - `D:\Manoj_Space\projects\FPC Backend\tests\Fpc.Tests\Features\EmailTemplateRendererTests.cs`
   - This report.
10. **What production settings must I configure manually?** No SMTP settings need changing. You must redeploy the backend from current HEAD to MonsterASP.NET. Verify SPF/DKIM/DMARC for the real sender domain.
11. **Has an actual test email reached the recipient mailbox?** No. I could not deploy or send an authorized test email from this workspace. The previous production sends prove provider acceptance; recipient delivery after the redeploy still needs the test in section 14.
