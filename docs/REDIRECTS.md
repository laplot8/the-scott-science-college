# Historical redirects and canonical behavior

15 October 2026, Prompt 23. Exact mappings are now implemented in `apps/web/src/lib/seo/redirects.ts` and consumed by `next.config.ts`. Each is permanent **308**, preserving request method and ordinary query parameters according to Next's documented behavior. Browser acceptance checks every mapping and trailing-slash normalization.

| Legacy path        | New destination |
| ------------------ | --------------- |
| `/index`           | `/`             |
| `/index/index`     | `/`             |
| `/index/aboutus`   | `/about`        |
| `/index/courses`   | `/academics`    |
| `/index/faculties` | `/faculty`      |
| `/index/gallery`   | `/gallery`      |
| `/index/contactus` | `/contact`      |
| `/index/admission` | `/admissions`   |
| `/index/career`    | `/careers`      |

`trailingSlash: false` provides one slash convention; `/about/` redirects to `/about`. `/index/` normalizes then reaches Home. Unknown `/index/...`, missing slugs, files and unsupported result endpoints retain a useful real **404**. The former proposed 410 for `/index/result` remains pending owner review; no examination lookup or misleading Home redirect is implemented. Legacy media requires individual rights/availability review, with no broad file redirect or private academic data migration. No fictional historic article slug is invented.

www/apex normalization is **pending owner confirmation**. No domain or DNS change is authorized by local implementation. Set the separately approved HTTPS APP_URL/Organization origin and reverse proxy host policy together before enabling PUBLIC_INDEXING. Do not trust an incoming Host/X-Forwarded-Host to create canonical metadata or open redirects. Existing indexing gates require the approved matching origin; local staging remains noindex.

Reproduce: `pnpm build` then `pnpm --filter @scott/web exec playwright test --config playwright.quality.config.ts`. Internal crawler JSON records exact redirects and expected missing routes separately from unexpected broken links. [Next redirect reference](https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects).
