// Runs real frontend components with synthetic intercepted DTOs. Never starts an ERP backend.
import { readFile, writeFile, mkdir, lstat, realpath } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const erp = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(erp, '../..');

function argumentsFor(flags, values) {
  const options = new Map();
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    assert(flags.includes(key) || values.includes(key), `Unknown argument: ${key}`);
    assert(!options.has(key), `Duplicate argument: ${key}`);
    if (flags.includes(key)) options.set(key, true);
    else {
      const value = args[++i];
      assert(value && !value.startsWith('--'), `Missing value: ${key}`);
      options.set(key, value);
    }
  }
  return options;
}
async function localDirectory(path) {
  const local = resolve(root, '.local');
  assert(path === local || path.startsWith(local + sep), 'Evidence must stay in .local');
  assert(
    (await readFile(resolve(root, '.gitignore'), 'utf8')).split(/\r?\n/).includes('.local/'),
    'Repository must ignore .local evidence',
  );
  const parts = relative(local, path).split(sep).filter(Boolean);
  let current = local;
  for (const part of ['', ...parts]) {
    if (part) current = resolve(current, part);
    const info = await lstat(current);
    assert(
      info.isDirectory() && !info.isSymbolicLink(),
      'Evidence parent must be a real directory',
    );
    assert.equal(info.uid, process.getuid(), 'Evidence directory must belong to this operator');
    assert.equal(await realpath(current), current, 'Symlinked evidence ancestors are forbidden');
  }
}
async function freshEvidence(value) {
  assert(value && !/[\\\0\r\n]/.test(value), 'Explicit evidence path required');
  assert(!value.split('/').includes('..'), 'Evidence traversal is forbidden');
  const path = resolve(root, value);
  const local = resolve(root, '.local');
  assert(path.startsWith(local + sep), 'Evidence must stay in ignored .local');
  assert(relative(local, path).split(sep).length >= 2, 'Use a task-specific evidence parent');
  await localDirectory(dirname(path));
  const exists = await lstat(path).then(
    () => true,
    (error) => {
      if (error.code === 'ENOENT') return false;
      throw error;
    },
  );
  assert(!exists, 'Evidence destination already exists; never overwrite a previous run');
  return path;
}

