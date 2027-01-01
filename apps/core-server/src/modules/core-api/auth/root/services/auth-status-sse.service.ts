import { Injectable, Logger, type MessageEvent, OnModuleDestroy } from '@nestjs/common';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { defer, finalize, interval, map, merge, type Observable, Subject, takeUntil } from 'rxjs';
import type { RecordAccess } from './record-access';

// How often a quiet connection says it is alive: proxies keep it open, and a phone notices when it has died
const HEARTBEAT_MS = 30_000;

interface UserConnection {
  subject: Subject<MessageEvent>;
  sessionId: string;
  platform: 'web' | 'ios' | 'android';
  orgId: string;
  // What the user may view, which decides which changed records they are told of
  access: RecordAccess;
}

@Injectable()
export class AuthStatusSseService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthStatusSseService.name);
  private readonly connections = new Map<string, UserConnection[]>();
  private readonly stopped = new Subject<void>();

  // Completes all active SSE connections on shutdown
  onModuleDestroy() {
    this.stopped.next();
    this.connections.clear();
  }

  // Adds a new SSE connection for the user, tagged with sessionId, platform, orgId and what they may view. It counts from
  // when the client listens until it is gone, so one that left while connecting is never kept
  addConnection(
    userId: string,
    sessionId: string,
    platform: 'web' | 'ios' | 'android',
    orgId: string,
    access: RecordAccess,
  ): Observable<MessageEvent> {
    return defer(() => {
      const connection: UserConnection = { subject: new Subject(), sessionId, platform, orgId, access };
      const existing = [...(this.connections.get(userId) ?? []), connection];
      this.connections.set(userId, existing);
      this.logger.log(`Added SSE connection for user ${userId}, session ${sessionId} (total: ${existing.length})`);

      const heartbeat = interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'heartbeat', data: '{}' })));
      return merge(connection.subject, heartbeat).pipe(
        takeUntil(this.stopped),
        finalize(() => this.removeConnection(userId, connection)),
      );
    });
  }

  // Returns a snapshot of the user's open connections for rebuilding and re-pushing auth-state
  getConnections(userId: string): { sessionId: string; platform: 'web' | 'ios' | 'android'; orgId: string }[] {
    return (this.connections.get(userId) ?? []).map(({ sessionId, platform, orgId }) => ({
      sessionId,
      platform,
      orgId,
    }));
  }

  // Returns the open connections of an organization's users
  connectionsOf(orgId: string): UserConnection[] {
    return [...this.connections.values()].flat().filter((conn) => conn.orgId === orgId);
  }

  // Keeps what a session's user may view in step with the auth-state just rebuilt for it
  setAccess(userId: string, sessionId: string, access: RecordAccess): void {
    for (const conn of this.connections.get(userId) ?? []) {
      if (conn.sessionId === sessionId) conn.access = access;
    }
  }

  // Sends an event to all active connections for the given user
  sendToUser(userId: string, event: MessageEvent): boolean {
    return this.send(this.connections.get(userId) ?? [], event, `user ${userId}`);
  }

  // Sends an event only to connections matching a specific sessionId
  sendToSession(userId: string, sessionId: string, event: MessageEvent): boolean {
    const conns = (this.connections.get(userId) ?? []).filter((conn) => conn.sessionId === sessionId);
    return this.send(conns, event, `user ${userId}, session ${sessionId}`);
  }

  // Sends an event to the user's connections of every session but one
  sendToOtherSessions(userId: string, keptSessionId: string, event: MessageEvent): boolean {
    const conns = (this.connections.get(userId) ?? []).filter((conn) => conn.sessionId !== keptSessionId);
    return this.send(conns, event, `user ${userId}, all but session ${keptSessionId}`);
  }

  private send(conns: UserConnection[], event: MessageEvent, to: string): boolean {
    for (const conn of conns) conn.subject.next(event);
    this.logger.log(`Sent auth-status event to ${pluralize('connection', conns.length, true)} for ${to}`);
    return conns.length > 0;
  }

  private removeConnection(userId: string, connection: UserConnection): void {
    const left = (this.connections.get(userId) ?? []).filter((conn) => conn !== connection);
    if (left.length > 0) this.connections.set(userId, left);
    else this.connections.delete(userId);
    this.logger.log(`Removed SSE connection for user ${userId}, session ${connection.sessionId}`);
  }
}
