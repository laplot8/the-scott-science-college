# Original website se kya import aur implement hua

## Latest revision — 16 October 2026

Aap ki latest request ke mutabiq real website ka dobara comparison aur programs ki simplification complete ki gayi. Neeche is section mein current result hai; is ke baad purani migration ka historical record preserved hai.

- **Programs:** 12 source-listed programs ab short, image-free cards hain. Home aur Academics dono par same card, padding, radius aur equal alignment hai. Long subject/eligibility/duration sections public presentation se remove hain. Har card ka working inquiry link selected program ke saath Contact kholta hai.
- **Separate course pages:** individual detail screens remove hain. Purane approved links permanent redirect se Academics ke relevant filtered card tak pohanchte hain; private/unknown courses still404 hain. Sitemap aur CMS preview links listing use karte hain. Original long fields internal editorial data mein preserved hain; database content erase nahin hua.
- **Newly reused community photo:** original `banner_1.jpeg` ab About aur Gallery mein hai. Neutral caption hai; event date ya participants ke names infer nahin kiye. Gallery mein ab **17 photos / 4 albums** hain.
- **Laboratory image:** pehle se approved original `thumb_3.jpeg` practical-work collage About ke learning environment section mein bhi use hai.
- **Scott promotional artwork:** original `119065840_196696068514751_6033381471094129153_n.jpg` Admissions ke “Be Scottian. Be smarter.” section mein use hai. Ye branded artwork hai, campus photograph ya open-admission announcement ka claim nahin.
- **People:** fresh source comparison mein23 faculty +6 leadership = **29 profiles** ke names aur available qualifications matched. Missing portraits ke liye pehle requested original default avatar aur fixed cover frames retained hain.
- **Whole-site content:** Home, About, courses, faculty, gallery, contact, admission, career aur result source pages dobara read kiye. Contact/address, six FAQs, mission/vision, facilities aur source subject groups checked hain. News/jobs/source legal policies invent nahin kiye.

### Current page/source mapping

| Real website source                        | Current implementation                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Home/shared logo                           | Original badge, college photo, introduction, benefits and FAQ preview              |
| `/index/aboutus`                           | Story, mission/vision, facilities, leadership; added laboratory/community imagery  |
| `/index/courses`                           | 12 short program cards; images and individual detail screens removed               |
| `/index/faculties`                         | 29 people including leadership, original available portraits/default avatar        |
| `/index/gallery`, footer, community banner | 17 photos in4 albums; working keyboard lightbox                                    |
| `/index/contactus`                         | Source address, phone, email, tel/mailto and address-based map links               |
| `/index/admission`                         | Existing working guidance/chooser plus Scott branded artwork; real intake disabled |
| `/index/career`                            | Careers workflow retained; no undated/invented vacancy published                   |
| `/index/result`                            | Scope review only; private examination lookup/ERP not imported                     |

### Short program descriptions

| Program                     | Public note                                                             |
| --------------------------- | ----------------------------------------------------------------------- |
| F.Sc. Pre-Medical           | Biology, Chemistry and Physics.                                         |
| F.Sc. Pre-Engineering       | Mathematics, Chemistry and Physics.                                     |
| ICS                         | Computer Science and Mathematics with Physics, Statistics or Economics. |
| F.A.                        | Humanities and Social Sciences with a choice of subject combinations.   |
| F.A. Information Technology | Information Technology with Humanities electives.                       |
| ADP Arts                    | An associate degree program in Arts.                                    |
| BS Zoology                  | An undergraduate program in Zoology.                                    |
| BS Botany                   | An undergraduate program in Botany.                                     |
| BS Chemistry                | An undergraduate program in Chemistry.                                  |
| BS Information Technology   | An undergraduate program in Information Technology.                     |
| BS Computer Science         | An undergraduate program in Computer Science.                           |
| BS Software Engineering     | An undergraduate program in Software Engineering.                       |

### Assets aur remaining facts

46 previously inventoried source images dobara fetched aur original hashes se matched. Source CSS mein5 additional background files bhi mile; visual review mein generic template imagery hone ki wajah se unhein college photos ke taur par use nahin kiya. Source manifest mein ab51 entries hain. Current library: **34 approved /12 held**. Generic avatar ka separate, owner-requested interface use unchanged hai. [Current source manifest](../content/source-manifest.json), [CSS-image review](../content/source-recheck-images.json), [scoped approval record](../content/source-recheck-approval.json).

2020/“10+ years” conflict, awarding-body/affiliation, live admission dates aur selector-only I.Com/BS Mathematics/BS English ab bhi unresolved hain aur public claims nahin banaye. Legal signoff, live intake aur deployment alag approvals hain.

