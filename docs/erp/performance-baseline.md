# Phase 15 local performance baseline

22 October2026. Actual Node24/Next16/Mongo8 local Windows execution against retained synthetic history. Reproduce with `pnpm --filter @scott/erp exec vitest run tests/integration/quality-baseline.test.ts`. Test fixture creates a200Student roster, valid200-row marks with300-character Urdu remarks and100published timetable slots; every entity is synthetic. Data history is retained. Browser/PDF/DB are real, no mocked dashboard totals.

Timing uses performance.now around canonical services/HTTP handlers; driver command monitoring is enabled only for LOCAL_TEST with ERP_QUERY_BASELINE=1. Query values/user records are not logged. These are sequential, warm local observations, not concurrent capacity, network latency or production SLAs. Three samples for dashboards/search; one bounded bulk/publication/worker operation. The final full212-case DB run writes ignored `.local/erp/phase15-evidence/performance.json` including actual query plans. Source collections were not reset to improve results.

| Workload                                                                   | Median or single elapsed ms | Driver commands |
| -------------------------------------------------------------------------- | --------------------------: | --------------: |
| Student dashboard,3samples                                                 |                      123.57 |        111 each |
| Teacher dashboard,3samples                                                 |                      122.98 |        111 each |
| Clerk dashboard,3samples                                                   |                       88.05 |         90 each |
| Principal dashboard,3samples                                               |                      872.17 |       1346 each |
| Literal registry search,198matching synthetic Students,50row page,3samples |                       18.15 |         10 each |
| Actual HTTP save200marks/Unicode remarks                                   |                      124.16 |              59 |
| Publish100timetable slots                                                  |                       45.99 |              26 |
| Read100slot timetable                                                      |                       30.13 |              14 |
| Individual report enqueue                                                  |                       86.01 |              89 |
| Actual worker PDF from100lessons                                           |                     2819.65 |             180 |

First observed Principal baseline before the count-path correction: median8168.59ms/14112commands. A later focused run after the correction observed760.61ms/1224commands; the final larger-history full suite observed the table above. This is evidence of removed repeated work, not a controlled percentage speed-up: data grew between runs and host load differs. Wide-authorized monitoring counts metadata using canonical source-reference checks instead of rendering every diary/submission DTO. Distinct lessons still require current scope/source validation; no school-wide unguarded count replaced them. Existing personal/assigned paths retain canonical field filtering. This does not certify a2000lesson dashboard response budget.

Bulk marks now validate all200rows before ordered bulk persistence and one revision insertMany within the existing fenced transaction. Timetable publication loads references/eligibility/settings once and fences each distinct Teacher, retaining per-slot validation and sequential Mongo transaction operations. Bounds and versions are unchanged. Driver budgets(<70 for bulk marks and100slot publication) fail the regression if per-row DB work returns. The100one-minute synthetic periods stress the implementation; they are explicitly not an approved institutional schedule.

## Actual query-plan observations

| Scoped collection/query                         | Returned | Documents examined | Keys examined | Server ms |
| ----------------------------------------------- | -------: | -----------------: | ------------: | --------: |
| Enrollments, student/effective day              |        1 |                  1 |             3 |         0 |
| Assessment marks, school/assessment/revision    |      200 |                200 |           200 |         1 |
| Schedule occurrences, school/section/date range |      101 |               1046 |          1046 |         8 |
| Report jobs, school/owner                       |        1 |                  1 |             1 |         0 |

All winning plans use an index and contain no COLLSCAN. Schedule history includes superseded occurrences; canonical service returned100current rows, while the raw range plan sees101historic candidates and1046keys. This is recorded rather than pretending every plan is optimal. No new speculative index/migration was added. Operator verification separately checks11critical compound uniqueness definitions; runtime listIndexes remains correctly denied. Review compound date/current-head indexing against representative tenant history before increasing limits.

Search escapes regex metacharacters and caps/page-limits results; a literal `.*` has no wildcard semantics. Office fee views now page Students/plans/approvals50at a time; selected-account/page totals are explicit, no full-school total is inferred from a page. The full database regression exposed the prior1000Student availability failure. Report class size50, assessment200rows, timetable100slots and bounded history queries remain intentional fail-closed local limits.

UI remains SSR for authentication/shell with interactive domain workspaces; no additional client dependency was introduced. All five role overviews have responsive/keyboard/axe checks and screenshots at360/390/768/1024/1440. Browser end-to-end timings include TLS/app/worker and are distinct from these service measurements. Formal load/soak, p95/p99 under concurrent writers, Web Vitals/hydration CPU, query plans at institutional scale and production renderer/storage benchmarks are unexecuted and remain readiness gates.
