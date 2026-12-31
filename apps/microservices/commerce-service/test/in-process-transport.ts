import { headers as natsHeaders } from '@nats-io/transport-node';
import { type CustomTransportStrategy, NatsContext, Server } from '@nestjs/microservices';
import { lastValueFrom, type Observable } from 'rxjs';

// Hands a message to its handler as NATS does, through the same pipes, interceptors and filters, without a NATS server
export class InProcessTransport extends Server implements CustomTransportStrategy {
  listen(ready: () => void): void {
    ready();
  }

  close(): void {}

  on(): never {
    throw new Error('The in-process transport has no events.');
  }

  unwrap(): never {
    throw new Error('The in-process transport wraps no client.');
  }

  // Sends a message with its headers, and resolves with the reply or rejects with the problem the gateway would get
  async request(cmd: string, payload: unknown, headers: Record<string, string>): Promise<unknown> {
    const handler = this.getHandlerByPattern(JSON.stringify({ cmd }));
    if (!handler) throw new Error(`No API is named "${cmd}" in the modules this test starts.`);
    const natsMessageHeaders = natsHeaders();
    for (const [name, value] of Object.entries(headers)) natsMessageHeaders.set(name, value);
    // As over the wire: dates become text, and what is undefined is left out
    const received = JSON.parse(JSON.stringify(payload ?? {}));
    const reply = await handler(received, new NatsContext([cmd, natsMessageHeaders]));
    const result = await lastValueFrom(this.transformToObservable(reply) as Observable<unknown>);
    return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
  }
}