[Current validation, exact changed files and screenshots](SOURCE_RECHECK_VALIDATION.md). **Preview:** [Academics](http://localhost:3000/academics), [About](http://localhost:3000/about), [Gallery](http://localhost:3000/gallery), [Admissions](http://localhost:3000/admissions). Production deployment nahin ki.

---

## Historical initial migration record — 15 October 2026

The counts, program-detail links and validation below describe the initial migration checkpoint. The latest revision above supersedes them.

15 October 2026 (Asia/Karachi). Source: [The Scott Science College](https://www.scott.edu.pk/). Isi existing Next.js app mein owner-authorized migration ki gayi; replacement app nahin banayi.

## Aap ke liye result

Original logo, college photographs, programs/subject combinations, faculty/leadership, About content, FAQs aur contact details local project mein integrate hain. Review URL: [localhost:3000](http://localhost:3000). Is report mein source content aur us par ki gayi implementation alag explain hain.

Owner ne isi chat mein college ki taraf se rebuild assignment, content/logo reuse aur identifiable photo/name consent confirm kiya. [Authorization record](../content/migration/owner-authorization.json) is confirmation ko record karta hai; missing facts ya independent credential verification invent nahin karta.

## Page-wise migration

| Original source                           | New page and implementation                                                                                                 |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Home and shared logo                      | Original official badge in header/footer; campus photograph, welcome text, Why Scott, leadership and FAQ preview            |
| `/index/aboutus`                          | `/about`: story, purpose, environment, facilities and six leadership profiles; conflicting year/experience figures withheld |
| `/index/courses`                          | `/academics` and 12 detail pages; duplicate cards removed; subjects and ICS combinations retained                           |
| `/index/faculties`                        | `/faculty`: 23 source profiles plus six leadership profiles; available roles/qualifications retained                        |
| `/index/gallery` and shared footer photos | `/gallery`, four albums and working lightbox; 10 unique gallery photos plus 6 footer photographs                            |
| `/index/contactus`                        | `/contact` and footer: address, telephone, email, working tel/mailto and address-based map links                            |
| Home FAQ                                  | `/faq` and home preview: six useful answers; current scholarship/admission arrangements direct visitors to the college      |
| `/index/admission`                        | Existing admissions guidance retained; three selector-only offers saved as private drafts                                   |
| `/index/career`                           | Existing Careers workflow retained; no actual dated source vacancy found, so no job fabricated                              |
| `/index/result`                           | Scope review only; no ERP, examination lookup, marks or private academic data imported                                      |
| Old legal/social placeholders             | Existing legal-review workflow retained; no fake source policy or social link copied                                        |

## Programs and source details

| New page                                                                                  | Imported subjects / pathway                                                                                                 |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [F.Sc. Pre-Medical](http://localhost:3000/academics/f-sc-pre-medical)                     | Biology, Chemistry, Physics                                                                                                 |
| [F.Sc. Pre-Engineering](http://localhost:3000/academics/f-sc-pre-engineering)             | Mathematics, Chemistry, Physics                                                                                             |
| [ICS](http://localhost:3000/academics/ics)                                                | Physics, Computer Science, Mathematics; Statistics, Computer Science, Mathematics; Economics, Computer Science, Mathematics |
| [F.A.](http://localhost:3000/academics/f-a)                                               | Various combinations in Humanities and Social Sciences                                                                      |
| [F.A. Information Technology](http://localhost:3000/academics/f-a-information-technology) | Information Technology with Humanities electives                                                                            |
| [ADP Arts](http://localhost:3000/academics/adp-arts)                                      | An associate degree pathway in Arts. Contact the college for the current subject choices and awarding-body details.         |
| [BS Zoology](http://localhost:3000/academics/bs-zoology)                                  | An undergraduate science pathway listed in the college course catalogue.                                                    |
| [BS Botany](http://localhost:3000/academics/bs-botany)                                    | An undergraduate science pathway listed in the college course catalogue.                                                    |
| [BS Chemistry](http://localhost:3000/academics/bs-chemistry)                              | An undergraduate science pathway listed in the college course catalogue.                                                    |
| [BS Information Technology](http://localhost:3000/academics/bs-information-technology)    | An undergraduate computing pathway listed in the college course catalogue.                                                  |
| [BS Computer Science](http://localhost:3000/academics/bs-computer-science)                | An undergraduate computing pathway listed in the college course catalogue.                                                  |
| [BS Software Engineering](http://localhost:3000/academics/bs-software-engineering)        | An undergraduate computing pathway listed in the college course catalogue.                                                  |

Eight unique source course groups become twelve detail pages because the BS science/computing groups name individual degrees. No duration, fee, eligibility mark, session deadline, awarding authority or current open intake was invented. **I.Com, BS Mathematics and BS English** occur only in the admission selector; all three are private unverified drafts, and their public URLs return404.

## Faculty and leadership

| Source name              | Source role / grouping                               | Available qualifications                                                                             | Portrait                                               |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Prof. Dr. Muhammad Azmat | Academics Director                                   | Postdoc from University of Zurich , Switzerland. / PhD. from Politecnico di Milano University Italy. | Actual source portrait                                 |
| Rana Muhammad Afzal Khan | Operational Director                                 | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Muhammad Dawood Mughal   | Finance Director                                     | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Numan Arshad Warraich    | Director of Administration                           | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Dr. Muhammad Fezan Afzal | Director of I.T                                      | PhD Software Engineering (International Islamic University Islamabad)                                | Actual source portrait                                 |
| Dr. Asad Abbas           | Research Assistant                                   | PhD (Computer Science and Engineering)                                                               | Actual source portrait                                 |
| Tahreem Iftikhar         | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Rimsha Ashraf            | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Akasha BAshir            | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Muhammad Ejaz Khan       | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Saba Ashraf Bhatti       | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Ahmad Ashraf             | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Saira Tasneem            | Lecturer                                             | MSC Zoology                                                                                          | No actual portrait supplied; generic avatar not copied |
| Tahira Asad              | Vice Principal                                       | M.A English                                                                                          | No actual portrait supplied; generic avatar not copied |
| Tehmina Shehzad          | Lecturer                                             | M.A Arabic                                                                                           | No actual portrait supplied; generic avatar not copied |
| Momna Nasir              | Lecturer                                             | BS Chemistry                                                                                         | No actual portrait supplied; generic avatar not copied |
| Nida Asghar              | Lecturer                                             | M.A Urdu                                                                                             | No actual portrait supplied; generic avatar not copied |
| Dr. Aamna Basheer        | Assistant Professor                                  | PhD Bionano Technology                                                                               | No actual portrait supplied; generic avatar not copied |
| Maryam Jabbar            | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | No actual portrait supplied; generic avatar not copied |
| Haifa Dar                | Lecturer                                             | BS MAth                                                                                              | No actual portrait supplied; generic avatar not copied |
| Laiba Bibi               | Lecturer                                             | Bs Zoology                                                                                           | No actual portrait supplied; generic avatar not copied |
| Sonia William            | Lecturer                                             | M.A Urdu                                                                                             | No actual portrait supplied; generic avatar not copied |
| Humaira Anwer            | Lecturer                                             | BS English                                                                                           | No actual portrait supplied; generic avatar not copied |
| Laiba Akram              | Clerk                                                | Not supplied; not invented                                                                           | No actual portrait supplied; generic avatar not copied |
| Hifza Dar                | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Madsiha Hassan           | Faculty member (source role blank; neutral grouping) | Not supplied; not invented                                                                           | Actual source portrait                                 |
| Anam Salsabeel           | Lecturer                                             | BS Education                                                                                         | No actual portrait supplied; generic avatar not copied |
| Sumaira Butt             | Lecturer                                             | M.A Political Science                                                                                | No actual portrait supplied; generic avatar not copied |
| Sudaif Akbar             | Lecturer                                             | Msc Mathematics                                                                                      | No actual portrait supplied; generic avatar not copied |

Source spellings are preserved instead of guessing corrections. Source faculty emails were not copied into the public directory. Existing23 private drafts were snapshotted before this authorized update. A separate **disabled, non-login audit identity** records the owner-authorized migration; it has no confidential capabilities. No default login/password was created.

Profile review expiry is an operational90-day reminder, **not** an appointment end date. Existing expiry/withdrawal gates remain. The actual expiry is in [import results](evidence/source-migration/import-results.json). Source-listed qualifications are reproduced as supplied; no independent awarding-institution verification is claimed.

## Images and logo

- **46 unique image URLs fetched successfully**; download hashes, optimized hashes, dimensions, retrieval dates and source pages are recorded.
- **32 approved library assets**: two logo variants, six leadership portraits, eight faculty portraits and sixteen college photographs.
- **14 assets held privately**: stock/template imagery, placeholder avatar/icons and undated promotional images. No generic stock photograph is presented as a real Scott campus.
- The original logo is preserved without redrawing, recoloring or stretching. Derivatives are decoded and stripped of metadata; photographs use bounded WebP copies.
- Media remains outside `public/`, in `apps/web/.local/media`. Existing API checks rights, consent, filename, real path, signature and SHA-256. All32 approved responses were hash-checked; all14 held responses returned404.
- `asd`, `WC`, `Supports` and `supports1` captions were replaced with neutral descriptive labels. No event dates or participant names were invented.
- Four albums: Farewell gathering, Welcome gathering, College life and Learning at Scott. Keyboard lightbox, escape and focus behavior work.

[Asset register](../content/migration/assets.json) · [Source manifest](../content/source-manifest.json) · [Actual media HTTP checks](evidence/source-migration/media-http-checks.json).

## Implementation added

1. Shared `CollegeBrand` renders the approved source badge in header/footer, with the existing wordmark fallback if approved bytes are unavailable.
2. Home logo/photo references and caption extend the existing settings schema and studio. Manual saves preserve the media selections.
3. Existing MongoDB-backed program/detail, directory, gallery, FAQ, About and Contact components now consume the imported source content.
4. Consistent portrait crops preserve face framing; populated layouts were checked at360/390/768/1024/1440 pixels.
5. Local-only validated importer verifies every media hash, preserves unrelated records and snapshots the23 old drafts. A repeat preserved73 records with zero duplicate/import mutations.
6. Fixed a production bug: Next standalone changes its working directory. `MEDIA_ROOT` now pins the retained persistent media folder before that change. Existing approval/hash/consent checks remain; a regression covers an alternate mount and consent revocation.
7. Fixed the Windows standalone image optimizer: native Sharp companion DLLs were missing from traced output, causing silent full-size fallbacks. Explicit native-library tracing now produces actual resized images. A real HTTP check verifies the original376px logo becomes a96px WebP (6,114bytes). A standalone resize/format regression gate was added to CI.
8. A restore helper recreates missing media only from recorded official URLs and matching hashes. Conflicting existing/source bytes require review; it never changes publication approvals.
9. Gallery/FAQ visitor copy was polished with preserved prior snapshots/revisions. Source provenance stays internal rather than appearing as implementation commentary on the website.
10. No dependency upgrade, destructive database operation, external source-site form submission, real-email delivery or deployment occurred.

## Validation and evidence

[Actual commands, final results and screenshots](SOURCE_MIGRATION_VALIDATION.md) · [Exact49 changed files](SOURCE_MIGRATION_FILES.md). Final maintenance checks:103 unit/integration plus7 browser cases passed, alongside32 approved-byte hash checks and14 held-asset404 checks. New-content Lighthouse: Home mobile95, Contact94, desktop100; accessibility/best practices100, CLS0. Mobile LCP remains about3seconds. Earlier phase23–25 reports and ZIP remain historical pre-migration evidence. Test harness corrections reused existing axe-core, asserted the real404 status and waited for every lazy-loaded image before capture.

## Jo launch ke liye baqi hai

- Source says operations in2020 and10+ years. Both conflicting figures are withheld.
- Exact degree-awarding authority/affiliation, eligibility/duration/fees, current session/deadlines and three conflicting offers need college confirmation.
- The earlier narrowly triaged dev-only dependency advisory remains documented in the security checklist; no dependency was upgraded in this maintenance.
- No genuine dated vacancy or authored news article was found. Gallery thumbnails were not turned into invented news.
- Privacy/Terms require institutional signoff; ordinary intake remains disabled. External SMTP, real antivirus, hosting/backups/restore, DNS/TLS/canonical, hosted CI/Docker and human accessibility gates remain.
- Unverified source video/template promotions and unusable social/legal links were not silently treated as verified college material.

**Local source migration is implemented. Production deployment/DNS still requires separate exact authorization.**

## Operations

### Faculty review follow-up

**Latest owner revision:** default avatar and uniform cards now supersede the compact text-only layout described below. The original source avatar is used explicitly as a labeled missing-photo interface icon. Shared fixed-height cover frames, equal grid cells, padding and radius apply across relevant public cards. [Current implementation and verification](CARD_CONSISTENCY_VALIDATION.md) records exact files and screenshots; underlying people/program/gallery data is retained.

The owner's subsequent `/faculty` review found stretched text-only cards and fragmented leadership pagination. These are fixed; genuine photos use their original proportions and missing-photo entries use compact text. All29 people were compared again with current official source pages:14 genuine portraits and15 generic source avatars, which remain omitted. Display capitalization, team labels and filter reset behavior were corrected. Actual roles and available qualifications remain; missing details are not invented. [Faculty maintenance report and exact files](FACULTY_REVIEW_VALIDATION.md) includes107 unit/integration tests,9 final browser cases and60 responsive screenshots. Earlier migration evidence above remains the historical migration checkpoint.

From repository root:

```powershell
node scripts/restore-source-media.mjs
pnpm --filter @scott/web exec node --conditions=react-server --import tsx scripts/import-official-site.ts
pnpm --filter @scott/web exec node --conditions=react-server --import tsx scripts/import-official-site.ts --apply
pnpm --filter @scott/web exec node --conditions=react-server --import tsx scripts/audit-migrated-content.ts
```

First import command is a dry-run. Apply is restricted to the retained loopback development database and recorded batch. Repeats preserve imported records, protecting later editorial edits. Raw source HTML/original image bytes and pre-import snapshots remain in ignored `.local/source-migration`. Private environments/databases are excluded from this report.
