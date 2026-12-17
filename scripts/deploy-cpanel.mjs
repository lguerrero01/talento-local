// Compila y sube dist a public_html por la API de cPanel.
// Credenciales por entorno: CPANEL_HOST (ej. pi.dnsov.com), CPANEL_USER, CPANEL_PASS.
import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, openAsBlob, readdirSync } from 'node:fs';
import { join } from 'node:path';

const { CPANEL_HOST, CPANEL_USER, CPANEL_PASS } = process.env;
if (!CPANEL_HOST || !CPANEL_USER || !CPANEL_PASS) {
  console.error('Faltan CPANEL_HOST, CPANEL_USER o CPANEL_PASS.');
  process.exit(1);
}

const DIST = 'dist/talento-local/browser';
const base = `https://${CPANEL_HOST}:2083`;

// Login primero: si la clave está mal, falla antes de compilar.
const login = await fetch(`${base}/login/?login_only=1`, {
  method: 'POST',
  body: new URLSearchParams({ user: CPANEL_USER, pass: CPANEL_PASS }),
});
const { status, security_token: token } = await login.json();
if (status !== 1) throw new Error('cPanel rechazó el login.');
const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

execSync('npx ng build', { stdio: 'inherit' });
// Archivos del servidor (.htaccess, PHP de vistas previas, robots) y los JSON que comparte el PHP con la app.
cpSync('deploy/cpanel', DIST, { recursive: true });
for (const f of ['places.json', 'supabase.json']) copyFileSync(`src/app/core/${f}`, join(DIST, f));

const form = new FormData();
form.append('dir', 'public_html');
form.append('overwrite', '1');
const names = readdirSync(DIST);
for (const [i, name] of names.entries()) form.append(`file-${i + 1}`, await openAsBlob(join(DIST, name)), name);

const res = await fetch(`${base}${token}/execute/Fileman/upload_files`, { method: 'POST', headers: { cookie }, body: form });
const { data, errors } = await res.json();
console.log(`Subidos ${data?.succeeded ?? 0} de ${names.length}`);
if (errors?.length || data?.failed) {
  console.error(errors);
  process.exit(1);
}
