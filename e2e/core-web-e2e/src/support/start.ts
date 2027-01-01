import type { Server } from 'node:http';
import startStack from '../../../core-server-e2e/src/support/start-stack';
import stopStack from '../../../core-server-e2e/src/support/stop-stack';
import { build, portOf, serve } from './web-server';

// Starts what a person's browser reaches: the web app and commerce's screens as a release builds them, and the servers
// and databases the API tests run on. Returns what stops it all
export default async function start(): Promise<() => Promise<void>> {
  let web: Server | undefined;
  const stop = async () => {
    web?.closeAllConnections();
    web?.close();
    await stopStack();
  };
  try {
    const [shell, commerce] = await Promise.all([
      build('apps/core-web'),
      build('apps/web-mfs/commerce-mf'),
      startStack(),
    ]);
    web = await serve(shell, { 'commerce-mf': commerce }, new URL(process.env.E2E_URL as string));
    process.env.E2E_WEB_PORT = String(portOf(web));
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
