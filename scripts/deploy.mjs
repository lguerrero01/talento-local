// Compila y publica dist en la rama gh-pages del remoto origin.
import { execSync } from 'node:child_process';
import { mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const remote = execSync('git remote get-url origin').toString().trim();
const repo = remote.replace(/\.git$/, '').split('/').pop();

run(`npx ng build --base-href /${repo}/`);
const out = mkdtempSync(join(tmpdir(), 'gh-pages-'));
try {
  cpSync('dist/talento-local/browser', out, { recursive: true });
  writeFileSync(join(out, '.nojekyll'), '');
  // Sin hash, GitHub Pages sirve 404.html en rutas profundas: que sea la app.
  cpSync(join(out, 'index.html'), join(out, '404.html'));
  run('git init -q -b gh-pages', out);
  run('git add -A', out);
  run('git commit -q -m "chore: deploy"', out);
  run(`git push -f ${remote} gh-pages`, out);
} finally {
  rmSync(out, { recursive: true, force: true });
}
