# Website and ERP integration

## Applications and navigation

| Application                         | Source     | Origin and data                                                                                                                                           |
| ----------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public Website and editorial Studio | `apps/web` | Public origin in `APP_URL`. Separate editorial MongoDB and SMTP settings in `apps/web/.env.example`.                                                      |
| ERP                                 | `apps/erp` | Separate HTTPS origin in `ERP_APP_ORIGIN`. Independent session secret, database identity, scoped roles and password sign-in. See `apps/erp/.env.example`. |

Set `ERP_PORTAL_ORIGIN` on the Website to the approved ERP HTTPS origin without a trailing slash. The Website redirects `/portal` to that origin's fixed `/sign-in` route. An empty value keeps the public status page. A loopback Website can use the existing ERP origins `https://127.0.0.2:3443` or `https://127.0.0.2:3444`. A public Website requires an explicitly configured separate HTTPS DNS origin. Visitors cannot choose the destination.

Set `ERP_PUBLIC_WEBSITE_URL` on the ERP to the trusted Website homepage. Its existing resolver allows local HTTP only in a local mode and requires HTTPS for a public runtime. The Back to Website control opens that destination from sign-in. The two applications do not share credentials, cookies, database roles or permission decisions.

## ERP password-only sign-in

The integration candidate removes ERP authenticator enrollment, verification, recovery-code endpoints and authenticator prompts from all five roles. Existing accounts use their current passwords. Session and reset-link digests use a new namespace, so anyone upgrading from the prior version must sign in again and request a fresh reset link if needed. The transition does not delete account records or their legacy authenticator fields.

Password hashing, login throttling, account lockouts, secure host-only cookies, CSRF checks and current database-backed role and record authorization continue to apply. Delegated financial access still requires an eligible assignment and a session established after it took effect. Financial and reporting workflows still enforce independent approvals. Password-only access removes the second factor from sensitive operations and needs review as part of production security acceptance.

## Local development and QA

1. Install with Node 24 and the pinned pnpm version using `pnpm install --frozen-lockfile`.
2. For a fresh Website environment, use `pnpm setup:local` and the Website example file. Give it a separate MongoDB and Mailpit. Run `pnpm build` and `pnpm start` for a production-mode local preview.
3. Run the ERP provisioner only inside a verified isolated guest where its fixed internal database port is dedicated to this ERP run. `pnpm erp:setup` creates the authenticated replica set, synthetic test databases, local mail sink and TLS files. See the [ERP local guide](erp/local-demo-guide.md). Do not run the provisioner against a retained Website database.
4. Run `pnpm erp:build` and `pnpm erp:start` using the generated private local configuration inside the approved ERP environment. Apply the normal TLS trust checks before opening the ERP origin in a browser. Keep databases, test runners and mail sinks off public listeners.
5. For separate testing, run `pnpm test`, `pnpm test:integration`, `pnpm erp:test`, `pnpm erp:test:integration` and `pnpm erp:test:e2e` against their documented isolated fixtures. The Website requires its test MongoDB and Mailpit. Full ERP browser coverage uses the built app and its guarded synthetic fixture loader. The ERP report suite additionally requires an approved sandbox-capable Chromium environment and the pinned report QA tools in the ERP workflow.

Both applications have standalone quality gates for lint, types and builds. The root workflow also checks formatting, source content and dependencies. Keep disposable artifacts and screenshots out of the Git diff.

## 10 November 2026 draft QA

[Draft PR #2](https://github.com/umarazamdev/the-scott-science-college/pull/2) was reviewed at `6c43bf810bd287072247cc6b09178a7b51396214`. Its ERP workflow passed all 222 integration tests, and its sandbox-required renderer probe produced a PDF. The hosted browser job passed 28 of 38 tests in the first shard and stopped before the second. The Website editorial, submissions and production jobs passed. Its shared browser job failed 15 cases that depended on a different preview origin. [ERP workflow](https://github.com/umarazamdev/the-scott-science-college/actions/runs/42838063834) · [Website workflow](https://github.com/umarazamdev/the-scott-science-college/actions/runs/42838063751)

The local candidate is based on that exact draft head in a separate checkout. The Website shared browser suite now uses a single loopback origin and a scoped fixture with three approved bundled photos. ERP browser checks follow the current navigation and confirm the distinction between the Principal's hidden assistant UI and its permitted nonfinancial API. The payroll browser flow waits for the scoped employee search before opening the contract form. Replacement assignment and independent verification were exercised through the Principal’s scoped API. The Teacher claimed delivery in the browser. The Principal workspace has no replacement assignment or verification screen.

Both Next.js production builds passed locally. Website unit and integration checks passed 181 and 62 cases. All 27 shared Website browser cases passed across the full run and one focused rerun of a cold-start timeout. ERP passed 223 unit tests. The full local ERP integration run passed 212 cases, with 10 report failures during concurrent QA. The focused rerun passed all 14 PDF/ZIP and 18 identity cases with the renderer sandbox enabled. All 222 distinct ERP integration cases passed across the full run and focused reruns. All 57 distinct built ERP browser cases passed across the two full shards and focused reruns. The dependency audit reported zero advisories. The staged source passed the repository policy audit and secret scan. Hosted CI results above refer to the published draft head.

The local round trip from `http://127.0.0.1:4721/` through `https://127.0.0.2:3444/sign-in` and back passed using a client configured with the preview certificate, with hostname verification enabled. Chrome's default trust store rejects the self-signed certificate. Browser acceptance with the standard trust store still requires a trusted test certificate.

On the built Website, missing News and Academics slugs return HTTP 404 and show the recovery page with JavaScript enabled. With JavaScript disabled they show blank content. An ordinary unmatched URL shows the recovery page in both modes. The supported Next.js route-group boundary experiment left the same behavior and was reverted. [Next.js streaming and status codes](https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes)

## Before deployment

The hosted integrity and encrypted backup drill passed for the published draft head. The current ERP provisioner and server configuration are restricted to local modes. An approved production ERP runtime, TLS deployment, secret management, database/migration approval, report runtime validation, institutional publication and end-to-end acceptance are required before production deployment. The HTTPS Website link configuration alone does not make the ERP production-ready.