const options = argumentsFor(['--component-only', '--preflight-only'], ['--evidence']);
assert(options.has('--component-only'), 'Explicit component-only review required');
const out = await freshEvidence(options.get('--evidence'));
const runners = resolve(out, 'runners');
const suiteNames = ['staff', 'portal', 'teacher', 'simple', 'student', 'clerk', 'final'];
const outputPlan = [];
function replaceOnce(source, before, after, label) {
  assert.equal(source.split(before).length - 1, 1, label + ' must match exactly once');
  return source.replace(before, after);
}
function explicitOutput(source, name, folder) {
  const variable = name === 'portal' ? 'evidence' : 'out';
  const check = `assert.equal(process.argv.filter(x=>x==='--evidence').length,1);\nassert.equal(process.argv[process.argv.indexOf('--evidence')+1],${JSON.stringify(folder)});\nassert.equal(process.argv[2],'after');\n`;
  if (name === 'portal' || name === 'final') {
    source = replaceOnce(
      source,
      "const evidenceIndex = process.argv.indexOf('--evidence');",
      check + "const evidenceIndex = process.argv.indexOf('--evidence');",
      name + ' evidence argument',
    );
    source = replaceOnce(
      source,
      `await mkdir(${variable}, { recursive: evidenceIndex < 0 });`,
      `assert.equal(${variable},${JSON.stringify(folder)});\nawait mkdir(${variable}, { recursive: false, mode: 0o700 });`,
      name + ' exclusive output',
    );
  } else {
    const declarations = [...source.matchAll(/^const out = resolve\(erp, '[^']+', phase\);$/gm)];
    assert.equal(declarations.length, 1, name + ' legacy output declaration changed');
    source = replaceOnce(
      source,
      declarations[0][0],
      check +
        "const out = resolve(erp, '../..', process.argv[process.argv.indexOf('--evidence')+1]);\n" +
        `assert.equal(out,${JSON.stringify(folder)});`,
      name + ' explicit output',
    );
    source = replaceOnce(
      source,
      'await mkdir(out, { recursive: true });',
      'await mkdir(out, { recursive: false, mode: 0o700 });',
      name + ' exclusive output',
    );
  }
  return source;
}
const inspect = `
const operationalAudit=[];
async function inspectOperational(page,label){
 const row=await page.evaluate(()=>{
  const scope=document.querySelector('dialog[open]')??document;
  const visible=e=>{const closed=e.closest('details:not([open])');return e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0&&(!closed||closed.querySelector(':scope > summary')?.contains(e));};
  const controls=[...scope.querySelectorAll('.workspace-body button, .confirmation-dialog button, .workspace-drawer button')].filter(visible);
  const clipped=controls.filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.textContent.trim());
  const overlaps=[];
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
   const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)overlaps.push([controls[i].textContent.trim(),controls[j].textContent.trim()]);
  }
  const actionSpacing=controls.filter(e=>e.matches('.learning-item > form + button')).map(e=>({label:e.textContent.trim(),gap:e.getBoundingClientRect().top-e.previousElementSibling.getBoundingClientRect().bottom}));
  const typography=[...scope.querySelectorAll('h1,h2,h3,button,input,select,textarea,label,td,summary')].filter(visible).map(e=>({tag:e.tagName,font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize}));
  return{width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clipped,overlaps,actionSpacing,typography,fontLoaded:document.fonts.check('16px "Scott Portal Sans"')};
 });
 operationalAudit.push({label,...row});
 await writeFile(resolve(OPERATIONAL_OUT,'operational-audit.json'),JSON.stringify(operationalAudit,null,2)+'\\n');
 assert.deepEqual(row.clipped,[],label+' clipped button');
 assert.deepEqual(row.overlaps,[],label+' overlapping buttons');
 assert(row.actionSpacing.every(x=>x.gap>=8),label+' adjacent learning actions need separation');
 assert(row.typography.every(x=>x.font.startsWith('"Scott Portal Sans"')),label+' inconsistent operational font');
 assert(row.fontLoaded,label+' licensed font missing');
}
`;
const results = [];
for (const name of suiteNames) {
  let source = await readFile(resolve(erp, `tests/presentation/${name}-review.mjs`), 'utf8');
  const original = "const erp = resolve(dirname(fileURLToPath(import.meta.url)), '../..');";
  assert(source.includes(original), name + ' harness root changed');
  source = source.replace(original, `const erp = ${JSON.stringify(erp)};`);
  const folder = resolve(out, name);
  assert.equal(dirname(folder), out, 'Child output must belong to this run');
  source = explicitOutput(source, name, folder);
  const marker = 'try {\n  browser =';
  assert(source.includes(marker), name + ' browser setup changed');
  source = source.replace(
    marker,
    `const OPERATIONAL_OUT=${JSON.stringify(folder)};\n${inspect}\n${marker}`,
  );
  const axeScript = "await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });";
  assert(source.includes(axeScript), name + ' axe setup changed');
  source = source.replaceAll(
    axeScript,
    "await inspectOperational(page,'current-'+String(operationalAudit.length));\n    " + axeScript,
  );
  let extra = '';
  if (name === 'teacher')
    extra = `  for(const width of [320,360,390,768,1024,1440]){
      await open('homework',width);
      await page.getByText('Edit current draft',{exact:true}).click();
      await inspectOperational(page,'opened-draft-'+width);
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const result=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));
      assert.deepEqual(result.violations,[]);
      axe.push({screen:'opened-draft',width,ids:[]});
      await page.screenshot({path:resolve(OPERATIONAL_OUT,'edit-open-'+width+'.png'),fullPage:true});
    }
`;
  if (name === 'final')
    extra = `  for(const selected of ['Principal','Student','Clerk']){
      await open(selected,390);
      const disclosure=page.locator('.dashboard-more-tasks'),summary=disclosure.locator('summary');
      await expect(disclosure).not.toHaveAttribute('open','');
      await summary.focus();await summary.press('Enter');
      await expect(disclosure).toHaveAttribute('open','');await expect(summary).toBeFocused();
      await scan(selected+'-more-tasks');
      await page.screenshot({path:resolve(OPERATIONAL_OUT,selected.toLowerCase()+'-more-tasks-390.png'),fullPage:true});
      await summary.press('Space');await expect(disclosure).not.toHaveAttribute('open','');
    }
`;
  if (extra) {
    const end = '  assert.deepEqual(unexpected, []);';
    assert(source.includes(end), name + ' end assertion changed');
    source = source.replace(end, extra + end);
  }
  const runner = resolve(runners, `${name}.mjs`);
  outputPlan.push({
    name,
    folder,
    runner,
    source,
    sourceSha256: createHash('sha256').update(source).digest('hex'),
    args: [runner, 'after', '--component-only', '--evidence', folder],
  });
}
assert.equal(new Set(outputPlan.map((x) => x.folder)).size, suiteNames.length);
const publicPlan = outputPlan.map(({ name, folder, runner, sourceSha256, args }) => ({
  name,
  folder,
  runner,
  sourceSha256,
  args,
}));
if (options.has('--preflight-only')) {
  console.log(JSON.stringify({ preflight: true, outputCreated: false, out, children: publicPlan }));
  process.exit(0);
}
// All seven sources and destinations are checked before any child can write or start a browser.
await mkdir(out, { recursive: false, mode: 0o700 });
await mkdir(runners, { recursive: false, mode: 0o700 });
await writeFile(resolve(out, 'evidence-plan.json'), JSON.stringify(publicPlan, null, 2) + '\n', {
  flag: 'wx',
});
for (const { name, folder, runner, source, args } of outputPlan) {
  await localDirectory(out);
  await freshEvidence(folder);
  await writeFile(runner, source, { flag: 'wx' });
  const logPath = resolve(out, `${name}.log`);
  let log = '';
  const exitCode = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, args, { cwd: root, env: process.env });
    child.stdout.on('data', (data) => {
      log += data;
    });
    child.stderr.on('data', (data) => {
      log += data;
    });
    child.once('error', fail);
    child.once('exit', ok);
  });
  await writeFile(logPath, log);
  results.push({ name, exitCode, evidence: folder });
  await writeFile(resolve(out, 'suite-results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(name, exitCode);
  assert.equal(exitCode, 0, `Mandatory ${name} regression failed; inspect ignored ${name}.log`);
  assert((await lstat(resolve(folder, 'results.json'))).isFile(), name + ' result missing');
}
console.log('Synthetic operational component review complete:', out);
