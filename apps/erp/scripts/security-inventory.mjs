import ts from 'typescript';
import prettier from 'prettier';
import { globSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
// Source-derived catalogue, not proof of transitive authorization. Review/tests
// in security-audit.md identify guard contracts and any accepted exceptions.
const files = [...globSync('src/{app,server,components}/**/*.{ts,tsx}')]
    .map((p) => p.replaceAll('\\', '/'))
    .sort(),
  records = [];
const queries = new Set([
  'find',
  'findOne',
  'countDocuments',
  'aggregate',
  'insertOne',
  'insertMany',
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'bulkWrite',
]);
for (const file of files) {
  const text = readFileSync(file, 'utf8'),
    source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true),
    record = { file, exports: [], branches: [], queries: [], calls: [], network: [] },
    aliases = new Set();
  function name(node) {
    let p = node;
    while (p) {
      if (ts.isFunctionDeclaration(p) && p.name) return p.name.text;
      if (ts.isArrowFunction(p) && ts.isVariableDeclaration(p.parent))
        return p.parent.name.getText(source);
      p = p.parent;
    }
    return 'module';
  }
  function collectAliases(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      ts.isPropertyAccessExpression(node.initializer.expression) &&
      node.initializer.expression.name.text === 'collection'
    )
      aliases.add(`${name(node)}:${node.name.text}`);
    ts.forEachChild(node, collectAliases);
  }
  collectAliases(source);
  function visit(node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      record.exports.push({ name: node.name.text, line });
    if (
      ts.isVariableStatement(node) &&
      node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      for (const d of node.declarationList.declarations)
        record.exports.push({ name: d.name.getText(source), line });
    if (file.includes('/api/') && ts.isIfStatement(node))
      record.branches.push({ line, condition: node.expression.getText(source) });
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source),
        fn = name(node),
        args = node.arguments.map((a) => a.getText(source));
      if (
        ts.isPropertyAccessExpression(node.expression) &&
        queries.has(node.expression.name.text) &&
        (/\.collection(?:<|\()/.test(callee) || aliases.has(`${fn}:${callee.split('.')[0]}`))
      )
        record.queries.push({
          line,
          function: fn,
          operation: node.expression.name.text,
          expression: callee,
          arguments: args,
        });
      if (file.includes('/api/') && !callee.includes('.'))
        record.calls.push({ line, function: fn, callee });
      if (
        /fetch$|setInterval$|WebSocket$|execFile|spawn|createTransport|chromium\.launch/.test(
          callee,
        )
      )
        record.network.push({ line, function: fn, callee, arguments: args });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (
    record.queries.length ||
    record.branches.length ||
    record.network.length ||
    file.includes('/api/')
  )
    records.push(record);
}
const output = resolve('../../docs/erp/security-surface.json');
mkdirSync(resolve(output, '..'), { recursive: true });
writeFileSync(
  output,
  await prettier.format(
    JSON.stringify(
      {
        schemaVersion: 1,
        sourceBase: 'apps/erp',
        note: 'Source syntax inventory; authorization evidence is in security-audit.md. No runtime/secret/data values.',
        records,
      },
      null,
      2,
    ) + '\n',
    { ...(await prettier.resolveConfig(output)), filepath: output },
  ),
);
console.log(
  JSON.stringify({
    files: records.length,
    routes: records.filter((r) => r.file.includes('/api/')).length,
    querySites: records.reduce((n, r) => n + r.queries.length, 0),
    networkOrPollingSites: records.reduce((n, r) => n + r.network.length, 0),
  }),
);
