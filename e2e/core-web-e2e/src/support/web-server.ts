import { execFile } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, request, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';

const REPO = path.join(__dirname, '../../../..');
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

// Builds a web app and returns the folder it is in
export async function build(app: string): Promise<string> {
  const cwd = path.join(REPO, app);
  const out = path.join(cwd, 'node_modules/.e2e/dist');
  await promisify(execFile)(process.execPath, [path.join(__dirname, 'build-app.mts'), out], {
    cwd,
    env: { PATH: process.env.PATH, NODE_ENV: 'production' },
    maxBuffer: 50 * 1024 * 1024,
  });
  return out;
}

function sendFile(file: string, response: ServerResponse): void {
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}

function passOn(incoming: IncomingMessage, response: ServerResponse, api: URL): void {
  const outgoing = request(
    {
      host: api.hostname,
      port: api.port,
      method: incoming.method,
      path: incoming.url?.replace(/^\/api/, ''),
      headers: { ...incoming.headers, 'x-forwarded-host': incoming.headers.host },
    },
    (reply) => {
      response.writeHead(reply.statusCode as number, reply.headers);
      reply.pipe(response);
    },
  );
  outgoing.on('error', () => response.destroy());
  response.on('close', () => outgoing.destroy());
  incoming.pipe(outgoing);
}

// Serves the web app with its micro-apps under their own folders and core-server under /api, all on one address, as
// production does
export async function serve(shell: string, microApps: Record<string, string>, api: URL): Promise<Server> {
  const server = createServer((incoming, response) => {
    const { pathname } = new URL(incoming.url as string, 'http://web');
    if (pathname.startsWith('/api/')) return passOn(incoming, response, api);
    const [, folder, ...rest] = pathname.split('/');
    const microApp = microApps[folder];
    const file = microApp ? path.join(microApp, ...rest) : path.join(shell, pathname);
    if (existsSync(file) && statSync(file).isFile()) return sendFile(file, response);
    if (microApp) return void response.writeHead(404).end();
    sendFile(path.join(shell, 'index.html'), response);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

export const portOf = (server: Server) => (server.address() as AddressInfo).port;
