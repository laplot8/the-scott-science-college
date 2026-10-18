import { readFile, writeFile } from 'node:fs/promises';
const files = ['package.json', 'apps/web/package.json'];
for (const filename of files) {
  const packageFile = JSON.parse(await readFile(filename, 'utf8'));
  if (filename.includes('apps/')) {
    delete packageFile.dependencies.argon2;
    delete packageFile.dependencies.jose;
    delete packageFile.devDependencies['@testing-library/jest-dom'];
  }
  for (const section of ['dependencies', 'devDependencies']) {
    const entries = Object.entries(packageFile[section] ?? {});
    for (let i = 0; i < entries.length; i += 4) {
      await Promise.all(
        entries.slice(i, i + 4).map(async ([name]) => {
          const response = await fetch(
            `https://registry.npmjs.org/${encodeURIComponent(name)}/latest`,
            { signal: AbortSignal.timeout(60000) },
          );
          if (!response.ok) throw new Error(`Registry lookup failed: ${name}`);
          const metadata = await response.json();
          if (metadata.version.includes('-')) throw new Error(`Prerelease rejected: ${name}`);
          packageFile[section][name] =
            name === 'typescript'
              ? '6.0.3'
              : name === '@types/node'
                ? '24.19.2'
                : name === 'eslint'
                  ? '9.39.5'
                  : metadata.version;
          console.log(`${name}: ${metadata.version}`);
        }),
      );
    }
  }
  if (filename.includes('apps/'))
    for (const name of ['seed', 'editor:create', 'email:test'])
      packageFile.scripts[name] = packageFile.scripts[name].replace(
        /^tsx /,
        'node --conditions=react-server --import tsx ',
      );
  if (filename.includes('apps/'))
    packageFile.scripts['email:retry'] =
      'node --conditions=react-server --import tsx scripts/retry-email.ts';
  await writeFile(filename, JSON.stringify(packageFile, null, 2) + '\n');
}
