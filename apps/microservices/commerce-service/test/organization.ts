import { randomUUID } from 'node:crypto';
import type { ActivityPageResult } from '@vritti/platform/activity/server';
import { NATS_HEADER_KEYS } from '@vritti/platform/tenancy';
import { type Cost, costOf } from './cost';
import { Factories } from './factories';
import type { InProcessTransport } from './in-process-transport';

declare global {
  // Each feature's tests add its APIs here: what one takes and what it answers
  interface CommerceApis {
    // biome-ignore lint/suspicious/noExplicitAny: a feature reads only the parts of its own activity it checks
    'org.activities.findFeaturePage': { takes: object; answers: ActivityPageResult<any> };
  }
}

type ApiName = keyof CommerceApis;

// An organization no other test sees, whose user calls commerce's APIs by name as the gateway does
export class TestOrganization {
  readonly id = randomUUID();
  readonly userId = randomUUID();
  // Stores what a test needs before the call it is about
  readonly has: Factories;

  constructor(
    private readonly transport: InProcessTransport,
    databaseUrl: string,
  ) {
    this.has = new Factories(databaseUrl, this.id);
  }

  // Calls an API with what it takes, and returns what it answers
  call<TApi extends ApiName>(api: TApi, payload: CommerceApis[TApi]['takes']): Promise<CommerceApis[TApi]['answers']> {
    return this.send(api, payload) as Promise<CommerceApis[TApi]['answers']>;
  }

  // Calls an API with anything, for what it must refuse
  send(api: ApiName, payload: unknown): Promise<unknown> {
    return this.transport.request(api, payload, {
      [NATS_HEADER_KEYS.orgId]: this.id,
      [NATS_HEADER_KEYS.userId]: this.userId,
      [NATS_HEADER_KEYS.platform]: 'WEB',
    });
  }

  // Calls an API and says what it asked of the database
  costOf<TApi extends ApiName>(api: TApi, payload: CommerceApis[TApi]['takes']): Promise<Cost> {
    return costOf(() => this.call(api, payload));
  }

  // Returns what the activity log tells of a feature's records, oldest first
  async activity(feature: string) {
    const { activities } = await this.call('org.activities.findFeaturePage', { feature, conditions: [], limit: 100 });
    return activities.reverse();
  }
}
