import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

const dbUrl = process.env.DATABASE_URL || 'file:/data/prod.db';

if (dbUrl.startsWith('file:')) {
  const rawPath = dbUrl.slice('file:'.length).split('?')[0];
  const resolvedPath = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(process.cwd(), rawPath);
  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`[start-prod] Created SQLite directory: ${dir}`);
  }
}

console.log('[start-prod] Syncing Prisma schema without overwriting existing data...');
execSync('npx prisma db push --skip-generate', {
  stdio: 'inherit',
  shell: true,
});

const port = process.env.PORT || '3000';
console.log(`[start-prod] Starting Next.js on 0.0.0.0:${port}...`);

const child = spawn('npx', ['next', 'start', '-H', '0.0.0.0', '-p', port], {
  stdio: 'inherit',
  shell: true,
});

const forwardSignal = (sig) => {
  if (!child.killed) child.kill(sig);
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
