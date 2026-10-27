import { access, readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export function safeFailure(error) {
  const message = String(error?.message ?? '');
  return {
    sandboxUnavailable:
      /No usable sandbox|apparmor|unprivileged_userns|Failed to move to new namespace|Operation not permitted.*namespace/i.test(
        message,
      ),
    executableMissing: /Executable doesn't exist|ENOENT|browser executable/i.test(message),
    sharedLibraryMissing: /error while loading shared libraries|cannot open shared object/i.test(
      message,
    ),
    deadline: /PROBE_DEADLINE|Timeout/i.test(message),
  };
}
async function assets() {
  const base = resolve(root, 'apps/erp/assets/reports');
  const manifest = JSON.parse(await readFile(resolve(base, 'manifest.json'), 'utf8'));
  const result = {};
  for (const name of ['NotoSans.ttf', 'NotoNaskhArabic.ttf', 'college-logo.png']) {
    const expected = manifest.find((entry) => entry.file === name);
    if (!expected) throw Error('PROBE_ASSET_MANIFEST');
    const bytes = await readFile(resolve(base, name));
    if (createHash('sha256').update(bytes).digest('hex') !== expected.sha256)
      throw Error('PROBE_ASSET_HASH');
    result[name] = bytes.toString('base64');
  }
  return result;
}
export async function probeRenderer({
  load = assets,
  launch = (options) => chromium.launch(options),
  executable = async () => {
    await access(chromium.executablePath());
    return true;
  },
} = {}) {
  const report = {
    schemaVersion: 1,
    node: process.versions.node,
    platform: process.platform,
    sandboxRequired: true,
    executablePresent: false,
    assetsVerified: false,
    stage: 'executable',
    ok: false,
  };
  let browser;
  let deadline;
  try {
    report.executablePresent = await executable();
    report.stage = 'assets';
    const data = await load();
    report.assetsVerified = true;
    report.stage = 'launch';
    browser = await launch({ headless: true, chromiumSandbox: true });
    report.stage = 'pdf';
    const context = await browser.newContext({
      javaScriptEnabled: false,
      serviceWorkers: 'block',
      offline: true,
    });
    await context.route('**/*', (route) => route.abort());
    const page = await context.newPage();
    const render = async () => {
      await page.setContent(
        `<style>@font-face{font-family:ProbeSans;src:url(data:font/ttf;base64,${data['NotoSans.ttf']})} @font-face{font-family:ProbeArabic;src:url(data:font/ttf;base64,${data['NotoNaskhArabic.ttf']})}body{font-family:ProbeSans}span{font-family:ProbeArabic}</style><p>SYNTHETIC CI RENDERER PROBE — NO COLLEGE RECORDS</p><span lang="ur" dir="rtl">تجربہ</span>`,
      );
      await page.evaluate(() => document.fonts.ready);
      return page.pdf({ format: 'A4', printBackground: true });
    };
    const bytes = await Promise.race([
      render(),
      new Promise((_, reject) => {
        deadline = setTimeout(() => reject(Error('PROBE_DEADLINE')), 20000);
      }),
    ]);
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw Error('PROBE_PDF_SIGNATURE');
    report.ok = true;
    report.stage = 'complete';
    report.pdfBytes = bytes.length;
  } catch (error) {
    report.failure = safeFailure(error);
  } finally {
    clearTimeout(deadline);
    await browser?.close().catch(() => {});
  }
  // Only fixed diagnostic fields leave this function; no error text, PDF, source HTML or paths.
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.env.CI !== 'true' || process.platform !== 'linux')
    throw Error('ISOLATED_CI_PROBE_ONLY');
  const report = await probeRenderer();
  const output = resolve(root, 'docs/evidence/ci-sanitized');
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, 'erp-renderer.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
  process.exitCode = report.ok ? 0 : 1;
}
