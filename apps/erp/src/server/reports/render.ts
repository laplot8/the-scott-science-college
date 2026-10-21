import 'server-only';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { bytesHash } from './files';
import type { ReportData, ReportJob, StudentReport } from './schema';
const escape = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const instant = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date) + ' PKT';
const label = (s: string) =>
  s === 'NotRecorded' ? 'Not recorded' : s === 'Leave' ? 'Approved leave (recorded)' : s;
let assetPromise: Promise<{ sans: string; arabic: string; logo: string }> | undefined;
async function assets() {
  assetPromise ??= (async () => {
    const base = resolve(process.cwd(), 'assets/reports'),
      manifest = JSON.parse(await readFile(resolve(base, 'manifest.json'), 'utf8')) as {
        file: string;
        sha256: string;
      }[];
    const load = async (name: string) => {
      const source = manifest.find((m) => m.file === name);
      if (!source) throw Error('REPORT_ASSET_UNAPPROVED');
      const bytes = await readFile(resolve(base, name));
      if (bytesHash(bytes) !== source.sha256) throw Error('REPORT_ASSET_INTEGRITY');
      return bytes.toString('base64');
    };
    return {
      sans: await load('NotoSans.ttf'),
      arabic: await load('NotoNaskhArabic.ttf'),
      logo: await load('college-logo.png'),
    };
  })().catch((e) => {
    assetPromise = undefined;
    throw e;
  });
  return assetPromise;
}
function table(headers: string[], rows: unknown[][]) {
  return `<table><thead><tr>${headers.map((h) => `<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((row) => `<tr>${row.map((c) => `<td dir="auto">${escape(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}">Not recorded</td></tr>`}</tbody></table>`;
}
function studentBody(s: StudentReport) {
  return `<div class="student"><h2>${escape(s.name)}</h2><p class="identity">Stable student code: ${escape(s.code)}</p>
    <h3>Published tests and examinations</h3><p class="basis">Only current published source versions. A recorded zero is 0.00; absence and missing marks remain separate. No new grading formula is applied.</p>
    ${table(
      ['Date', 'Subject / assessment', 'Status', 'Marks', 'Maximum', 'Source grade'],
      s.marks.map((m) => [
        m.date,
        `${m.subject} / ${m.kind}: ${m.title}`,
        label(m.status),
        m.score ?? label(m.status),
        m.maximum,
        m.grade ?? 'Not recorded',
      ]),
    )}
    <h3>Recorded teacher remarks</h3>${s.marks.length ? s.marks.map((m) => `<div class="remark"><strong>${escape(m.date)} - ${escape(m.subject)}</strong><p dir="auto">${escape(m.remark || 'Not recorded')}</p><small>Publication ${escape(m.publicationId)}, version ${m.publicationVersion}</small></div>`).join('') : '<p>Not recorded</p>'}
    <h3>Attendance by eligible dated lesson</h3><p class="basis">Missing entries are Not recorded, never inferred as Absent. Pending leave is not approved leave.</p>
    ${table(
      ['Date', 'Subject', 'Recorded status'],
      s.attendance.map((a) => [a.date, a.subject, label(a.status)]),
    )}
    <h3>Assignment progress and recorded feedback</h3>${table(
      ['Date', 'Assignment / subject', 'Progress', 'Recorded feedback'],
      s.assignments.map((a) => [
        a.date,
        `${a.title} / ${a.subject}`,
        label(a.status),
        a.feedback || 'Not recorded',
      ]),
    )}
    <p class="basis">Parent comments: Not recorded. This module does not create parent comments, private guardian contacts, salary information or student ratings.</p></div>`;
}
function summaryBody(data: ReportData) {
  return `<h2>Authorized class summary</h2><style>th:first-child{width:30%}</style><p>Eligible students in this snapshot: ${data.students.length}. Totals below count actual recorded source states; no class grade or percentage is invented.</p>${table(
    [
      'Student / code',
      'Present',
      'Absent',
      'Approved leave',
      'Not recorded',
      'Scored entries',
      'Absent marks',
      'Missing marks',
    ],
    data.students.map((s) => [
      `${s.name} / ${s.code}`,
      ...['Present', 'Absent', 'Leave', 'NotRecorded'].map(
        (status) => s.attendance.filter((a) => a.status === status).length,
      ),
      s.marks.filter((m) => m.status === 'Scored').length,
      s.marks.filter((m) => m.status === 'Absent').length,
      s.marks.filter((m) => m.status === 'NotRecorded').length,
    ]),
  )}`;
}
export async function reportHtml(
  data: ReportData,
  job: ReportJob,
  kind: 'StudentPDF' | 'ClassSummary' | 'CombinedPDF',
  student?: StudentReport,
) {
  const a = await assets(),
    bilingual = data.query.language === 'bilingual';
  const header = `<header><img alt="Approved Scott college logo" src="data:image/png;base64,${a.logo}"/><div><p class="college">THE SCOTT SCIENCE COLLEGE</p><h1>${kind === 'ClassSummary' ? 'Class academic summary' : 'Parent-teacher meeting report'}</h1>${bilingual ? '<p class="urdu" lang="ur" dir="rtl">والدین اور اساتذہ کی ملاقات کی رپورٹ</p>' : ''}</div></header><div class="demo">SYNTHETIC LOCAL DEMONSTRATION - NOT AN INSTITUTIONALLY APPROVED REPORT</div><dl><div><dt>Academic year / section</dt><dd>${escape(data.academicYear)} / ${escape(data.section)}</dd></div><div><dt>Authorized subject scope</dt><dd>${escape(data.subject)}</dd></div><div><dt>Reporting dates (inclusive)</dt><dd>${escape(data.query.from)} to ${escape(data.query.to)} - Asia/Karachi</dd></div><div><dt>Snapshot generated</dt><dd>${escape(instant(job.createdAt))}</dd></div><div><dt>Private artifact expiry</dt><dd>${escape(instant(job.expiresAt))}</dd></div></dl>`;
  const content =
    kind === 'StudentPDF'
      ? student
        ? header + studentBody(student)
        : ''
      : kind === 'ClassSummary'
        ? header + summaryBody(data)
        : data.students
            .map((s) => `<section class="report-page">${header}${studentBody(s)}</section>`)
            .join('');
  if (!content) throw Error('REPORT_STUDENT_REQUIRED');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Private synthetic academic report</title><style>
    @font-face{font-family:ReportSans;src:url(data:font/ttf;base64,${a.sans}) format('truetype');font-weight:100 900}
    @font-face{font-family:ReportArabic;src:url(data:font/ttf;base64,${a.arabic}) format('truetype');font-weight:100 900}
    *{box-sizing:border-box}body{font-family:ReportSans,ReportArabic,sans-serif;color:#15364a;font-size:9pt;line-height:1.5;margin:0}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #176b9d;padding-bottom:12px;margin-bottom:12px}header img{width:44px;height:auto;object-fit:contain}h1{font-size:18pt;margin:3px 0}h2{font-size:14pt;margin:12px 0 6px}h3{font-size:11pt;margin:12px 0 5px;break-after:avoid}.college{font-size:11pt;font-weight:700;letter-spacing:.05em;margin:0}.urdu{font-family:ReportArabic;font-size:14pt;margin:3px 0}.demo{font-size:8pt;color:#6c4b09;background:#fff8e9;padding:7px 9px;border:1px solid #d8c38a}dl{margin:10px 0}dl div{display:flex;gap:10px;margin:4px 0}dt{font-weight:600;width:30%;flex-shrink:0}dd{margin:0;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8pt;margin:8px 0}thead{display:table-header-group}th{text-align:left;background:#eef4f7}td,th{padding:6px;border:1px solid #c8d7dc;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}p{margin:6px 0;overflow-wrap:anywhere}.basis,small{font-size:8pt;color:#506776}.identity{font-weight:600}.remark{margin:8px 0;overflow-wrap:anywhere}.remark p{white-space:pre-wrap;orphans:3;widows:3}.report-page+.report-page{break-before:page}.source{font-size:7pt;overflow-wrap:anywhere;margin-top:15px;border-top:1px solid #c8d7dc;padding-top:7px}h2,h3{break-after:avoid}section{margin:0}
    </style></head><body>${content}<p class="source">Reproducible snapshot: ${escape(job.snapshotHash)}. Snapshot schema v${data.schemaVersion}. Private ERP sources are versioned; later corrections do not rewrite this snapshot.</p></body></html>`;
}
export async function createPdfRenderer() {
  const browser = await chromium.launch({
    headless: true,
    chromiumSandbox: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  });
  try {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      serviceWorkers: 'block',
      offline: true,
    });
    await context.route('**/*', (route) => route.abort());
    const page = await context.newPage();
    return {
      async pdf(html: string, hash: string) {
        let deadline: ReturnType<typeof setTimeout> | undefined;
        const timedOut = new Promise<Buffer>((_, reject) => {
          deadline = setTimeout(() => {
            void browser.close().catch(() => {});
            reject(new Error('REPORT_PDF_DEADLINE'));
          }, 20000);
          deadline.unref();
        });
        try {
          return await Promise.race([
            (async () => {
              await page.setContent(html, { waitUntil: 'load', timeout: 15000 });
              await page.evaluate(() => document.fonts.ready.then(() => undefined));
              return page.pdf({
                format: 'A4',
                printBackground: true,
                displayHeaderFooter: true,
                headerTemplate: '<span></span>',
                footerTemplate: `<div style="font-size:7px;width:100%;padding:0 18mm;color:#506776;display:flex;justify-content:space-between"><span>Private synthetic report - ${escape(hash.slice(0, 16))}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
                margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' },
                tagged: true,
              });
            })(),
            timedOut,
          ]);
        } finally {
          if (deadline) clearTimeout(deadline);
        }
      },
      close: () => browser.close(),
    };
  } catch (e) {
    await browser.close();
    throw e;
  }
}
