import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const REPO = path.join(__dirname, '../../../..');

// Compiles a server the way `nest build` does, into its node_modules so a dev server's dist stays as it is
export function compile(app: string): string {
  const root = path.join(REPO, app);
  const out = path.join(root, 'node_modules/.e2e');
  const swcrc = JSON.parse(readFileSync(path.join(root, '.swcrc'), 'utf8'));
  const { compilerOptions } = JSON.parse(readFileSync(path.join(root, 'tsconfig.json'), 'utf8'));
  mkdirSync(path.join(out, 'src'), { recursive: true });
  const config = path.join(out, 'swc.json');
  swcrc.jsc = { ...swcrc.jsc, baseUrl: root, paths: compilerOptions.paths };
  writeFileSync(config, JSON.stringify(swcrc));
  execFileSync(
    path.join(REPO, 'node_modules/.bin/swc'),
    ['src', '-d', path.join(out, 'dist'), '--strip-leading-paths', '--copy-files', '--config-file', config, '--quiet'],
    { cwd: root, stdio: 'inherit' },
  );
  return out;
}

// Runs a compiled server in its own folder, where it writes its schema files, with its output in server.log
export function run(built: string, env: Record<string, string>): ChildProcess {
  const child = spawn(process.execPath, ['--enable-source-maps', 'dist/main.js'], {
    cwd: built,
    env: { PATH: process.env.PATH, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const log = createWriteStream(path.join(built, 'server.log'));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  return child;
}

// What a server has written so far
export function logOf(built: string): string {
  return readFileSync(path.join(built, 'server.log'), 'utf8');
}

// Waits until a check passes, and stops waiting when the server it is about has exited
export async function waitFor(what: string, server: ChildProcess, check: () => Promise<boolean>): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt++) {
    if (server.exitCode !== null) throw new Error(`${what} stopped while starting; see its server.log`);
    if (await check().catch(() => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${what} did not start in 30 seconds; see its server.log`);
}
