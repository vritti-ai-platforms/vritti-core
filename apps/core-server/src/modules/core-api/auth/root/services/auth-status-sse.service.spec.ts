import type { MessageEvent } from '@nestjs/common';
import { AuthStatusSseService } from './auth-status-sse.service';
import type { RecordAccess } from './record-access';

const connect = (service: AuthStatusSseService) =>
  service.addConnection('user-1', 'session-1', 'web', 'org-1', {} as RecordAccess);

describe('AuthStatusSseService', () => {
  let service: AuthStatusSseService;
  beforeEach(() => {
    service = new AuthStatusSseService();
  });
  afterEach(() => service.onModuleDestroy());

  it('keeps a connection while the client listens', () => {
    const heard: MessageEvent[] = [];
    const listening = connect(service).subscribe((event) => heard.push(event));

    service.sendToSession('user-1', 'session-1', { type: 'auth-state', data: '{}' });
    expect(heard).toEqual([{ type: 'auth-state', data: '{}' }]);
    expect(service.connectionsOf('org-1')).toHaveLength(1);

    listening.unsubscribe();
    expect(service.connectionsOf('org-1')).toEqual([]);
  });

  it('keeps none for a client that left before it listened', () => {
    connect(service);

    expect(service.connectionsOf('org-1')).toEqual([]);
  });
});
