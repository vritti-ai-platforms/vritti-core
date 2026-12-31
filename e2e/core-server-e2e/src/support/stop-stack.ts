export default async function stopStack(): Promise<void> {
  const { servers = [], postgres, nats, redis } = globalThis.testStack ?? {};
  for (const server of servers) server.kill();
  await Promise.all([postgres?.stop(), nats?.stop(), redis?.stop()]);
}
