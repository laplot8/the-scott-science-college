"""Package the local review candidate using an explicit public/source allowlist."""
from pathlib import Path
import hashlib
import json
import zipfile
import os

root = Path(__file__).resolve().parents[1]
destination = root / 'release' / 'scott-local-release-candidate.zip'
destination.parent.mkdir(exist_ok=True)
selected = set()
for name in ['README.md', 'AGENTS.md', 'PROJECT_BRIEF.md', 'MEMORY.md',
             'CONTINUATION_RULES.md', 'START_NEXT_CHAT.md', 'MASTER_CHAT_HANDOFF.md',
             'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', '.npmrc',
             '.gitignore', '.dockerignore', '.node-version', '.prettierignore', '.prettierrc.json', 'Dockerfile', 'Dockerfile.production',
             'compose.yaml', 'compose.staging.yaml']:
    selected.add(root / name)
blocked_parts = {'node_modules', '.git', '.local', '.agents', '.codex', '.next', '.next-news-e2e',
                 'test-results', 'playwright-report', 'coverage', '__pycache__'}
allowed_suffixes = {'.ts', '.tsx', '.mjs', '.py', '.md', '.css', '.svg', '.json', '.yaml', '.yml'}
for directory in ['apps/web', 'scripts', '.github']:
    paths = []
    for current, directories, filenames in os.walk(root / directory, followlinks=False):
        directories[:] = [name for name in directories if name not in blocked_parts and not name.startswith('.next')]
        paths.extend(Path(current) / name for name in filenames)
    for path in paths:
        if not path.is_file() or blocked_parts.intersection(path.relative_to(root).parts):
            continue
        if path.name.startswith('.env'):
            if path.name == '.env.example':
                selected.add(path)
            continue
        if path.name.endswith('.tsbuildinfo') or path.name == 'next-env.d.ts':
            continue
        if path.suffix in allowed_suffixes:
            selected.add(path)
for name in ['RELEASE_CANDIDATE.md', 'PHASE_23_25_VALIDATION.md', 'PHASE_23_25_FILES.md',
             'PHASE_23_VALIDATION.md', 'PHASE_24_VALIDATION.md', 'PHASE_25_VALIDATION.md',
             'SEO_AUDIT.md', 'ACCESSIBILITY_REPORT.md', 'PERFORMANCE_REPORT.md',
             'REDIRECTS.md', 'TEST_REPORT.md', 'SECURITY_CHECKLIST.md', 'CI_OPERATIONS.md',
             'LOCAL_OPERATIONS.md', 'DEPLOYMENT_READINESS.md', 'WEBSITE_STUDIO.md',
             'PRIVATE_SUBMISSION_WORKFLOWS.md', 'NEEDS_COLLEGE_CONFIRMATION.md',
             'DESIGN_SYSTEM.md', 'DECISIONS.md']:
    selected.add(root / 'docs' / name)
for name in ['source-manifest.json', 'website-authored-assets.json']:
    selected.add(root / 'content' / name)
selected.add(root / 'docs/evidence/PHASE_23_25_SCREENSHOTS.md')
for folder in ['phase-23', 'phase-24', 'phase-25', 'phase-23-25']:
    for path in (root / 'docs/evidence' / folder).rglob('*'):
        if path.is_file() and path.suffix in {'.png', '.json', '.html'}:
            selected.add(path)
missing = [str(path.relative_to(root)) for path in selected if not path.is_file()]
if missing:
    raise RuntimeError('Package is incomplete: ' + ', '.join(missing))
manifest = []
with zipfile.ZipFile(destination, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(selected):
        relative = path.relative_to(root).as_posix()
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise RuntimeError('Refusing linked/outside file: ' + relative)
        data = path.read_bytes()
        manifest.append({'file': relative, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
        archive.writestr(relative, data)
    archive.writestr('PACKAGE_MANIFEST.json', json.dumps(manifest, indent=2))
with zipfile.ZipFile(destination) as archive:
    if archive.testzip() is not None:
        raise RuntimeError('ZIP integrity check failed')
    for entry in manifest:
        name = entry['file']
        parts = Path(name).parts
        if blocked_parts.intersection(parts) or Path(name).suffix in {'.key', '.crt', '.db', '.log', '.zip'}:
            raise RuntimeError('Private/runtime file selected: ' + name)
        if Path(name).name.startswith('.env') and Path(name).name != '.env.example':
            raise RuntimeError('Private environment selected: ' + name)
        if hashlib.sha256(archive.read(name)).hexdigest() != entry['sha256']:
            raise RuntimeError('Packaged hash mismatch: ' + name)
result = {'artifact': destination.relative_to(root).as_posix(), 'files': len(manifest),
          'bytes': destination.stat().st_size,
          'sha256': hashlib.sha256(destination.read_bytes()).hexdigest(),
          'excluded': ['private environments, credentials/certificates, databases, Mailpit files, CVs, traces, caches, node_modules, legacy faculty import observations'],
          'zipIntegrityAndEveryEntryHashVerified': True,
          'privateRuntimePathCheckPassed': True,
          'productionLaunchApproved': False}
(root / 'release/PACKAGE.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf8')
print(json.dumps(result))
