# Website and ERP integration

## Applications and navigation

| Application                         | Source     | Origin and data                                                                                                                              |
| ----------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Public Website and editorial Studio | `apps/web` | Public origin in `APP_URL`. Separate editorial MongoDB and SMTP settings in `apps/web/.env.example`.                                         |
| ERP                                 | `apps/erp` | Separate HTTPS origin in `ERP_APP_ORIGIN`. Independent session secret, database identity, scoped roles and MFA. See `apps/erp/.env.example`. |

Set `ERP_PORTAL_ORIGIN` on the Website to the approved ERP HTTPS origin without a trailing slash. The Website redirects `/portal` to that origin's fixed `/sign-in` route. An empty value keeps the public status page. A loopback Website can use the existing ERP origins `https://127.0.0.2:3443` or `https://127.0.0.2:3444`. A public Website requires an explicitly configured separate HTTPS DNS origin. Visitors cannot choose the destination.

Set `ERP_PUBLIC_WEBSITE_URL` on the ERP to the trusted Website homepage. Its existing resolver allows local HTTP only in a local mode and requires HTTPS for a public runtime. The Back to Website control opens that destination from sign-in. The two applications do not share credentials, cookies, MFA, database roles or permission decisions.

## Local development and QA

1. Install with Node 24 and the pinned pnpm version using `pnpm install --frozen-lockfile`.
2. For a fresh Website environment, use `pnpm setup:local` and the Website example file. Give it a separate MongoDB and Mailpit. Run `pnpm build` and `pnpm start` for a production-mode local preview.
3. Run the ERP provisioner only inside a verified isolated guest where its fixed internal database port is dedicated to this ERP run. `pnpm erp:setup` creates the authenticated replica set, synthetic test databases, local mail sink and TLS files. See the [ERP local guide](erp/local-demo-guide.md). Do not run the provisioner against a retained Website database.
4. Run `pnpm erp:build` and `pnpm erp:start` using the generated private local configuration inside the approved ERP environment. Apply the normal TLS trust checks before opening the ERP origin in a browser. Keep databases, test runners and mail sinks off public listeners.
5. For separate testing, run `pnpm test`, `pnpm test:integration`, `pnpm erp:test`, `pnpm erp:test:integration` and `pnpm erp:test:e2e` against their documented isolated fixtures. The Website requires its test MongoDB and Mailpit. Full ERP browser coverage uses the built app and its guarded synthetic fixture loader. The ERP report suite additionally requires an approved sandbox-capable Chromium environment and the pinned report QA tools in the ERP workflow.

Both applications have standalone quality gates for lint, types and builds. The root workflow also checks formatting, source content and dependencies. Keep disposable artifacts and screenshots out of the Git diff.

## Before deployment

The current ERP provisioner and server configuration are restricted to local modes. An approved production ERP runtime, TLS deployment, secret management, database/migration approval, report runtime validation, institutional publication and end-to-end acceptance are required before production deployment. The HTTPS Website link configuration alone does not make the ERP production-ready.
